import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  FolderOpen,
  Loader2,
  LogIn,
  LogOut,
  Plus,
  Printer,
  Sparkles,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { ApplicationForm } from './components/ApplicationForm';
import { CompactPreviewModal } from './components/CompactPreviewModal';
import { MobileBottomNav } from './components/MobileBottomNav';
import { NidA4EditorModal } from './components/NidA4EditorModal';
import { OfflineBanner } from './components/OfflineBanner';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SavedApplications } from './components/SavedApplications';
import { UploadZone } from './components/UploadZone';
import {
  createApplication,
  deleteApplication,
  listUserApplications,
  updateApplication,
  updateApplicationStatus,
} from './lib/applications';
import { auth, googleProvider } from './lib/firebase';
import {
  buildAllTextSummary,
  copyToClipboard,
  downloadApplicationSheet,
  getUserInitials,
  normalizeEnglishName,
} from './lib/formatters';
import {
  EMPTY_FIELDS,
  type ApplicationStatus,
  type BirthApplicationFields,
  type BirthApplicationRecord,
  type DocCategory,
  type UploadedDoc,
} from './types';

type ActiveTab = 'new' | 'saved';

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'application/pdf',
]);
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_DOCS_TOTAL = 12;

interface ToastState {
  id: number;
  message: string;
  tone: 'success' | 'error' | 'info';
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('ফাইল পড়া যায়নি।'));
    reader.readAsDataURL(file);
  });
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('new');

  // Auth state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);

  // Saved records state
  const [savedRecords, setSavedRecords] = useState<BirthApplicationRecord[]>([]);
  const [isLoadingRecords, setIsLoadingRecords] = useState(false);

  // Active editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingStatus, setEditingStatus] = useState<ApplicationStatus>('draft');
  const [fields, setFields] = useState<BirthApplicationFields>(EMPTY_FIELDS);
  const [isSaving, setIsSaving] = useState(false);
  const [allCopied, setAllCopied] = useState(false);

  // Upload state
  const [activeZone, setActiveZone] = useState<DocCategory>('applicant');
  const [docsByCategory, setDocsByCategory] = useState<Record<DocCategory, UploadedDoc[]>>({
    applicant: [],
    father: [],
    mother: [],
  });
  const [previewDoc, setPreviewDoc] = useState<UploadedDoc | null>(null);
  const [a4StudioCategory, setA4StudioCategory] = useState<DocCategory | null>(null);
  const [isCompactPreviewOpen, setIsCompactPreviewOpen] = useState(false);

  // AI extraction state
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [extractWarnings, setExtractWarnings] = useState<string[]>([]);

  // Toast
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback(
    (message: string, tone: ToastState['tone'] = 'success') => {
      const id = Date.now();
      setToast({ id, message, tone });
      window.setTimeout(() => {
        setToast((prev) => (prev?.id === id ? null : prev));
      }, 3200);
    },
    [],
  );

  // Subscribe to Firebase Auth
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Load saved applications when authenticated
  const refreshRecords = useCallback(async (uid: string) => {
    setIsLoadingRecords(true);
    try {
      const rows = await listUserApplications(uid);
      setSavedRecords(rows);
    } catch (err) {
      console.error(err);
      showToast('সংরক্ষিত আবেদন লোড করতে সমস্যা হয়েছে।', 'error');
    } finally {
      setIsLoadingRecords(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (!authReady) return;
    if (!user?.uid) {
      setSavedRecords([]);
      return;
    }
    void refreshRecords(user.uid);
  }, [authReady, user?.uid, refreshRecords]);

  const totalDocs =
    docsByCategory.applicant.length +
    docsByCategory.father.length +
    docsByCategory.mother.length;

  const addFilesToZone = useCallback(
    async (category: DocCategory, incomingFiles: File[]) => {
      const currentTotal =
        docsByCategory.applicant.length +
        docsByCategory.father.length +
        docsByCategory.mother.length;
      const availableSlots = MAX_DOCS_TOTAL - currentTotal;

      if (availableSlots <= 0) {
        showToast(`একবারে সর্বোচ্চ ${MAX_DOCS_TOTAL}টি ডকুমেন্ট আপলোড করা যাবে।`, 'error');
        return;
      }

      const accepted: UploadedDoc[] = [];
      for (const file of incomingFiles.slice(0, availableSlots)) {
        const mime = file.type === 'image/jpg' ? 'image/jpeg' : file.type;
        if (!ALLOWED_TYPES.has(mime)) {
          showToast(`"${file.name}" সমর্থিত ফরম্যাট নয়। শুধু JPG, PNG, WebP বা PDF দিন।`, 'error');
          continue;
        }
        if (file.size > MAX_FILE_BYTES) {
          showToast(`"${file.name}" ফাইলটি ১০ MB-এর চেয়ে বড়।`, 'error');
          continue;
        }
        try {
          const dataUrl = await readFileAsDataUrl(file);
          const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
          accepted.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            name: file.name || `pasted-image-${Date.now()}.png`,
            mimeType: mime,
            size: file.size,
            previewUrl: dataUrl,
            base64,
          });
        } catch {
          showToast(`"${file.name}" পড়া যায়নি।`, 'error');
        }
      }

      if (accepted.length > 0) {
        setDocsByCategory((prev) => ({
          ...prev,
          [category]: [...prev[category], ...accepted],
        }));
        setExtractError(null);
        const label =
          category === 'applicant'
            ? 'আবেদনকারীর ডকুমেন্ট'
            : category === 'father'
              ? 'বাবার ডকুমেন্ট'
              : 'মায়ের ডকুমেন্ট';
        showToast(`${accepted.length}টি ফাইল "${label}" ঘরে যোগ হয়েছে।`, 'info');
      }
    },
    [docsByCategory, showToast],
  );

  // Global Ctrl+V paste handler for images
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (activeTab !== 'new') return;
      const items = e.clipboardData?.items;
      if (!items) return;

      const imageFiles: File[] = [];
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            const ext = item.type.split('/')[1] || 'png';
            const renamed = new File([file], `screenshot-${Date.now()}.${ext}`, {
              type: item.type,
            });
            imageFiles.push(renamed);
          }
        }
      }
      if (imageFiles.length > 0) {
        e.preventDefault();
        void addFilesToZone(activeZone, imageFiles);
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [activeTab, activeZone, addFilesToZone]);

  const handlePasteButton = async (category: DocCategory) => {
    if (!navigator.clipboard || typeof navigator.clipboard.read !== 'function') {
      showToast('সরাসরি Ctrl+V চাপুন — এই ব্রাউজারে ক্লিপবোর্ড বাটন সমর্থিত নয়।', 'info');
      return;
    }
    try {
      const items = await navigator.clipboard.read();
      const imageFiles: File[] = [];
      for (const item of items) {
        const imgType = item.types.find((t) => t.startsWith('image/'));
        if (imgType) {
          const blob = await item.getType(imgType);
          const ext = imgType.split('/')[1] || 'png';
          imageFiles.push(
            new File([blob], `clipboard-${Date.now()}.${ext}`, { type: imgType }),
          );
        }
      }
      if (imageFiles.length === 0) {
        showToast('ক্লিপবোর্ডে কোনো ছবি পাওয়া যায়নি। ছবি কপি করে আবার চেষ্টা করুন।', 'info');
        return;
      }
      await addFilesToZone(category, imageFiles);
    } catch {
      showToast('অনুগ্রহ করে সরাসরি Ctrl+V চেপে ছবিটি পেস্ট করুন।', 'info');
    }
  };

  const removeDoc = (category: DocCategory, id: string) => {
    setDocsByCategory((prev) => ({
      ...prev,
      [category]: prev[category].filter((d) => d.id !== id),
    }));
  };

  const handleExtract = async () => {
    if (totalDocs === 0) {
      showToast('তথ্য বের করতে কমপক্ষে একটি ডকুমেন্ট আপলোড করুন।', 'info');
      return;
    }
    setIsExtracting(true);
    setExtractError(null);
    setExtractWarnings([]);

    try {
      const payload = {
        applicantDocs: docsByCategory.applicant.map((d) => ({
          name: d.name,
          mimeType: d.mimeType,
          data: d.base64,
        })),
        fatherDocs: docsByCategory.father.map((d) => ({
          name: d.name,
          mimeType: d.mimeType,
          data: d.base64,
        })),
        motherDocs: docsByCategory.mother.map((d) => ({
          name: d.name,
          mimeType: d.mimeType,
          data: d.base64,
        })),
      };

      const res = await fetch('/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const body = (await res.json()) as {
        data?: Partial<BirthApplicationFields>;
        warnings?: string[];
        error?: string;
      };

      if (!res.ok) {
        throw new Error(body.error || 'তথ্য বের করতে সমস্যা হয়েছে।');
      }

      if (body.data) {
        setFields((prev) => {
          const next = { ...prev };
          for (const key of Object.keys(body.data!) as Array<keyof BirthApplicationFields>) {
            const extractedVal = body.data![key];
            if (typeof extractedVal === 'string' && extractedVal.trim() !== '') {
              if (key === 'applicantGender') {
                if (
                  extractedVal === 'পুরুষ' ||
                  extractedVal === 'মহিলা' ||
                  extractedVal === 'অন্যান্য'
                ) {
                  next.applicantGender = extractedVal;
                }
              } else {
                next[key] = extractedVal;
              }
            }
          }
          if (next.applicantNameEn) {
            next.applicantNameEn = normalizeEnglishName(
              next.applicantNameEn,
              next.applicantNameBn,
            );
          }
          if (next.fatherNameEn) {
            next.fatherNameEn = normalizeEnglishName(
              next.fatherNameEn,
              next.fatherNameBn,
            );
          }
          if (next.motherNameEn) {
            next.motherNameEn = normalizeEnglishName(
              next.motherNameEn,
              next.motherNameBn,
            );
          }
          return next;
        });
      }

      if (Array.isArray(body.warnings) && body.warnings.length > 0) {
        setExtractWarnings(body.warnings);
      }

      showToast('এআই তথ্য বের করে ফর্মে বসিয়ে দিয়েছে। সংরক্ষণের আগে যাচাই করুন।', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ডকুমেন্ট বিশ্লেষণ করতে সমস্যা হয়েছে।';
      setExtractError(msg);
      showToast(msg, 'error');
    } finally {
      setIsExtracting(false);
    }
  };

  const handleFieldChange = <K extends keyof BirthApplicationFields>(
    key: K,
    value: BirthApplicationFields[K],
  ) => {
    setFields((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'applicantNameEn') {
        next.applicantNameEn = normalizeEnglishName(String(value), prev.applicantNameBn, true);
      } else if (key === 'fatherNameEn') {
        next.fatherNameEn = normalizeEnglishName(String(value), prev.fatherNameBn, true);
      } else if (key === 'motherNameEn') {
        next.motherNameEn = normalizeEnglishName(String(value), prev.motherNameBn, true);
      } else if (key === 'applicantNameBn' && prev.applicantNameEn) {
        next.applicantNameEn = normalizeEnglishName(prev.applicantNameEn, String(value), true);
      } else if (key === 'fatherNameBn' && prev.fatherNameEn) {
        next.fatherNameEn = normalizeEnglishName(prev.fatherNameEn, String(value), true);
      } else if (key === 'motherNameBn' && prev.motherNameEn) {
        next.motherNameEn = normalizeEnglishName(prev.motherNameEn, String(value), true);
      }
      return next;
    });
  };

  const handleSignIn = async (): Promise<User | null> => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      showToast('সফলভাবে সাইন ইন হয়েছে।', 'success');
      return cred.user;
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        showToast('Google দিয়ে সাইন ইন করা যায়নি। আবার চেষ্টা করুন।', 'error');
      }
      return null;
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setEditingId(null);
      setEditingStatus('draft');
      showToast('সাইন আউট সম্পন্ন হয়েছে।', 'info');
    } catch {
      showToast('সাইন আউট করতে সমস্যা হয়েছে।', 'error');
    }
  };

  const handleSave = async () => {
    const hasAnyValue = Object.values(fields).some((v) => v.trim() !== '');
    if (!hasAnyValue) {
      showToast('সংরক্ষণের আগে কমপক্ষে একটি তথ্য পূরণ করুন।', 'info');
      return;
    }

    let activeUser = user;
    if (!activeUser) {
      activeUser = await handleSignIn();
      if (!activeUser) return;
    }

    const normalizedFields: BirthApplicationFields = {
      ...fields,
      applicantNameEn: normalizeEnglishName(fields.applicantNameEn, fields.applicantNameBn),
      fatherNameEn: normalizeEnglishName(fields.fatherNameEn, fields.fatherNameBn),
      motherNameEn: normalizeEnglishName(fields.motherNameEn, fields.motherNameBn),
    };
    setFields(normalizedFields);

    setIsSaving(true);
    try {
      if (editingId) {
        await updateApplication(editingId, normalizedFields, totalDocs, editingStatus);
        showToast('আবেদনের তথ্য আপডেট করা হয়েছে।', 'success');
      } else {
        const newId = await createApplication(normalizedFields, totalDocs, 'draft');
        setEditingId(newId);
        setEditingStatus('draft');
        showToast('আবেদনটি সফলভাবে সংরক্ষণ করা হয়েছে।', 'success');
      }
      await refreshRecords(activeUser.uid);
    } catch (err) {
      console.error(err);
      showToast('সংরক্ষণ করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleMarkSubmitted = async () => {
    if (!editingId || !user) return;
    const normalizedFields: BirthApplicationFields = {
      ...fields,
      applicantNameEn: normalizeEnglishName(fields.applicantNameEn, fields.applicantNameBn),
      fatherNameEn: normalizeEnglishName(fields.fatherNameEn, fields.fatherNameBn),
      motherNameEn: normalizeEnglishName(fields.motherNameEn, fields.motherNameBn),
    };
    setFields(normalizedFields);
    setIsSaving(true);
    try {
      await updateApplication(editingId, normalizedFields, totalDocs, 'submitted');
      setEditingStatus('submitted');
      showToast('আবেদনটি সম্পন্ন হিসেবে চিহ্নিত হয়েছে।', 'success');
      await refreshRecords(user.uid);
    } catch (err) {
      console.error(err);
      showToast('অবস্থা পরিবর্তন করতে সমস্যা হয়েছে।', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleNewDraft = () => {
    setEditingId(null);
    setEditingStatus('draft');
    setFields(EMPTY_FIELDS);
    setDocsByCategory({ applicant: [], father: [], mother: [] });
    setExtractError(null);
    setExtractWarnings([]);
    setActiveZone('applicant');
    setActiveTab('new');
  };

  const handleEditRecord = (rec: BirthApplicationRecord) => {
    setEditingId(rec.id);
    setEditingStatus(rec.status);
    setFields({
      applicantNameBn: rec.applicantNameBn,
      applicantNameEn: rec.applicantNameEn,
      childOrder: rec.childOrder,
      applicantDob: rec.applicantDob,
      applicantNid: rec.applicantNid,
      applicantGender: rec.applicantGender,
      fatherNameBn: rec.fatherNameBn,
      fatherNameEn: rec.fatherNameEn,
      fatherDob: rec.fatherDob,
      fatherNid: rec.fatherNid,
      fatherBrn: rec.fatherBrn,
      motherNameBn: rec.motherNameBn,
      motherNameEn: rec.motherNameEn,
      motherDob: rec.motherDob,
      motherNid: rec.motherNid,
      motherBrn: rec.motherBrn,
      divisionBn: rec.divisionBn,
      divisionEn: rec.divisionEn,
      districtBn: rec.districtBn,
      districtEn: rec.districtEn,
      upazilaBn: rec.upazilaBn,
      upazilaEn: rec.upazilaEn,
      wardNo: rec.wardNo,
      unionBn: rec.unionBn,
      unionEn: rec.unionEn,
      postOfficeBn: rec.postOfficeBn,
      postOfficeEn: rec.postOfficeEn,
      postCode: rec.postCode,
      villageBn: rec.villageBn,
      villageEn: rec.villageEn,
      houseRoadBn: rec.houseRoadBn,
      houseRoadEn: rec.houseRoadEn,
      notes: rec.notes,
    });
    setDocsByCategory({ applicant: [], father: [], mother: [] });
    setExtractError(null);
    setExtractWarnings([]);
    setActiveTab('new');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleStatus = async (
    rec: BirthApplicationRecord,
    nextStatus: ApplicationStatus,
  ) => {
    if (!user) return;
    try {
      await updateApplicationStatus(rec.id, nextStatus);
      setSavedRecords((prev) =>
        prev.map((item) =>
          item.id === rec.id
            ? { ...item, status: nextStatus, updatedAtMs: Date.now() }
            : item,
        ),
      );
      if (editingId === rec.id) {
        setEditingStatus(nextStatus);
      }
      showToast(
        nextStatus === 'submitted'
          ? 'সম্পন্ন হিসেবে চিহ্নিত হয়েছে।'
          : 'খসড়ায় ফিরিয়ে আনা হয়েছে।',
        'success',
      );
    } catch {
      showToast('অবস্থা পরিবর্তন করা যায়নি।', 'error');
    }
  };

  const handleDeleteRecord = async (id: string) => {
    try {
      await deleteApplication(id);
      setSavedRecords((prev) => prev.filter((item) => item.id !== id));
      if (editingId === id) {
        setEditingId(null);
        setEditingStatus('draft');
      }
      showToast('আবেদনটি মুছে ফেলা হয়েছে।', 'info');
    } catch {
      showToast('আবেদন মুছে ফেলা যায়নি।', 'error');
    }
  };

  const handleCopyAll = async () => {
    const ok = await copyToClipboard(buildAllTextSummary(fields));
    if (ok) {
      setAllCopied(true);
      showToast('সব তথ্য একসাথে কপি হয়েছে।', 'success');
      window.setTimeout(() => setAllCopied(false), 1800);
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-ink flex flex-col">
      {/* Top Bar — clean single-row, three-zone layout */}
      <header className="sticky top-0 z-30 border-b border-border-hairline bg-canvas/95 backdrop-blur-sm no-print">
        <div className="mx-auto flex h-14 md:h-16 max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Brand mark */}
          <button
            type="button"
            onClick={() => setActiveTab('new')}
            className="flex items-center gap-2 text-left whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest/25 rounded-lg"
          >
            <span className="flex h-8 w-8 md:h-9 md:w-9 items-center justify-center rounded-xl bg-forest text-[16px] md:text-[18px] font-bold text-white">
              জ
            </span>
            <span className="text-[15px] md:text-[17px] font-semibold tracking-tight text-ink whitespace-nowrap">
              জন্ম নিবন্ধন সহায়ক
            </span>
          </button>

          {/* Zone 2: Concise single-line navigation (desktop; mobile uses bottom nav) */}
          <nav className="hidden md:flex items-center gap-4">
            <button
              type="button"
              onClick={handleNewDraft}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[14px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'new'
                  ? 'bg-surface-warm text-ink'
                  : 'text-ink-muted hover:text-ink hover:bg-surface-muted'
              }`}
            >
              <Plus className="h-4 w-4 shrink-0" />
              <span>নতুন আবেদন</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('saved')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[14px] font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'saved'
                  ? 'bg-surface-warm text-ink'
                  : 'text-ink-muted hover:text-ink hover:bg-surface-muted'
              }`}
            >
              <FolderOpen className="h-4 w-4 shrink-0" />
              <span>সংরক্ষিত আবেদন</span>
              {user && savedRecords.length > 0 && (
                <span className="font-mono text-[12px] tabular-nums text-ink-muted">
                  ({savedRecords.length})
                </span>
              )}
            </button>
          </nav>

          {/* Zone 3: PWA Install + Auth action / profile */}
          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton compact />
            {authReady && user ? (
              <>
                <div className="hidden sm:flex items-center gap-2 rounded-full border border-border-hairline bg-surface pl-1.5 pr-3.5 py-1 max-w-[180px]">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-warm text-[12px] font-semibold text-ink">
                    {getUserInitials(user.displayName, user.email)}
                  </span>
                  <span className="truncate text-[13px] font-medium text-ink">
                    {user.displayName || user.email}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  title="সাইন আউট করুন"
                  aria-label="সাইন আউট করুন"
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-border-hairline bg-surface text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors cursor-pointer"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="inline-flex items-center gap-1.5 rounded-full border border-border-hairline bg-surface px-3 sm:px-4 py-1.5 sm:py-2 text-[12px] sm:text-[13px] font-medium text-ink hover:border-border-strong hover:bg-surface-muted transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogIn className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-ink-muted shrink-0" />
                <span>সাইন ইন</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 sm:px-6 lg:px-8 pt-6 pb-24 md:py-10">
        {activeTab === 'new' ? (
          <div className="space-y-8">
            {/* Hero / Page Intro */}
            <div className="max-w-2xl">
              <p className="text-[12px] font-medium text-ink-muted mb-1.5">
                {editingId ? 'আবেদন সম্পাদনা' : 'নতুন আবেদন'}
              </p>
              <h1 className="text-[clamp(1.85rem,3.4vw,2.65rem)] font-semibold tracking-tight text-ink leading-[1.2] [text-wrap:balance]">
                ডকুমেন্ট থেকে আবেদনের খসড়া
              </h1>
              <p className="mt-2.5 text-[15px] text-ink-muted leading-relaxed">
                ডকুমেন্ট আপলোড করুন। এআই তথ্যগুলো বের করে নিচের ফর্মে বসিয়ে দেবে, তারপর আপনি যাচাই ও এক ক্লিকে কপি করে সংরক্ষণ করবেন।
              </p>
            </div>

            {/* Document Upload Card */}
            <section className="rounded-2xl border border-border-hairline bg-surface overflow-hidden">
              <div className="px-6 py-5 border-b border-border-hairline">
                <h2 className="text-[17px] font-semibold text-ink">ডকুমেন্ট আপলোড করুন</h2>
                <p className="mt-1 text-[13px] text-ink-muted leading-relaxed">
                  তিনটি ভাগে আলাদা করে ডকুমেন্ট দিন — এতে এআই ঠিক বুঝতে পারে কোন তথ্য কার। JPG, PNG, WebP বা PDF। ছবি কপি করে Ctrl+V চাপলেও যোগ হবে — কোন ঘরে যোগ হবে সেটি ক্লিক করে বেছে নিন।
                </p>
              </div>

              <div className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <UploadZone
                    category="applicant"
                    title="আবেদনকারীর ডকুমেন্ট"
                    subtitle="টিকা কার্ড, হাসপাতালের জন্ম সনদ, স্কুলের প্রত্যয়নপত্র"
                    docs={docsByCategory.applicant}
                    isActive={activeZone === 'applicant'}
                    onActivate={() => setActiveZone('applicant')}
                    onFilesAdded={(files) => void addFilesToZone('applicant', files)}
                    onPasteClick={() => void handlePasteButton('applicant')}
                    onRemoveDoc={(id) => removeDoc('applicant', id)}
                    onPreviewDoc={setPreviewDoc}
                    onOpenA4Studio={() => setA4StudioCategory('applicant')}
                  />
                  <UploadZone
                    category="father"
                    title="বাবার ডকুমেন্ট"
                    subtitle="জাতীয় পরিচয়পত্র (এনআইডি) বা জন্ম নিবন্ধন"
                    docs={docsByCategory.father}
                    isActive={activeZone === 'father'}
                    onActivate={() => setActiveZone('father')}
                    onFilesAdded={(files) => void addFilesToZone('father', files)}
                    onPasteClick={() => void handlePasteButton('father')}
                    onRemoveDoc={(id) => removeDoc('father', id)}
                    onPreviewDoc={setPreviewDoc}
                    onOpenA4Studio={() => setA4StudioCategory('father')}
                  />
                  <UploadZone
                    category="mother"
                    title="মায়ের ডকুমেন্ট"
                    subtitle="জাতীয় পরিচয়পত্র (এনআইডি) বা জন্ম নিবন্ধন"
                    docs={docsByCategory.mother}
                    isActive={activeZone === 'mother'}
                    onActivate={() => setActiveZone('mother')}
                    onFilesAdded={(files) => void addFilesToZone('mother', files)}
                    onPasteClick={() => void handlePasteButton('mother')}
                    onRemoveDoc={(id) => removeDoc('mother', id)}
                    onPreviewDoc={setPreviewDoc}
                    onOpenA4Studio={() => setA4StudioCategory('mother')}
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-6 py-4 border-t border-border-hairline bg-canvas/50">
                <div className="flex items-center gap-2 text-[14px] text-ink-muted">
                  <Sparkles className="h-4 w-4 text-forest shrink-0" />
                  <span>
                    {totalDocs > 0
                      ? `মোট ${totalDocs}টি ডকুমেন্ট প্রস্তুত · এআই তথ্য পড়ে নিচের ফর্মটি নিজেই পূরণ করবে`
                      : 'এআই তথ্য পড়ে নিচের ফর্মটি নিজেই পূরণ করবে'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void handleExtract()}
                  disabled={totalDocs === 0 || isExtracting}
                  className={`inline-flex items-center justify-center gap-2 rounded-full px-6 py-2.5 text-[14px] font-medium transition-colors cursor-pointer whitespace-nowrap disabled:cursor-not-allowed ${
                    totalDocs === 0
                      ? 'bg-surface-warm text-ink-subtle'
                      : 'bg-forest text-white hover:bg-forest-hover disabled:opacity-70'
                  }`}
                >
                  {isExtracting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>তথ্য পড়া হচ্ছে...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>তথ্য বের করুন</span>
                    </>
                  )}
                </button>
              </div>
            </section>

            {/* Extraction Error Banner */}
            {extractError && (
              <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-[14px] text-red-900">
                <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-red-700" />
                <div className="flex-1">{extractError}</div>
                <button
                  type="button"
                  onClick={() => setExtractError(null)}
                  aria-label="বন্ধ করুন"
                  className="text-red-700 hover:text-red-900 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Extraction Warnings Banner */}
            {extractWarnings.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/80 px-5 py-4 text-[13px] text-amber-950">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <div className="flex items-center gap-2 font-semibold">
                    <AlertCircle className="h-4 w-4 text-amber-700 shrink-0" />
                    <span>যাচাইয়ের জন্য কিছু পরামর্শ</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExtractWarnings([])}
                    aria-label="বন্ধ করুন"
                    className="text-amber-700 hover:text-amber-950 cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <ul className="list-disc pl-5 space-y-1 text-amber-900 leading-relaxed">
                  {extractWarnings.map((w, idx) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Structured Form (01 - 04) */}
            <ApplicationForm
              fields={fields}
              onChange={handleFieldChange}
              editingId={editingId}
              editingStatus={editingStatus}
              isSaving={isSaving}
              onPreview={() => setIsCompactPreviewOpen(true)}
              onCopyAll={() => void handleCopyAll()}
              onDownload={() => downloadApplicationSheet(fields)}
              onSave={() => void handleSave()}
              onMarkSubmitted={() => void handleMarkSubmitted()}
              allCopied={allCopied}
            />
          </div>
        ) : (
          <SavedApplications
            isAuthenticated={Boolean(user)}
            isLoading={isLoadingRecords}
            records={savedRecords}
            onSignIn={() => void handleSignIn()}
            onNewApplication={handleNewDraft}
            onEdit={handleEditRecord}
            onToggleStatus={(rec, next) => void handleToggleStatus(rec, next)}
            onDelete={(id) => void handleDeleteRecord(id)}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="mt-10 border-t border-border-hairline py-6 no-print">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-[12px] text-ink-subtle">
          <span>জন্ম নিবন্ধন সহায়ক — দ্রুত কপি-পেস্ট ও যাচাইয়ের ওয়ার্কস্পেস</span>
          <span>অনলাইন পোর্টালে জমা দেওয়ার আগে সব তথ্য মূল ডকুমেন্টের সাথে মিলিয়ে নিন</span>
        </div>
      </footer>

      {/* Document Preview Modal */}
      {previewDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setPreviewDoc(null)}
        >
          <div
            className="w-full max-w-4xl max-h-[90vh] flex flex-col rounded-2xl bg-surface overflow-hidden border border-border-hairline"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-border-hairline">
              <div className="flex items-center gap-2 min-w-0">
                <FileText className="h-4 w-4 text-forest shrink-0" />
                <span className="truncate text-[14px] font-medium text-ink">
                  {previewDoc.name}
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {previewDoc.mimeType.startsWith('image/') && (
                  <button
                    type="button"
                    onClick={() => {
                      const foundCat = (['applicant', 'father', 'mother'] as DocCategory[]).find(
                        (cat) => docsByCategory[cat].some((d) => d.id === previewDoc.id),
                      );
                      setPreviewDoc(null);
                      if (foundCat) {
                        setA4StudioCategory(foundCat);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-forest px-3.5 py-1.5 text-[12px] font-medium text-white hover:bg-forest-hover transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    <span>A4-এ সাজান</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  aria-label="প্রিভিউ বন্ধ করুন"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto bg-surface-muted p-4 flex items-center justify-center">
              {previewDoc.mimeType === 'application/pdf' ? (
                <iframe
                  title={previewDoc.name}
                  src={previewDoc.previewUrl}
                  className="w-full h-[70vh] rounded-lg bg-white border border-border-hairline"
                />
              ) : (
                <img
                  src={previewDoc.previewUrl}
                  alt={previewDoc.name}
                  referrerPolicy="no-referrer"
                  className="max-h-[75vh] w-auto rounded-lg object-contain"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {/* NID A4 Sheet & Enhance Studio Modal */}
      {a4StudioCategory && (
        <NidA4EditorModal
          categoryTitle={
            a4StudioCategory === 'applicant'
              ? 'আবেদনকারীর ডকুমেন্ট'
              : a4StudioCategory === 'father'
                ? 'বাবার ডকুমেন্ট'
                : 'মায়ের ডকুমেন্ট'
          }
          imageDocs={docsByCategory[a4StudioCategory].filter((d) =>
            d.mimeType.startsWith('image/'),
          )}
          onClose={() => setA4StudioCategory(null)}
        />
      )}

      {/* Compact Preview Modal */}
      {isCompactPreviewOpen && (
        <CompactPreviewModal
          fields={{
            ...fields,
            applicantNameEn: normalizeEnglishName(fields.applicantNameEn, fields.applicantNameBn),
            fatherNameEn: normalizeEnglishName(fields.fatherNameEn, fields.fatherNameBn),
            motherNameEn: normalizeEnglishName(fields.motherNameEn, fields.motherNameBn),
          }}
          onClose={() => setIsCompactPreviewOpen(false)}
        />
      )}

      {/* Mobile Bottom Navigation */}
      <MobileBottomNav
        activeTab={activeTab}
        savedCount={user ? savedRecords.length : 0}
        onNew={handleNewDraft}
        onSaved={() => setActiveTab('saved')}
        onPreview={() => setIsCompactPreviewOpen(true)}
        onCopyAll={() => void handleCopyAll()}
      />

      {/* Offline Connectivity Notice */}
      <OfflineBanner />

      {/* Subtle Toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-18 md:bottom-5 right-4 left-4 sm:left-auto z-50 flex items-center gap-2.5 rounded-xl border border-border-hairline bg-surface px-4 py-3 text-[13px] font-medium text-ink shadow-lg no-print sm:max-w-sm"
        >
          {toast.tone === 'success' ? (
            <CheckCircle2 className="h-4 w-4 text-forest shrink-0" />
          ) : toast.tone === 'error' ? (
            <AlertCircle className="h-4 w-4 text-red-700 shrink-0" />
          ) : (
            <Sparkles className="h-4 w-4 text-ink-muted shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
