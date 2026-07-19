import { Router } from 'express';
import { connection } from '../db.js';

const router = Router();

/**
 * GET /facets
 *
 * Fills the option lists of the filter popovers. File and client are open-ended
 * (we don't know upfront how many exist), so we pull distinct values from the
 * database. Level/requestType have a fixed vocabulary, so no query is needed for
 * them (hardcoded arrays on the frontend).
 */
router.get('/facets', async (_req, res) => {
  try {
    const filesReader = await connection.runAndReadAll(
      'SELECT DISTINCT file_name FROM logs WHERE file_name IS NOT NULL ORDER BY file_name',
    );
    const clientIdsReader = await connection.runAndReadAll(
      'SELECT DISTINCT client_id FROM logs WHERE client_id IS NOT NULL ORDER BY client_id',
    );

    res.json({
      files: filesReader.getRowObjects().map((r) => r.file_name as string),
      clientIds: clientIdsReader
        .getRowObjects()
        .map((r) => r.client_id as number),
    });
  } catch (error) {
    console.error('Facets query error: ', error);
    res.status(500).json({ error: (error as Error).message });
  }
});

export default router;
