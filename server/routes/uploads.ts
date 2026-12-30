import express from 'express';
import multer from 'multer';
import path from 'path';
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
    cb(null, `${Date.now()}-${file.originalname}`);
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

// Update track
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, volume, isMuted, offset, duration, trimStart, trimEnd, reverb, delay, compressor, distortion, eqHigh, eqMid, eqLow } = req.body;
    const track = await prisma.track.update({
      where: { id },
      data: {
        ...(name !== undefined && { name }),
        ...(volume !== undefined && { volume }),
        ...(isMuted !== undefined && { isMuted }),
        ...(offset !== undefined && { offset }),
        ...(duration !== undefined && { duration }),
        ...(trimStart !== undefined && { trimStart }),
        ...(trimEnd !== undefined && { trimEnd }),
        ...(reverb !== undefined && { reverb }),
        ...(delay !== undefined && { delay }),
        ...(compressor !== undefined && { compressor }),
        ...(distortion !== undefined && { distortion }),
        ...(eqHigh !== undefined && { eqHigh }),
        ...(eqMid !== undefined && { eqMid }),
        ...(eqLow !== undefined && { eqLow })
      }
    });
    res.json(track);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Update failed' });
  }
});

// Create track from existing URL (Split/Clone)
router.post('/', async (req, res) => {
  try {
    const { projectId, name, url, offset, trimStart, trimEnd, volume, color, reverb, delay, compressor, distortion, eqHigh, eqMid, eqLow } = req.body;
    if (!await canAccessProject(projectId, currentUser(res).id)) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Only reuse audio already in this project. Deleting a track deletes its file,
    // so an arbitrary url here could be used to remove other files from the server.
    const source = typeof url === 'string' && await prisma.track.findFirst({ where: { url, projectId } });
    if (!source) return res.status(400).json({ error: 'Audio file not found in this project' });

    const track = await prisma.track.create({
      data: {
        name,
        url,
        projectId,
        offset: offset || 0,
        trimStart: trimStart || 0,
        trimEnd: trimEnd,
        volume: volume || 0.8,
        color: color || randomColor(),
        reverb: reverb || 0,
        delay: delay || 0,
        compressor: compressor || 0,
        distortion: distortion || 0,
        eqHigh: eqHigh || 0,
        eqMid: eqMid || 0,
        eqLow: eqLow || 0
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
