import express, { Request, Response } from 'express';
import path from 'path';
import cors from 'cors';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';

import authRouter from './server/routes/auth.js';
import vaultRouter from './server/routes/vault.js';
import securityRouter from './server/routes/security.js';
import webauthnRouter from './server/routes/webauthn.js';

dotenv.config();

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Security and parsing middlewares
  app.use(cors());
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  // API Routes
  app.get('/api/health', (req: Request, res: Response) => {
    res.json({
      status: 'healthy',
      service: 'CipherGuard Password Hygiene & Vault API',
      timestamp: new Date().toISOString(),
      encryption: 'AES-256-GCM',
      version: '1.0.0',
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/vault', vaultRouter);
  app.use('/api/security', securityRouter);
  app.use('/api/webauthn', webauthnRouter);

  // Vite Middleware for SPA development & static production serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🔒 CipherGuard Vault Server running at http://0.0.0.0:${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
