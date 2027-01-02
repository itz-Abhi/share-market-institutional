import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  FileText,
  Trash2,
  UploadCloud
} from 'lucide-react';

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB

const formatFileSize = (bytes) => {
  if (!bytes && bytes !== 0) return '0 KB';
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
};

/**
 * Drag-and-Drop KYC Document Upload Card with File Size & MIME validation + Document Preview action
 */
export const DocumentUploadCard = ({
  id,
  label,
  helper,
  allowPdf = true,
  value,
  onChange,
  onPreview,
  verification
}) => {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [fileError, setFileError] = useState('');

  const acceptedTypes = allowPdf
    ? ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf']
    : ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

  const acceptAttr = allowPdf ? '.jpg,.jpeg,.png,.webp,.pdf' : '.jpg,.jpeg,.png,.webp';

  const processFile = (file) => {
    setFileError('');
    if (!file) return;

    if (!acceptedTypes.includes(file.type.toLowerCase())) {
      setFileError(allowPdf ? 'Allowed formats: JPG, PNG, WEBP, PDF only.' : 'Allowed formats: JPG, PNG, WEBP image only.');
      return;
    }

    if (file.size > MAX_BYTES) {
      setFileError(`File too large (${formatFileSize(file.size)}). Max allowed size is 2 MB.`);
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result;
      const mimeType = file.type.toLowerCase();

      if (mimeType === 'application/pdf') {
        try {
          const headBytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
          const header = new TextDecoder('ascii').decode(headBytes);
          if (!/^%PDF-[12]\.\d/.test(header)) {
            setFileError('Invalid or corrupted PDF file. Please upload a genuine PDF document.');
            return;
          }
        } catch {
          setFileError('Unable to verify selected PDF file. Please try another copy.');
          return;
        }
      } else {
        const isValidImage = await new Promise((resolve) => {
          const img = new Image();
          img.onload = () => resolve(img.naturalWidth > 0 && img.naturalHeight > 0);
          img.onerror = () => resolve(false);
          img.src = dataUrl;
        });
        if (!isValidImage) {
          setFileError('Invalid or corrupted image file. Please select a genuine JPG, PNG, or WEBP image.');
          return;
        }
      }

      onChange({
        fileName: file.name,
        mimeType,
        sizeBytes: file.size,
        dataUrl,
        signatureMode: 'upload'
      });
    };
    reader.onerror = () => {
      setFileError('Unable to read selected file. Please try another copy.');
    };
    reader.readAsDataURL(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) processFile(file);
  };

  const isPdf = value?.mimeType === 'application/pdf';

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-2.5 transition-all hover:border-slate-300 flex flex-col justify-between gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-bold text-slate-900 truncate">
          {label} <span className="text-rose-500">*</span>
        </p>
        {value?.dataUrl ? (
          verification?.status === 'verifying' ? (
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-finblue-50 border border-finblue-200 text-finblue-700 text-[10px] font-bold shrink-0">
              Checking...
            </span>
          ) : verification?.status === 'mismatch' ? (
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-bold shrink-0">
              <AlertCircle className="w-2.5 h-2.5" />
              Mismatch
            </span>
          ) : verification?.status === 'matched' ? (
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold shrink-0">
              <CheckCircle2 className="w-2.5 h-2.5" />
              Matched
            </span>
          ) : (
            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold shrink-0">
              <CheckCircle2 className="w-2.5 h-2.5" />
              Ready
            </span>
          )
        ) : (
          <span className="text-[10px] text-slate-400 shrink-0">
            {allowPdf ? 'IMG/PDF' : 'IMG'} · ≤2MB
          </span>
        )}
      </div>

      {!value?.dataUrl ? (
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
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`rounded-lg border border-dashed px-2.5 py-2.5 text-center cursor-pointer transition-all ${
            dragging
              ? 'border-finblue-500 bg-finblue-50/70'
              : 'border-slate-200 bg-slate-50/70 hover:border-finblue-400 hover:bg-finblue-50/30'
          }`}
        >
          <div className="flex items-center justify-center gap-1.5 text-[11px] font-semibold text-slate-700">
            <UploadCloud className={`w-4 h-4 shrink-0 ${dragging ? 'text-finblue-600' : 'text-slate-400'}`} />
            <span className="truncate">
              Drop {helper ? '' : 'file '}or <span className="text-finblue-600 underline">Browse</span>
            </span>
          </div>
          {helper && <p className="text-[10px] text-slate-400 truncate mt-0.5">{helper}</p>}
        </div>
      ) : (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/40 px-2 py-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {isPdf ? (
              <div className="w-8 h-8 rounded-md bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                <FileText className="w-4 h-4 text-rose-600" />
              </div>
            ) : (
              <img
                src={value.dataUrl}
                alt={label}
                className="w-8 h-8 rounded-md object-cover border border-slate-200 bg-white shrink-0"
              />
            )}
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-slate-900 truncate">{value.fileName}</p>
              <p className="text-[10px] text-slate-500">{formatFileSize(value.sizeBytes)}</p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => onPreview?.({ label, ...value })}
              className="p-1 rounded-md bg-white border border-slate-200 text-slate-600 hover:text-finblue-600 transition-colors"
              title="Preview Document"
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setFileError('');
                onChange(null);
              }}
              className="p-1 rounded-md bg-white border border-slate-200 text-slate-500 hover:text-rose-600 transition-colors"
              title="Remove File"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {fileError && (
        <p className="text-[11px] font-medium text-rose-600 flex items-center gap-1">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{fileError}</span>
        </p>
      )}

      {!fileError && value?.dataUrl && verification?.status === 'mismatch' && verification?.message && (
        <p className="text-[11px] font-medium text-rose-600 flex items-start gap-1">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{verification.message}</span>
        </p>
      )}

      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={acceptAttr}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) processFile(f);
          e.target.value = '';
        }}
      />
    </div>
  );
};
