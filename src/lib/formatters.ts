import type { BirthApplicationFields } from '../types';

const BANGLA_MST_PREFIX_RE = /^(?:মোসাঃ|মোছাঃ|মোসা:|মোছা:|মোসা\.|মোছা\.|মোসাম্মৎ|মোছাম্মৎ|মোসাম্মত|মোছাম্মত)(?:\s+|$)/;
const ENGLISH_MST_FINAL_RE = /^(?:mst|most|mosst|mosammat|mosammad|mosa|mosha)(?=\s|$)/i;
const ENGLISH_MST_WORD_RE = /^(?:mst|most|mosst|mosammat|mosammad|mosa|mosha)(?=\s)/i;

export function hasBanglaMstPrefix(banglaName: string): boolean {
  return BANGLA_MST_PREFIX_RE.test(banglaName.trim());
}

/**
 * Removes all dots from an English name and normalizes any Bangla মোসাঃ/মোছাঃ
 * (or English Mosa/Mosha/Most/Mosammat) prefix to "Mst".
 */
export function normalizeEnglishName(
  englishName: string,
  banglaName = '',
  isTyping = false,
): string {
  // Always remove dots immediately so English names never contain "."
  let cleaned = englishName.replace(/\.+/g, ' ').replace(/[ ]{2,}/g, ' ');
  cleaned = isTyping ? cleaned.replace(/^\s+/, '') : cleaned.trim();

  if (!cleaned) return '';

  const prefixRegex = isTyping ? ENGLISH_MST_WORD_RE : ENGLISH_MST_FINAL_RE;
  if (prefixRegex.test(cleaned)) {
    cleaned = cleaned.replace(prefixRegex, 'Mst');
  } else if (!isTyping && hasBanglaMstPrefix(banglaName)) {
    cleaned = `Mst ${cleaned}`;
  } else if (isTyping && hasBanglaMstPrefix(banglaName) && cleaned.includes(' ')) {
    // Only auto-prepend while typing once the user has typed past a potential prefix word
    if (!/^(?:m|mo|mos|mosa|mosh|mosha|most|moss|mosst|mosam|mosamm|mosamma|mosammat|mosammad|ms|mst)$/i.test(cleaned.split(' ')[0])) {
      cleaned = `Mst ${cleaned}`;
    }
  }

  return cleaned;
}

export function formatAddressBn(f: BirthApplicationFields): string {
  const parts: string[] = [];
  if (f.houseRoadBn.trim()) parts.push(`বাসা/হোল্ডিং: ${f.houseRoadBn.trim()}`);
  if (f.villageBn.trim()) parts.push(`গ্রাম/মহল্লা: ${f.villageBn.trim()}`);
  if (f.postOfficeBn.trim() || f.postCode.trim()) {
    const post = [f.postOfficeBn.trim(), f.postCode.trim() ? `(${f.postCode.trim()})` : '']
      .filter(Boolean)
      .join(' ');
    parts.push(`ডাকঘর: ${post}`);
  }
  if (f.unionBn.trim()) parts.push(`ইউনিয়ন/পৌরসভা: ${f.unionBn.trim()}`);
  if (f.wardNo.trim()) parts.push(`ওয়ার্ড: ${f.wardNo.trim()}`);
  if (f.upazilaBn.trim()) parts.push(`উপজেলা/থানা: ${f.upazilaBn.trim()}`);
  if (f.districtBn.trim()) parts.push(`জেলা: ${f.districtBn.trim()}`);
  if (f.divisionBn.trim()) parts.push(`বিভাগ: ${f.divisionBn.trim()}`);
  return parts.join(', ');
}

export function formatAddressEn(f: BirthApplicationFields): string {
  const parts: string[] = [];
  if (f.houseRoadEn.trim()) parts.push(f.houseRoadEn.trim());
  if (f.villageEn.trim()) parts.push(`Vill: ${f.villageEn.trim()}`);
  if (f.postOfficeEn.trim() || f.postCode.trim()) {
    const post = [f.postOfficeEn.trim(), f.postCode.trim()].filter(Boolean).join(' - ');
    parts.push(`PO: ${post}`);
  }
  if (f.unionEn.trim()) parts.push(f.unionEn.trim());
  if (f.wardNo.trim()) parts.push(`Ward: ${f.wardNo.trim()}`);
  if (f.upazilaEn.trim()) parts.push(`PS: ${f.upazilaEn.trim()}`);
  if (f.districtEn.trim()) parts.push(`Dist: ${f.districtEn.trim()}`);
  if (f.divisionEn.trim()) parts.push(`Div: ${f.divisionEn.trim()}`);
  return parts.join(', ');
}

export function buildAllTextSummary(f: BirthApplicationFields): string {
  const lines: string[] = [
    '=== জন্ম নিবন্ধন আবেদনের খসড়া ===',
    '',
    '[01] আবেদনকারীর তথ্য',
    `নাম (বাংলা): ${f.applicantNameBn || '-'}`,
    `নাম (ইংরেজি): ${f.applicantNameEn || '-'}`,
    `জন্ম তারিখ: ${f.applicantDob || '-'}`,
    `লিঙ্গ: ${f.applicantGender || '-'}`,
    `কত তম সন্তান: ${f.childOrder || '-'}`,
    `এনআইডি নম্বর: ${f.applicantNid || '-'}`,
    '',
    '[02] পিতার তথ্য',
    `নাম (বাংলা): ${f.fatherNameBn || '-'}`,
    `নাম (ইংরেজি): ${f.fatherNameEn || '-'}`,
    `জন্ম তারিখ: ${f.fatherDob || '-'}`,
    `এনআইডি নম্বর: ${f.fatherNid || '-'}`,
    `জন্ম নিবন্ধন নম্বর: ${f.fatherBrn || '-'}`,
    '',
    '[03] মাতার তথ্য',
    `নাম (বাংলা): ${f.motherNameBn || '-'}`,
    `নাম (ইংরেজি): ${f.motherNameEn || '-'}`,
    `জন্ম তারিখ: ${f.motherDob || '-'}`,
    `এনআইডি নম্বর: ${f.motherNid || '-'}`,
    `জন্ম নিবন্ধন নম্বর: ${f.motherBrn || '-'}`,
    '',
    '[04] ঠিকানা',
    `বিভাগ: ${f.divisionBn || '-'}${f.divisionEn ? ` / ${f.divisionEn}` : ''}`,
    `জেলা: ${f.districtBn || '-'}${f.districtEn ? ` / ${f.districtEn}` : ''}`,
    `থানা/উপজেলা: ${f.upazilaBn || '-'}${f.upazilaEn ? ` / ${f.upazilaEn}` : ''}`,
    `ওয়ার্ড নং: ${f.wardNo || '-'}`,
    `ইউনিয়ন/পৌরসভা/সিটি কর্পোরেশন: ${f.unionBn || '-'}${f.unionEn ? ` / ${f.unionEn}` : ''}`,
    `পোস্ট অফিস: ${f.postOfficeBn || '-'}${f.postOfficeEn ? ` / ${f.postOfficeEn}` : ''}`,
    `পোস্ট কোড: ${f.postCode || '-'}`,
    `গ্রাম: ${f.villageBn || '-'}${f.villageEn ? ` / ${f.villageEn}` : ''}`,
    `বাড়ি/হোল্ডিং/রাস্তা: ${f.houseRoadBn || '-'}${f.houseRoadEn ? ` / ${f.houseRoadEn}` : ''}`,
    '',
    `পূর্ণ ঠিকানা (বাংলা): ${formatAddressBn(f) || '-'}`,
    `পূর্ণ ঠিকানা (ইংরেজি): ${formatAddressEn(f) || '-'}`,
  ];

  if (f.notes.trim()) {
    lines.push('', `নোট: ${f.notes.trim()}`);
  }
  return lines.join('\n');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function downloadApplicationSheet(f: BirthApplicationFields): void {
  const safeName = (f.applicantNameEn || f.applicantNameBn || 'birth-application')
    .replace(/[^\p{L}\p{N}_-]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

  const row = (label: string, value: string, mono = false) =>
    `<tr><td class="label">${escapeHtml(label)}</td><td class="val${mono ? ' mono' : ''}">${escapeHtml(value || '—')}</td></tr>`;

  const html = `<!doctype html>
<html lang="bn">
<head>
<meta charset="utf-8" />
<title>জন্ম নিবন্ধন খসড়া — ${escapeHtml(f.applicantNameBn || f.applicantNameEn || 'আবেদন')}</title>
<style>
  body { font-family: "Hind Siliguri", "Noto Sans Bengali", system-ui, sans-serif; background: #faf8f4; color: #1b1e1b; margin: 0; padding: 32px; }
  .sheet { max-width: 820px; margin: 0 auto; background: #fff; border: 1px solid #e5e0d5; border-radius: 14px; padding: 32px; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1px solid #e5e0d5; padding-bottom: 16px; margin-bottom: 24px; }
  h1 { margin: 0 0 4px; font-size: 24px; color: #1a3e31; }
  .sub { margin: 0; font-size: 13px; color: #5c5a54; }
  h2 { margin: 24px 0 10px; font-size: 15px; color: #1a3e31; border-bottom: 1px solid #efebe1; padding-bottom: 6px; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  td { padding: 8px 10px; border-bottom: 1px solid #f4f1ea; vertical-align: top; }
  td.label { width: 34%; color: #5c5a54; font-weight: 500; }
  td.val { color: #1b1e1b; font-weight: 600; }
  td.mono { font-family: ui-monospace, monospace; letter-spacing: 0.02em; }
  .addr { background: #f4f1ea; border-radius: 8px; padding: 12px 14px; margin-top: 12px; font-size: 13px; line-height: 1.6; }
  .print-btn { background: #1a3e31; color: #fff; border: none; padding: 8px 16px; border-radius: 8px; font-size: 13px; cursor: pointer; }
  @media print { body { background: #fff; padding: 0; } .sheet { border: none; padding: 0; } .print-btn { display: none; } }
</style>
</head>
<body>
  <div class="sheet">
    <div class="head">
      <div>
        <h1>জন্ম নিবন্ধন আবেদনের খসড়া</h1>
        <p class="sub">জন্ম নিবন্ধন সহায়ক — প্রিন্ট ও যাচাইয়ের কপি</p>
      </div>
      <button class="print-btn" onclick="window.print()">প্রিন্ট / PDF সংরক্ষণ</button>
    </div>

    <h2>০১. আবেদনকারীর তথ্য</h2>
    <table>
      ${row('নাম (বাংলা)', f.applicantNameBn)}
      ${row('নাম (ইংরেজি)', f.applicantNameEn)}
      ${row('জন্ম তারিখ', f.applicantDob, true)}
      ${row('লিঙ্গ', f.applicantGender)}
      ${row('কত তম সন্তান', f.childOrder)}
      ${row('এনআইডি নম্বর', f.applicantNid, true)}
    </table>

    <h2>০২. পিতার তথ্য</h2>
    <table>
      ${row('নাম (বাংলা)', f.fatherNameBn)}
      ${row('নাম (ইংরেজি)', f.fatherNameEn)}
      ${row('জন্ম তারিখ', f.fatherDob, true)}
      ${row('এনআইডি নম্বর', f.fatherNid, true)}
      ${row('জন্ম নিবন্ধন নম্বর', f.fatherBrn, true)}
    </table>

    <h2>০৩. মাতার তথ্য</h2>
    <table>
      ${row('নাম (বাংলা)', f.motherNameBn)}
      ${row('নাম (ইংরেজি)', f.motherNameEn)}
      ${row('জন্ম তারিখ', f.motherDob, true)}
      ${row('এনআইডি নম্বর', f.motherNid, true)}
      ${row('জন্ম নিবন্ধন নম্বর', f.motherBrn, true)}
    </table>

    <h2>০৪. ঠিকানা</h2>
    <table>
      ${row('বিভাগ', [f.divisionBn, f.divisionEn].filter(Boolean).join(' / '))}
      ${row('জেলা', [f.districtBn, f.districtEn].filter(Boolean).join(' / '))}
      ${row('থানা / উপজেলা', [f.upazilaBn, f.upazilaEn].filter(Boolean).join(' / '))}
      ${row('ওয়ার্ড নং', f.wardNo, true)}
      ${row('ইউনিয়ন / পৌরসভা / সিটি কর্পোরেশন', [f.unionBn, f.unionEn].filter(Boolean).join(' / '))}
      ${row('পোস্ট অফিস', [f.postOfficeBn, f.postOfficeEn].filter(Boolean).join(' / '))}
      ${row('পোস্ট কোড', f.postCode, true)}
      ${row('গ্রাম / মহল্লা', [f.villageBn, f.villageEn].filter(Boolean).join(' / '))}
      ${row('বাড়ি / হোল্ডিং / রাস্তা', [f.houseRoadBn, f.houseRoadEn].filter(Boolean).join(' / '))}
    </table>
    <div class="addr">
      <div><strong>পূর্ণ ঠিকানা (বাংলা):</strong> ${escapeHtml(formatAddressBn(f) || '—')}</div>
      <div><strong>পূর্ণ ঠিকানা (ইংরেজি):</strong> ${escapeHtml(formatAddressEn(f) || '—')}</div>
    </div>
    ${f.notes.trim() ? `<h2>অতিরিক্ত নোট</h2><p style="font-size:14px;line-height:1.6;">${escapeHtml(f.notes)}</p>` : ''}
  </div>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName || 'birth-application'}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function copyToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }
}

export function formatBengaliDate(ms: number): string {
  if (!ms) return '—';
  try {
    return new Intl.DateTimeFormat('bn-BD', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleDateString();
  }
}

export function getUserInitials(name: string | null | undefined, email: string | null | undefined): string {
  const source = (name || email || 'U').trim();
  const words = source.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}
