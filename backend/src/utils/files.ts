import fs from 'fs';

/**
 * Deletes a temp file, retrying up to 3 times with increasing backoff.
 * On some platforms (notably Windows) the file can still be briefly locked by
 * the OS right after a large write/read, so a single unlink attempt is flaky.
 * Failure is logged but never thrown — leaking a temp file is preferable to
 * failing an otherwise successful upload.
 */
export async function safeUnlink(filePath: string, attempt = 1): Promise<void> {
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (err) {
    const code = (err as NodeJS.ErrnoException).code;
    console.error(
      `Temp file deletion failed (attempt ${attempt}): ${filePath} — code: ${code}`,
    );
    if (attempt < 3) {
      await new Promise((resolve) => setTimeout(resolve, 300 * attempt));
      return safeUnlink(filePath, attempt + 1);
    }
    console.error(`Giving up on deleting: ${filePath}`);
  }
}
