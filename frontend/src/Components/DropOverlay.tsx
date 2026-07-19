import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import { API_BASE_URL } from '../api';
import {
  extractFilesFromDataTransfer,
  extractFilesFromInput,
  type DroppedFile,
} from '../utils/dragDropFiles';

interface DropOverlayProps {
  onUploadComplete: () => void;
}

interface UploadResult {
  relativePath: string;
  ok: boolean;
  error?: string;
  insertedCount?: number;
  skipped?: number;
}

type Phase = 'idle' | 'dragging' | 'uploading' | 'summary' | 'empty';

/**
 * Full-window drag-and-drop upload target + "Upload Logs" folder picker.
 * Files are uploaded one at a time so the UI can show per-file progress and a
 * per-file success/failure summary at the end.
 */
const DropOverlay = ({ onUploadComplete }: DropOverlayProps) => {
  const [phase, setPhase] = useState<Phase>('idle');
  const [uploadedCount, setUploadedCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [etaSeconds, setEtaSeconds] = useState<number | null>(null);
  const [results, setResults] = useState<UploadResult[]>([]);
  // dragenter/dragleave fire for every nested element the cursor crosses, so a
  // plain boolean would flicker — we count enters/leaves instead.
  const dragCounter = useRef(0);
  // Mutex: blocks a second upload batch from starting while one is running.
  const uploadingRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processFiles = useCallback(async (files: DroppedFile[]) => {
    // mutex - locking while upload
    if (uploadingRef.current) {
      console.warn('[upload] there exist an upload');
      return;
    }

    if (files.length === 0) {
      console.warn('[upload] not supported type (.json/.ndjson)');
      setPhase('empty');
      return;
    }

    uploadingRef.current = true;
    setPhase('uploading');
    setUploadedCount(0);
    setTotalCount(files.length);
    setEtaSeconds(null);
    setResults([]);

    console.log(`[upload] starting total ${files.length} file upload`);

    try {
      // Each dropped folder replaces the previous dataset: reset the DB first,
      // and abort the whole batch if the reset fails.
      let resetOk = false;
      try {
        const resetRes = await fetch(`${API_BASE_URL}/reset`, {
          method: 'POST',
        });
        resetOk = resetRes.ok;
      } catch (err) {
        console.error('[reset] network error', err);
      }
      if (!resetOk) {
        console.error('[upload] reset fail — upload cancelled ');
        setPhase('idle');
        return;
      }
      console.log('[reset] approved, clean start');

      const startedAt = Date.now();
      const batchResults: UploadResult[] = [];

      for (let i = 0; i < files.length; i++) {
        const { file, relativePath } = files[i];
        const formData = new FormData();
        formData.append('files', file);
        formData.append('relativePath', relativePath);

        try {
          const response = await fetch(`${API_BASE_URL}/upload`, {
            method: 'POST',
            body: formData,
          });
          const body = await response.json();

          if (!response.ok || !body.success) {
            console.error(`[upload] fail: ${relativePath}`, body.error);
            batchResults.push({
              relativePath,
              ok: false,
              error: body.error ?? 'unknown error',
            });
          } else {
            console.log(
              `[upload] OK: ${relativePath} — ${body.insertedCount}/${body.rawLineCount} row` +
                (body.skipped > 0 ? ` (${body.skipped} skipped)` : ''),
            );
            batchResults.push({
              relativePath,
              ok: true,
              insertedCount: body.insertedCount,
              skipped: body.skipped,
            });
          }
        } catch (networkErr) {
          console.error(`[upload] network error: ${relativePath}`, networkErr);
          batchResults.push({
            relativePath,
            ok: false,
            error: 'Network error',
          });
        }

        const done = i + 1;
        setUploadedCount(done);
        // Running ETA: average seconds per uploaded file × files remaining.
        const elapsed = (Date.now() - startedAt) / 1000;
        const avgPerFile = elapsed / done;
        setEtaSeconds(
          Math.max(0, Math.round(avgPerFile * (files.length - done))),
        );
      }

      setResults(batchResults);
      const failCount = batchResults.filter((r) => !r.ok).length;
      console.log(
        `[upload] completed: ${batchResults.length - failCount}/${batchResults.length} success`,
      );

      setPhase('summary');
    } finally {
      // opening mutex - unlock
      uploadingRef.current = false;
    }
  }, []);

  const handleDismissSummary = () => {
    setPhase('idle');
    onUploadComplete();
  };

  // Window-level drag listeners so the drop target is the whole app, not just
  // a small zone. Registered in an effect (and cleaned up) because they attach
  // to window, outside React's rendering.
  useEffect(() => {
    const onDragEnter = (e: DragEvent) => {
      e.preventDefault();
      dragCounter.current += 1;
      setPhase((p) =>
        p === 'uploading' || p === 'summary' || p === 'empty' ? p : 'dragging',
      );
    };
    const onDragOver = (e: DragEvent) => {
      e.preventDefault();
    };
    const onDragLeave = (e: DragEvent) => {
      e.preventDefault();
      dragCounter.current -= 1;
      if (dragCounter.current <= 0) {
        dragCounter.current = 0;
        setPhase((p) =>
          p === 'uploading' || p === 'summary' || p === 'empty' ? p : 'idle',
        );
      }
    };
    const onDrop = async (e: DragEvent) => {
      e.preventDefault();
      dragCounter.current = 0;
      if (!e.dataTransfer) {
        setPhase('idle');
        return;
      }
      const files = await extractFilesFromDataTransfer(e.dataTransfer);
      await processFiles(files);
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);

    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [processFiles]);

  const handlePickerChange = async (e: ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const files = extractFilesFromInput(e.target.files);
    e.target.value = '';
    await processFiles(files);
  };

  const failedResults = results.filter((r) => !r.ok);

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        // @ts-expect-error — webkitdirectory is not part of the standard HTML types but works in all browsers
        webkitdirectory=""
        multiple
        style={{ display: 'none' }}
        onChange={handlePickerChange}
      />
      <button className="lv-btn" onClick={() => fileInputRef.current?.click()}>
        Upload Logs
      </button>

      {(phase === 'dragging' || phase === 'uploading') && (
        <div className="lv-drop-overlay">
          {phase === 'dragging' ? (
            <div className="lv-drop-message">Drop to Upload</div>
          ) : (
            <div className="lv-drop-progress">
              <div className="lv-spinner" />
              <div className="lv-drop-progress-text">
                {uploadedCount}/{totalCount} files uploaded
              </div>
              {etaSeconds !== null && (
                <div className="lv-drop-progress-eta">
                  Estimated remaining time: {etaSeconds}s
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {phase === 'summary' && (
        <div className="lv-drop-overlay">
          <div className="lv-upload-summary">
            <div className="lv-upload-summary-title">
              {failedResults.length === 0
                ? `${results.length}/${results.length} file uploaded successfully`
                : `${results.length - failedResults.length}/${results.length} file successfull`}
            </div>
            {failedResults.length > 0 && (
              <ul className="lv-upload-summary-fail-list">
                {failedResults.map((r) => (
                  <li key={r.relativePath}>
                    <strong>{r.relativePath}</strong> — {r.error}
                  </li>
                ))}
              </ul>
            )}
            <button
              className="lv-btn lv-btn-primary"
              onClick={handleDismissSummary}
            >
              OK
            </button>
          </div>
        </div>
      )}
      {phase === 'empty' && (
        <div className="lv-drop-overlay">
          <div className="lv-upload-summary">
            <div className="lv-upload-summary-title">
              There are no logs that supported.
            </div>
            <div className="lv-error-fallback-detail">
              Only .json and .ndjson types accepted.
            </div>
            <button
              className="lv-btn lv-btn-primary"
              onClick={() => setPhase('idle')}
            >
              OK
            </button>
          </div>
        </div>
      )}
    </>
  );
};

export default DropOverlay;
