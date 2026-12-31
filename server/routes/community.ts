import express, { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { randomUUID } from 'crypto';
import { NotificationType, Prisma } from '@prisma/client';
import { prisma } from '../prisma/client';
import { canAccessProject, currentUser, requireAuth } from '../middleware/auth';

const router = express.Router();
const PAGE_SIZE = 50;
const FEED_SIZE = 6;
const MAX_SAMPLES = 3;

const myId = (res: Response) => currentUser(res).id;
const fail = (res: Response, status: number, error: string) => res.status(status).json({ error });

// Trimmed text, cut to a maximum length. Anything that isn't text becomes ''.
const text = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const tags = (value: unknown) =>
  Array.isArray(value) ? [...new Set(value.map((v) => text(v, 30)).filter(Boolean))].slice(0, 10) : [];

const person = { select: { userId: true, displayName: true, instruments: true, genres: true } };

// People this user has blocked, or who have blocked them
const hiddenIds = async (userId: string) => {
  const blocks = await prisma.block.findMany({ where: { OR: [{ blockerId: userId }, { blockedId: userId }] } });
  return blocks.map((b) => (b.blockerId === userId ? b.blockedId : b.blockerId));
};

const songView = (userId: string) => ({
  author: person,
  credits: { select: { role: true, user: person }, orderBy: { position: 'asc' as const } },
  likes: { where: { userId }, select: { userId: true } },
  _count: { select: { likes: true, comments: true } }
});

const sampleView = { select: { id: true, title: true, fileUrl: true, createdAt: true } };
const samples = { ...sampleView, orderBy: { createdAt: 'asc' as const } };

// Tells someone what another person did. Never tells you about yourself, and never across a block.
// With once set, the same notification is not sent a second time (liking or following again).
const notify = async (
  res: Response,
  userId: string,
  type: NotificationType,
  about: { postId?: string; songId?: string; projectId?: string } = {},
  once = false
) => {
  const actorId = myId(res);
  if (userId === actorId || (await hiddenIds(actorId)).includes(userId)) return;
  if (once && await prisma.notification.findFirst({ where: { userId, actorId, type, ...about } })) return;
  await prisma.notification.create({ data: { userId, actorId, type, ...about } });
  res.app.get('io').to(`user:${userId}`).emit('notification', { type });
};

router.use(requireAuth);

// ---- My profile ----

router.get('/profile', async (req, res) => {
  res.json(await prisma.profile.findUnique({ where: { userId: myId(res) }, include: { samples } }));
});

router.put('/profile', async (req, res) => {
  const displayName = text(req.body?.displayName, 50);
  if (!displayName) return fail(res, 400, 'Please enter a display name');
  const data = {
    displayName,
    bio: text(req.body.bio, 500),
    instruments: tags(req.body.instruments),
    genres: tags(req.body.genres)
  };
  res.json(await prisma.profile.upsert({
    where: { userId: myId(res) },
    create: { userId: myId(res), ...data },
    update: data
  }));
});

router.get('/counts', async (req, res) => {
  const me = myId(res);
  const hidden = await hiddenIds(me);
  const [messages, requests, notifications] = await Promise.all([
    prisma.message.count({ where: { recipientId: me, readAt: null, senderId: { notIn: hidden } } }),
    prisma.joinRequest.count({ where: { status: 'pending', post: { authorId: me } } }),
    prisma.notification.count({ where: { userId: me, read: false, actorId: { notIn: hidden } } })
  ]);
  res.json({ messages, requests, notifications });
});

// ---- Notifications ----

router.get('/notifications', async (req, res) => {
  const me = myId(res);
  const mine = { userId: me, actorId: { notIn: await hiddenIds(me) } };
  const [rows, unread] = await Promise.all([
    prisma.notification.findMany({ where: mine, include: { actor: person }, orderBy: { createdAt: 'desc' }, take: PAGE_SIZE }),
    prisma.notification.count({ where: { ...mine, read: false } })
  ]);
  const ids = (key: 'postId' | 'songId') => rows.flatMap((n) => n[key] ?? []);
  const [posts, songs] = await Promise.all([
    prisma.collabPost.findMany({ where: { id: { in: ids('postId') } }, select: { id: true, title: true } }),
    prisma.song.findMany({ where: { id: { in: ids('songId') } }, select: { id: true, title: true } })
  ]);
  const title = (list: { id: string; title: string }[], id: string | null) => list.find((x) => x.id === id)?.title ?? null;
  res.json({
    items: rows.map((n) => ({
      id: n.id,
      type: n.type,
      read: n.read,
      createdAt: n.createdAt,
      actor: n.actor,
      postId: n.postId,
      postTitle: title(posts, n.postId),
      songId: n.songId,
      songTitle: title(songs, n.songId),
      projectId: n.projectId
    })),
    unread
  });
});

router.post('/notifications/read', async (req, res) => {
  await prisma.notification.updateMany({ where: { userId: myId(res), read: false }, data: { read: true } });
  res.json({ ok: true });
});

// ---- My plan ----

router.get('/plan', async (req, res) => {
  const me = myId(res);
  const [user, projects, songs, sampleCount] = await Promise.all([
    prisma.user.findUnique({ where: { id: me }, select: { plan: true } }),
    prisma.project.count({ where: { ownerId: me } }),
    prisma.song.count({ where: { authorId: me } }),
    prisma.profileSample.count({ where: { userId: me } })
  ]);
  res.json({ plan: user?.plan ?? 'FREE', usage: { projects, songs, samples: sampleCount } });
});

// Everything below needs a community profile
router.use(async (req, res, next) => {
  const profile = await prisma.profile.findUnique({ where: { userId: myId(res) }, select: { userId: true } });
  if (!profile) return fail(res, 403, 'Create your community profile first');
  next();
});

// ---- People ----

router.param('userId', async (req, res, next, userId) => {
  const profile = await prisma.profile.findUnique({ where: { userId }, select: { userId: true } });
  if (!profile) return fail(res, 404, 'Person not found');
  next();
});

router.get('/people', async (req, res) => {
  const me = myId(res);
  const q = text(req.query.q, 50);
  const instrument = text(req.query.instrument, 30);
  const genre = text(req.query.genre, 30);
  res.json(await prisma.profile.findMany({
    where: {
      userId: { notIn: [me, ...(await hiddenIds(me))] },
      ...(q && { OR: [
        { displayName: { contains: q, mode: 'insensitive' as const } },
        { bio: { contains: q, mode: 'insensitive' as const } }
      ] }),
      ...(instrument && { instruments: { has: instrument } }),
      ...(genre && { genres: { has: genre } }),
      ...(req.query.following && { followers: { some: { followerId: me } } })
    },
    orderBy: { createdAt: 'desc' },
    take: PAGE_SIZE
  }));
});

router.get('/people/:userId', async (req, res) => {
  const me = myId(res);
  const { userId } = req.params;
  // Someone who blocked me looks the same as someone who doesn't exist
  if (await prisma.block.findFirst({ where: { blockerId: userId, blockedId: me } })) return fail(res, 404, 'Person not found');
  const [profile, playedOn, blocked, follow] = await Promise.all([
    prisma.profile.findUnique({
      where: { userId },
      include: {
        songs: { include: songView(me), orderBy: { createdAt: 'desc' }, take: PAGE_SIZE },
        samples,
        _count: { select: { followers: true, following: true } }
      }
    }),
    // Songs someone else published that this person is credited on
    prisma.song.findMany({
      where: { credits: { some: { userId } }, authorId: { not: userId, notIn: await hiddenIds(me) } },
      include: songView(me),
      orderBy: { createdAt: 'desc' },
      take: PAGE_SIZE
    }),
    prisma.block.findFirst({ where: { blockerId: me, blockedId: userId } }),
    prisma.follow.findFirst({ where: { followerId: me, followingId: userId } })
  ]);
  if (!profile) return fail(res, 404, 'Person not found');
  res.json({ ...profile, playedOn, isBlocked: !!blocked, isFollowing: !!follow });
});

router.put('/people/:userId/follow', async (req, res) => {
  const ids = { followerId: myId(res), followingId: req.params.userId };
  if (ids.followerId === ids.followingId) return fail(res, 400, 'You cannot follow yourself');
  if ((await hiddenIds(ids.followerId)).includes(ids.followingId)) return fail(res, 403, 'You cannot follow this person');
  await prisma.follow.upsert({ where: { followerId_followingId: ids }, create: ids, update: {} });
  await notify(res, ids.followingId, 'FOLLOW', {}, true);
  res.json({ success: true });
});

router.delete('/people/:userId/follow', async (req, res) => {
  await prisma.follow.deleteMany({ where: { followerId: myId(res), followingId: req.params.userId } });
  res.json({ success: true });
});

router.put('/people/:userId/block', async (req, res) => {
  const me = myId(res);
  const { userId } = req.params;
  if (me === userId) return fail(res, 400, 'You cannot block yourself');
  const ids = { blockerId: me, blockedId: userId };
  await prisma.$transaction([
    prisma.block.upsert({ where: { blockerId_blockedId: ids }, create: ids, update: {} }),
    prisma.follow.deleteMany({
      where: { OR: [{ followerId: me, followingId: userId }, { followerId: userId, followingId: me }] }
    })
  ]);
  res.json({ success: true });
});

router.delete('/people/:userId/block', async (req, res) => {
  await prisma.block.deleteMany({ where: { blockerId: myId(res), blockedId: req.params.userId } });
  res.json({ success: true });
});

// ---- Home feed ----

// Up to FEED_SIZE rows: the ones that match `first`, then the newest of the rest
const firstThen = async <T, W>(find: (where: W, take: number) => Promise<T[]>, first: W, rest: W): Promise<T[]> => {
  const top = await find(first, FEED_SIZE);
  return top.length < FEED_SIZE ? [...top, ...await find(rest, FEED_SIZE - top.length)] : top;
};

router.get('/feed', async (req, res) => {
  const me = myId(res);
  const [hidden, profile] = await Promise.all([
    hiddenIds(me),
    prisma.profile.findUnique({ where: { userId: me }, select: { instruments: true, genres: true } })
  ]);
  const instruments = profile?.instruments ?? [];
  const genres = profile?.genres ?? [];
  const followed = { followers: { some: { followerId: me } } };
  const shared: Prisma.ProfileWhereInput = { OR: [{ genres: { hasSome: genres } }, { instruments: { hasSome: instruments } }] };

  const [songs, posts, people] = await Promise.all([
    firstThen(
      (where: Prisma.SongWhereInput, take) => prisma.song.findMany({
        where: { authorId: { notIn: hidden }, AND: [where] },
        include: songView(me), orderBy: { createdAt: 'desc' }, take
      }),
      { author: followed },
      { NOT: { author: followed } }
    ),
    firstThen(
      (where: Prisma.CollabPostWhereInput, take) => prisma.collabPost.findMany({
        where: { authorId: { notIn: [me, ...hidden] }, isOpen: true, AND: [where] },
        include: { author: person, requests: { where: { userId: me }, select: { status: true } } },
        orderBy: { createdAt: 'desc' }, take
      }),
      { roles: { hasSome: instruments } },
      { NOT: { roles: { hasSome: instruments } } }
    ),
    firstThen(
      (where: Prisma.ProfileWhereInput, take) => prisma.profile.findMany({
        where: { userId: { notIn: [me, ...hidden] }, NOT: followed, AND: [where] },
        orderBy: { createdAt: 'desc' }, take
      }),
      shared,
      { NOT: shared }
    )
  ]);
  res.json({ songs, posts, people });
});

// ---- Collaboration posts and requests to join ----

router.get('/posts', async (req, res) => {
  const me = myId(res);
  const role = text(req.query.role, 30);
  const genre = text(req.query.genre, 30);
  res.json(await prisma.collabPost.findMany({
    where: {
      authorId: { notIn: await hiddenIds(me) },
      OR: [{ isOpen: true }, { authorId: me }],
      ...(role && { roles: { has: role } }),
      ...(genre && { genres: { has: genre } })
    },
    // The project stays private: only its ID is included, and that gives no access
    include: { author: person, requests: { where: { userId: me }, select: { status: true } } },
    orderBy: { createdAt: 'desc' },
    take: PAGE_SIZE
  }));
});

router.post('/posts', async (req, res) => {
  const me = myId(res);
  const title = text(req.body?.title, 100);
  const roles = tags(req.body?.roles);
  if (!title || roles.length === 0) return fail(res, 400, 'Add a title and at least one role you need');
  const project = await prisma.project.findFirst({ where: { id: text(req.body.projectId, 50), ownerId: me } });
  if (!project) return fail(res, 400, 'Choose one of your own projects');
  res.json(await prisma.collabPost.create({
    data: {
      authorId: me,
      projectId: project.id,
      title,
      roles,
      description: text(req.body.description, 1000),
      genres: tags(req.body.genres)
    }
  }));
});

router.patch('/posts/:id', async (req, res) => {
  if (typeof req.body?.isOpen !== 'boolean') return fail(res, 400, 'isOpen must be true or false');
  const { count } = await prisma.collabPost.updateMany({
    where: { id: req.params.id, authorId: myId(res) },
    data: { isOpen: req.body.isOpen }
  });
  if (count === 0) return fail(res, 404, 'Post not found');
  res.json({ success: true });
});

router.delete('/posts/:id', async (req, res) => {
  const { count } = await prisma.collabPost.deleteMany({ where: { id: req.params.id, authorId: myId(res) } });
  if (count === 0) return fail(res, 404, 'Post not found');
  res.json({ success: true });
});

router.post('/posts/:id/requests', async (req, res) => {
  const me = myId(res);
  const post = await prisma.collabPost.findFirst({
    where: { id: req.params.id, isOpen: true, authorId: { notIn: await hiddenIds(me) } }
  });
  if (!post) return fail(res, 404, 'This post is no longer open');
  if (await canAccessProject(post.projectId, me)) return fail(res, 400, 'You are already in this project');
  if (await prisma.joinRequest.findUnique({ where: { postId_userId: { postId: post.id, userId: me } } })) {
    return fail(res, 400, 'You have already asked to join');
  }
  const request = await prisma.joinRequest.create({
    data: { postId: post.id, userId: me, message: text(req.body?.message, 500) }
  });
  await notify(res, post.authorId, 'JOIN_REQUEST', { postId: post.id });
  res.json(request);
});

// Requests waiting for my answer
router.get('/requests', async (req, res) => {
  res.json(await prisma.joinRequest.findMany({
    where: { status: 'pending', post: { authorId: myId(res) } },
    include: { user: person, post: { select: { title: true, project: { select: { title: true } } } } },
    orderBy: { createdAt: 'asc' }
  }));
});

router.patch('/requests/:id', async (req, res) => {
  const status = req.body?.status;
  if (status !== 'accepted' && status !== 'declined') return fail(res, 400, 'Status must be accepted or declined');

  const answered = await prisma.$transaction(async (tx) => {
    const request = await tx.joinRequest.findFirst({
      where: { id: req.params.id, status: 'pending', post: { authorId: myId(res) } },
      include: { post: { select: { projectId: true } } }
    });
    if (!request) return null;
    await tx.joinRequest.update({ where: { id: request.id }, data: { status } });
    if (status === 'accepted') {
      const ids = { projectId: request.post.projectId, userId: request.userId };
      await tx.projectMember.upsert({
        where: { projectId_userId: ids },
        create: { ...ids, role: 'collaborator' },
        update: {}
      });
    }
    return request;
  });
  if (!answered) return fail(res, 404, 'Request not found');
  if (status === 'accepted') {
    await notify(res, answered.userId, 'REQUEST_ACCEPTED', { postId: answered.postId, projectId: answered.post.projectId });
  } else {
    await notify(res, answered.userId, 'REQUEST_DECLINED', { postId: answered.postId });
  }
  res.json({ success: true });
});

// ---- Songs ----

const uploadDir = path.join(__dirname, '../../uploads');
const AUDIO_EXTENSIONS = ['.wav', '.mp3', '.m4a', '.aac', '.ogg', '.flac', '.webm'];
const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDir,
    filename: (req, file, cb) => cb(null, `song-${randomUUID()}${path.extname(file.originalname).toLowerCase()}`)
  }),
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, AUDIO_EXTENSIONS.includes(path.extname(file.originalname).toLowerCase()))
});

// Every song route with an :songId hides songs from blocked people
router.param('songId', async (req, res, next, songId) => {
  const song = await prisma.song.findFirst({
    where: { id: songId, authorId: { notIn: await hiddenIds(myId(res)) } },
    select: { id: true }
  });
  if (!song) return fail(res, 404, 'Song not found');
  next();
});

router.get('/songs', async (req, res) => {
  const me = myId(res);
  const genre = text(req.query.genre, 30);
  res.json(await prisma.song.findMany({
    where: {
      authorId: { notIn: await hiddenIds(me) },
      ...(genre && { genre }),
      ...(req.query.following && { author: { followers: { some: { followerId: me } } } })
    },
    include: songView(me),
    orderBy: { createdAt: 'desc' },
    take: PAGE_SIZE
  }));
});

// The credits sent with a song: who played on it and what they did. Only members of the song's project
// can be credited, so nobody can put a stranger's name on a song. People with no profile, and people on
// either side of a block, are left out.
const creditsFor = async (me: string, projectId: unknown, raw: unknown) => {
  if (typeof projectId !== 'string' || typeof raw !== 'string') return [];
  let list: unknown;
  try { list = JSON.parse(raw); } catch { return null; }
  if (!Array.isArray(list) || list.length > 30) return null;
  const project = await prisma.project.findFirst({
    where: { id: projectId, OR: [{ ownerId: me }, { members: { some: { userId: me } } }] },
    select: { ownerId: true, members: { select: { userId: true } } }
  });
  if (!project) return null;
  const members = new Set([project.ownerId, ...project.members.map((m) => m.userId)]);
  const hidden = await hiddenIds(me);
  const wanted = new Map<string, string>();
  for (const entry of list) {
    if (typeof entry !== 'object' || entry === null) return null;
    const { userId, role } = entry as { userId?: unknown; role?: unknown };
    if (typeof userId !== 'string' || !members.has(userId)) return null;
    if (!hidden.includes(userId)) wanted.set(userId, text(role, 40));
  }
  const withProfile = await prisma.profile.findMany({ where: { userId: { in: [...wanted.keys()] } }, select: { userId: true } });
  const known = new Set(withProfile.map((p) => p.userId));
  return [...wanted].filter(([userId]) => known.has(userId)).map(([userId, role], position) => ({ userId, role, position }));
};

router.post('/songs', upload.single('file'), async (req, res) => {
  if (!req.file) return fail(res, 400, 'Choose an audio file (WAV, MP3, M4A, AAC, OGG, FLAC or WEBM)');
  try {
    const me = myId(res);
    const title = text(req.body.title, 100);
    if (!title) {
      await fs.promises.unlink(req.file.path);
      return fail(res, 400, 'Please enter a title');
    }
    const credits = await creditsFor(me, req.body.projectId, req.body.credits);
    if (!credits) {
      await fs.promises.unlink(req.file.path);
      return fail(res, 400, 'Only members of this song can be credited');
    }
    const song = await prisma.song.create({
      data: {
        authorId: me,
        title,
        description: text(req.body.description, 1000),
        genre: text(req.body.genre, 30) || null,
        url: `/uploads/${req.file.filename}`,
        credits: { create: credits }
      },
      include: songView(me)
    });
    for (const credit of credits) await notify(res, credit.userId, 'SONG_CREDIT', { songId: song.id });
    res.json(song);
  } catch (error) {
    await fs.promises.rm(req.file.path, { force: true });
    throw error;
  }
});

router.delete('/songs/:songId', async (req, res) => {
  const song = await prisma.song.findFirst({ where: { id: req.params.songId, authorId: myId(res) } });
  if (!song) return fail(res, 403, 'You can only delete your own songs');
  await prisma.song.delete({ where: { id: song.id } });
  await fs.promises.rm(path.join(uploadDir, path.basename(song.url)), { force: true });
  res.json({ success: true });
});

// A credited musician can take their own name off a song
router.delete('/songs/:songId/credits/me', async (req, res) => {
  await prisma.songCredit.deleteMany({ where: { songId: req.params.songId, userId: myId(res) } });
  res.json({ success: true });
});

router.put('/songs/:songId/like', async (req, res) => {
  const ids = { songId: req.params.songId, userId: myId(res) };
  const { song } = await prisma.songLike.upsert({
    where: { songId_userId: ids }, create: ids, update: {}, include: { song: { select: { authorId: true } } }
  });
  await notify(res, song.authorId, 'SONG_LIKE', { songId: ids.songId }, true);
  res.json({ success: true });
});

router.delete('/songs/:songId/like', async (req, res) => {
  await prisma.songLike.deleteMany({ where: { songId: req.params.songId, userId: myId(res) } });
  res.json({ success: true });
});

router.get('/songs/:songId/comments', async (req, res) => {
  res.json(await prisma.songComment.findMany({
    where: { songId: req.params.songId, userId: { notIn: await hiddenIds(myId(res)) } },
    include: { user: person },
    orderBy: { createdAt: 'asc' }
  }));
});

router.post('/songs/:songId/comments', async (req, res) => {
  const body = text(req.body?.text, 500);
  if (!body) return fail(res, 400, 'Write a comment first');
  const { song, ...comment } = await prisma.songComment.create({
    data: { songId: req.params.songId, userId: myId(res), text: body },
    include: { song: { select: { authorId: true } } }
  });
  await notify(res, song.authorId, 'SONG_COMMENT', { songId: comment.songId });
  res.json(comment);
});

// The comment's author or the song's author can remove a comment
router.delete('/comments/:id', async (req, res) => {
  const me = myId(res);
  const { count } = await prisma.songComment.deleteMany({
    where: { id: req.params.id, OR: [{ userId: me }, { song: { authorId: me } }] }
  });
  if (count === 0) return fail(res, 404, 'Comment not found');
  res.json({ success: true });
});

// ---- Audio samples on my profile ----

router.post('/samples', upload.single('file'), async (req, res) => {
  if (!req.file) return fail(res, 400, 'Choose an audio file (WAV, MP3, M4A, AAC, OGG, FLAC or WEBM)');
  try {
    const me = myId(res);
    const title = text(req.body.title, 80);
    const problem = !title
      ? 'Please enter a title'
      : await prisma.profileSample.count({ where: { userId: me } }) >= MAX_SAMPLES
        ? `You can have up to ${MAX_SAMPLES} samples. Remove one to add another.`
        : '';
    if (problem) {
      await fs.promises.unlink(req.file.path);
      return fail(res, 400, problem);
    }
    res.json(await prisma.profileSample.create({
      data: { userId: me, title, fileUrl: `/uploads/${req.file.filename}` },
      ...sampleView
    }));
  } catch (error) {
    await fs.promises.rm(req.file.path, { force: true });
    throw error;
  }
});

router.delete('/samples/:id', async (req, res) => {
  const sample = await prisma.profileSample.findFirst({ where: { id: req.params.id, userId: myId(res) } });
  if (!sample) return fail(res, 404, 'Sample not found');
  await prisma.profileSample.delete({ where: { id: sample.id } });
  await fs.promises.rm(path.join(uploadDir, path.basename(sample.fileUrl)), { force: true });
  res.json({ success: true });
});

// ---- Private messages ----

router.get('/conversations', async (req, res) => {
  const me = myId(res);
  const hidden = await hiddenIds(me);
  const [sent, received, unread] = await Promise.all([
    prisma.message.findMany({
      where: { senderId: me, recipientId: { notIn: hidden } },
      distinct: ['recipientId'], orderBy: { createdAt: 'desc' }, include: { recipient: person }
    }),
    prisma.message.findMany({
      where: { recipientId: me, senderId: { notIn: hidden } },
      distinct: ['senderId'], orderBy: { createdAt: 'desc' }, include: { sender: person }
    }),
    prisma.message.groupBy({ by: ['senderId'], where: { recipientId: me, readAt: null }, _count: true })
  ]);
  const latest = [
    ...sent.map((m) => ({ person: m.recipient, text: `You: ${m.text}`, createdAt: m.createdAt })),
    ...received.map((m) => ({ person: m.sender, text: m.text, createdAt: m.createdAt }))
  ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  const seen = new Set<string>();
  res.json(latest
    .filter((c) => !seen.has(c.person.userId) && seen.add(c.person.userId))
    .map((c) => ({ ...c, unread: unread.find((u) => u.senderId === c.person.userId)?._count ?? 0 })));
});

router.get('/messages/:userId', async (req, res) => {
  const me = myId(res);
  const other = req.params.userId;
  if ((await hiddenIds(me)).includes(other)) return fail(res, 403, 'You cannot message this person');
  await prisma.message.updateMany({ where: { senderId: other, recipientId: me, readAt: null }, data: { readAt: new Date() } });
  const [who, messages] = await Promise.all([
    prisma.profile.findUnique({ where: { userId: other }, ...person }),
    prisma.message.findMany({
      where: { OR: [{ senderId: me, recipientId: other }, { senderId: other, recipientId: me }] },
      orderBy: { createdAt: 'desc' },
      take: 200
    })
  ]);
  res.json({ person: who, messages: messages.reverse() });
});

router.post('/messages/:userId', async (req, res) => {
  const me = myId(res);
  const other = req.params.userId;
  const body = text(req.body?.text, 2000);
  if (!body) return fail(res, 400, 'Write a message first');
  if (me === other) return fail(res, 400, 'You cannot message yourself');
  if ((await hiddenIds(me)).includes(other)) return fail(res, 403, 'You cannot message this person');
  const message = await prisma.message.create({ data: { senderId: me, recipientId: other, text: body } });
  req.app.get('io').to(`user:${other}`).emit('direct_message', { from: me });
  res.json(message);
});

router.use((error: unknown, req: Request, res: Response, next: NextFunction) => {
  if (error instanceof multer.MulterError) {
    return fail(res, 400, error.code === 'LIMIT_FILE_SIZE' ? 'Audio files can be up to 100 MB' : error.message);
  }
  console.error(error);
  fail(res, 500, 'Something went wrong. Please try again.');
});

export default router;
