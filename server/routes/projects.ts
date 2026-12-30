import express from 'express';
import { prisma } from '../prisma/client';
import { canAccessProject, currentUser, requireAuth } from '../middleware/auth';

const router = express.Router();

// Only these user fields may leave the server (never the password hash)
const publicUser = { select: { id: true, email: true } };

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
