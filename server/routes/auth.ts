import express from 'express';
import bcrypt from 'bcrypt';
import { prisma } from '../prisma/client';
import crypto from 'crypto';
import { currentUser, requireAuth, signToken } from '../middleware/auth';
import { limiter } from '../limit';
import { sendMail } from '../mail';

const router = express.Router();

// Password guessing is slowed down twice: by the address it comes from, and by the account it aims at.
// Only wrong passwords count against an account, and a right one clears its count.
const MINUTES = 15 * 60 * 1000;
const loginsFrom = limiter(30, MINUTES);
const wrongFor = limiter(8, MINUTES);
const joinsFrom = limiter(20, 60 * 60 * 1000);
const SLOW_DOWN = `Too many attempts. Try again in ${loginsFrom.minutes} minutes.`;
// A hash to compare against when there is no such account, so that the answer takes as long either way
const NOBODY = bcrypt.hashSync('no such account', 10);

router.post('/register', async (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) return res.status(400).json({ error: 'Missing fields' });
    if (email.length > 254 || password.length > 200) return res.status(400).json({ error: 'That email or password is too long' });
    const from = req.ip ?? '';
    if (joinsFrom.full(from)) return res.status(429).json({ error: 'Too many new accounts from this address. Try again in an hour.' });
    joinsFrom.count(from);

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return res.status(400).json({ error: 'User already exists' });

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { email, password: hashedPassword }
    });

    const token = signToken(user);
    res.json({ token, user: { id: user.id, email: user.email, plan: user.plan } });
  } catch (error) {
    console.error('Joining failed:', error);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string' || !email || !password) return res.status(400).json({ error: 'Missing fields' });
    const from = req.ip ?? '';
    const account = email.trim().toLowerCase().slice(0, 254);
    if (loginsFrom.full(from) || wrongFor.full(account)) return res.status(429).json({ error: SLOW_DOWN });
    loginsFrom.count(from);

    const user = await prisma.user.findUnique({ where: { email } });
    const valid = await bcrypt.compare(password.slice(0, 200), user?.password ?? NOBODY);
    if (!user || !valid) {
      wrongFor.count(account);
      return res.status(400).json({ error: 'Invalid credentials' });
    }
    wrongFor.clear(account);

    const token = signToken(user);
    res.json({ token, user: { id: user.id, email: user.email, plan: user.plan } });
  } catch (error) {
    console.error('Signing in failed:', error);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

// Swaps a login that is still good for a fresh one. The site asks once a day, so a login in use does not run out.
router.post('/refresh', requireAuth, async (req, res) => {
  res.json({ token: signToken(currentUser(res)) });
});

// Password reset. The link is sent by email and never shown in a response,
// so knowing someone's email address is not enough to take their account.
const HOUR = 60 * 60 * 1000;
const APP_URL = (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
const hashOf = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

// At most ten requests an hour from one address, counted in memory
const asked = new Map<string, number[]>();
const tooMany = (ip: string) => {
  const recent = (asked.get(ip) ?? []).filter((time) => time > Date.now() - HOUR);
  recent.push(Date.now());
  asked.set(ip, recent);
  if (asked.size > 5000) asked.clear();
  return recent.length > 10;
};

router.post('/forgot', async (req, res) => {
  try {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    if (!email) return res.status(400).json({ error: 'Enter your email' });
    if (tooMany(req.ip ?? '')) return res.status(429).json({ error: 'Too many requests. Try again in an hour.' });

    // The answer is the same whether or not the account exists
    res.json({ success: true });

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) return;
    await prisma.passwordReset.deleteMany({ where: { expiresAt: { lt: new Date() } } });
    // No more than three links an hour for one account
    if (await prisma.passwordReset.count({ where: { userId: user.id, createdAt: { gt: new Date(Date.now() - HOUR) } } }) >= 3) return;
    const token = crypto.randomBytes(32).toString('base64url');
    await prisma.passwordReset.create({ data: { userId: user.id, tokenHash: hashOf(token), expiresAt: new Date(Date.now() + HOUR) } });
    const link = `${APP_URL}/reset?token=${token}`;
    await sendMail(user.email, 'Set a new CollabMusic password',
      `Someone asked to set a new password for your CollabMusic account.\n\nOpen this link to choose one. It works once, for one hour:\n${link}\n\nIf this was not you, ignore this email. Your password has not changed.`);
  } catch (error) {
    console.error('Password reset request failed:', error);
    if (!res.headersSent) res.status(500).json({ error: 'Something went wrong' });
  }
});

router.post('/reset', async (req, res) => {
  try {
    const { token, password } = req.body ?? {};
    if (typeof token !== 'string' || !token) return res.status(400).json({ error: 'This link is not valid' });
    if (typeof password !== 'string' || password.length < 6 || password.length > 200) return res.status(400).json({ error: 'Enter a password of at least 6 characters' });
    const reset = await prisma.passwordReset.findUnique({ where: { tokenHash: hashOf(token) } });
    if (!reset || reset.expiresAt < new Date()) return res.status(400).json({ error: 'This link has run out or was already used' });
    await prisma.$transaction([
      prisma.user.update({ where: { id: reset.userId }, data: { password: await bcrypt.hash(password, 10), passwordChangedAt: new Date() } }),
      prisma.passwordReset.deleteMany({ where: { userId: reset.userId } })
    ]);
    res.json({ success: true });
  } catch (error) {
    console.error('Password reset failed:', error);
    res.status(500).json({ error: 'Something went wrong' });
  }
});

export default router;
