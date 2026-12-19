import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineBanner() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-16 md:bottom-5 left-4 right-4 sm:right-auto z-40 flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-[12px] font-medium text-amber-950 shadow-sm no-print"
    >
      <WifiOff className="h-4 w-4 text-amber-700 shrink-0" />
      <span>অফলাইন মোড — সংরক্ষিত খসড়া দেখা যাবে, তবে এআই এক্সট্রাকশনের জন্য ইন্টারনেট প্রয়োজন।</span>
    </div>
  );
}
