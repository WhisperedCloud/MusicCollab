import express from 'express';
import multer from 'multer';
import path from 'path';
import { prisma } from '../prisma/client';
import fs from 'fs';

const router = express.Router();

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

    const trackUrl = `/uploads/${req.file.filename}`;
    
    // Store track metadata tracking the physical file
    const track = await prisma.track.create({
      data: {
        name: name || req.file.originalname,
        url: trackUrl,
        projectId,
        color: `#${Math.floor(Math.random()*16777215).toString(16)}`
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
    const track = await prisma.track.create({
      data: {
        name,
        url,
        projectId,
        offset: offset || 0,
        trimStart: trimStart || 0,
        trimEnd: trimEnd,
        volume: volume || 0.8,
        color: color || `#${Math.floor(Math.random()*16777215).toString(16)}`,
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
