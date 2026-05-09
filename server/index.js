import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createImportJob,
  createSimulation,
  createToken,
  getBootstrap,
  listAnalytics,
  listAuditEvents,
  listIntents,
  listJobs,
  listProjects,
  listSimulations,
  listTemplates,
  listWakeWords,
} from './store.js';
import { createRateLimiter, createReplayGuard } from './middleware.js';

const app = express();
const port = Number(process.env.PORT || 3000);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distDir = path.resolve(__dirname, '../dist');
const hasClient = fs.existsSync(path.join(distDir, 'index.html'));

app.use(express.json({ limit: '1mb' }));
app.use((req, res, next) => {
  res.setHeader('X-VoiceForge-Mode', 'offline');
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'voiceforge-workbench',
  });
});

app.get('/api/bootstrap', (req, res) => {
  const role = String(req.query.role || 'developer');
  res.json(getBootstrap(role));
});

app.get('/api/projects', (_req, res) => {
  res.json(listProjects());
});

app.get('/api/wake-words', (_req, res) => {
  res.json(listWakeWords());
});

app.get('/api/intents', (_req, res) => {
  res.json(listIntents());
});

app.get('/api/templates', (_req, res) => {
  res.json(listTemplates());
});

app.get('/api/simulations', (_req, res) => {
  res.json(listSimulations());
});

app.post(
  '/api/simulations',
  createRateLimiter({ limit: 60 }),
  createReplayGuard({ windowMs: 60_000 }),
  (req, res) => {
    const { input, projectId } = req.body ?? {};

    if (!input || !projectId) {
      res.status(400).json({
        error: 'invalid_payload',
        message: 'input and projectId are required.',
      });
      return;
    }

    const simulation = createSimulation(input, projectId, req.get('x-user-id') || 'developer');
    res.json({
      simulation,
      analytics: listAnalytics(),
      auditEvents: listAuditEvents().slice(0, 8),
    });
  },
);

app.get('/api/analytics', (_req, res) => {
  res.json(listAnalytics());
});

app.get('/api/audit', (_req, res) => {
  res.json(listAuditEvents());
});

app.get('/api/jobs', (_req, res) => {
  res.json(listJobs());
});

app.post('/api/imports', (req, res) => {
  const { filename, recordCount } = req.body ?? {};

  if (!filename) {
    res.status(400).json({
      error: 'invalid_payload',
      message: 'filename is required.',
    });
    return;
  }

  const job = createImportJob({
    filename,
    recordCount: Number(recordCount || 0),
    actor: req.get('x-user-id') || 'developer',
  });

  res.status(201).json(job);
});

app.post('/api/tokens', (req, res) => {
  const { projectId, label, expiresInDays } = req.body ?? {};

  if (!projectId || !label) {
    res.status(400).json({
      error: 'invalid_payload',
      message: 'projectId and label are required.',
    });
    return;
  }

  const token = createToken({
    projectId,
    label,
    expiresInDays: Number(expiresInDays || 30),
    actor: req.get('x-user-id') || 'administrator',
  });

  res.status(201).json(token);
});

if (hasClient) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
} else {
  app.get('*', (_req, res) => {
    res.status(503).json({
      error: 'client_not_built',
      message: 'Run npm run build before starting the server.',
    });
  });
}

app.listen(port, '0.0.0.0', () => {
  console.log(`VoiceForge Workbench listening on http://0.0.0.0:${port}`);
});
