import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { env, isLocalhostUrl } from './config/env.js';
import { AppError } from './utils/validity.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

import authRoutes from './routes/authRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import visitorRoutes from './routes/visitorRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import assessmentRoutes from './routes/assessmentRoutes.js';
import questionnaireRoutes from './routes/questionnaireRoutes.js';
import qrRoutes from './routes/qrRoutes.js';
import checkingRoutes from './routes/checkingRoutes.js';
import userRoutes from './routes/userRoutes.js';
import roleRoutes from './routes/roleRoutes.js';
import permissionRoutes from './routes/permissionRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import visitAreaRoutes from './routes/visitAreaRoutes.js';
import hostEmployeeRoutes from './routes/hostEmployeeRoutes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);
  app.use(helmet());

  const allowedOrigins = Array.from(
    new Set(
      env.corsOrigin
        .split(',')
        .map((o) => o.trim().replace(/\/+$/, ''))
        .filter(Boolean)
        .filter((o) => {
          if (!env.isProduction) return true;
          return o !== '*' && !isLocalhostUrl(o);
        })
    )
  );

  const corsOptions = {
    origin: (origin, callback) => {
      if (!origin) {
        return callback(null, true);
      }
      const normalizedOrigin = origin.replace(/\/+$/, '');
      if (allowedOrigins.includes(normalizedOrigin)) {
        return callback(null, true);
      }
      return callback(new AppError('CORS policy: Origin not allowed.', 403, 'CORS_NOT_ALLOWED'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  };

  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions));

  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true, limit: '5mb' }));

  app.get('/', (_req, res) => {
    res.status(200).json({
      success: true,
      message: 'Apollo Tyres Visitor Assessment API is running',
      status: 'healthy',
      environment: process.env.NODE_ENV || env.nodeEnv
    });
  });

  app.get('/health', (_req, res) => {
    const dbConnected = mongoose.connection.readyState === 1;
    res.status(dbConnected ? 200 : 503).json({
      success: dbConnected,
      status: dbConnected ? 'healthy' : 'unhealthy',
      service: 'Apollo Tyres Visitor Assessment API',
      database: dbConnected ? 'connected' : 'disconnected',
      dbConnected,
      environment: process.env.NODE_ENV || env.nodeEnv,
      timestamp: new Date().toISOString()
    });
  });

  app.get('/healthz', (_req, res) => {
    res.status(200).json({
      success: true,
      status: 'ok',
      service: 'Apollo Tyres Visitor Assessment API',
      dbConnected: mongoose.connection.readyState === 1,
      timestamp: new Date().toISOString()
    });
  });

  const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 600,
    standardHeaders: true,
    legacyHeaders: false
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 40,
    message: {
      success: false,
      message: 'Too many login attempts. Please try again later.',
      code: 'RATE_LIMITED'
    }
  });

  if (env.nodeEnv !== 'test') {
    app.use('/api', generalLimiter);
    app.use('/api/auth/login', authLimiter);
  }

  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      status: 'ok',
      service: 'Apollo Tyres Visitor Assessment API',
      timestamp: new Date().toISOString()
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/visitors', visitorRoutes);
  app.use('/api/reports', reportRoutes);
  app.use('/api/assessments', assessmentRoutes);
  app.use('/api/questionnaires', questionnaireRoutes);
  app.use('/api/qr', qrRoutes);
  app.use('/api/checking', checkingRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/roles', roleRoutes);
  app.use('/api/permissions', permissionRoutes);
  app.use('/api/settings', settingsRoutes);
  app.use('/api/areas', visitAreaRoutes);
  app.use('/api/employees', hostEmployeeRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
