import express from 'express';
import { prisma } from '../prisma/client';
import { canAccessProject, currentUser, requireAuth } from '../middleware/auth';

const router = express.Router();

// Only these user fields may leave the server: never the password hash, and never the email address.
// The site shows members by their profile name.
const publicUser = { select: { id: true } };

router.use(requireAuth);

// Every /:id route needs access to that project. 404 avoids revealing which IDs exist.
router.param('id', async (req, res, next, id) => {
  try {
    if (await canAccessProject(id, currentUser(res).id)) return next();
    res.status(404).json({ error: 'Not found' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to check project access' });
  }
});

// Get all projects for the signed-in user
router.get('/', async (req, res) => {
  try {
    const userId = currentUser(res).id;
    const projects = await prisma.project.findMany({
      where: {
        OR: [
          { ownerId: userId },
          { members: { some: { userId: userId } } }
        ]
      },
      include: { owner: { select: { id: true } } }
    });
    res.json(projects);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch projects' });
  }
});

// Create a new project
router.post('/', async (req, res) => {
  try {
    const { title, bpm, timeSignature } = req.body;
    const ownerId = currentUser(res).id;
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
          include: { user: publicUser }
        },
        members: {
          include: { user: publicUser }
        }
      }
    });
    if (!project) return res.status(404).json({ error: 'Not found' });
    res.json(project);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch project' });
  }
});

// Update a project: its title, tempo and time signature
router.put('/:id', async (req, res) => {
  try {
    const { title, bpm, timeSignature } = req.body ?? {};
    const data: { title?: string; bpm?: number; timeSignature?: string } = {};
    if (title !== undefined) {
      if (typeof title !== 'string' || !title.trim()) return res.status(400).json({ error: 'Give the song a title' });
      data.title = title.trim().slice(0, 100);
    }
    if (bpm !== undefined) {
      if (typeof bpm !== 'number' || !Number.isInteger(bpm) || bpm < 40 || bpm > 240) return res.status(400).json({ error: 'Tempo must be a whole number from 40 to 240' });
      data.bpm = bpm;
    }
    if (timeSignature !== undefined) {
      if (typeof timeSignature !== 'string' || !/^(2|3|4|5|6|7|9|12)\/(4|8)$/.test(timeSignature)) return res.status(400).json({ error: 'This time signature is not supported' });
      data.timeSignature = timeSignature;
    }
    const project = await prisma.project.update({ where: { id: req.params.id }, data });
    res.json(project);
  } catch (error) {
    res.status(500).json({ error: 'Failed to update project' });
  }
});

// Create a comment
router.post('/:id/comments', async (req, res) => {
  try {
    const { text, timestamp } = req.body;
    const userId = currentUser(res).id;
    const comment = await prisma.comment.create({
      data: {
        projectId: req.params.id,
        userId,
        text,
        timestamp,
      },
      include: { user: publicUser }
    });
    res.json(comment);
  } catch (error) {
    res.status(500).json({ error: 'Failed to create comment' });
  }
});

// The chat of one song, oldest first. The newest 300 messages are kept in view.
const chatShape = (m: { id: string; userId: string; text: string; createdAt: Date }) => ({ id: m.id, userId: m.userId, text: m.text, timestamp: m.createdAt.toISOString() });

router.get('/:id/chat', async (req, res) => {
  try {
    const messages = await prisma.studioMessage.findMany({ where: { projectId: req.params.id }, orderBy: { createdAt: 'desc' }, take: 300 });
    res.json(messages.reverse().map(chatShape));
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch chat' });
  }
});

router.post('/:id/chat', async (req, res) => {
  try {
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text || text.length > 1000) return res.status(400).json({ error: 'Write a message of up to 1000 characters' });
    const message = await prisma.studioMessage.create({ data: { projectId: req.params.id, userId: currentUser(res).id, text } });
    res.json(chatShape(message));
  } catch (error) {
    res.status(500).json({ error: 'Failed to send message' });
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
      include: { user: { select: { id: true } } }
    });
    res.json(member);
  } catch (error) {
    res.status(500).json({ error: 'Failed to invite collaborator' });
  }
});

// Delete a project (owner only)
router.delete('/:id', async (req, res) => {
  try {
    const { count } = await prisma.project.deleteMany({
      where: { id: req.params.id, ownerId: currentUser(res).id }
    });
    if (count === 0) return res.status(403).json({ error: 'Only the owner can delete this project' });
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete project' });
  }
});

export default router;
