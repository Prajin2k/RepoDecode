import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB, closeDB } from './config/db.js';
import { validateEnv } from './config/env.js';
import { recoverStaleIndexingJobs } from './rag/ragPipeline.js';
import authRoutes from './routes/auth.js';
import repoRoutes from './routes/repository.js';
import chatRoutes from './routes/chat.js';

dotenv.config();

const DEFAULT_LOCAL_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:5173',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5173',
];

export const getAllowedOrigins = () => {
  const configured = [
    process.env.FRONTEND_URL,
    ...(process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : []),
  ]
    .map((origin) => (origin || '').trim().replace(/\/+$/, ''))
    .filter(Boolean);

  return new Set([...DEFAULT_LOCAL_ORIGINS, ...configured]);
};

export const requireDbReady = (
  isDbReady = () => mongoose.connection.readyState === 1
) => {
  return (req, res, next) => {
    if (!isDbReady()) {
      return res.status(503).json({
        message: 'Database is not ready. Please try again shortly.',
      });
    }
    return next();
  };
};

export const createApp = ({
  enforceDbReady = process.env.NODE_ENV !== 'test',
  isDbReady = () => mongoose.connection.readyState === 1,
} = {}) => {
  const app = express();

  // Trust Render / reverse proxy for accurate client IP in rate limiting
  app.set('trust proxy', 1);

  const allowedOrigins = getAllowedOrigins();

  // Enable CORS with explicit allowlist
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests without Origin header (e.g., curl, server-to-server, same-origin)
        if (!origin) {
          return callback(null, true);
        }
        const normalizedOrigin = origin.replace(/\/+$/, '');
        if (allowedOrigins.has(normalizedOrigin)) {
          return callback(null, true);
        }
        const corsErr = new Error('Not allowed by CORS');
        corsErr.statusCode = 403;
        return callback(corsErr);
      },
      credentials: true,
    })
  );

  // Body Parser Middleware (bounded for folder uploads)
  app.use(express.json({ limit: '15mb' }));
  app.use(express.urlencoded({ limit: '15mb', extended: true }));

  // Database readiness guard for API routes (runs after CORS so 503 responses include CORS headers)
  const dbGuard = enforceDbReady ? requireDbReady(isDbReady) : (req, res, next) => next();

  // API Routes
  app.use('/api/auth', dbGuard, authRoutes);
  app.use('/api/repositories', dbGuard, repoRoutes);
  app.use('/api/chat', dbGuard, chatRoutes);

  // Base & Health routes
  app.get('/', (req, res) => {
    res.send('AI Codebase Assistant API is running...');
  });

  app.get('/health', (req, res) => {
    res.status(200).json({
      status: 'ok',
      uptime: Math.floor(process.uptime()),
    });
  });

  app.get('/health/ready', (req, res) => {
    const dbConnected = isDbReady();
    res.status(dbConnected ? 200 : 503).json({
      status: dbConnected ? 'ready' : 'not_ready',
      db: dbConnected ? 'connected' : 'disconnected',
    });
  });

  // Global Error Handler (never leak stack traces or secrets in production)
  app.use((err, req, res, next) => {
    const statusCode =
      err.statusCode || (res.statusCode && res.statusCode !== 200 ? res.statusCode : 500);
    const isProd = process.env.NODE_ENV === 'production';

    res.status(statusCode).json({
      message: isProd && statusCode === 500 ? 'Internal server error' : err.message,
      ...(isProd ? {} : { stack: err.stack }),
    });
  });

  return app;
};

const app = createApp();

if (process.env.NODE_ENV !== 'test') {
  console.log('[Startup] Validating environment configuration...');
  validateEnv();
  console.log('[Startup] Environment validated.');

  const PORT = process.env.PORT || 5000;
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Startup] HTTP server listening on 0.0.0.0:${PORT}`);
  });

  let shuttingDown = false;
  const gracefulShutdown = (signal, exitCode = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[Shutdown] Received ${signal}, closing HTTP server and DB connection...`);

    const forceTimer = setTimeout(() => {
      console.error('[Shutdown] Forced exit after timeout.');
      process.exit(exitCode || 1);
    }, 5000);
    forceTimer.unref();

    server.close(async () => {
      try {
        await closeDB();
        clearTimeout(forceTimer);
        process.exit(exitCode);
      } catch (err) {
        console.error('[Shutdown Error]:', err.message);
        clearTimeout(forceTimer);
        process.exit(exitCode || 1);
      }
    });
  };

  process.on('SIGTERM', () => gracefulShutdown('SIGTERM', 0));
  process.on('SIGINT', () => gracefulShutdown('SIGINT', 0));

  process.on('unhandledRejection', (reason) => {
    const msg = reason instanceof Error ? reason.stack || reason.message : String(reason);
    console.error('[Fatal] Unhandled Promise Rejection:', msg);
    gracefulShutdown('unhandledRejection', 1);
  });

  process.on('uncaughtException', (err) => {
    console.error('[Fatal] Uncaught Exception:', err.stack || err.message);
    gracefulShutdown('uncaughtException', 1);
  });

  connectDB()
    .then(async () => {
      console.log('[Startup] Recovering any stale indexing jobs...');
      await recoverStaleIndexingJobs();
      console.log('[Startup] Backend initialization complete.');
    })
    .catch((err) => {
      console.error('[Startup Fatal] Could not establish MongoDB connection:', err.message);
      gracefulShutdown('dbStartupFailure', 1);
    });
}

export default app;
