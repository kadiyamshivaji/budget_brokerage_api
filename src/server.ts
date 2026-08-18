import express from 'express';
import cors from 'cors';
import path from 'path';
import { env } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import { initDatabase } from './data/store';

// Route imports
import authRoutes from './routes/auth.routes';
import userRoutes from './routes/user.routes';
import requestRoutes from './routes/request.routes';
import bidRoutes from './routes/bid.routes';
import chatRoutes from './routes/chat.routes';
import notificationRoutes from './routes/notification.routes';

const app = express();

// ─── Global Middleware ───
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Serve uploaded files as static assets from public/uploads directory
const uploadsDir = path.join(__dirname, '..', 'public', 'uploads');
app.use('/uploads', express.static(uploadsDir));
app.use('/public/uploads', express.static(uploadsDir));

// ─── Health Check ───
app.get('/api/health', (_req, res) => {
  res.json({
    success: true,
    message: 'SaveBid API is running',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// ─── API Routes ───
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/requests', requestRoutes);
app.use('/api/bids', bidRoutes);
app.use('/api/chats', chatRoutes);
app.use('/api/notifications', notificationRoutes);

// ─── 404 Handler ───
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
  });
});

// ─── Global Error Handler ───
app.use(errorHandler);

// ─── Start Server ───
async function startServer() {
  await initDatabase();

  app.listen(env.PORT, () => {
    console.log('');
    console.log('╔══════════════════════════════════════════════╗');
    console.log('║         🚀 SaveBid API Server               ║');
    console.log('╠══════════════════════════════════════════════╣');
    console.log(`║  Port:    ${env.PORT}                             ║`);
    console.log(`║  URL:     http://localhost:${env.PORT}              ║`);
    console.log('║  Store:   PostgreSQL Database                ║');
    console.log('╠══════════════════════════════════════════════╣');
    console.log('║  Routes:                                    ║');
    console.log('║    POST   /api/auth/register                ║');
    console.log('║    POST   /api/auth/login                   ║');
    console.log('║    POST   /api/auth/refresh                 ║');
    console.log('║    GET    /api/auth/me                      ║');
    console.log('║    GET    /api/users                        ║');
    console.log('║    GET    /api/users/:id                    ║');
    console.log('║    PATCH  /api/users/:id/status             ║');
    console.log('║    GET    /api/requests                     ║');
    console.log('║    GET    /api/requests/:id                 ║');
    console.log('║    POST   /api/requests                     ║');
    console.log('║    PATCH  /api/requests/:id                 ║');
    console.log('║    GET    /api/bids                         ║');
    console.log('║    GET    /api/bids/:id                     ║');
    console.log('║    POST   /api/bids                         ║');
    console.log('║    POST   /api/bids/:id/award               ║');
    console.log('║    GET    /api/chats/bid/:bidId             ║');
    console.log('║    POST   /api/chats/bid/:bidId             ║');
    console.log('║    GET    /api/notifications                ║');
    console.log('║    PATCH  /api/notifications/:id/read       ║');
    console.log('╚══════════════════════════════════════════════╝');
    console.log('');
    console.log('👤 Admin login: admin / admin');
    console.log('👷 Bidder login: ramesh / password123');
    console.log('🏠 Requestor login: pooja / password123');
    console.log('');
  });
}

startServer();

export default app;
