import express from 'express';
import { prisma } from '../prisma/client';

const router = express.Router();

// Get all projects for a user
router.get('/', async (req, res) => {
  try {
    const { userId } = req.query;
    const projects = await prisma.project.findMany({
      where: { ownerId: String(userId) }
    });
    res.json(projects);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch projects' });
  }
});

// Create a new project
router.post('/', async (req, res) => {
  try {
    const { title, ownerId, bpm, timeSignature } = req.body;
    const project = await prisma.project.create({
      data: {
        title,
        ownerId,
        bpm: bpm || 120,
        timeSignature: timeSignature || "4/4",
        members: {
          create: [{ userId: ownerId, role: "owner" }]
        }
      }
    });
    res.json(project);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create project' });
  }
});

// Get a single project
router.get('/:id', async (req, res) => {
  try {
    const project = await prisma.project.findUnique({
      where: { id: req.params.id },
      include: { tracks: true }
    });
    if (!project) return res.status(404).json({ error: 'Not found' });
    res.json(project);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch project' });
  }
});

export default router;
