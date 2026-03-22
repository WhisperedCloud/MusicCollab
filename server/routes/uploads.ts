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

export default router;
