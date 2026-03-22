import express from 'express';
import cors from 'cors';
import http from 'http';
import { Server } from 'socket.io';
import dotenv from 'dotenv';
import authRoutes from './routes/auth';
import projectRoutes from './routes/projects';
import uploadRoutes from './routes/uploads';
import path from 'path';

dotenv.config();

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

app.use(cors());
app.use(express.json());

app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Main Routes
app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/tracks', uploadRoutes);

// Socket.io Real-Time Synchronization Engine
io.on('connection', (socket) => {
  console.log('Client connected via WebSocket:', socket.id);

  socket.on('join_project', (projectId: string) => {
    socket.join(projectId);
    console.log(`Socket ${socket.id} joined project room: ${projectId}`);
  });

  socket.on('track_mutation', (data) => {
    // Broadcast track modifications (volume scaling, mute toggling, dragging)
    socket.to(data.projectId).emit('track_updated', data);
  });

  socket.on('play_state_change', (data) => {
    // Synchronize play/pause actions universally!
    socket.to(data.projectId).emit('play_state_sync', data);
  });

  socket.on('send_chat', (data) => {
    // Broadcast chat messages to others in the project
    socket.to(data.projectId).emit('chat_message', data.message);
  });

  socket.on('comment_mutation', (data) => {
    // Sync timeline comments
    socket.to(data.projectId).emit('comment_updated', data);
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => {
  console.log(`🚀 Express API running on http://localhost:${PORT}`);
});
