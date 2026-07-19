import { Router } from 'express';
import { connection } from '../db.js';

const router = Router();

/**
 * POST /reset — clears all ingested logs.
 * Also called by the frontend before each new folder upload, so every upload
 * starts from a clean database.
 */
router.post('/reset', async (_req, res) => {
  try {
    await connection.run('TRUNCATE TABLE logs');
    console.log('[reset] cleared logs table');
    res.json({ success: true, message: 'Database successfully cleaned.' });
  } catch (error) {
    console.error('[reset] fail:', (error as Error).message);
    res.status(500).json({ success: false, error: (error as Error).message });
  }
});

export default router;
