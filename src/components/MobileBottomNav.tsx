import { Copy, Eye, FolderOpen, Plus } from 'lucide-react';

interface MobileBottomNavProps {
  activeTab: 'new' | 'saved';
  savedCount: number;
  onNew: () => void;
  onSaved: () => void;
  onPreview: () => void;
  onCopyAll: () => void;
}

export function MobileBottomNav({
  activeTab,
  savedCount,
  onNew,
  onSaved,
  onPreview,
  onCopyAll,
}: MobileBottomNavProps) {
  return (
    <nav
      aria-label="মোবাইল নেভিগেশন"
      className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-border-hairline bg-canvas/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] no-print"
    >
      <div className="grid grid-cols-4 h-14 items-center">
        <button
          type="button"
          onClick={onNew}
          className={`flex flex-col items-center justify-center h-full min-h-[44px] gap-0.5 transition-colors cursor-pointer ${
            activeTab === 'new' ? 'text-forest font-semibold' : 'text-ink-muted'
          }`}
        >
          <Plus className="h-5 w-5" />
          <span className="text-[11px] leading-none">নতুন</span>
        </button>

        <button
          type="button"
          onClick={onPreview}
          className="flex flex-col items-center justify-center h-full min-h-[44px] gap-0.5 text-ink-muted active:text-forest transition-colors cursor-pointer"
        >
          <Eye className="h-5 w-5" />
          <span className="text-[11px] leading-none">প্রিভিউ</span>
        </button>

        <button
          type="button"
          onClick={onCopyAll}
          className="flex flex-col items-center justify-center h-full min-h-[44px] gap-0.5 text-ink-muted active:text-forest transition-colors cursor-pointer"
        >
          <Copy className="h-5 w-5" />
          <span className="text-[11px] leading-none">সব কপি</span>
        </button>

        <button
          type="button"
          onClick={onSaved}
          className={`flex flex-col items-center justify-center h-full min-h-[44px] gap-0.5 transition-colors cursor-pointer ${
            activeTab === 'saved' ? 'text-forest font-semibold' : 'text-ink-muted'
          }`}
        >
          <span className="relative inline-flex items-center justify-center">
            <FolderOpen className="h-5 w-5" />
            {savedCount > 0 && (
              <span className="absolute -top-1 -right-2.5 text-[10px] font-mono tabular-nums font-semibold text-forest">
                {savedCount}
              </span>
            )}
          </span>
          <span className="text-[11px] leading-none">সংরক্ষিত</span>
        </button>
      </div>
    </nav>
  );
}
