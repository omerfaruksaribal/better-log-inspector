// Pure (non-React) helpers for reading files out of drag-and-drop events and
// <input webkitdirectory> pickers, used by the DropOverlay component.

/** A file collected from a drop/picker, with its path relative to the dropped folder. */
export interface DroppedFile {
  file: File;
  relativePath: string;
}

// The browser's File and Directory Entries API is either missing from the
// official TS DOM types or inconsistently/incompletely declared. These
// interfaces describe only the shape WE use (instead of falling back to any).
export interface FileSystemEntryLike {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  file: (success: (file: File) => void, error: (err: unknown) => void) => void;
  createReader: () => FileSystemDirectoryReaderLike;
}

export interface FileSystemDirectoryReaderLike {
  readEntries: (
    success: (entries: FileSystemEntryLike[]) => void,
    error: (err: unknown) => void,
  ) => void;
}

const ALLOWED_EXTENSIONS = ['.json', '.ndjson'];
export function isAllowedFile(fileName: string): boolean {
  const lower = fileName.toLocaleLowerCase();
  return ALLOWED_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function readEntryAsFile(entry: FileSystemEntryLike): Promise<File> {
  return new Promise((resolve, reject) => entry.file(resolve, reject));
}

export function readDirectoryEntries(
  reader: FileSystemDirectoryReaderLike,
): Promise<FileSystemEntryLike[]> {
  return new Promise((resolve, reject) => reader.readEntries(resolve, reject));
}

/**
 * Recursively walks a dropped entry (file or directory), collecting allowed
 * files together with their cumulative relative path. Directory readers return
 * entries in batches, so we keep calling readEntries until a batch comes back
 * empty.
 */
export async function walkEntry(
  entry: FileSystemEntryLike,
  path: string,
  out: DroppedFile[],
): Promise<void> {
  if (entry.isFile) {
    if (isAllowedFile(entry.name)) {
      const file = await readEntryAsFile(entry);
      out.push({ file, relativePath: path + entry.name });
    }
  } else if (entry.isDirectory) {
    const reader = entry.createReader();
    let batch: FileSystemEntryLike[];
    do {
      batch = await readDirectoryEntries(reader);
      for (const child of batch) {
        await walkEntry(child, `${path}${entry.name}/`, out);
      }
    } while (batch.length > 0);
  }
}

// webkitGetAsEntry is not on the standard DataTransferItem type (it's
// vendor-specific) — we use an intersection cast instead of extends, so we
// don't clash with the base type's exact signature; we only say "this value
// MAY additionally have this member".
export function getEntryFromItem(
  item: DataTransferItem,
): FileSystemEntryLike | null {
  const raw = item as unknown as {
    webkitGetAsEntry?: () => FileSystemEntryLike | null;
  };
  return raw.webkitGetAsEntry?.() ?? null;
}

/** Collects all allowed files (recursively) from a drag-and-drop DataTransfer. */
export async function extractFilesFromDataTransfer(
  dataTransfer: DataTransfer,
): Promise<DroppedFile[]> {
  const out: DroppedFile[] = [];
  const entries = Array.from(dataTransfer.items)
    .map(getEntryFromItem)
    .filter((entry): entry is FileSystemEntryLike => entry !== null);

  for (const entry of entries) {
    await walkEntry(entry, '', out);
  }
  return out;
}

// webkitRelativePath is likewise missing from the standard File type — same trick.
export function getRelativePath(file: File): string {
  const raw = file as unknown as { webkitRelativePath?: string };
  return raw.webkitRelativePath || file.name;
}

/** Collects allowed files from an <input webkitdirectory> FileList. */
export function extractFilesFromInput(fileList: FileList): DroppedFile[] {
  return Array.from(fileList)
    .filter((file) => isAllowedFile(file.name))
    .map((file) => ({
      file,
      relativePath: getRelativePath(file),
    }));
}
