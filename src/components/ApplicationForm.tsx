import { Check, Copy, Download, Eye, Save } from 'lucide-react';
import { useState } from 'react';
import {
  copyToClipboard,
  formatAddressBn,
  formatAddressEn,
} from '../lib/formatters';
import {
  FIELD_MAX_LENGTHS,
  type ApplicantGender,
  type ApplicationStatus,
  type BirthApplicationFields,
} from '../types';
import { CopyField } from './CopyField';

interface ApplicationFormProps {
  fields: BirthApplicationFields;
  onChange: <K extends keyof BirthApplicationFields>(
    key: K,
    value: BirthApplicationFields[K],
  ) => void;
  editingId: string | null;
  editingStatus: ApplicationStatus;
  isSaving: boolean;
  onCopyAll: () => void;
  onPreview: () => void;
  onDownload: () => void;
  onSave: () => void;
  onMarkSubmitted?: () => void;
  allCopied: boolean;
}

export function ApplicationForm({
  fields,
  onChange,
  editingId,
  editingStatus,
  isSaving,
  onCopyAll,
  onPreview,
  onDownload,
  onSave,
  onMarkSubmitted,
  allCopied,
}: ApplicationFormProps) {
  const [copiedAddrBn, setCopiedAddrBn] = useState(false);
  const [copiedAddrEn, setCopiedAddrEn] = useState(false);

  const addrBn = formatAddressBn(fields);
  const addrEn = formatAddressEn(fields);
  const isReadOnly = Boolean(editingId && editingStatus === 'submitted');

  const copyAddr = async (kind: 'bn' | 'en') => {
    const text = kind === 'bn' ? addrBn : addrEn;
    if (!text) return;
    const ok = await copyToClipboard(text);
    if (!ok) return;
    if (kind === 'bn') {
      setCopiedAddrBn(true);
      window.setTimeout(() => setCopiedAddrBn(false), 1400);
    } else {
      setCopiedAddrEn(true);
      window.setTimeout(() => setCopiedAddrEn(false), 1400);
    }
  };

  return (
    <div className="space-y-6">
      {isReadOnly && (
        <div className="rounded-xl border border-border-hairline bg-surface-muted px-4 py-3 text-[13px] text-ink-muted flex flex-wrap items-center justify-between gap-3">
          <span>
            এই আবেদনটি <strong>সম্পন্ন</strong> হিসেবে চিহ্নিত আছে। তথ্য পরিবর্তন করতে হলে সংরক্ষিত আবেদন তালিকা থেকে খসড়ায় ফিরিয়ে আনুন।
          </span>
        </div>
      )}

      {/* Main structured form sheet — single-level elevation with hairline section dividers */}
      <div className="rounded-2xl border border-border-hairline bg-surface overflow-hidden">
        {/* 01. Applicant Info */}
        <section className="p-6 md:p-8 border-b border-border-hairline">
          <div className="flex items-baseline gap-3 mb-6">
            <span className="font-mono text-[13px] tabular-nums text-ink-subtle">01</span>
            <h2 className="text-[19px] font-semibold text-ink">আবেদনকারীর তথ্য</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
            <CopyField
              id="applicantNameBn"
              label="নাম (বাংলা)"
              value={fields.applicantNameBn}
              onChange={(v) => onChange('applicantNameBn', v)}
              placeholder="যেমন: মো: আরিফুল ইসলাম"
              disabled={isReadOnly}
              maxLength={FIELD_MAX_LENGTHS.applicantNameBn}
            />
            <CopyField
              id="applicantNameEn"
              label="নাম (ইংরেজি)"
              value={fields.applicantNameEn}
              onChange={(v) => onChange('applicantNameEn', v)}
              placeholder="e.g. MD ARIFUL ISLAM"
              disabled={isReadOnly}
              maxLength={FIELD_MAX_LENGTHS.applicantNameEn}
            />
            <CopyField
              id="childOrder"
              label="কত তম সন্তান"
              isManual
              value={fields.childOrder}
              onChange={(v) => onChange('childOrder', v)}
              placeholder="যেমন: ২য়"
              disabled={isReadOnly}
              maxLength={FIELD_MAX_LENGTHS.childOrder}
            />
            <CopyField
              id="applicantDob"
              label="জন্ম তারিখ (দিন/মাস/বছর)"
              isManual
              mono
              value={fields.applicantDob}
              onChange={(v) => onChange('applicantDob', v)}
              placeholder="12/11/2008"
              disabled={isReadOnly}
              maxLength={FIELD_MAX_LENGTHS.applicantDob}
            />
            <CopyField
              id="applicantNid"
              label="এনআইডি নম্বর"
              mono
              value={fields.applicantNid}
              onChange={(v) => onChange('applicantNid', v)}
              placeholder="১০/১৩/১৭ ডিজিট"
              disabled={isReadOnly}
              maxLength={FIELD_MAX_LENGTHS.applicantNid}
            />
            <div>
              <label
                htmlFor="applicantGender"
                className="flex items-center gap-1.5 text-[13px] font-medium text-ink-muted mb-1.5"
              >
                <span>লিঙ্গ</span>
                <span className="text-[12px] font-normal text-ink-subtle">· ঐচ্ছিক</span>
              </label>
              <select
                id="applicantGender"
                value={fields.applicantGender}
                disabled={isReadOnly}
                onChange={(e) =>
                  onChange('applicantGender', e.target.value as ApplicantGender)
                }
                className="w-full rounded-xl border border-border-hairline bg-surface px-3.5 py-2.5 text-[15px] text-ink transition-colors focus:border-forest focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/15 disabled:bg-surface-muted disabled:text-ink-muted"
              >
                <option value="">বাছাই করুন</option>
                <option value="পুরুষ">পুরুষ (Male)</option>
                <option value="মহিলা">মহিলা (Female)</option>
                <option value="অন্যান্য">অন্যান্য (Other)</option>
              </select>
            </div>
          </div>
        </section>

        {/* 02. Father Info */}
        <section className="p-6 md:p-8 border-b border-border-hairline">
          <div className="flex items-baseline gap-3 mb-6">
            <span className="font-mono text-[13px] tabular-nums text-ink-subtle">02</span>
            <h2 className="text-[19px] font-semibold text-ink">পিতার তথ্য</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
            <CopyField
              id="fatherNameBn"
              label="নাম (বাংলা)"
              value={fields.fatherNameBn}
              onChange={(v) => onChange('fatherNameBn', v)}
              placeholder="পিতার নাম বাংলায়"
              disabled={isReadOnly}
              maxLength={FIELD_MAX_LENGTHS.fatherNameBn}
            />
            <CopyField
              id="fatherNameEn"
              label="নাম (ইংরেজি)"
              value={fields.fatherNameEn}
              onChange={(v) => onChange('fatherNameEn', v)}
              placeholder="Father's name in English"
              disabled={isReadOnly}
              maxLength={FIELD_MAX_LENGTHS.fatherNameEn}
            />
            <CopyField
              id="fatherDob"
              label="জন্ম তারিখ (দিন/মাস/বছর)"
              mono
              value={fields.fatherDob}
              onChange={(v) => onChange('fatherDob', v)}
              placeholder="10/03/1975"
              disabled={isReadOnly}
              maxLength={FIELD_MAX_LENGTHS.fatherDob}
            />
            <CopyField
              id="fatherNid"
              label="এনআইডি নম্বর"
              mono
              value={fields.fatherNid}
              onChange={(v) => onChange('fatherNid', v)}
              placeholder="১০/১৩/১৭ ডিজিট"
              disabled={isReadOnly}
              maxLength={FIELD_MAX_LENGTHS.fatherNid}
            />
            <CopyField
              id="fatherBrn"
              label="জন্ম নিবন্ধন নম্বর"
              mono
              value={fields.fatherBrn}
              onChange={(v) => onChange('fatherBrn', v)}
              placeholder="১৭ ডিজিটের জন্ম নিবন্ধন নম্বর"
              disabled={isReadOnly}
              maxLength={FIELD_MAX_LENGTHS.fatherBrn}
              className="md:col-span-2"
            />
          </div>
        </section>

        {/* 03. Mother Info */}
        <section className="p-6 md:p-8 border-b border-border-hairline">
          <div className="flex items-baseline gap-3 mb-6">
            <span className="font-mono text-[13px] tabular-nums text-ink-subtle">03</span>
            <h2 className="text-[19px] font-semibold text-ink">মাতার তথ্য</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-5">
            <CopyField
              id="motherNameBn"
              label="নাম (বাংলা)"
              value={fields.motherNameBn}
              onChange={(v) => onChange('motherNameBn', v)}
              placeholder="মাতার নাম বাংলায়"
              disabled={isReadOnly}
              maxLength={FIELD_MAX_LENGTHS.motherNameBn}
            />
            <CopyField
              id="motherNameEn"
              label="নাম (ইংরেজি)"
              value={fields.motherNameEn}
              onChange={(v) => onChange('motherNameEn', v)}
              placeholder="Mother's name in English"
              disabled={isReadOnly}
              maxLength={FIELD_MAX_LENGTHS.motherNameEn}
            />
            <CopyField
              id="motherDob"
              label="জন্ম তারিখ (দিন/মাস/বছর)"
              mono
              value={fields.motherDob}
              onChange={(v) => onChange('motherDob', v)}
              placeholder="05/07/1980"
              disabled={isReadOnly}
              maxLength={FIELD_MAX_LENGTHS.motherDob}
            />
            <CopyField
              id="motherNid"
              label="এনআইডি নম্বর"
              mono
              value={fields.motherNid}
              onChange={(v) => onChange('motherNid', v)}
              placeholder="১০/১৩/১৭ ডিজিট"
              disabled={isReadOnly}
              maxLength={FIELD_MAX_LENGTHS.motherNid}
            />
            <CopyField
              id="motherBrn"
              label="জন্ম নিবন্ধন নম্বর"
              mono
              value={fields.motherBrn}
              onChange={(v) => onChange('motherBrn', v)}
              placeholder="১৭ ডিজিটের জন্ম নিবন্ধন নম্বর"
              disabled={isReadOnly}
              maxLength={FIELD_MAX_LENGTHS.motherBrn}
              className="md:col-span-2"
            />
          </div>
        </section>

        {/* 04. Address */}
        <section className="p-6 md:p-8">
          <div className="flex items-baseline gap-3 mb-5">
            <span className="font-mono text-[13px] tabular-nums text-ink-subtle">04</span>
            <h2 className="text-[19px] font-semibold text-ink">ঠিকানা</h2>
          </div>

          {/* Column guide header on desktop */}
          <div className="hidden md:grid md:grid-cols-[200px_1fr_1fr] gap-x-4 mb-2 text-[12px] font-medium text-ink-muted">
            <div />
            <div className="px-1">বাংলা</div>
            <div className="px-1">ইংরেজি</div>
          </div>

          <div className="space-y-3.5">
            <AddressPairRow
              rowLabel="বিভাগ"
              bnId="divisionBn"
              enId="divisionEn"
              bnValue={fields.divisionBn}
              enValue={fields.divisionEn}
              onBnChange={(v) => onChange('divisionBn', v)}
              onEnChange={(v) => onChange('divisionEn', v)}
              bnPlaceholder="যেমন: ঢাকা"
              enPlaceholder="e.g. Dhaka"
              disabled={isReadOnly}
              bnMax={FIELD_MAX_LENGTHS.divisionBn}
              enMax={FIELD_MAX_LENGTHS.divisionEn}
            />
            <AddressPairRow
              rowLabel="জেলা"
              bnId="districtBn"
              enId="districtEn"
              bnValue={fields.districtBn}
              enValue={fields.districtEn}
              onBnChange={(v) => onChange('districtBn', v)}
              onEnChange={(v) => onChange('districtEn', v)}
              bnPlaceholder="যেমন: গাজীপুর"
              enPlaceholder="e.g. Gazipur"
              disabled={isReadOnly}
              bnMax={FIELD_MAX_LENGTHS.districtBn}
              enMax={FIELD_MAX_LENGTHS.districtEn}
            />
            <AddressPairRow
              rowLabel="থানা / উপজেলা"
              bnId="upazilaBn"
              enId="upazilaEn"
              bnValue={fields.upazilaBn}
              enValue={fields.upazilaEn}
              onBnChange={(v) => onChange('upazilaBn', v)}
              onEnChange={(v) => onChange('upazilaEn', v)}
              bnPlaceholder="যেমন: শ্রীপুর"
              enPlaceholder="e.g. Sreepur"
              disabled={isReadOnly}
              bnMax={FIELD_MAX_LENGTHS.upazilaBn}
              enMax={FIELD_MAX_LENGTHS.upazilaEn}
            />
            <SingleAddressRow
              rowLabel="ওয়ার্ড নং"
              id="wardNo"
              value={fields.wardNo}
              onChange={(v) => onChange('wardNo', v)}
              placeholder="যেমন: 5"
              mono
              disabled={isReadOnly}
              maxLength={FIELD_MAX_LENGTHS.wardNo}
            />
            <AddressPairRow
              rowLabel="ইউনিয়ন / পৌরসভা / সিটি কর্পোরেশন"
              bnId="unionBn"
              enId="unionEn"
              bnValue={fields.unionBn}
              enValue={fields.unionEn}
              onBnChange={(v) => onChange('unionBn', v)}
              onEnChange={(v) => onChange('unionEn', v)}
              bnPlaceholder="যেমন: শ্রীপুর পৌরসভা"
              enPlaceholder="e.g. Sreepur Pourashava"
              disabled={isReadOnly}
              bnMax={FIELD_MAX_LENGTHS.unionBn}
              enMax={FIELD_MAX_LENGTHS.unionEn}
            />
            <AddressPairRow
              rowLabel="পোস্ট অফিস"
              bnId="postOfficeBn"
              enId="postOfficeEn"
              bnValue={fields.postOfficeBn}
              enValue={fields.postOfficeEn}
              onBnChange={(v) => onChange('postOfficeBn', v)}
              onEnChange={(v) => onChange('postOfficeEn', v)}
              bnPlaceholder="যেমন: শ্রীপুর"
              enPlaceholder="e.g. Sreepur"
              disabled={isReadOnly}
              bnMax={FIELD_MAX_LENGTHS.postOfficeBn}
              enMax={FIELD_MAX_LENGTHS.postOfficeEn}
            />
            <SingleAddressRow
              rowLabel="পোস্ট কোড"
              id="postCode"
              value={fields.postCode}
              onChange={(v) => onChange('postCode', v)}
              placeholder="যেমন: 1740"
              mono
              disabled={isReadOnly}
              maxLength={FIELD_MAX_LENGTHS.postCode}
            />
            <AddressPairRow
              rowLabel="গ্রাম / মহল্লা"
              bnId="villageBn"
              enId="villageEn"
              bnValue={fields.villageBn}
              enValue={fields.villageEn}
              onBnChange={(v) => onChange('villageBn', v)}
              onEnChange={(v) => onChange('villageEn', v)}
              bnPlaceholder="যেমন: চরপাড়া"
              enPlaceholder="e.g. Charpara"
              disabled={isReadOnly}
              bnMax={FIELD_MAX_LENGTHS.villageBn}
              enMax={FIELD_MAX_LENGTHS.villageEn}
            />
            <AddressPairRow
              rowLabel="বাড়ি / হোল্ডিং / রাস্তা"
              bnId="houseRoadBn"
              enId="houseRoadEn"
              bnValue={fields.houseRoadBn}
              enValue={fields.houseRoadEn}
              onBnChange={(v) => onChange('houseRoadBn', v)}
              onEnChange={(v) => onChange('houseRoadEn', v)}
              bnPlaceholder="যেমন: বাড়ি ১২, রাস্তা ৩"
              enPlaceholder="e.g. House 12, Road 3"
              disabled={isReadOnly}
              bnMax={FIELD_MAX_LENGTHS.houseRoadBn}
              enMax={FIELD_MAX_LENGTHS.houseRoadEn}
            />
          </div>

          {/* Live formatted address preview */}
          <div className="mt-6 rounded-xl bg-surface-muted px-4 py-3.5 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <p className="text-[13px] text-ink leading-relaxed">
                <strong className="font-semibold">ঠিকানা দাঁড়াবে (বাংলা):</strong>{' '}
                <span className={addrBn ? 'text-ink' : 'text-ink-muted'}>
                  {addrBn || 'উপরের ঘরগুলো পূরণ করলে এখানে পুরো ঠিকানা দেখা যাবে'}
                </span>
              </p>
              {addrBn && (
                <button
                  type="button"
                  onClick={() => void copyAddr('bn')}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border-hairline bg-surface px-2.5 py-1 text-[12px] font-medium text-ink hover:bg-surface-warm transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedAddrBn ? <Check className="h-3.5 w-3.5 text-forest" /> : <Copy className="h-3.5 w-3.5 text-ink-muted" />}
                  <span>{copiedAddrBn ? 'কপি হয়েছে' : 'কপি'}</span>
                </button>
              )}
            </div>
            {addrEn && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-2 border-t border-border-hairline/80">
                <p className="text-[13px] text-ink leading-relaxed">
                  <strong className="font-semibold">Address (English):</strong>{' '}
                  <span>{addrEn}</span>
                </p>
                <button
                  type="button"
                  onClick={() => void copyAddr('en')}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-border-hairline bg-surface px-2.5 py-1 text-[12px] font-medium text-ink hover:bg-surface-warm transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copiedAddrEn ? <Check className="h-3.5 w-3.5 text-forest" /> : <Copy className="h-3.5 w-3.5 text-ink-muted" />}
                  <span>{copiedAddrEn ? 'কপি হয়েছে' : 'কপি'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Operator Notes */}
          <div className="mt-5">
            <label
              htmlFor="notes"
              className="flex items-center gap-1.5 text-[13px] font-medium text-ink-muted mb-1.5"
            >
              <span>নোট বা যাচাইয়ের মন্তব্য</span>
              <span className="text-[12px] font-normal text-ink-subtle">· ঐচ্ছিক</span>
            </label>
            <textarea
              id="notes"
              rows={2}
              value={fields.notes}
              disabled={isReadOnly}
              maxLength={FIELD_MAX_LENGTHS.notes}
              onChange={(e) => onChange('notes', e.target.value)}
              placeholder="কোনো অস্পষ্ট তথ্য বা কাস্টমারের মোবাইল নম্বর লিখে রাখতে পারেন..."
              className="w-full rounded-xl border border-border-hairline bg-surface px-3.5 py-2.5 text-[14px] text-ink placeholder:text-ink-subtle transition-colors focus:border-forest focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/15 disabled:bg-surface-muted disabled:text-ink-muted resize-y"
            />
          </div>
        </section>
      </div>

      {/* Bottom Action Bar */}
      <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
        <button
          type="button"
          onClick={onPreview}
          className="inline-flex items-center justify-center gap-2 rounded-full border border-border-hairline bg-surface px-5 py-2.5 text-[14px] font-medium text-ink transition-colors hover:border-border-strong hover:bg-surface-muted cursor-pointer whitespace-nowrap"
        >
          <Eye className="h-4 w-4 text-ink-muted" />
          <span>সংক্ষিপ্ত প্রিভিউ</span>
        </button>
        <button
          type="button"
          onClick={onCopyAll}
          className="inline-flex items-center justify-center gap-2 rounded-full border border-border-hairline bg-surface px-5 py-2.5 text-[14px] font-medium text-ink transition-colors hover:border-border-strong hover:bg-surface-muted cursor-pointer whitespace-nowrap"
        >
          {allCopied ? <Check className="h-4 w-4 text-forest" /> : <Copy className="h-4 w-4 text-ink-muted" />}
          <span>{allCopied ? 'সব তথ্য কপি হয়েছে' : 'সব তথ্য কপি করুন'}</span>
        </button>
        <button
          type="button"
          onClick={onDownload}
          className="inline-flex items-center justify-center gap-2 rounded-full border border-border-hairline bg-surface px-5 py-2.5 text-[14px] font-medium text-ink transition-colors hover:border-border-strong hover:bg-surface-muted cursor-pointer whitespace-nowrap"
        >
          <Download className="h-4 w-4 text-ink-muted" />
          <span>ডকুমেন্ট ডাউনলোড</span>
        </button>
        {editingId && editingStatus === 'draft' && onMarkSubmitted && (
          <button
            type="button"
            onClick={onMarkSubmitted}
            disabled={isSaving}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-forest/30 bg-forest-soft px-5 py-2.5 text-[14px] font-medium text-forest transition-colors hover:bg-forest-soft/80 cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <Check className="h-4 w-4" />
            <span>সম্পন্ন চিহ্নিত করুন</span>
          </button>
        )}
        {!isReadOnly && (
          <button
            type="button"
            onClick={onSave}
            disabled={isSaving}
            className="inline-flex items-center justify-center gap-2 rounded-full bg-forest px-6 py-2.5 text-[14px] font-medium text-white transition-colors hover:bg-forest-hover cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <Save className="h-4 w-4" />
            <span>
              {isSaving ? 'সংরক্ষণ হচ্ছে...' : editingId ? 'আপডেট সংরক্ষণ করুন' : 'সংরক্ষণ করুন'}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}

interface AddressPairRowProps {
  rowLabel: string;
  bnId: string;
  enId: string;
  bnValue: string;
  enValue: string;
  onBnChange: (v: string) => void;
  onEnChange: (v: string) => void;
  bnPlaceholder: string;
  enPlaceholder: string;
  disabled: boolean;
  bnMax: number;
  enMax: number;
}

function AddressPairRow({
  rowLabel,
  bnId,
  enId,
  bnValue,
  enValue,
  onBnChange,
  onEnChange,
  bnPlaceholder,
  enPlaceholder,
  disabled,
  bnMax,
  enMax,
}: AddressPairRowProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-[200px_1fr_1fr] gap-2 md:gap-x-4 items-center">
      <div className="text-[13px] font-medium text-ink-muted leading-snug">{rowLabel}</div>
      <InlineCopyInput
        id={bnId}
        ariaLabel={`${rowLabel} (বাংলা)`}
        value={bnValue}
        onChange={onBnChange}
        placeholder={bnPlaceholder}
        disabled={disabled}
        maxLength={bnMax}
      />
      <InlineCopyInput
        id={enId}
        ariaLabel={`${rowLabel} (ইংরেজি)`}
        value={enValue}
        onChange={onEnChange}
        placeholder={enPlaceholder}
        disabled={disabled}
        maxLength={enMax}
      />
    </div>
  );
}

interface SingleAddressRowProps {
  rowLabel: string;
  id: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  mono?: boolean;
  disabled: boolean;
  maxLength: number;
}

function SingleAddressRow({
  rowLabel,
  id,
  value,
  onChange,
  placeholder,
  mono = false,
  disabled,
  maxLength,
}: SingleAddressRowProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-2 md:gap-x-4 items-center">
      <div className="text-[13px] font-medium text-ink-muted leading-snug">{rowLabel}</div>
      <InlineCopyInput
        id={id}
        ariaLabel={rowLabel}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        mono={mono}
        disabled={disabled}
        maxLength={maxLength}
      />
    </div>
  );
}

function InlineCopyInput({
  id,
  ariaLabel,
  value,
  onChange,
  placeholder,
  mono = false,
  disabled,
  maxLength,
}: {
  id: string;
  ariaLabel: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  mono?: boolean;
  disabled: boolean;
  maxLength: number;
}) {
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
    <div className="relative flex items-center">
      <input
        id={id}
        type="text"
        aria-label={ariaLabel}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        disabled={disabled}
        maxLength={maxLength}
        className={`w-full rounded-xl border border-border-hairline bg-surface px-3.5 py-2.5 pr-10 text-[14px] text-ink placeholder:text-ink-subtle transition-colors focus:border-forest focus:outline-none focus-visible:ring-2 focus-visible:ring-forest/15 disabled:bg-surface-muted disabled:text-ink-muted ${
          mono ? 'font-mono tabular-nums' : ''
        }`}
      />
      <button
        type="button"
        onClick={() => void handleCopy()}
        disabled={!value.trim()}
        aria-label={`${ariaLabel} কপি করুন`}
        title={copied ? 'কপি হয়েছে' : 'কপি করুন'}
        className={`absolute right-2 flex h-7 w-7 items-center justify-center rounded-lg transition-colors cursor-pointer disabled:cursor-default disabled:opacity-25 ${
          copied
            ? 'bg-forest-soft text-forest'
            : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
        }`}
      >
        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}
