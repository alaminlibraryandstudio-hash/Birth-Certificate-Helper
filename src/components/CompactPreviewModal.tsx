import { Check, Copy, Download, X } from 'lucide-react';
import { useState } from 'react';
import {
  buildAllTextSummary,
  copyToClipboard,
  downloadApplicationSheet,
  formatAddressBn,
  formatAddressEn,
} from '../lib/formatters';
import type { BirthApplicationFields } from '../types';

interface CompactPreviewModalProps {
  fields: BirthApplicationFields;
  onClose: () => void;
}

interface PreviewEntry {
  key: string;
  label: string;
  value: string;
  mono?: boolean;
}

export function CompactPreviewModal({ fields, onClose }: CompactPreviewModalProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  const addrBn = formatAddressBn(fields);
  const addrEn = formatAddressEn(fields);

  const copySingle = async (key: string, value: string) => {
    if (!value) return;
    const ok = await copyToClipboard(value);
    if (ok) {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1300);
    }
  };

  const handleCopyAll = async () => {
    const ok = await copyToClipboard(buildAllTextSummary(fields));
    if (ok) {
      setCopiedAll(true);
      window.setTimeout(() => setCopiedAll(false), 1500);
    }
  };

  const sections: Array<{ title: string; items: PreviewEntry[] }> = [
    {
      title: '০১ · আবেদনকারী',
      items: [
        { key: 'aBn', label: 'নাম (বাংলা)', value: fields.applicantNameBn },
        { key: 'aEn', label: 'নাম (ইংরেজি)', value: fields.applicantNameEn },
        { key: 'aDob', label: 'জন্ম তারিখ', value: fields.applicantDob, mono: true },
        { key: 'aOrder', label: 'কত তম সন্তান', value: fields.childOrder },
        { key: 'aGender', label: 'লিঙ্গ', value: fields.applicantGender },
        { key: 'aNid', label: 'এনআইডি', value: fields.applicantNid, mono: true },
      ],
    },
    {
      title: '০২ · পিতা',
      items: [
        { key: 'fBn', label: 'নাম (বাংলা)', value: fields.fatherNameBn },
        { key: 'fEn', label: 'নাম (ইংরেজি)', value: fields.fatherNameEn },
        { key: 'fDob', label: 'জন্ম তারিখ', value: fields.fatherDob, mono: true },
        { key: 'fNid', label: 'এনআইডি', value: fields.fatherNid, mono: true },
        { key: 'fBrn', label: 'জন্ম নিবন্ধন', value: fields.fatherBrn, mono: true },
      ],
    },
    {
      title: '০৩ · মাতা',
      items: [
        { key: 'mBn', label: 'নাম (বাংলা)', value: fields.motherNameBn },
        { key: 'mEn', label: 'নাম (ইংরেজি)', value: fields.motherNameEn },
        { key: 'mDob', label: 'জন্ম তারিখ', value: fields.motherDob, mono: true },
        { key: 'mNid', label: 'এনআইডি', value: fields.motherNid, mono: true },
        { key: 'mBrn', label: 'জন্ম নিবন্ধন', value: fields.motherBrn, mono: true },
      ],
    },
    {
      title: '০৪ · ঠিকানা',
      items: [
        { key: 'div', label: 'বিভাগ', value: [fields.divisionBn, fields.divisionEn].filter(Boolean).join(' / ') },
        { key: 'dist', label: 'জেলা', value: [fields.districtBn, fields.districtEn].filter(Boolean).join(' / ') },
        { key: 'up', label: 'থানা/উপজেলা', value: [fields.upazilaBn, fields.upazilaEn].filter(Boolean).join(' / ') },
        { key: 'ward', label: 'ওয়ার্ড নং', value: fields.wardNo, mono: true },
        { key: 'un', label: 'ইউনিয়ন/পৌরসভা', value: [fields.unionBn, fields.unionEn].filter(Boolean).join(' / ') },
        { key: 'po', label: 'পোস্ট অফিস', value: [fields.postOfficeBn, fields.postOfficeEn].filter(Boolean).join(' / ') },
        { key: 'pc', label: 'পোস্ট কোড', value: fields.postCode, mono: true },
        { key: 'vil', label: 'গ্রাম', value: [fields.villageBn, fields.villageEn].filter(Boolean).join(' / ') },
        { key: 'hr', label: 'বাড়ি/হোল্ডিং', value: [fields.houseRoadBn, fields.houseRoadEn].filter(Boolean).join(' / ') },
      ],
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="সব তথ্যের সংক্ষিপ্ত প্রিভিউ"
        className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-2xl border border-border-hairline bg-surface overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-border-hairline bg-canvas/60">
          <div className="min-w-0">
            <h3 className="text-[16px] font-semibold text-ink truncate">
              সংক্ষিপ্ত প্রিভিউ
            </h3>
            <p className="text-[12px] text-ink-muted truncate">
              {fields.applicantNameBn || fields.applicantNameEn || 'সব তথ্য এক নজরে দেখুন ও ক্লিক করে কপি করুন'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyAll()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-forest px-3 py-1.5 text-[12px] font-medium text-white hover:bg-forest-hover transition-colors cursor-pointer whitespace-nowrap"
            >
              {copiedAll ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedAll ? 'কপি হয়েছে' : 'সব কপি'}</span>
            </button>
            <button
              type="button"
              onClick={() => downloadApplicationSheet(fields)}
              title="ডাউনলোড করুন"
              aria-label="ডাউনলোড করুন"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-border-hairline bg-surface text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="বন্ধ করুন"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Compact Body */}
        <div className="overflow-y-auto p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sections.slice(0, 3).map((section) => (
              <div
                key={section.title}
                className={`rounded-xl border border-border-hairline overflow-hidden ${
                  section.title.startsWith('০১') ? 'md:col-span-2' : ''
                }`}
              >
                <div className="px-3.5 py-2 bg-surface-muted/70 border-b border-border-hairline text-[12px] font-semibold text-forest">
                  {section.title}
                </div>
                <div className="divide-y divide-border-hairline/80">
                  {section.items.map((item) => {
                    const isCopied = copiedKey === item.key;
                    return (
                      <div
                        key={item.key}
                        className="flex items-center justify-between gap-2 px-3.5 py-1.5 text-[13px] hover:bg-canvas/70"
                      >
                        <span className="text-ink-muted shrink-0 text-[12px]">
                          {item.label}
                        </span>
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span
                            className={`truncate text-right ${
                              item.mono ? 'font-mono text-[12px] tabular-nums' : 'font-medium'
                            } ${item.value ? 'text-ink' : 'text-ink-subtle font-normal'}`}
                          >
                            {item.value || '—'}
                          </span>
                          {item.value && (
                            <button
                              type="button"
                              onClick={() => void copySingle(item.key, item.value)}
                              aria-label={`${item.label} কপি করুন`}
                              title={isCopied ? 'কপি হয়েছে' : 'কপি করুন'}
                              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded transition-colors cursor-pointer ${
                                isCopied
                                  ? 'bg-forest text-white'
                                  : 'text-ink-subtle hover:bg-surface-muted hover:text-forest'
                              }`}
                            >
                              {isCopied ? (
                                <Check className="h-3 w-3" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Address compact grid */}
          <div className="rounded-xl border border-border-hairline overflow-hidden">
            <div className="px-3.5 py-2 bg-surface-muted/70 border-b border-border-hairline text-[12px] font-semibold text-forest">
              {sections[3].title}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 divide-y sm:divide-y-0 border-b border-border-hairline/70">
              {sections[3].items.map((item) => {
                const isCopied = copiedKey === item.key;
                return (
                  <div
                    key={item.key}
                    className="flex items-center justify-between gap-2 px-3.5 py-1.5 text-[12px] border-b border-border-hairline/60 hover:bg-canvas/70"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] text-ink-subtle">{item.label}</div>
                      <div
                        className={`truncate ${
                          item.mono ? 'font-mono tabular-nums' : 'font-medium'
                        } ${item.value ? 'text-ink' : 'text-ink-subtle font-normal'}`}
                      >
                        {item.value || '—'}
                      </div>
                    </div>
                    {item.value && (
                      <button
                        type="button"
                        onClick={() => void copySingle(item.key, item.value)}
                        aria-label={`${item.label} কপি করুন`}
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded transition-colors cursor-pointer ${
                          isCopied
                            ? 'bg-forest text-white'
                            : 'text-ink-subtle hover:bg-surface-muted hover:text-forest'
                        }`}
                      >
                        {isCopied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="px-3.5 py-2.5 bg-surface-muted/50 space-y-1.5 text-[12px]">
              <div className="flex items-center justify-between gap-2">
                <p className="text-ink leading-snug">
                  <strong className="text-ink-muted font-medium">বাংলা:</strong>{' '}
                  {addrBn || '—'}
                </p>
                {addrBn && (
                  <button
                    type="button"
                    onClick={() => void copySingle('fullBn', addrBn)}
                    className="inline-flex shrink-0 items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-forest hover:bg-forest-soft cursor-pointer"
                  >
                    {copiedKey === 'fullBn' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>কপি</span>
                  </button>
                )}
              </div>
              {addrEn && (
                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-border-hairline/70">
                  <p className="text-ink leading-snug">
                    <strong className="text-ink-muted font-medium">English:</strong>{' '}
                    {addrEn}
                  </p>
                  <button
                    type="button"
                    onClick={() => void copySingle('fullEn', addrEn)}
                    className="inline-flex shrink-0 items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-forest hover:bg-forest-soft cursor-pointer"
                  >
                    {copiedKey === 'fullEn' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                    <span>কপি</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {fields.notes.trim() && (
            <div className="rounded-xl border border-border-hairline px-3.5 py-2.5 text-[12px] text-ink-muted">
              <strong className="font-semibold text-ink">নোট:</strong> {fields.notes}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
