import { Router } from 'express';
import { connection } from '../db.js';

const router = Router();

/**
 * GET /logs — paginated, filterable log query.
 *
 * Every filter value coming from the client is bound through a prepared
 * statement ($1..$n placeholders) rather than interpolated into the SQL —
 * the filters are free-form user input, so this is the SQL-injection-safe way.
 * Pagination is plain LIMIT/OFFSET; the frontend requests pages transparently
 * as the user scrolls, so the user never sees pagination controls.
 */
router.get('/logs', async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.max(1, Number(req.query.limit || 100));
    const offset = (page - 1) * limit;

    const levels = req.query.levels
      ? String(req.query.levels).split(',').filter(Boolean)
      : null;
    const requestTypes = req.query.requestTypes
      ? String(req.query.requestTypes).split(',').filter(Boolean)
      : null;
    const clientIds = req.query.clientIds
      ? String(req.query.clientIds)
          .split(',')
          .map(Number)
          .filter((n) => !Number.isNaN(n))
      : null;
    const scope = req.query.scope as string | undefined; // 'service' | 'other' | undefined(=all)
    const from = req.query.from as string | undefined;
    const to = req.query.to as string | undefined;

    const conditions: string[] = [];
    const params: (string | number)[] = [];
    let i = 1; // $ placeholder counter

    if (levels?.length) {
      conditions.push(`level IN (${levels.map(() => `$${i++}`).join(', ')})`);
      params.push(...levels);
    }
    if (requestTypes?.length) {
      conditions.push(
        `request_type IN (${requestTypes.map(() => `$${i++}`).join(', ')})`,
      );
      params.push(...requestTypes);
    }
    const files = req.query.files
      ? String(req.query.files).split(',').filter(Boolean)
      : null;
    if (files?.length) {
      conditions.push(
        `file_name IN (${files.map(() => `$${i++}`).join(', ')})`,
      );
      params.push(...files);
    }
    if (clientIds?.length) {
      conditions.push(
        `client_id IN (${clientIds.map(() => `$${i++}`).join(', ')})`,
      );
      params.push(...clientIds);
    }
    if (scope === 'service') conditions.push('is_service_log = 1');
    if (scope === 'other') conditions.push('is_service_log = 0');
    if (from) {
      conditions.push(`timestamp_iso >= CAST($${i++} AS TIMESTAMP)`);
      params.push(from);
    }
    if (to) {
      conditions.push(`timestamp_iso <= CAST($${i++} AS TIMESTAMP)`);
      params.push(to);
    }

    if (req.query.messageContains) {
      conditions.push(`message ILIKE $${i++}`);
      params.push(`%${req.query.messageContains}%`);
    }

    const whereClause = conditions.length
      ? `WHERE ${conditions.join(' AND ')}`
      : '';

    const sortDir = req.query.sortDir === 'asc' ? 'ASC' : 'DESC';

    const sql = `
      SELECT * FROM logs
      ${whereClause}
      ORDER BY timestamp_iso ${sortDir}
      LIMIT $${i++} OFFSET $${i++}
    `;
    params.push(limit, offset);

    const prepared = await connection.prepare(sql);
    await prepared.bind(params);
    const reader = await prepared.runAndReadAll();

    res.json(reader.getRowObjects());
  } catch (error) {
    console.error('Query error: ', error);
    res.status(500).json({ error: (error as Error).message });
  }
});

export default router;
