import {
  Check,
  Copy,
  Download,
  FileEdit,
  FolderOpen,
  LogIn,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  buildAllTextSummary,
  copyToClipboard,
  downloadApplicationSheet,
  formatAddressBn,
  formatAddressEn,
  formatBengaliDate,
} from '../lib/formatters';
import type { ApplicationStatus, BirthApplicationRecord } from '../types';

interface SavedApplicationsProps {
  isAuthenticated: boolean;
  isLoading: boolean;
  records: BirthApplicationRecord[];
  onSignIn: () => void;
  onNewApplication: () => void;
  onEdit: (record: BirthApplicationRecord) => void;
  onToggleStatus: (record: BirthApplicationRecord, nextStatus: ApplicationStatus) => void;
  onDelete: (id: string) => void;
}

export function SavedApplications({
  isAuthenticated,
  isLoading,
  records,
  onSignIn,
  onNewApplication,
  onEdit,
  onToggleStatus,
  onDelete,
}: SavedApplicationsProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<'all' | ApplicationStatus>('all');
  const [copySheetRecord, setCopySheetRecord] = useState<BirthApplicationRecord | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((rec) => {
      if (filter !== 'all' && rec.status !== filter) return false;
      if (!q) return true;
      const haystack = [
        rec.applicantNameBn,
        rec.applicantNameEn,
        rec.fatherNameBn,
        rec.fatherNameEn,
        rec.motherNameBn,
        rec.motherNameEn,
        rec.applicantDob,
        rec.applicantNid,
        rec.fatherNid,
        rec.motherNid,
        rec.villageBn,
        rec.districtBn,
        rec.postCode,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [records, searchQuery, filter]);

  const handleCopyAll = async (rec: BirthApplicationRecord) => {
    const ok = await copyToClipboard(buildAllTextSummary(rec));
    if (ok) {
      setCopiedId(rec.id);
      window.setTimeout(() => setCopiedId(null), 1500);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="rounded-2xl border border-border-hairline bg-surface p-10 md:p-14 text-center max-w-xl mx-auto mt-8">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-surface-muted text-forest">
          <FolderOpen className="h-6 w-6" />
        </div>
        <h2 className="text-[22px] font-semibold text-ink mb-2">সংরক্ষিত আবেদন দেখতে সাইন ইন করুন</h2>
        <p className="text-[14px] text-ink-muted leading-relaxed mb-6">
          আপনার সংরক্ষিত জন্ম নিবন্ধন আবেদনগুলো ব্যক্তিগতভাবে সুরক্ষিত থাকে। Google অ্যাকাউন্ট দিয়ে সাইন ইন করলে যেকোনো ডিভাইস থেকে সব আবেদন দেখতে ও কপি করতে পারবেন।
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex items-center gap-2 rounded-full bg-forest px-6 py-2.5 text-[14px] font-medium text-white hover:bg-forest-hover transition-colors cursor-pointer"
          >
            <LogIn className="h-4 w-4" />
            <span>Google দিয়ে সাইন ইন</span>
          </button>
          <button
            type="button"
            onClick={onNewApplication}
            className="inline-flex items-center gap-2 rounded-full border border-border-hairline bg-surface px-5 py-2.5 text-[14px] font-medium text-ink hover:bg-surface-muted transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>নতুন খসড়া শুরু করুন</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[12px] text-ink-muted mb-1">সংরক্ষিত আবেদন</p>
          <h1 className="text-[28px] md:text-[32px] font-semibold tracking-tight text-ink leading-tight">
            সকল আবেদনের তালিকা
          </h1>
          <p className="mt-1 text-[14px] text-ink-muted">
            মোট <span className="font-mono tabular-nums text-ink">{records.length}</span>টি আবেদন · এক ক্লিকে প্রতিটি তথ্য কপি করে অনলাইন পোর্টালে পেস্ট করুন।
          </p>
        </div>
        <button
          type="button"
          onClick={onNewApplication}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-forest px-5 py-2.5 text-[14px] font-medium text-white hover:bg-forest-hover transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>নতুন আবেদন</span>
        </button>
      </div>

      {/* Search & segmented filter */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-subtle" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="নাম, এনআইডি, জন্ম তারিখ বা গ্রাম দিয়ে খুঁজুন..."
            aria-label="আবেদন খুঁজুন"
            className="w-full rounded-xl border border-border-hairline bg-surface pl-10 pr-4 py-2.5 text-[14px] text-ink placeholder:text-ink-subtle focus:border-forest focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/15"
          />
        </div>

        <div className="inline-flex items-center gap-1 rounded-xl bg-surface-muted p-1 self-start">
          {(
            [
              { key: 'all', label: 'সবগুলো' },
              { key: 'draft', label: 'খসড়া' },
              { key: 'submitted', label: 'সম্পন্ন' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key)}
              className={`rounded-lg px-3.5 py-1.5 text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                filter === tab.key
                  ? 'bg-surface text-ink border border-border-hairline'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Loading skeletons */}
      {isLoading && (
        <div className="rounded-2xl border border-border-hairline bg-surface divide-y divide-border-hairline">
          {[1, 2, 3].map((i) => (
            <div key={i} className="p-5 flex items-center justify-between gap-4 animate-pulse">
              <div className="space-y-2 flex-1">
                <div className="h-4 w-48 rounded bg-surface-muted" />
                <div className="h-3 w-72 rounded bg-surface-muted" />
              </div>
              <div className="h-8 w-28 rounded-full bg-surface-muted" />
            </div>
          ))}
        </div>
      )}

      {/* Empty state */}
      {!isLoading && filtered.length === 0 && (
        <div className="rounded-2xl border border-border-hairline bg-surface p-10 text-center">
          <p className="text-[16px] font-medium text-ink mb-1">
            {records.length === 0
              ? 'এখনও কোনো আবেদন সংরক্ষিত হয়নি'
              : 'খুঁজে কোনো আবেদন পাওয়া যায়নি'}
          </p>
          <p className="text-[14px] text-ink-muted mb-5">
            {records.length === 0
              ? 'ডকুমেন্ট আপলোড করে এআই দিয়ে তথ্য বের করে সংরক্ষণ করুন।'
              : 'অন্য নাম বা ফিল্টার দিয়ে আবার চেষ্টা করুন।'}
          </p>
          {records.length === 0 && (
            <button
              type="button"
              onClick={onNewApplication}
              className="inline-flex items-center gap-2 rounded-full bg-forest px-5 py-2.5 text-[14px] font-medium text-white hover:bg-forest-hover transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>প্রথম আবেদন তৈরি করুন</span>
            </button>
          )}
        </div>
      )}

      {/* Populated table/list */}
      {!isLoading && filtered.length > 0 && (
        <div className="rounded-2xl border border-border-hairline bg-surface overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="border-b border-border-hairline bg-surface-muted/60 text-[12px] font-medium text-ink-muted">
                <th className="px-5 py-3.5">আবেদনকারী</th>
                <th className="px-4 py-3.5">পিতা ও মাতা</th>
                <th className="px-4 py-3.5">জন্ম তারিখ</th>
                <th className="px-4 py-3.5">অবস্থা</th>
                <th className="px-4 py-3.5">আপডেট</th>
                <th className="px-5 py-3.5 text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline text-[14px]">
              {filtered.map((rec) => {
                const isConfirming = confirmDeleteId === rec.id;
                return (
                  <tr
                    key={rec.id}
                    className="hover:bg-canvas/70 transition-colors"
                  >
                    <td className="px-5 py-4 align-top">
                      <div className="font-semibold text-ink">
                        {rec.applicantNameBn || rec.applicantNameEn || 'নামহীন আবেদন'}
                      </div>
                      {rec.applicantNameBn && rec.applicantNameEn && (
                        <div className="text-[12px] text-ink-muted mt-0.5">
                          {rec.applicantNameEn}
                        </div>
                      )}
                      {rec.villageBn && (
                        <div className="text-[12px] text-ink-subtle mt-0.5">
                          {rec.villageBn}
                          {rec.districtBn ? `, ${rec.districtBn}` : ''}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-4 align-top text-[13px] text-ink-muted">
                      <div>পিতা: {rec.fatherNameBn || rec.fatherNameEn || '—'}</div>
                      <div className="mt-0.5">মাতা: {rec.motherNameBn || rec.motherNameEn || '—'}</div>
                    </td>
                    <td className="px-4 py-4 align-top font-mono text-[13px] tabular-nums text-ink whitespace-nowrap">
                      {rec.applicantDob || '—'}
                    </td>
                    <td className="px-4 py-4 align-top">
                      <button
                        type="button"
                        onClick={() =>
                          onToggleStatus(
                            rec,
                            rec.status === 'draft' ? 'submitted' : 'draft',
                          )
                        }
                        title="অবস্থা পরিবর্তন করতে ক্লিক করুন"
                        className={`text-[13px] font-medium hover:underline cursor-pointer whitespace-nowrap ${
                          rec.status === 'submitted' ? 'text-forest' : 'text-ink-muted'
                        }`}
                      >
                        {rec.status === 'submitted' ? 'সম্পন্ন' : 'খসড়া'}
                      </button>
                    </td>
                    <td className="px-4 py-4 align-top text-[12px] tabular-nums text-ink-subtle whitespace-nowrap">
                      {formatBengaliDate(rec.updatedAtMs)}
                    </td>
                    <td className="px-5 py-4 align-top">
                      {isConfirming ? (
                        <div className="flex items-center justify-end gap-2">
                          <span className="text-[12px] text-red-700">মুছে ফেলবেন?</span>
                          <button
                            type="button"
                            onClick={() => {
                              onDelete(rec.id);
                              setConfirmDeleteId(null);
                            }}
                            className="rounded-lg bg-red-700 px-2.5 py-1 text-[12px] font-medium text-white hover:bg-red-800 cursor-pointer"
                          >
                            হ্যাঁ
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg border border-border-hairline bg-surface px-2.5 py-1 text-[12px] font-medium text-ink hover:bg-surface-muted cursor-pointer"
                          >
                            না
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setCopySheetRecord(rec)}
                            className="inline-flex items-center gap-1 rounded-lg border border-border-hairline bg-surface px-2.5 py-1.5 text-[12px] font-medium text-ink hover:bg-forest-soft hover:text-forest hover:border-forest/30 transition-colors cursor-pointer whitespace-nowrap"
                          >
                            <Copy className="h-3.5 w-3.5" />
                            <span>কপি প্যানেল</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleCopyAll(rec)}
                            title="সব তথ্য কপি করুন"
                            aria-label="সব তথ্য কপি করুন"
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-forest transition-colors cursor-pointer"
                          >
                            {copiedId === rec.id ? (
                              <Check className="h-4 w-4 text-forest" />
                            ) : (
                              <Copy className="h-4 w-4" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onEdit(rec)}
                            title="ফর্মে খুলুন"
                            aria-label="ফর্মে খুলুন"
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink transition-colors cursor-pointer"
                          >
                            <FileEdit className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadApplicationSheet(rec)}
                            title="ডাউনলোড করুন"
                            aria-label="ডাউনলোড করুন"
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink transition-colors cursor-pointer"
                          >
                            <Download className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(rec.id)}
                            title="মুছে ফেলুন"
                            aria-label="মুছে ফেলুন"
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Quick Copy Sheet Drawer/Modal */}
      {copySheetRecord && (
        <QuickCopyModal
          record={copySheetRecord}
          onClose={() => setCopySheetRecord(null)}
          onEdit={() => {
            onEdit(copySheetRecord);
            setCopySheetRecord(null);
          }}
        />
      )}
    </div>
  );
}

function QuickCopyModal({
  record,
  onClose,
  onEdit,
}: {
  record: BirthApplicationRecord;
  onClose: () => void;
  onEdit: () => void;
}) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyItem = async (key: string, value: string) => {
    if (!value) return;
    const ok = await copyToClipboard(value);
    if (ok) {
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1300);
    }
  };

  const rows: Array<{ section: string; items: Array<{ key: string; label: string; value: string; mono?: boolean }> }> = [
    {
      section: '01 · আবেদনকারী',
      items: [
        { key: 'aBn', label: 'নাম (বাংলা)', value: record.applicantNameBn },
        { key: 'aEn', label: 'নাম (ইংরেজি)', value: record.applicantNameEn },
        { key: 'aDob', label: 'জন্ম তারিখ', value: record.applicantDob, mono: true },
        { key: 'aOrder', label: 'কত তম সন্তান', value: record.childOrder },
        { key: 'aGender', label: 'লিঙ্গ', value: record.applicantGender },
        { key: 'aNid', label: 'এনআইডি নম্বর', value: record.applicantNid, mono: true },
      ],
    },
    {
      section: '02 · পিতা',
      items: [
        { key: 'fBn', label: 'নাম (বাংলা)', value: record.fatherNameBn },
        { key: 'fEn', label: 'নাম (ইংরেজি)', value: record.fatherNameEn },
        { key: 'fDob', label: 'জন্ম তারিখ', value: record.fatherDob, mono: true },
        { key: 'fNid', label: 'এনআইডি নম্বর', value: record.fatherNid, mono: true },
        { key: 'fBrn', label: 'জন্ম নিবন্ধন নম্বর', value: record.fatherBrn, mono: true },
      ],
    },
    {
      section: '03 · মাতা',
      items: [
        { key: 'mBn', label: 'নাম (বাংলা)', value: record.motherNameBn },
        { key: 'mEn', label: 'নাম (ইংরেজি)', value: record.motherNameEn },
        { key: 'mDob', label: 'জন্ম তারিখ', value: record.motherDob, mono: true },
        { key: 'mNid', label: 'এনআইডি নম্বর', value: record.motherNid, mono: true },
        { key: 'mBrn', label: 'জন্ম নিবন্ধন নম্বর', value: record.motherBrn, mono: true },
      ],
    },
    {
      section: '04 · ঠিকানা',
      items: [
        { key: 'divBn', label: 'বিভাগ (বাংলা)', value: record.divisionBn },
        { key: 'divEn', label: 'বিভাগ (ইংরেজি)', value: record.divisionEn },
        { key: 'distBn', label: 'জেলা (বাংলা)', value: record.districtBn },
        { key: 'distEn', label: 'জেলা (ইংরেজি)', value: record.districtEn },
        { key: 'upBn', label: 'থানা/উপজেলা (বাংলা)', value: record.upazilaBn },
        { key: 'upEn', label: 'থানা/উপজেলা (ইংরেজি)', value: record.upazilaEn },
        { key: 'ward', label: 'ওয়ার্ড নং', value: record.wardNo, mono: true },
        { key: 'unBn', label: 'ইউনিয়ন/পৌরসভা (বাংলা)', value: record.unionBn },
        { key: 'unEn', label: 'ইউনিয়ন/পৌরসভা (ইংরেজি)', value: record.unionEn },
        { key: 'poBn', label: 'পোস্ট অফিস (বাংলা)', value: record.postOfficeBn },
        { key: 'poEn', label: 'পোস্ট অফিস (ইংরেজি)', value: record.postOfficeEn },
        { key: 'pc', label: 'পোস্ট কোড', value: record.postCode, mono: true },
        { key: 'vBn', label: 'গ্রাম (বাংলা)', value: record.villageBn },
        { key: 'vEn', label: 'গ্রাম (ইংরেজি)', value: record.villageEn },
        { key: 'hrBn', label: 'বাড়ি/হোল্ডিং/রাস্তা (বাংলা)', value: record.houseRoadBn },
        { key: 'hrEn', label: 'বাড়ি/হোল্ডিং/রাস্তা (ইংরেজি)', value: record.houseRoadEn },
        { key: 'fullBn', label: 'পূর্ণ ঠিকানা (বাংলা)', value: formatAddressBn(record) },
        { key: 'fullEn', label: 'পূর্ণ ঠিকানা (ইংরেজি)', value: formatAddressEn(record) },
      ],
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl border border-border-hairline bg-surface overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-border-hairline">
          <div className="min-w-0">
            <h3 className="text-[18px] font-semibold text-ink truncate">
              {record.applicantNameBn || record.applicantNameEn || 'কপি প্যানেল'}
            </h3>
            <p className="text-[12px] text-ink-muted">
              যেকোনো ঘরে ক্লিক করে সরাসরি কপি করুন
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onEdit}
              className="rounded-lg border border-border-hairline px-3 py-1.5 text-[13px] font-medium text-ink hover:bg-surface-muted transition-colors cursor-pointer"
            >
              ফর্মে খুলুন
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="বন্ধ করুন"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="overflow-y-auto p-6 space-y-6">
          {rows.map((group) => (
            <div key={group.section}>
              <h4 className="text-[12px] font-semibold text-forest mb-2.5">
                {group.section}
              </h4>
              <div className="divide-y divide-border-hairline rounded-xl border border-border-hairline overflow-hidden">
                {group.items.map((item) => {
                  const isCopied = copiedKey === item.key;
                  return (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 bg-surface hover:bg-canvas/80"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] text-ink-muted">{item.label}</div>
                        <div
                          className={`text-[14px] text-ink break-words ${
                            item.mono ? 'font-mono tabular-nums' : 'font-medium'
                          }`}
                        >
                          {item.value || <span className="text-ink-subtle font-normal">—</span>}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!item.value}
                        onClick={() => void copyItem(item.key, item.value)}
                        className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-default ${
                          isCopied
                            ? 'bg-forest text-white'
                            : 'bg-surface-muted text-ink hover:bg-forest-soft hover:text-forest'
                        }`}
                      >
                        {isCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{isCopied ? 'কপি' : 'কপি'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
