import { Download, Share, Smartphone, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  // Already running as an installed standalone mobile app
  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        aria-label="মোবাইল অ্যাপ ইনস্টল করুন"
        className={`inline-flex items-center justify-center gap-1.5 rounded-full bg-forest text-white font-medium hover:bg-forest-hover transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          compact ? 'px-3 py-1.5 text-[12px] min-h-[36px]' : 'px-4 py-2 text-[13px]'
        }`}
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>অ্যাপ ইনস্টল</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="iPhone বা iPad-এ ইনস্টল করুন"
          className={`inline-flex items-center justify-center gap-1.5 rounded-full border border-border-hairline bg-surface text-ink font-medium hover:bg-surface-muted transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            compact ? 'px-3 py-1.5 text-[12px] min-h-[36px]' : 'px-3.5 py-2 text-[13px]'
          }`}
        >
          <Smartphone className="h-3.5 w-3.5 text-forest shrink-0" />
          <span>অ্যাপ ইনস্টল</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="আইফোনে অ্যাপ ইনস্টলের নিয়ম"
              className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-2xl border border-border-hairline bg-surface p-6"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-border-hairline sm:hidden" />
              <div className="flex items-start justify-between gap-3 mb-3">
                <h3 className="text-[17px] font-semibold text-ink">
                  iPhone / iPad-এ ইনস্টল করুন
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="বন্ধ করুন"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="space-y-3 text-[14px] text-ink-muted leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-[12px] text-forest font-semibold mt-0.5">
                    ১.
                  </span>
                  <span>
                    Safari ব্রাউজারের নিচে <strong className="text-ink inline-flex items-center gap-1">Share <Share className="h-3.5 w-3.5" /></strong> বাটনে ট্যাপ করুন।
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-[12px] text-forest font-semibold mt-0.5">
                    ২.
                  </span>
                  <span>
                    নিচে স্ক্রল করে <strong className="text-ink">Add to Home Screen</strong> নির্বাচন করুন।
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="font-mono text-[12px] text-forest font-semibold mt-0.5">
                    ৩.
                  </span>
                  <span>
                    উপরের ডান কোনায় <strong className="text-ink">Add</strong> চাপলেই অ্যাপটি হোম স্ক্রিনে চলে আসবে।
                  </span>
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full rounded-full bg-forest py-2.5 text-[14px] font-medium text-white hover:bg-forest-hover transition-colors cursor-pointer"
              >
                বুঝেছি
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
