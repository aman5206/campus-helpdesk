import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import { initializeDatabase } from './db.js';
import { createAssignRouter } from './routes/assign.js';
import { createAuthRouter } from './routes/auth.js';
import { createCampusRouter } from './routes/campus.js';
import { createRequestsRouter } from './routes/requests.js';
import { createTriageRouter } from './routes/triage.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, './.env') });

export async function createApp({ dbPath } = {}) {
  const db = await initializeDatabase(dbPath);
  const app = express();

  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    const countRow = db.prepare('SELECT COUNT(*) AS count FROM requests').get();
    res.json({
      status: 'ok',
      service: 'Campus Helpdesk Triage API',
      port: Number(process.env.PORT || 3000),
      database: 'sqlite',
      requestCount: countRow.count,
      timestamp: new Date().toISOString()
    });
  });

  app.use('/api/auth', createAuthRouter());
  app.use('/api/requests', createRequestsRouter(db));
  app.use('/api/triage', createTriageRouter(db));
  app.use('/api/assign', createAssignRouter(db));
  app.use('/api/campus', createCampusRouter(db));

  app.use((err, _req, res, _next) => {
    res.status(err.statusCode || 500).json({
      error: err.message || 'Internal server error'
    });
  });

  return { app, db };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  const port = Number(process.env.PORT || 3000);
  const { app } = await createApp();
  app.listen(port, () => {
    console.log(`[API] Campus Helpdesk Triage listening on http://localhost:${port}`);
  });
}
