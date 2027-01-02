import express from 'express';
import cors from 'cors';
import http from 'http';
import { Server } from 'socket.io';
import dotenv from 'dotenv';
import authRoutes from './routes/auth';
import projectRoutes from './routes/projects';
import uploadRoutes from './routes/uploads';
import communityRoutes from './routes/community';
import publicRoutes from './routes/public';
import fileRoutes from './routes/files';
import { canAccessProject, verifyToken } from './middleware/auth';

dotenv.config();

const app = express();
// Behind a host's proxy, the visitor's address is in a header. Set TRUST_PROXY=1 there, so that limits count
// each visitor and not the proxy. Leave it unset on a laptop.
if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || 1);
const server = http.createServer(app);
// The addresses the site is served from, separated by commas. Every address is allowed when this is not set,
// which is right for a laptop and wrong for a public server.
const allowed = (process.env.ALLOWED_ORIGINS || '').split(',').map((origin) => origin.trim()).filter(Boolean);
const origin = allowed.length ? allowed : '*';

const io = new Server(server, {
  cors: {
    origin,
    methods: ['GET', 'POST']
  }
});

app.use(cors({ origin }));
app.use(express.json());

app.use('/uploads', fileRoutes);

// Main Routes
app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/tracks', uploadRoutes);
app.use('/api/community', communityRoutes);
app.use('/api/public', publicRoutes);

// Lets routes send live events (see the private messages in routes/community.ts)
app.set('io', io);

// Socket.io Real-Time Synchronization Engine
io.use(async (socket, next) => {
  const user = await verifyToken(socket.handshake.auth?.token);
  if (!user) return next(new Error('Please sign in'));
  socket.data.user = user;
  next();
});

io.on('connection', (socket) => {
  // Relay to a project's other members, only if this socket was allowed to join it
  const relay = (projectId: unknown, event: string, payload: unknown) => {
    if (typeof projectId === 'string' && socket.rooms.has(projectId)) {
      socket.to(projectId).emit(event, payload);
    }
  };

  console.log('Client connected via WebSocket:', socket.id);

  // Private room for this user's own notifications
  socket.join(`user:${socket.data.user.id}`);

  socket.on('join_project', async (projectId: unknown) => {
    try {
      if (typeof projectId !== 'string' || !await canAccessProject(projectId, socket.data.user.id)) return;
      await socket.join(projectId);
      console.log(`Socket ${socket.id} joined project room: ${projectId}`);
    } catch (error) {
      console.error('Failed to join project room:', error);
    }
  });

  socket.on('track_mutation', (data) => {
    // Broadcast track modifications (volume scaling, mute toggling, dragging)
    relay(data?.projectId, 'track_updated', data);
  });

  socket.on('play_state_change', (data) => {
    // Synchronize play/pause actions universally!
    relay(data?.projectId, 'play_state_sync', data);
  });

  socket.on('send_chat', (data) => {
    // Broadcast chat messages to others in the project
    relay(data?.projectId, 'chat_message', data?.message);
  });

  socket.on('comment_mutation', (data) => {
    // Sync timeline comments
    relay(data?.projectId, 'comment_updated', data);
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`🚀 Express API running on http://localhost:${PORT}`);
});
