import { Camera, ClipboardPaste, Eye, FileText, FileUp, Printer, X } from 'lucide-react';
import { useRef, useState, type DragEvent } from 'react';
import type { DocCategory, UploadedDoc } from '../types';

interface UploadZoneProps {
  category: DocCategory;
  title: string;
  subtitle: string;
  docs: UploadedDoc[];
  isActive: boolean;
  onActivate: () => void;
  onFilesAdded: (files: File[]) => void;
  onPasteClick: () => void;
  onRemoveDoc: (id: string) => void;
  onPreviewDoc: (doc: UploadedDoc) => void;
  onOpenA4Studio?: () => void;
}

export function UploadZone({
  category,
  title,
  subtitle,
  docs,
  isActive,
  onActivate,
  onFilesAdded,
  onPasteClick,
  onRemoveDoc,
  onPreviewDoc,
  onOpenA4Studio,
}: UploadZoneProps) {
  const imageCount = docs.filter((d) => d.mimeType.startsWith('image/')).length;
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    onActivate();
    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      onFilesAdded(files);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const formatSize = (bytes: number): string => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onActivate}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onActivate();
        }
      }}
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      aria-label={`${title} আপলোড জোন`}
      className={`flex flex-col rounded-2xl border border-dashed p-5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/25 ${
        isDragging
          ? 'border-forest bg-forest-soft/60'
          : isActive
            ? 'border-forest/70 bg-surface'
            : 'border-border-strong/70 bg-canvas/50 hover:border-forest/45 hover:bg-surface/80'
      }`}
    >
      <div className="mb-4">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-[15px] font-semibold text-ink">{title}</h3>
          {docs.length > 0 && (
            <span className="text-[12px] font-mono tabular-nums text-forest">
              {docs.length}টি ফাইল
            </span>
          )}
        </div>
        <p className="mt-0.5 text-[13px] text-ink-muted leading-snug">{subtitle}</p>
      </div>

      <input
        ref={inputRef}
        id={`file-input-${category}`}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,application/pdf"
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length > 0) {
            onActivate();
            onFilesAdded(files);
          }
          e.target.value = '';
        }}
      />

      <input
        ref={cameraRef}
        id={`camera-input-${category}`}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const files = Array.from(e.target.files ?? []);
          if (files.length > 0) {
            onActivate();
            onFilesAdded(files);
          }
          e.target.value = '';
        }}
      />

      <div className="flex flex-col sm:flex-row md:flex-col gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onActivate();
            inputRef.current?.click();
          }}
          className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-full border border-border-hairline bg-surface px-4 py-2.5 text-[14px] font-medium text-ink transition-colors hover:border-border-strong hover:bg-surface-muted cursor-pointer whitespace-nowrap"
        >
          <FileUp className="h-4 w-4 text-ink-muted shrink-0" />
          <span>ফাইল বাছুন</span>
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onActivate();
            cameraRef.current?.click();
          }}
          className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-full border border-forest/25 bg-forest-soft/70 px-4 py-2.5 text-[14px] font-medium text-forest transition-colors hover:bg-forest-soft cursor-pointer whitespace-nowrap md:hidden"
        >
          <Camera className="h-4 w-4 shrink-0" />
          <span>ক্যামেরা দিয়ে তুলুন</span>
        </button>
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onActivate();
          onPasteClick();
        }}
        className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg py-1.5 text-[13px] font-medium text-ink-muted transition-colors hover:bg-surface-muted hover:text-forest cursor-pointer whitespace-nowrap"
      >
        <ClipboardPaste className="h-3.5 w-3.5 shrink-0" />
        <span>কপি করা ছবি পেস্ট করুন</span>
      </button>

      <p className="mt-1 text-center text-[12px] text-ink-subtle">
        {isActive ? 'টেনে ছাড়ুন বা Ctrl+V দিয়ে পেস্ট করুন' : 'অথবা ফাইল টেনে এনে ছেড়ে দিন'}
      </p>

      {docs.length > 0 && (
        <div className="mt-4 pt-3 border-t border-border-hairline space-y-2">
          {docs.map((doc) => {
            const isPdf = doc.mimeType === 'application/pdf';
            return (
              <div
                key={doc.id}
                onClick={(e) => e.stopPropagation()}
                className="flex items-center gap-2.5 rounded-xl bg-surface-muted px-2.5 py-2"
              >
                {isPdf ? (
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface text-forest border border-border-hairline">
                    <FileText className="h-4 w-4" />
                  </div>
                ) : (
                  <img
                    src={doc.previewUrl}
                    alt={doc.name}
                    referrerPolicy="no-referrer"
                    className="h-9 w-9 shrink-0 rounded-lg object-cover border border-border-hairline bg-surface"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-ink">{doc.name}</p>
                  <p className="text-[11px] font-mono tabular-nums text-ink-muted">
                    {formatSize(doc.size)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onPreviewDoc(doc)}
                  aria-label={`${doc.name} দেখুন`}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-surface hover:text-forest transition-colors cursor-pointer"
                >
                  <Eye className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onRemoveDoc(doc.id)}
                  aria-label={`${doc.name} মুছুন`}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-muted hover:bg-surface hover:text-red-700 transition-colors cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
          {imageCount > 0 && onOpenA4Studio && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenA4Studio();
              }}
              className={`mt-2 flex w-full min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                imageCount >= 2
                  ? 'bg-forest text-white hover:bg-forest-hover'
                  : 'border border-forest/30 bg-forest-soft/70 text-forest hover:bg-forest-soft'
              }`}
            >
              <Printer className="h-3.5 w-3.5 shrink-0" />
              <span>
                {imageCount >= 2 ? 'A4 প্রিভিউ ও Enhance (২ পাশ)' : 'A4 প্রিভিউ ও Enhance'}
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
