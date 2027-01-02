import { randomUUID } from 'crypto';
import express from 'express';
import multer from 'multer';
import path from 'path';
import { Prisma } from '@prisma/client';
import { prisma } from '../prisma/client';
import fs from 'fs';
import { canAccessProject, currentUser, requireAuth } from '../middleware/auth';

const router = express.Router();

router.use(requireAuth);

// Every /:id route needs access to the project the track belongs to
router.param('id', async (req, res, next, id) => {
  try {
    const track = await prisma.track.findUnique({ where: { id }, select: { projectId: true } });
    if (track && await canAccessProject(track.projectId, currentUser(res).id)) return next();
    res.status(404).json({ error: 'Not found' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to check track access' });
  }
});

// Track colours from the studio's design
const COLORS = ['#d9512d', '#b98415', '#3f8fc4', '#3f9a6b', '#cf5c7c', '#9b7f4e'];
const randomColor = () => COLORS[Math.floor(Math.random() * COLORS.length)];

// Ensure uploads directory exists
const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Setup Multer for local storage
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir); 
  },
  filename: (req, file, cb) => {
    // A random name, so that a file's address cannot be guessed from its upload time and name
    cb(null, `track-${randomUUID()}${path.extname(file.originalname).toLowerCase().replace(/[^.a-z0-9]/g, '').slice(0, 8)}`);
  }
});
const upload = multer({ storage });

router.post('/upload', upload.single('file'), async (req, res) => {
  try {
    const { projectId, name } = req.body;
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    // projectId is only readable once the file has been received, so clean up if access is denied
    if (!await canAccessProject(projectId, currentUser(res).id)) {
      await fs.promises.unlink(req.file.path);
      return res.status(404).json({ error: 'Project not found' });
    }

    const trackUrl = `/uploads/${req.file.filename}`;
    
    // Store track metadata tracking the physical file
    const track = await prisma.track.create({
      data: {
        name: name || req.file.originalname,
        url: trackUrl,
        projectId,
        color: randomColor()
      }
    });

    res.json(track);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Upload failed' });
  }
});

// What a member may set on a track, and the range each number must stay inside
const LIMITS: Record<string, [number, number]> = {
  volume: [0, 1.5], offset: [0, 36000], duration: [0, 36000], trimStart: [0, 36000], trimEnd: [0, 36000],
  pan: [-1, 1], fadeIn: [0, 60], fadeOut: [0, 60],
  reverb: [0, 1], delay: [0, 1], compressor: [0, 1], distortion: [0, 1],
  eqHigh: [-12, 12], eqMid: [-12, 12], eqLow: [-12, 12]
};

// Reads the track settings out of a request. Returns null when one of them is not acceptable.
const trackSettings = (body: Record<string, unknown>) => {
  const data: Record<string, number | string | boolean | null> & { envelope?: [number, number][] | typeof Prisma.DbNull } = {};
  for (const [key, [low, high]] of Object.entries(LIMITS)) {
    const value = body[key];
    if (value === undefined) continue;
    if (value === null && (key === 'trimEnd' || key === 'duration')) { data[key] = null; continue; }
    if (typeof value !== 'number' || !Number.isFinite(value)) return null;
    data[key] = Math.min(high, Math.max(low, value));
  }
  if (body.isMuted !== undefined) {
    if (typeof body.isMuted !== 'boolean') return null;
    data.isMuted = body.isMuted;
  }
  // The line a clip sits on: a short key shared by the clips of that line, or null for a line of its own
  if (body.lane !== undefined) {
    if (body.lane !== null && (typeof body.lane !== 'string' || !/^[\w-]{1,40}$/.test(body.lane))) return null;
    data.lane = body.lane;
  }
  // Volume points along the clip: up to 64 pairs of [second, level], kept in order of time
  if (body.envelope !== undefined) {
    const points = body.envelope;
    if (points === null || (Array.isArray(points) && points.length === 0)) data.envelope = Prisma.DbNull;
    else {
      if (!Array.isArray(points) || points.length > 64) return null;
      const clean: [number, number][] = [];
      for (const point of points) {
        if (!Array.isArray(point) || point.length !== 2 || !point.every((n) => typeof n === 'number' && Number.isFinite(n))) return null;
        clean.push([Math.min(36000, Math.max(0, point[0])), Math.min(2, Math.max(0, point[1]))]);
      }
      data.envelope = clean.sort((a, b) => a[0] - b[0]);
    }
  }
  if (body.name !== undefined) {
    if (typeof body.name !== 'string' || !body.name.trim()) return null;
    data.name = body.name.trim().slice(0, 80);
  }
  return data;
};

// Update track
router.put('/:id', async (req, res) => {
  try {
    const data = trackSettings(req.body ?? {});
    if (!data) return res.status(400).json({ error: 'These track settings are not valid' });
    const track = await prisma.track.update({ where: { id: req.params.id }, data });
    res.json(track);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Update failed' });
  }
});

// Create track from existing URL (Split/Clone)
router.post('/', async (req, res) => {
  try {
    const { projectId, url, color } = req.body ?? {};
    if (typeof projectId !== 'string' || !await canAccessProject(projectId, currentUser(res).id)) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Only reuse audio already in this project. Deleting a track deletes its file,
    // so an arbitrary url here could be used to remove other files from the server.
    const source = typeof url === 'string' && await prisma.track.findFirst({ where: { url, projectId } });
    if (!source) return res.status(400).json({ error: 'Audio file not found in this project' });

    const data = trackSettings(req.body);
    if (!data || typeof data.name !== 'string') return res.status(400).json({ error: 'These track settings are not valid' });

    const track = await prisma.track.create({
      data: {
        ...data,
        name: data.name,
        url: source.url,
        projectId,
        color: typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color) ? color : randomColor()
      }
    });
    res.json(track);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to create track' });
  }
});

// Delete track
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const track = await prisma.track.findUnique({ where: { id } });
    
    if (track && track.url) {
        // Check if other tracks use this same file
        const otherTracks = await prisma.track.findFirst({
            where: {
                url: track.url,
                id: { not: id }
            }
        });

        // Only delete file if no other database entries point to it
        if (!otherTracks) {
            try {
              const filePath = path.join(__dirname, '../../', track.url);
              if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
            } catch (e) {
              console.error("File removal error:", e);
            }
        }
    }
    await prisma.track.delete({ where: { id } });
    res.json({ success: true });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Delete failed' });
  }
});

export default router;
