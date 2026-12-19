import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
]);
const MAX_DOCS_TOTAL = 12;
const MAX_DOC_BASE64_LEN = 14_000_000; // ~10MB raw binary

interface UploadedDocPayload {
  name?: unknown;
  mimeType?: unknown;
  data?: unknown;
}

interface ExtractRequestBody {
  applicantDocs?: UploadedDocPayload[];
  fatherDocs?: UploadedDocPayload[];
  motherDocs?: UploadedDocPayload[];
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function sanitizeDocList(raw: unknown): Array<{ name: string; mimeType: string; data: string }> {
  if (!Array.isArray(raw)) return [];
  const clean: Array<{ name: string; mimeType: string; data: string }> = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as UploadedDocPayload;
    const mimeRaw = typeof obj.mimeType === 'string' ? obj.mimeType.toLowerCase().trim() : '';
    const mimeType = mimeRaw === 'image/jpg' ? 'image/jpeg' : mimeRaw;
    const dataRaw = typeof obj.data === 'string' ? obj.data.trim() : '';
    const name = typeof obj.name === 'string' ? obj.name.slice(0, 120) : 'document';

    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      throw new Error(`সমর্থিত নয় এমন ফাইল ফরম্যাট: ${mimeRaw || 'unknown'}। শুধু JPG, PNG, WebP বা PDF দিন।`);
    }
    if (!dataRaw || dataRaw.length > MAX_DOC_BASE64_LEN) {
      throw new Error(`"${name}" ফাইলটির সাইজ অনেক বড় অথবা খালি। অনুগ্রহ করে ছোট ফাইল আপলোড করুন।`);
    }
    const base64Data = dataRaw.includes(',') ? dataRaw.split(',')[1] : dataRaw;
    clean.push({ name, mimeType, data: base64Data });
  }
  return clean;
}

const EXTRACTION_SCHEMA = {
  type: 'object',
  properties: {
    applicantNameBn: { type: 'string', description: 'Applicant full name in Bangla' },
    applicantNameEn: { type: 'string', description: 'Applicant full name in English uppercase or title case' },
    childOrder: { type: 'string', description: 'Birth order if explicitly written, e.g. ১ম, ২য়, otherwise empty string' },
    applicantDob: { type: 'string', description: 'Applicant date of birth in DD/MM/YYYY ASCII digits' },
    applicantNid: { type: 'string', description: 'Applicant NID number (10, 13, or 17 ASCII digits) if present' },
    applicantGender: { type: 'string', description: 'One of পুরুষ, মহিলা, অন্যান্য, or empty string' },
    fatherNameBn: { type: 'string', description: 'Father full name in Bangla' },
    fatherNameEn: { type: 'string', description: 'Father full name in English' },
    fatherDob: { type: 'string', description: 'Father date of birth in DD/MM/YYYY ASCII digits' },
    fatherNid: { type: 'string', description: 'Father NID number (10, 13, or 17 ASCII digits)' },
    fatherBrn: { type: 'string', description: 'Father 17-digit Birth Registration Number in ASCII digits' },
    motherNameBn: { type: 'string', description: 'Mother full name in Bangla' },
    motherNameEn: { type: 'string', description: 'Mother full name in English' },
    motherDob: { type: 'string', description: 'Mother date of birth in DD/MM/YYYY ASCII digits' },
    motherNid: { type: 'string', description: 'Mother NID number (10, 13, or 17 ASCII digits)' },
    motherBrn: { type: 'string', description: 'Mother 17-digit Birth Registration Number in ASCII digits' },
    divisionBn: { type: 'string', description: 'Division in Bangla, e.g. ঢাকা' },
    divisionEn: { type: 'string', description: 'Division in English, e.g. Dhaka' },
    districtBn: { type: 'string', description: 'District in Bangla, e.g. গাজীপুর' },
    districtEn: { type: 'string', description: 'District in English, e.g. Gazipur' },
    upazilaBn: { type: 'string', description: 'Upazila or Thana in Bangla, e.g. শ্রীপুর' },
    upazilaEn: { type: 'string', description: 'Upazila or Thana in English, e.g. Sreepur' },
    wardNo: { type: 'string', description: 'Ward number in ASCII digits if present, e.g. 5' },
    unionBn: { type: 'string', description: 'Union Parishad / Pourashava / City Corporation in Bangla' },
    unionEn: { type: 'string', description: 'Union Parishad / Pourashava / City Corporation in English' },
    postOfficeBn: { type: 'string', description: 'Post office name in Bangla' },
    postOfficeEn: { type: 'string', description: 'Post office name in English' },
    postCode: { type: 'string', description: '4-digit post code in ASCII digits' },
    villageBn: { type: 'string', description: 'Village / Mouza / Moholla in Bangla' },
    villageEn: { type: 'string', description: 'Village / Mouza / Moholla in English' },
    houseRoadBn: { type: 'string', description: 'House / Holding / Road in Bangla' },
    houseRoadEn: { type: 'string', description: 'House / Holding / Road in English' },
    warnings: {
      type: 'array',
      items: { type: 'string' },
      description: 'Short Bengali notes about unreadable, missing, or conflicting fields the operator should verify manually.',
    },
  },
  required: [
    'applicantNameBn',
    'applicantNameEn',
    'childOrder',
    'applicantDob',
    'applicantNid',
    'applicantGender',
    'fatherNameBn',
    'fatherNameEn',
    'fatherDob',
    'fatherNid',
    'fatherBrn',
    'motherNameBn',
    'motherNameEn',
    'motherDob',
    'motherNid',
    'motherBrn',
    'divisionBn',
    'divisionEn',
    'districtBn',
    'districtEn',
    'upazilaBn',
    'upazilaEn',
    'wardNo',
    'unionBn',
    'unionEn',
    'postOfficeBn',
    'postOfficeEn',
    'postCode',
    'villageBn',
    'villageEn',
    'houseRoadBn',
    'houseRoadEn',
    'warnings',
  ],
};

const SYSTEM_INSTRUCTION = `You are a highly accurate document data extractor for Bangladesh Birth Registration (BDRIS) applications.
The user uploads documents split into three labeled groups:
1. APPLICANT documents (vaccination card / টিকা কার্ড, hospital birth record, school certificate, or NID).
2. FATHER documents (NID card / Smart Card / Birth Registration Certificate).
3. MOTHER documents (NID card / Smart Card / Birth Registration Certificate).

Strict accuracy rules:
- Extract every visible field faithfully. NEVER fabricate or guess unreadable numbers (NID, BRN, DOB, post code). If unreadable or absent, return "" and add a short Bengali warning in "warnings".
- Always keep roles separated: FATHER document holder's own Name/DOB/NID/BRN go ONLY to father* fields. MOTHER document holder's own Name/DOB/NID/BRN go ONLY to mother* fields. APPLICANT document holder's own data go to applicant* fields (and parent names written on applicant's certificate may fill fatherName*/motherName* only if not already clearer from parent docs).
- Dates must be converted to DD/MM/YYYY using ASCII digits (0-9). Example: "12 Nov 2008" -> "12/11/2008", "১২/১১/২০০৮" -> "12/11/2008".
- NID numbers must contain only ASCII digits (10, 13, or 17 digits). Strip spaces and hyphens.
- Birth Registration Numbers (BRN) must contain only ASCII digits (typically 17 digits).
- Post code and ward number must use ASCII digits.
- For Bangla/English name pairs: if a name appears in only one language, transliterate carefully into the other language and add a short Bengali note in "warnings" asking the operator to double-check spelling.
- CRITICAL English Name Rules:
  1. If the Bangla name contains or starts with "মোসাঃ", "মোছাঃ", "মোসা:", "মোছা:", "মোসা.", "মোছা.", "মোছাম্মৎ", or "মোসাম্মৎ", the corresponding English name MUST start with "Mst" (exact capitalization "Mst", NO dot after Mst). Convert prefixes like "Most.", "Most", "Mst.", "Mosammat", "Mosa", "Mosha" into "Mst".
  2. NEVER include any period/dot (".") anywhere in English names (applicantNameEn, fatherNameEn, motherNameEn). Remove all dots (e.g., "MD. ARIFUL ISLAM" -> "MD ARIFUL ISLAM", "Mst. Fatema" -> "Mst Fatema").
- For Address fields: use the most complete address found (usually from Father's or Mother's NID back side, or Applicant's document). Split clearly into division, district, upazila/thana, wardNo, union/pourashava/city corporation, postOffice, postCode, village/area, and house/holding/road. Provide accurate Bangla and English values for address fields. If father and mother addresses differ significantly, use father's permanent address and mention the difference in "warnings".
- For applicantGender, output only "পুরুষ", "মহিলা", "অন্যান্য", or "".
- Return concise Bengali warning strings only when something genuinely needs manual verification.`;

function toStringField(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

const BANGLA_MST_PREFIX_RE = /^(?:মোসাঃ|মোছাঃ|মোসা:|মোছা:|মোসা\.|মোছা\.|মোসাম্মৎ|মোছাম্মৎ|মোসাম্মত|মোছাম্মত)(?:\s+|$)/;
const ENGLISH_MST_PREFIX_RE = /^(?:mst|most|mosst|mosammat|mosammad|mosa|mosha)(?=\s|$)/i;

function normalizeEnglishName(englishName: string, banglaName: string, maxLen: number): string {
  let cleaned = englishName.replace(/\.+/g, ' ').replace(/[ ]{2,}/g, ' ').trim();
  if (!cleaned) return '';
  if (ENGLISH_MST_PREFIX_RE.test(cleaned)) {
    cleaned = cleaned.replace(ENGLISH_MST_PREFIX_RE, 'Mst');
  } else if (BANGLA_MST_PREFIX_RE.test(banglaName.trim())) {
    cleaned = `Mst ${cleaned}`;
  }
  return cleaned.slice(0, maxLen);
}

async function callWithRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes('503') || msg.includes('500') || msg.includes('UNAVAILABLE') || msg.includes('fetch failed');
      if (!isTransient || attempt === maxAttempts) break;
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    }
  }
  throw lastError;
}

const app = express();
app.use(express.json({ limit: '45mb' }));

app.post('/api/extract', async (req: Request, res: Response) => {
  try {
    const body = (req.body ?? {}) as ExtractRequestBody;
    const applicantDocs = sanitizeDocList(body.applicantDocs);
    const fatherDocs = sanitizeDocList(body.fatherDocs);
    const motherDocs = sanitizeDocList(body.motherDocs);

    const totalDocs = applicantDocs.length + fatherDocs.length + motherDocs.length;
    if (totalDocs === 0) {
      res.status(400).json({ error: 'কমপক্ষে একটি ডকুমেন্ট (JPG, PNG বা PDF) আপলোড করুন।' });
      return;
    }
    if (totalDocs > MAX_DOCS_TOTAL) {
      res.status(400).json({ error: `একবারে সর্বোচ্চ ${MAX_DOCS_TOTAL}টি ডকুমেন্ট আপলোড করা যাবে।` });
      return;
    }

    type ContentBlock =
      | { type: 'text'; text: string }
      | { type: 'image'; mime_type: string; data: string }
      | { type: 'document'; mime_type: string; data: string };

    const input: ContentBlock[] = [
      {
        type: 'text',
        text: ' নিচে তিনটি ভাগে ডকুমেন্ট দেওয়া হলো। প্রতিটি ভাগের পরিচয় মেনে নির্ভুলভাবে সব তথ্য JSON আকারে বের করুন।',
      },
    ];

    const pushGroup = (label: string, docs: Array<{ name: string; mimeType: string; data: string }>) => {
      if (docs.length === 0) {
        input.push({ type: 'text', text: `\n[${label}: কোনো ডকুমেন্ট দেওয়া হয়নি]` });
        return;
      }
      input.push({ type: 'text', text: `\n[${label}: মোট ${docs.length}টি ফাইল]` });
      for (const doc of docs) {
        input.push({ type: 'text', text: `ফাইল: ${doc.name}` });
        if (doc.mimeType === 'application/pdf') {
          input.push({
            type: 'document',
            mime_type: 'application/pdf',
            data: doc.data,
          });
        } else {
          input.push({
            type: 'image',
            mime_type: doc.mimeType,
            data: doc.data,
          });
        }
      }
    };

    pushGroup('আবেদনকারীর ডকুমেন্ট (Applicant Documents)', applicantDocs);
    pushGroup('বাবার ডকুমেন্ট (Father Documents)', fatherDocs);
    pushGroup('মায়ের ডকুমেন্ট (Mother Documents)', motherDocs);

    const ai = getGeminiClient();
    const interaction = await callWithRetry(() =>
      ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: SYSTEM_INSTRUCTION,
        input,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: EXTRACTION_SCHEMA,
        },
      }),
    );

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'এআই থেকে কোনো তথ্য পাওয়া যায়নি। আবার চেষ্টা করুন।' });
      return;
    }

    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    const rawGender = toStringField(parsed.applicantGender, 30);
    const validGender = rawGender === 'পুরুষ' || rawGender === 'মহিলা' || rawGender === 'অন্যান্য' ? rawGender : '';

    const applicantNameBn = toStringField(parsed.applicantNameBn, 200);
    const fatherNameBn = toStringField(parsed.fatherNameBn, 200);
    const motherNameBn = toStringField(parsed.motherNameBn, 200);

    const data = {
      applicantNameBn,
      applicantNameEn: normalizeEnglishName(toStringField(parsed.applicantNameEn, 200), applicantNameBn, 200),
      childOrder: toStringField(parsed.childOrder, 50),
      applicantDob: toStringField(parsed.applicantDob, 30),
      applicantNid: toStringField(parsed.applicantNid, 30),
      applicantGender: validGender,
      fatherNameBn,
      fatherNameEn: normalizeEnglishName(toStringField(parsed.fatherNameEn, 200), fatherNameBn, 200),
      fatherDob: toStringField(parsed.fatherDob, 30),
      fatherNid: toStringField(parsed.fatherNid, 30),
      fatherBrn: toStringField(parsed.fatherBrn, 30),
      motherNameBn,
      motherNameEn: normalizeEnglishName(toStringField(parsed.motherNameEn, 200), motherNameBn, 200),
      motherDob: toStringField(parsed.motherDob, 30),
      motherNid: toStringField(parsed.motherNid, 30),
      motherBrn: toStringField(parsed.motherBrn, 30),
      divisionBn: toStringField(parsed.divisionBn, 100),
      divisionEn: toStringField(parsed.divisionEn, 100),
      districtBn: toStringField(parsed.districtBn, 100),
      districtEn: toStringField(parsed.districtEn, 100),
      upazilaBn: toStringField(parsed.upazilaBn, 100),
      upazilaEn: toStringField(parsed.upazilaEn, 100),
      wardNo: toStringField(parsed.wardNo, 30),
      unionBn: toStringField(parsed.unionBn, 150),
      unionEn: toStringField(parsed.unionEn, 150),
      postOfficeBn: toStringField(parsed.postOfficeBn, 150),
      postOfficeEn: toStringField(parsed.postOfficeEn, 150),
      postCode: toStringField(parsed.postCode, 20),
      villageBn: toStringField(parsed.villageBn, 150),
      villageEn: toStringField(parsed.villageEn, 150),
      houseRoadBn: toStringField(parsed.houseRoadBn, 200),
      houseRoadEn: toStringField(parsed.houseRoadEn, 200),
    };

    const warnings = Array.isArray(parsed.warnings)
      ? parsed.warnings.filter((w): w is string => typeof w === 'string' && w.trim().length > 0).slice(0, 12)
      : [];

    res.json({ data, warnings });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[/api/extract] Error:', message);
    if (message.includes('GEMINI_API_KEY')) {
      res.status(500).json({ error: 'সার্ভারে Gemini API কী কনফিগার করা নেই। Settings > Secrets প্যানেল চেক করুন।' });
      return;
    }
    if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
      res.status(403).json({ error: 'Gemini API কী বৈধ নয়। অনুগ্রহ করে Settings > Secrets প্যানেলে API কী যাচাই করুন।' });
      return;
    }
    if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
      res.status(429).json({ error: 'API কোটা শেষ হয়ে গেছে। কিছুক্ষণ পর আবার চেষ্টা করুন অথবা Settings > Secrets থেকে পেইড কী নির্বাচন করুন।' });
      return;
    }
    res.status(500).json({ error: message || 'ডকুমেন্ট বিশ্লেষণ করতে সমস্যা হয়েছে। অনুগ্রহ করে আবার চেষ্টা করুন।' });
  }
});

interface DetectNidCardImage {
  id?: unknown;
  mimeType?: unknown;
  data?: unknown;
}

interface DetectNidRequestBody {
  images?: DetectNidCardImage[];
}

const DETECT_NID_SCHEMA = {
  type: 'object',
  properties: {
    results: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Exact image id provided in the prompt' },
          side: {
            type: 'string',
            enum: ['front', 'back', 'other'],
            description:
              'front = side with person photo, govt emblem, Name, Father, Mother, Date of Birth, NID No; back = side with barcode, address, Blood Group, Issue Date, or 3-line MRZ; other = not an ID card',
          },
          rotation: {
            type: 'integer',
            enum: [0, 90, 180, 270],
            description:
              'Clockwise degrees (0, 90, 180, or 270) needed to rotate the whole photo so the card text reads upright left-to-right',
          },
          found: {
            type: 'boolean',
            description: 'true if a rectangular ID card is clearly visible in the photo',
          },
          topLeft: {
            type: 'object',
            properties: {
              x: { type: 'number', description: '0..1000 horizontal coordinate in the ORIGINAL unrotated image' },
              y: { type: 'number', description: '0..1000 vertical coordinate in the ORIGINAL unrotated image' },
            },
            required: ['x', 'y'],
          },
          topRight: {
            type: 'object',
            properties: {
              x: { type: 'number', description: '0..1000 horizontal coordinate in the ORIGINAL unrotated image' },
              y: { type: 'number', description: '0..1000 vertical coordinate in the ORIGINAL unrotated image' },
            },
            required: ['x', 'y'],
          },
          bottomRight: {
            type: 'object',
            properties: {
              x: { type: 'number', description: '0..1000 horizontal coordinate in the ORIGINAL unrotated image' },
              y: { type: 'number', description: '0..1000 vertical coordinate in the ORIGINAL unrotated image' },
            },
            required: ['x', 'y'],
          },
          bottomLeft: {
            type: 'object',
            properties: {
              x: { type: 'number', description: '0..1000 horizontal coordinate in the ORIGINAL unrotated image' },
              y: { type: 'number', description: '0..1000 vertical coordinate in the ORIGINAL unrotated image' },
            },
            required: ['x', 'y'],
          },
        },
        required: ['id', 'side', 'rotation', 'found', 'topLeft', 'topRight', 'bottomRight', 'bottomLeft'],
      },
    },
  },
  required: ['results'],
};

const DETECT_NID_INSTRUCTION = `You are a precision document scanner corner detector for Bangladesh National ID (NID / Smart Card) photos.
For each provided image, identify:
1. "side":
   - "front": has the cardholder portrait photo, red-green government emblem, "গণপ্রজাতন্ত্রী বাংলাদেশ সরকার" / "National ID Card", Name, Father, Mother, Date of Birth, NID No.
   - "back": has the barcode strip, "ঠিকানা" (Address), Blood Group / Place of Birth / Issue Date, lotus/security seal, or 3-line MRZ code ("I<BGD...").
   - "other": not an NID card.
2. "rotation": clockwise degrees (0, 90, 180, or 270) required to rotate the photo so the card reads normally upright left-to-right.
3. "found": true if a physical card rectangle is visible, else false.
4. Exact 4 outer corner coordinates of the physical ID card in the ORIGINAL unrotated image using normalized 0 to 1000 coordinates (x=0 left edge, x=1000 right edge, y=0 top edge, y=1000 bottom edge):
   - "topLeft": the card's upright top-left corner (for FRONT: corner near the red-green govt emblem; for BACK: corner at the left end of the top barcode).
   - "topRight": the card's upright top-right corner (for FRONT: top-right corner above chip/watermark; for BACK: corner at the right end of the top barcode).
   - "bottomRight": the card's upright bottom-right corner (for FRONT: bottom-right near/after NID No; for BACK: bottom-right after the MRZ lines).
   - "bottomLeft": the card's upright bottom-left corner (for FRONT: bottom-left near signature; for BACK: bottom-left below MRZ start).

Critical accuracy rules:
- Measure tightly onto the exact outer edge of the card itself so ZERO bedsheet, table, desk, fingers, shadow, or background remains outside the quadrilateral.
- If the card has slightly rounded plastic corners, place each corner point at the exact intersection where the straight horizontal edge and straight vertical edge meet.
- Return exact coordinates for every image id given.`;

function clampNormalized(val: unknown, fallback: number): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  // Support 0..1000 scale (expected) cleanly into 0..1
  const scaled = val > 1.5 ? val / 1000 : val;
  return Math.min(1, Math.max(0, scaled));
}

function sanitizeCornerPoint(raw: unknown, fallback: { x: number; y: number }): { x: number; y: number } {
  if (!raw || typeof raw !== 'object') return fallback;
  const obj = raw as { x?: unknown; y?: unknown };
  return {
    x: clampNormalized(obj.x, fallback.x),
    y: clampNormalized(obj.y, fallback.y),
  };
}

app.post('/api/detect-nid-cards', async (req: Request, res: Response) => {
  try {
    const body = (req.body ?? {}) as DetectNidRequestBody;
    if (!Array.isArray(body.images) || body.images.length === 0) {
      res.status(400).json({ error: 'শনাক্ত করার জন্য কমপক্ষে একটি ছবি প্রয়োজন।' });
      return;
    }
    if (body.images.length > MAX_DOCS_TOTAL) {
      res.status(400).json({ error: `একবারে সর্বোচ্চ ${MAX_DOCS_TOTAL}টি ছবি বিশ্লেষণ করা যাবে।` });
      return;
    }

    const cleanImages: Array<{ id: string; mimeType: string; data: string }> = [];
    for (const item of body.images) {
      if (!item || typeof item !== 'object') continue;
      const id = typeof item.id === 'string' ? item.id.trim().slice(0, 120) : '';
      const mimeRaw = typeof item.mimeType === 'string' ? item.mimeType.toLowerCase().trim() : '';
      const mimeType = mimeRaw === 'image/jpg' ? 'image/jpeg' : mimeRaw;
      const dataRaw = typeof item.data === 'string' ? item.data.trim() : '';
      if (!id || !dataRaw || dataRaw.length > MAX_DOC_BASE64_LEN) continue;
      if (!ALLOWED_MIME_TYPES.has(mimeType) || mimeType === 'application/pdf') {
        res.status(400).json({ error: 'শুধু JPG, PNG বা WebP ছবি শনাক্ত করা যাবে।' });
        return;
      }
      const base64Data = dataRaw.includes(',') ? dataRaw.split(',')[1] : dataRaw;
      cleanImages.push({ id, mimeType, data: base64Data });
    }

    if (cleanImages.length === 0) {
      res.status(400).json({ error: 'কোনো বৈধ ছবি পাওয়া যায়নি।' });
      return;
    }

    type ImageBlock =
      | { type: 'text'; text: string }
      | { type: 'image'; mime_type: string; data: string };

    const input: ImageBlock[] = [
      {
        type: 'text',
        text: `Analyze these ${cleanImages.length} image(s). Return the side (front/back/other), upright clockwise rotation, found boolean, and tight outer 4 card corners (0..1000 scale in the original unrotated image) for each exact image id.`,
      },
    ];

    for (const img of cleanImages) {
      input.push({ type: 'text', text: `Image ID: ${img.id}` });
      input.push({ type: 'image', mime_type: img.mimeType, data: img.data });
    }

    const ai = getGeminiClient();
    const interaction = await callWithRetry(() =>
      ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: DETECT_NID_INSTRUCTION,
        input,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: DETECT_NID_SCHEMA,
        },
      }),
    );

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'কার্ডের কোনা শনাক্ত করা যায়নি। ম্যানুয়ালি ক্রপ করুন।' });
      return;
    }

    const parsed = JSON.parse(rawText) as { results?: unknown };
    const rawResults = Array.isArray(parsed.results) ? parsed.results : [];
    const allowedIds = new Set(cleanImages.map((img) => img.id));

    const results = rawResults
      .map((entry) => {
        if (!entry || typeof entry !== 'object') return null;
        const r = entry as Record<string, unknown>;
        const id = typeof r.id === 'string' ? r.id.trim() : '';
        if (!id || !allowedIds.has(id)) return null;
        const side = r.side === 'front' || r.side === 'back' ? r.side : 'other';
        const rotRaw = Number(r.rotation);
        const rotation = rotRaw === 90 || rotRaw === 180 || rotRaw === 270 ? rotRaw : 0;
        const found = r.found === true;
        const topLeft = sanitizeCornerPoint(r.topLeft, { x: 0.04, y: 0.04 });
        const topRight = sanitizeCornerPoint(r.topRight, { x: 0.96, y: 0.04 });
        const bottomRight = sanitizeCornerPoint(r.bottomRight, { x: 0.96, y: 0.96 });
        const bottomLeft = sanitizeCornerPoint(r.bottomLeft, { x: 0.04, y: 0.96 });
        return {
          id,
          side,
          rotation,
          found,
          corners: [topLeft, topRight, bottomRight, bottomLeft],
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    res.json({ results });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('[/api/detect-nid-cards] Error:', message);
    if (message.includes('GEMINI_API_KEY')) {
      res.status(500).json({ error: 'সার্ভারে Gemini API কী কনফিগার করা নেই।' });
      return;
    }
    if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED')) {
      res.status(403).json({ error: 'Gemini API কী বৈধ নয়।' });
      return;
    }
    if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
      res.status(429).json({ error: 'API কোটা শেষ হয়ে গেছে। ম্যানুয়ালি ক্রপ করুন।' });
      return;
    }
    res.status(500).json({ error: 'স্বয়ংক্রিয় ক্রপ করতে সমস্যা হয়েছে। ম্যানুয়ালি ক্রপ করতে পারেন।' });
  }
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const httpServer = http.createServer(app);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: { server: httpServer },
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
