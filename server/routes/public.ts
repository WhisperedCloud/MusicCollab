import express from 'express';
import { prisma } from '../prisma/client';

// What anyone can see without an account: one published song, by its link.
// Names and skills only. No account ids, emails, comments or likes by name.
const router = express.Router();

router.get('/songs/:id', async (req, res) => {
  try {
    const song = await prisma.song.findUnique({
      where: { id: req.params.id },
      select: {
        id: true, title: true, description: true, genre: true, url: true, createdAt: true,
        author: { select: { displayName: true, instruments: true } },
        credits: { select: { role: true, user: { select: { displayName: true } } }, orderBy: { position: 'asc' } },
        _count: { select: { likes: true, comments: true } }
      }
    });
    if (!song) return res.status(404).json({ error: 'Song not found' });
    const { credits, ...rest } = song;
    res.json({ ...rest, credits: credits.map((credit) => ({ name: credit.user.displayName, role: credit.role })) });
  } catch {
    res.status(500).json({ error: 'Something went wrong' });
  }
});

export default router;
