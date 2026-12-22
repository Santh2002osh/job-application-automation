import { FileCheck2, UploadCloud, X } from 'lucide-react';
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

interface ResumeUploadProps {
  file: File | null;
  error?: string;
  onFileSelect: (file: File | null, validationError?: string) => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function ResumeUpload({
  file,
  error,
  onFileSelect,
}: ResumeUploadProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const validateAndSelect = (candidate: File | undefined) => {
    if (!candidate) return;

    const isPdfMime = candidate.type === 'application/pdf';
    const isPdfExt = candidate.name.toLowerCase().endsWith('.pdf');

    if (!isPdfMime && !isPdfExt) {
      onFileSelect(null, 'Only PDF files (.pdf) are supported.');
      return;
    }

    if (candidate.size === 0) {
      onFileSelect(null, 'The selected PDF file is empty.');
      return;
    }

    if (candidate.size > MAX_FILE_SIZE_BYTES) {
      onFileSelect(null, 'Resume PDF must be 10 MB or smaller.');
      return;
    }

    onFileSelect(candidate, undefined);
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    validateAndSelect(event.target.files?.[0]);
    event.target.value = '';
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    validateAndSelect(event.dataTransfer.files?.[0]);
  };

  return (
    <div>
      <label className="block text-sm font-medium text-navy-950">
        Resume PDF <span className="text-rose-600">*</span>
      </label>

      {!file ? (
        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`mt-2 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition ${
            isDragging
              ? 'border-navy-600 bg-navy-50/70'
              : error
                ? 'border-rose-300 bg-rose-50/40 hover:border-rose-400'
                : 'border-slate-300 bg-slate-50/60 hover:border-navy-400 hover:bg-navy-50/30'
          }`}
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-navy-100 text-navy-700">
            <UploadCloud className="h-5 w-5" />
          </div>
          <p className="mt-3 text-sm font-medium text-navy-950">
            Click to upload or drag and drop your resume
          </p>
          <p className="mt-1 text-xs text-slate-500">
            PDF only, up to 10 MB
          </p>
        </div>
      ) : (
        <div className="mt-2 flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/60 px-4 py-3.5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <FileCheck2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-navy-950">
                {file.name}
              </p>
              <p className="text-xs text-slate-600">
                PDF Document &middot; {formatFileSize(file.size)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onFileSelect(null, undefined)}
            className="ml-3 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 transition hover:bg-white hover:text-rose-600"
            aria-label="Remove selected resume"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept=".pdf,application/pdf"
        onChange={handleChange}
        className="hidden"
      />

      {error && <p className="mt-1.5 text-xs font-medium text-rose-600">{error}</p>}
    </div>
  );
}
