import cors from 'cors';
import express from 'express';
import { env } from './config/env.js';
import { errorMiddleware, notFoundHandler } from './middlewares/errorMiddleware.js';
import attemptsRoutes from './modules/attempts/attempts.routes.js';
import authRoutes from './modules/auth/auth.routes.js';
import examSetsRoutes from './modules/exam-sets/examSets.routes.js';
import flashcardsRoutes from './modules/flashcards/flashcards.routes.js';
import { ApiResponse } from './utils/ApiResponse.js';

const app = express();

app.use(
  cors({
    origin: env.corsOrigin === '*' ? true : env.corsOrigin.split(',').map((s) => s.trim()),
    credentials: true,
  })
);
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/api/health', (_req, res) => {
  return ApiResponse.ok({ status: 'up', env: env.nodeEnv }, 'Fast Study API đang hoạt động').send(res);
});

app.use('/api/auth', authRoutes);
app.use('/api/exam-sets', examSetsRoutes);
app.use('/api/attempts', attemptsRoutes);
app.use('/api/flashcards', flashcardsRoutes);

app.use(notFoundHandler);
app.use(errorMiddleware);

export default app;
