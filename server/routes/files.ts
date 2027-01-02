import express from 'express';
import path from 'path';
import { prisma } from '../prisma/client';
import { canAccessProject, verifyToken } from '../middleware/auth';

const router = express.Router();
const uploadDir = path.join(__dirname, '../../uploads');

// Audio files are not open to anyone who has the link.
// A published song is public, because its page is. A profile sample is there to be heard by other musicians.
// A track of a song in progress is sent only to the owner and the members of that song.
router.get('/:file', async (req, res) => {
  try {
    const file = path.basename(req.params.file);
    const url = `/uploads/${file}`;
    const open = await prisma.song.findFirst({ where: { url }, select: { id: true } })
      ?? await prisma.profileSample.findFirst({ where: { fileUrl: url }, select: { id: true } });
    if (!open) {
      const [scheme, token] = (req.headers.authorization || '').split(' ');
      const user = scheme === 'Bearer' ? await verifyToken(token) : null;
      if (!user) return res.status(401).json({ error: 'Please sign in' });
      const tracks = await prisma.track.findMany({ where: { url }, select: { projectId: true }, distinct: ['projectId'] });
      let allowed = false;
      for (const track of tracks) if (await canAccessProject(track.projectId, user.id)) { allowed = true; break; }
      // The same answer for a file that does not exist and one that belongs to someone else
      if (!allowed) return res.status(404).json({ error: 'Not found' });
      res.setHeader('Cache-Control', 'private, max-age=3600');
    }
    res.sendFile(file, { root: uploadDir, dotfiles: 'deny' }, (error) => {
      if (error && !res.headersSent) res.status(404).json({ error: 'Not found' });
    });
  } catch (error) {
    console.error('Sending a file failed:', error);
    if (!res.headersSent) res.status(500).json({ error: 'Something went wrong' });
  }
});

export default router;
