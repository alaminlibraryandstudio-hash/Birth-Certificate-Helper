import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { copyToClipboard } from '../lib/formatters';

interface CopyFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  mono?: boolean;
  isManual?: boolean;
  disabled?: boolean;
  maxLength?: number;
  className?: string;
}

export function CopyField({
  id,
  label,
  value,
  onChange,
  placeholder,
  mono = false,
  isManual = false,
  disabled = false,
  maxLength,
  className = '',
}: CopyFieldProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!value.trim()) return;
    const ok = await copyToClipboard(value.trim());
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    }
  };

  return (
    <div className={className}>
      <label
        htmlFor={id}
        className="flex items-center gap-1.5 text-[13px] font-medium text-ink-muted mb-1.5"
      >
        <span>{label}</span>
        {isManual && (
          <span className="text-[12px] font-normal text-ink-subtle">
            · ম্যানুয়াল
          </span>
        )}
      </label>
      <div className="relative flex items-center">
        <input
          id={id}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          maxLength={maxLength}
          className={`w-full rounded-xl border border-border-hairline bg-surface px-3.5 py-2.5 pr-11 text-[15px] text-ink placeholder:text-ink-subtle transition-colors focus:border-forest focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/15 disabled:bg-surface-muted disabled:text-ink-muted ${
            mono ? 'font-mono text-[14px] tabular-nums tracking-tight' : ''
          }`}
        />
        <button
          type="button"
          onClick={() => void handleCopy()}
          disabled={!value.trim()}
          title={copied ? 'কপি হয়েছে' : 'কপি করুন'}
          aria-label={`${label} কপি করুন`}
          className={`absolute right-2 flex h-7 w-7 items-center justify-center rounded-lg transition-colors cursor-pointer disabled:cursor-default disabled:opacity-30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/30 ${
            copied
              ? 'bg-forest-soft text-forest'
              : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
          }`}
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
        </button>
      </div>
    </div>
  );
}
