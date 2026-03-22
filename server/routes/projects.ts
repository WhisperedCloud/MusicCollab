import express from 'express';
import { prisma } from '../prisma/client';

const router = express.Router();

// Get all projects for a user
router.get('/', async (req, res) => {
  try {
    const { userId } = req.query;
    const projects = await prisma.project.findMany({
      where: {
        OR: [
          { ownerId: String(userId) },
          { members: { some: { userId: String(userId) } } }
        ]
      },
      include: { owner: { select: { email: true } } }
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
      include: { 
        tracks: true,
        comments: {
          include: { user: true }
        },
        members: {
          include: { user: { select: { id: true, email: true } } }
        }
      }
    });
    if (!project) return res.status(404).json({ error: 'Not found' });
    res.json(project);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch project' });
  }
});

// Update a project
router.put('/:id', async (req, res) => {
  try {
    const { title } = req.body;
    const project = await prisma.project.update({
      where: { id: req.params.id },
      data: { title }
    });
    res.json(project);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update project' });
  }
});

// Create a comment
router.post('/:id/comments', async (req, res) => {
  try {
    const { userId, text, timestamp } = req.body;
    const comment = await prisma.comment.create({
      data: {
        projectId: req.params.id,
        userId,
        text,
        timestamp,
      },
      include: { user: true }
    });
    res.json(comment);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create comment' });
  }
});

// Invite a collaborator by email
router.post('/:id/invite', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'Email required' });

    const userToInvite = await prisma.user.findUnique({ where: { email } });
    if (!userToInvite) return res.status(404).json({ error: 'User not found with this email' });

    // Check if already a member
    const existingMember = await prisma.projectMember.findUnique({
      where: {
        projectId_userId: { projectId: req.params.id, userId: userToInvite.id }
      }
    });
    if (existingMember) return res.status(400).json({ error: 'User is already a collaborator' });

    const member = await prisma.projectMember.create({
      data: {
        projectId: req.params.id,
        userId: userToInvite.id,
        role: "collaborator"
      },
      include: { user: { select: { email: true } } }
    });
    res.json(member);
  } catch (error) {
    res.status(500).json({ error: 'Failed to invite collaborator' });
  }
});

// Delete a project
router.delete('/:id', async (req, res) => {
  try {
    await prisma.project.delete({
      where: { id: req.params.id }
    });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete project' });
  }
});

export default router;
