import { Router } from 'express';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { connection } from '../db.js';
import { sqlEscape } from '../utils/sql.js';
import { safeUnlink } from '../utils/files.js';

// Multer writes each uploaded file to ./uploads first; DuckDB then reads it
// straight from disk (read_json_auto), so the file never has to fit in memory.
const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir);
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`),
});

const upload = multer({ storage, limits: { fileSize: Infinity } });

const router = Router();

/**
 * POST /upload — ingest one ndjson log file into the logs table.
 *
 * The frontend uploads files one at a time and sends the file's path relative
 * to the dropped folder as `relativePath`; the client_id and service/other
 * classification are derived from that path during ingest.
 */
router.post('/upload', upload.array('files'), async (req, res) => {
  try {
    const files = req.files as Express.Multer.File[];
    if (!files || files.length === 0) {
      res
        .status(400)
        .json({ success: false, error: 'There are no files to be uploaded.' });
      return;
    }

    const file = files[0];

    if (!file) {
      res.status(400).json({ success: false, error: 'No file recieved.' });
      return;
    }

    // These values are inlined into the ingest SQL below (read_json_auto takes a
    // literal path, not a bind parameter), so they must be escaped.
    const filePath = sqlEscape(file.path.replace(/\\/g, '/'));
    const relPath = sqlEscape(
      String(req.body.relativePath || file.originalname).replace(/\\/g, '/'),
    );

    console.log(
      `[upload] received: ${relPath} (${(file.size / 1024 / 1024).toFixed(2)} MB)`,
    );

    // Count the file's real (non-empty) lines in Node, INDEPENDENTLY of DuckDB.
    // Purpose: with ignore_errors=true DuckDB silently drops malformed lines —
    // comparing this count against the inserted count surfaces those drops.
    let rawLineCount = 0;
    try {
      const rawText = fs.readFileSync(file.path, 'utf8');
      rawLineCount = rawText
        .split('\n')
        .filter((l) => l.trim().length > 0).length;
    } catch (readErr) {
      console.error(
        `[upload] could not read file for line-count check: ${relPath}`,
        readErr,
      );
    }

    try {
      // The source timestamp format is DD.MM.YYYY HH:MM:sssss where the last
      // field is seconds+milliseconds concatenated with trailing zeros trimmed.
      // The inner SELECT rebuilds it into a parseable "…:SS.mmm" form, and
      // try_strptime turns it into a proper TIMESTAMP (falling back to NOW()
      // rather than rejecting the row).
      await connection.run(`
    INSERT INTO logs
    SELECT
      timestamp,
      COALESCE(try_strptime(rebuilt_ts, '%d.%m.%Y %H:%M:%S.%f'), NOW()) AS timestamp_iso,
      level, service, request_type, message, source_path, client_id, is_service_log, file_name
    FROM (
      SELECT
        COALESCE(CAST(timestamp AS VARCHAR), '') AS timestamp,
        split_part(COALESCE(CAST(timestamp AS VARCHAR), ''), ':', 1) || ':' ||
        split_part(COALESCE(CAST(timestamp AS VARCHAR), ''), ':', 2) || ':' ||
        substr(rpad(split_part(COALESCE(CAST(timestamp AS VARCHAR), ''), ':', 3), 5, '0'), 1, 2) || '.' ||
        substr(rpad(split_part(COALESCE(CAST(timestamp AS VARCHAR), ''), ':', 3), 5, '0'), 3, 3) AS rebuilt_ts,
        COALESCE(CAST(level AS VARCHAR), 'unknown')       AS level,
        COALESCE(CAST(service AS VARCHAR), 'unknown')     AS service,
        COALESCE(CAST(requestType AS VARCHAR), 'unknown') AS request_type,
        COALESCE(CAST(message AS VARCHAR), '')            AS message,
        '${relPath}' AS source_path,
        TRY_CAST(regexp_extract('${relPath}', 'client[_-]?([0-9]+)', 1) AS INTEGER) AS client_id,
        CASE WHEN '${relPath}' LIKE '%serviceLogs%' THEN 1 ELSE 0 END AS is_service_log,
        regexp_extract('${relPath}', '([^/]+)$', 1) AS file_name
      FROM read_json_auto('${filePath}', format = 'newline_delimited',
                          ignore_errors = true, union_by_name = true)
    )
  `);

      const countReader = await connection.runAndReadAll(
        `SELECT count(*) AS c FROM logs WHERE source_path = '${relPath}'`,
      );
      const insertedCount = Number(countReader.getRowObjects()[0]?.c ?? 0);
      const skipped = Math.max(0, rawLineCount - insertedCount);

      // Rows whose fields were missing/broken and fell back to 'unknown' are
      // counted SEPARATELY — they weren't "silently skipped" but they did
      // "silently degrade", which deserves its own warning.
      const sanitizedReader = await connection.runAndReadAll(
        `SELECT count(*) AS c FROM logs WHERE source_path = '${relPath}' AND (level = 'unknown' OR service = 'unknown' OR request_type = 'unknown')`,
      );
      const sanitizedCount = Number(sanitizedReader.getRowObjects()[0]?.c ?? 0);

      if (skipped > 0) {
        console.warn(
          `[upload] ${relPath}: ${skipped}/${rawLineCount} lines skipped (broken JSON) — ${insertedCount} added`,
        );
      }
      if (sanitizedCount > 0) {
        console.warn(
          `[upload] ${relPath}: ${sanitizedCount} broken line(s) filled with 'unknown'`,
        );
      }
      if (skipped === 0 && sanitizedCount === 0) {
        console.log(
          `[upload] ${relPath}: ${rawLineCount} lines are uploaded perfectly.`,
        );
      }

      await safeUnlink(file.path);

      const totalReader = await connection.runAndReadAll(
        'SELECT count(*) AS total FROM logs',
      );
      const totalInDB = Number(totalReader.getRowObjects()[0]?.total || 0);

      console.log(`[upload] completed: ${relPath} — now total DB ${totalInDB}`);
      res.json({
        success: true,
        file: relPath,
        rawLineCount,
        insertedCount,
        skipped,
        totalInDB,
      });
    } catch (insertErr) {
      console.error(`[upload] fail: ${relPath}`, (insertErr as Error).message);
      await safeUnlink(file.path);
      res.status(500).json({
        success: false,
        file: relPath,
        error: (insertErr as Error).message,
      });
    }
  } catch (error) {
    console.error('[upload] unexpected error: ', (error as Error).message);
    res.status(500).json({ success: false, error: (error as Error).message });
  }
});

export default router;
