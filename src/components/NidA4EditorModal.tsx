import {
  ArrowLeftRight,
  Crop,
  Download,
  Loader2,
  Printer,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import {
  applyEnhancement,
  createRotatedCanvas,
  DEFAULT_CORNERS,
  ENHANCE_PRESETS,
  isValidCardQuad,
  loadImageElement,
  printA4DataUrl,
  renderA4Sheet,
  rotateNormalizedCorners,
  warpQuadToCardCanvas,
  type A4CardSize,
  type A4LayoutMode,
  type EnhancePreset,
  type EnhanceSettings,
  type QuadCorners,
} from '../lib/nidImageProcessor';
import type { UploadedDoc } from '../types';

interface NidA4EditorModalProps {
  categoryTitle: string;
  imageDocs: UploadedDoc[];
  onClose: () => void;
}

interface SideTransform {
  docId: string | null;
  rotation: number;
  corners: QuadCorners;
}

function cloneDefaultCorners(): QuadCorners {
  return DEFAULT_CORNERS.map((p) => ({ x: p.x, y: p.y })) as QuadCorners;
}

export function NidA4EditorModal({
  categoryTitle,
  imageDocs,
  onClose,
}: NidA4EditorModalProps) {
  const [frontState, setFrontState] = useState<SideTransform>(() => ({
    docId: imageDocs[0]?.id ?? null,
    rotation: 0,
    corners: cloneDefaultCorners(),
  }));

  const [backState, setBackState] = useState<SideTransform>(() => ({
    docId: imageDocs[1]?.id ?? null,
    rotation: 0,
    corners: cloneDefaultCorners(),
  }));

  // Workspace view mode: A4 live sheet vs 4-corner perspective cropper
  const [viewMode, setViewMode] = useState<'sheet' | 'crop'>('sheet');
  const [cropSide, setCropSide] = useState<'front' | 'back'>('front');

  // Default to Color Enhanced so uploaded phone photos immediately look crisp & print-ready
  const [enhance, setEnhance] = useState<EnhanceSettings>(() => ({
    ...ENHANCE_PRESETS.color,
  }));

  // A4 layout settings — match user's crisp stacked print layout (Front on top, Back on bottom, no captions)
  const [layout, setLayout] = useState<A4LayoutMode>('stacked');
  const [cardSize, setCardSize] = useState<A4CardSize>('large');
  const [showBorder, setShowBorder] = useState(false);
  const [showShadow, setShowShadow] = useState(false);
  const [showSideCaptions, setShowSideCaptions] = useState(false);
  const [labelText, setLabelText] = useState('');

  // Auto-detect status
  const [isAutoDetecting, setIsAutoDetecting] = useState(false);
  const [detectMessage, setDetectMessage] = useState<string>('');
  const autoDetectRanRef = useRef(false);

  // Loaded rotated source canvases cached by docId + rotation
  const [frontSrcCanvas, setFrontSrcCanvas] = useState<HTMLCanvasElement | null>(null);
  const [backSrcCanvas, setBackSrcCanvas] = useState<HTMLCanvasElement | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isRendering, setIsRendering] = useState(false);
  const [a4PreviewUrl, setA4PreviewUrl] = useState<string>('');

  const frontDoc = useMemo(
    () => imageDocs.find((d) => d.id === frontState.docId) ?? null,
    [imageDocs, frontState.docId],
  );
  const backDoc = useMemo(
    () => imageDocs.find((d) => d.id === backState.docId) ?? null,
    [imageDocs, backState.docId],
  );

  // Load & rotate Front source image
  useEffect(() => {
    if (!frontDoc) {
      setFrontSrcCanvas(null);
      return;
    }
    let cancelled = false;
    loadImageElement(frontDoc.previewUrl)
      .then((img) => {
        if (cancelled) return;
        setFrontSrcCanvas(createRotatedCanvas(img, frontState.rotation, 1600));
      })
      .catch(() => {
        if (!cancelled) setFrontSrcCanvas(null);
      });
    return () => {
      cancelled = true;
    };
  }, [frontDoc, frontState.rotation]);

  // Load & rotate Back source image
  useEffect(() => {
    if (!backDoc) {
      setBackSrcCanvas(null);
      return;
    }
    let cancelled = false;
    loadImageElement(backDoc.previewUrl)
      .then((img) => {
        if (cancelled) return;
        setBackSrcCanvas(createRotatedCanvas(img, backState.rotation, 1600));
      })
      .catch(() => {
        if (!cancelled) setBackSrcCanvas(null);
      });
    return () => {
      cancelled = true;
    };
  }, [backDoc, backState.rotation]);

  // Helper to automatically detect Front/Back side, upright rotation, and exact 4 card corners
  const runAutoDetect = useCallback(async () => {
    if (imageDocs.length === 0) return;
    setIsAutoDetecting(true);
    setDetectMessage('কার্ডের ৪ কোনা ও সামনে-পিছনে শনাক্ত হচ্ছে...');
    try {
      const payload = {
        images: imageDocs.slice(0, 8).map((doc) => ({
          id: doc.id,
          mimeType: doc.mimeType,
          data: doc.base64,
        })),
      };
      const res = await fetch('/api/detect-nid-cards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as {
        error?: string;
        results?: Array<{
          id: string;
          side: 'front' | 'back' | 'other';
          rotation: number;
          found: boolean;
          corners: QuadCorners;
        }>;
      };
      if (!res.ok) {
        throw new Error(json.error || 'স্বয়ংক্রিয় ক্রপ করা যায়নি।');
      }
      const results = Array.isArray(json.results) ? json.results : [];
      if (results.length === 0) {
        setDetectMessage('কোনা স্পষ্টভাবে পাওয়া যায়নি। প্রয়োজনে ক্রপ বাটনে গিয়ে ম্যানুয়ালি ঠিক করুন।');
        return;
      }

      const toTransform = (r: (typeof results)[number]): SideTransform => {
        const rotatedCorners =
          r.found && Array.isArray(r.corners) && r.corners.length === 4
            ? rotateNormalizedCorners(r.corners, r.rotation)
            : cloneDefaultCorners();
        return {
          docId: r.id,
          rotation: r.rotation,
          corners: isValidCardQuad(rotatedCorners) ? rotatedCorners : cloneDefaultCorners(),
        };
      };

      const detectedFront = results.find((r) => r.side === 'front');
      const detectedBack = results.find((r) => r.side === 'back');

      if (detectedFront && detectedBack) {
        setFrontState(toTransform(detectedFront));
        setBackState(toTransform(detectedBack));
        setDetectMessage('স্বয়ংক্রিয়ভাবে সামনে উপরে ও পিছনে নিচে ক্রপ করে বসানো হয়েছে।');
      } else if (detectedFront) {
        const fallbackBack = results.find((r) => r.id !== detectedFront.id);
        setFrontState(toTransform(detectedFront));
        if (fallbackBack) setBackState(toTransform(fallbackBack));
        setDetectMessage('কার্ড স্বয়ংক্রিয়ভাবে ক্রপ করা হয়েছে।');
      } else if (detectedBack) {
        const fallbackFront = results.find((r) => r.id !== detectedBack.id);
        if (fallbackFront) setFrontState(toTransform(fallbackFront));
        setBackState(toTransform(detectedBack));
        setDetectMessage('কার্ড স্বয়ংক্রিয়ভাবে ক্রপ করা হয়েছে।');
      } else {
        setFrontState(toTransform(results[0]));
        if (results[1]) setBackState(toTransform(results[1]));
        setDetectMessage('ক্রপ করা হয়েছে। কোনা ঠিক না থাকলে "ক্রপ" বাটনে গিয়ে সামঞ্জস্য করুন।');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'স্বয়ংক্রিয় ক্রপ করা যায়নি।';
      setDetectMessage(msg);
    } finally {
      setIsAutoDetecting(false);
    }
  }, [imageDocs]);

  // Run automatic corner & front/back detection once when modal opens
  useEffect(() => {
    if (autoDetectRanRef.current || imageDocs.length === 0) return;
    autoDetectRanRef.current = true;
    void runAutoDetect();
  }, [imageDocs, runAutoDetect]);

  // Build final A4 canvas helper (reused for screen preview and 300-DPI export)
  const buildSheetData = useCallback(
    (cardOutW: number, cardOutH: number, dpiScale: number) => {
      const fWarped = frontSrcCanvas
        ? applyEnhancement(
            warpQuadToCardCanvas(frontSrcCanvas, frontState.corners, cardOutW, cardOutH),
            enhance,
          )
        : null;
      const bWarped = backSrcCanvas
        ? applyEnhancement(
            warpQuadToCardCanvas(backSrcCanvas, backState.corners, cardOutW, cardOutH),
            enhance,
          )
        : null;

      return renderA4Sheet(fWarped, bWarped, {
        layout,
        cardSize,
        showBorder,
        showShadow,
        showSideCaptions,
        labelText,
        dpiScale,
      });
    },
    [
      frontSrcCanvas,
      backSrcCanvas,
      frontState.corners,
      backState.corners,
      enhance,
      layout,
      cardSize,
      showBorder,
      showShadow,
      showSideCaptions,
      labelText,
    ],
  );

  // Debounced preview render so sliders feel responsive and smooth
  useEffect(() => {
    if (viewMode !== 'sheet') return;
    if (!frontSrcCanvas && !backSrcCanvas) {
      setA4PreviewUrl('');
      return;
    }
    setIsRendering(true);
    const timer = window.setTimeout(() => {
      try {
        const sheet = buildSheetData(760, 480, 1);
        setA4PreviewUrl(sheet.toDataURL('image/png'));
      } finally {
        setIsRendering(false);
      }
    }, 60);
    return () => window.clearTimeout(timer);
  }, [viewMode, frontSrcCanvas, backSrcCanvas, buildSheetData]);

  const handleSwapSides = () => {
    setFrontState(backState);
    setBackState(frontState);
  };

  const handlePreset = (preset: EnhancePreset) => {
    setEnhance({ ...ENHANCE_PRESETS[preset] });
  };

  const handleExport = async (format: 'png' | 'jpeg' | 'print') => {
    if (!frontSrcCanvas && !backSrcCanvas) return;
    setIsExporting(true);
    // Allow React to paint the loading spinner before high-DPI canvas math
    await new Promise((resolve) => window.setTimeout(resolve, 30));
    try {
      // High-res 300 DPI A4 sheet (2480 x 3508 px) with crisp card renders
      const sheet = buildSheetData(1120, 706, 3.123);
      const fileSlug = categoryTitle
        .replace(/[^\p{L}\p{N}_-]+/gu, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 40);

      if (format === 'print') {
        printA4DataUrl(sheet.toDataURL('image/png'));
      } else {
        const mime = format === 'png' ? 'image/png' : 'image/jpeg';
        const dataUrl = format === 'png' ? sheet.toDataURL(mime) : sheet.toDataURL(mime, 0.94);
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = `${fileSlug || 'nid'}-A4-enhanced.${format === 'png' ? 'png' : 'jpg'}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
    } finally {
      setIsExporting(false);
    }
  };

  const activeCropState = cropSide === 'front' ? frontState : backState;
  const activeCropCanvas = cropSide === 'front' ? frontSrcCanvas : backSrcCanvas;
  const updateActiveCropState = (updater: (prev: SideTransform) => SideTransform) => {
    if (cropSide === 'front') {
      setFrontState(updater);
    } else {
      setBackState(updater);
    }
  };

  const openCropFor = (side: 'front' | 'back') => {
    setCropSide(side);
    setViewMode('crop');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="এনআইডি A4 প্রিভিউ ও Enhance স্টুডিও"
        className="w-full max-w-6xl h-[94vh] flex flex-col rounded-2xl border border-border-hairline bg-canvas overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3 border-b border-border-hairline bg-surface shrink-0">
          <div className="min-w-0">
            <h3 className="text-[16px] sm:text-[17px] font-semibold text-ink truncate">
              এনআইডি A4 প্রিভিউ ও Enhance
            </h3>
            <p className="text-[12px] text-ink-muted truncate">
              {categoryTitle} · সামনে ও পিছনের পাশ সোজা করে A4 পেজে প্রিন্ট করুন
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={isExporting || (!frontSrcCanvas && !backSrcCanvas)}
              onClick={() => void handleExport('png')}
              className="inline-flex items-center gap-1.5 rounded-full border border-border-hairline bg-surface px-3.5 py-2 text-[12px] sm:text-[13px] font-medium text-ink hover:bg-surface-muted transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-ink-muted" />
              <span>PNG</span>
            </button>
            <button
              type="button"
              disabled={isExporting || (!frontSrcCanvas && !backSrcCanvas)}
              onClick={() => void handleExport('jpeg')}
              className="inline-flex items-center gap-1.5 rounded-full border border-border-hairline bg-surface px-3.5 py-2 text-[12px] sm:text-[13px] font-medium text-ink hover:bg-surface-muted transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-ink-muted" />
              <span>JPG</span>
            </button>
            <button
              type="button"
              disabled={isExporting || (!frontSrcCanvas && !backSrcCanvas)}
              onClick={() => void handleExport('print')}
              className="inline-flex items-center gap-1.5 rounded-full bg-forest px-4 py-2 text-[12px] sm:text-[13px] font-medium text-white hover:bg-forest-hover transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
            >
              {isExporting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Printer className="h-3.5 w-3.5" />
              )}
              <span>প্রিন্ট (A4)</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="বন্ধ করুন"
              className="flex h-9 w-9 items-center justify-center rounded-full text-ink-muted hover:bg-surface-muted hover:text-ink cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Main Workspace Split */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
          {/* Canvas Viewport */}
          <div className="flex-1 min-h-[280px] flex flex-col bg-surface-muted/80 border-b lg:border-b-0 lg:border-r border-border-hairline overflow-hidden">
            {/* Mode Switcher */}
            <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-border-hairline bg-surface/80 shrink-0">
              <div className="inline-flex items-center gap-1 rounded-xl bg-surface-muted p-1">
                <button
                  type="button"
                  onClick={() => setViewMode('sheet')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] sm:text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    viewMode === 'sheet'
                      ? 'bg-surface text-ink border border-border-hairline'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>A4 পেজ প্রিভিউ</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('crop')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] sm:text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    viewMode === 'crop'
                      ? 'bg-surface text-ink border border-border-hairline'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <Crop className="h-3.5 w-3.5" />
                  <span>ক্রপ ও সোজা করুন</span>
                </button>
              </div>

              {viewMode === 'crop' && (
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setCropSide('front')}
                    className={`rounded-lg px-2.5 py-1 text-[12px] font-medium cursor-pointer transition-colors ${
                      cropSide === 'front'
                        ? 'bg-forest text-white'
                        : 'bg-surface border border-border-hairline text-ink-muted hover:text-ink'
                    }`}
                  >
                    সামনে
                  </button>
                  <button
                    type="button"
                    disabled={!backDoc}
                    onClick={() => setCropSide('back')}
                    className={`rounded-lg px-2.5 py-1 text-[12px] font-medium cursor-pointer transition-colors disabled:opacity-40 ${
                      cropSide === 'back'
                        ? 'bg-forest text-white'
                        : 'bg-surface border border-border-hairline text-ink-muted hover:text-ink'
                    }`}
                  >
                    পিছনে
                  </button>
                </div>
              )}

              {viewMode === 'sheet' && (isRendering || isAutoDetecting) && (
                <span className="inline-flex items-center gap-1.5 text-[12px] text-ink-muted">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-forest" />
                  <span>{isAutoDetecting ? 'অটো ক্রপ হচ্ছে...' : 'আপডেট হচ্ছে'}</span>
                </span>
              )}
            </div>

            {/* Viewport Content */}
            <div className="flex-1 overflow-auto p-4 sm:p-6 flex items-center justify-center">
              {viewMode === 'sheet' ? (
                a4PreviewUrl ? (
                  <div className="relative bg-white shadow-xl border border-border-hairline rounded-sm max-h-full aspect-[210/297] w-auto flex items-center justify-center overflow-hidden">
                    <img
                      src={a4PreviewUrl}
                      alt="A4 NID প্রিভিউ"
                      className="max-h-[calc(94vh-165px)] w-auto object-contain block"
                    />
                  </div>
                ) : (
                  <div className="text-center text-sm text-ink-muted">
                    কোনো ছবি পাওয়া যায়নি। ডান পাশ থেকে ছবি নির্বাচন করুন।
                  </div>
                )
              ) : activeCropCanvas ? (
                <PerspectiveCropper
                  srcCanvas={activeCropCanvas}
                  corners={activeCropState.corners}
                  onChangeCorners={(nextCorners) =>
                    updateActiveCropState((prev) => ({ ...prev, corners: nextCorners }))
                  }
                  onRotateLeft={() =>
                    updateActiveCropState((prev) => ({
                      ...prev,
                      rotation: (prev.rotation - 90 + 360) % 360,
                    }))
                  }
                  onRotateRight={() =>
                    updateActiveCropState((prev) => ({
                      ...prev,
                      rotation: (prev.rotation + 90) % 360,
                    }))
                  }
                  onResetCorners={() =>
                    updateActiveCropState((prev) => ({
                      ...prev,
                      corners: cloneDefaultCorners(),
                    }))
                  }
                  onAutoDetect={() => void runAutoDetect()}
                  isAutoDetecting={isAutoDetecting}
                  onDone={() => setViewMode('sheet')}
                />
              ) : (
                <div className="text-center text-sm text-ink-muted">
                  এই পাশের জন্য কোনো ছবি নির্বাচন করা হয়নি।
                </div>
              )}
            </div>
          </div>

          {/* Right Controls Sidebar */}
          <aside className="w-full lg:w-[340px] shrink-0 overflow-y-auto bg-surface p-4 sm:p-5 space-y-5">
            {/* Side Assignments */}
            <div>
              <div className="flex items-center justify-between gap-1.5 mb-2.5">
                <h4 className="text-[13px] font-semibold text-ink">ছবি বাছাই (উপরে / নিচে)</h4>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={isAutoDetecting || imageDocs.length === 0}
                    onClick={() => void runAutoDetect()}
                    className="inline-flex items-center gap-1 rounded-lg bg-forest-soft px-2 py-1 text-[11px] font-medium text-forest hover:bg-forest/15 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {isAutoDetecting ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <Sparkles className="h-3 w-3" />
                    )}
                    <span>অটো ক্রপ</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSwapSides}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-ink-muted hover:bg-surface-muted hover:text-ink transition-colors cursor-pointer"
                  >
                    <ArrowLeftRight className="h-3 w-3" />
                    <span>অদলবদল</span>
                  </button>
                </div>
              </div>
              {detectMessage && (
                <p className="mb-2.5 rounded-lg border border-border-hairline bg-surface-warm px-2.5 py-1.5 text-[11px] text-ink-muted leading-relaxed">
                  {detectMessage}
                </p>
              )}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <label
                      htmlFor="nid-front-select"
                      className="block text-[11px] text-ink-muted mb-1"
                    >
                      সামনের পাশ (উপরে)
                    </label>
                    <select
                      id="nid-front-select"
                      value={frontState.docId ?? ''}
                      onChange={(e) =>
                        setFrontState({
                          docId: e.target.value || null,
                          rotation: 0,
                          corners: cloneDefaultCorners(),
                        })
                      }
                      className="w-full rounded-lg border border-border-hairline bg-surface px-2.5 py-1.5 text-[13px] text-ink focus:border-forest focus:outline-none"
                    >
                      <option value="">খালি রাখুন</option>
                      {imageDocs.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    disabled={!frontDoc}
                    onClick={() => openCropFor('front')}
                    title="সামনের পাশ ক্রপ ও সোজা করুন"
                    className="mt-5 inline-flex shrink-0 items-center gap-1 rounded-lg border border-border-hairline px-2.5 py-1.5 text-[12px] font-medium text-ink hover:bg-surface-muted cursor-pointer disabled:opacity-40"
                  >
                    <Crop className="h-3.5 w-3.5 text-forest" />
                    <span>ক্রপ</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <label
                      htmlFor="nid-back-select"
                      className="block text-[11px] text-ink-muted mb-1"
                    >
                      পিছনের পাশ (নিচে)
                    </label>
                    <select
                      id="nid-back-select"
                      value={backState.docId ?? ''}
                      onChange={(e) =>
                        setBackState({
                          docId: e.target.value || null,
                          rotation: 0,
                          corners: cloneDefaultCorners(),
                        })
                      }
                      className="w-full rounded-lg border border-border-hairline bg-surface px-2.5 py-1.5 text-[13px] text-ink focus:border-forest focus:outline-none"
                    >
                      <option value="">খালি রাখুন</option>
                      {imageDocs.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    disabled={!backDoc}
                    onClick={() => openCropFor('back')}
                    title="পিছনের পাশ ক্রপ ও সোজা করুন"
                    className="mt-5 inline-flex shrink-0 items-center gap-1 rounded-lg border border-border-hairline px-2.5 py-1.5 text-[12px] font-medium text-ink hover:bg-surface-muted cursor-pointer disabled:opacity-40"
                  >
                    <Crop className="h-3.5 w-3.5 text-forest" />
                    <span>ক্রপ</span>
                  </button>
                </div>
              </div>
              <p className="mt-2 text-[11px] text-ink-subtle leading-relaxed">
                টিপস: প্রিভিউ খুললেই কার্ডের ৪ কোনা স্বয়ংক্রিয়ভাবে ক্রপ করে সামনে উপরে ও পিছনে নিচে বসানো হয়। সামান্য ঠিক করার প্রয়োজন হলে <strong>ক্রপ</strong> বাটনে ক্লিক করুন।
              </p>
            </div>

            <hr className="border-border-hairline" />

            {/* Enhancement Controls */}
            <div>
              <div className="flex items-center justify-between mb-2.5">
                <h4 className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-ink">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-forest" />
                  <span>প্রিন্ট Enhance</span>
                </h4>
                <button
                  type="button"
                  onClick={() => handlePreset('color')}
                  className="text-[11px] font-medium text-ink-muted hover:text-forest cursor-pointer"
                >
                  রিসেট
                </button>
              </div>

              <div className="grid grid-cols-3 gap-1.5 mb-3.5">
                {(
                  [
                    { key: 'original', label: 'স্বাভাবিক' },
                    { key: 'color', label: 'রঙিন স্পষ্ট' },
                    { key: 'bw', label: 'সাদাকালো' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handlePreset(item.key)}
                    className={`rounded-lg py-1.5 px-2 text-[12px] font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                      enhance.preset === item.key
                        ? 'bg-forest text-white border-forest'
                        : 'bg-surface border-border-hairline text-ink hover:bg-surface-muted'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="space-y-2.5">
                <RangeRow
                  label="উজ্জ্বলতা (Brightness)"
                  value={enhance.brightness}
                  min={-40}
                  max={50}
                  onChange={(brightness) =>
                    setEnhance((prev) => ({ ...prev, brightness }))
                  }
                />
                <RangeRow
                  label="কনট্রাস্ট (Contrast)"
                  value={enhance.contrast}
                  min={-30}
                  max={70}
                  onChange={(contrast) =>
                    setEnhance((prev) => ({ ...prev, contrast }))
                  }
                />
                <RangeRow
                  label="তীক্ষ্ণতা (Sharpness)"
                  value={enhance.sharpness}
                  min={0}
                  max={100}
                  onChange={(sharpness) =>
                    setEnhance((prev) => ({ ...prev, sharpness }))
                  }
                />
              </div>
            </div>

            <hr className="border-border-hairline" />

            {/* A4 Layout Settings */}
            <div className="space-y-3">
              <h4 className="text-[13px] font-semibold text-ink">A4 পেজ সাজানো</h4>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setLayout('side-by-side')}
                  className={`rounded-lg py-1.5 px-2 text-[12px] font-medium border transition-colors cursor-pointer ${
                    layout === 'side-by-side'
                      ? 'bg-surface-warm border-forest/50 text-ink'
                      : 'bg-surface border-border-hairline text-ink-muted hover:text-ink'
                  }`}
                >
                  পাশাপাশি
                </button>
                <button
                  type="button"
                  onClick={() => setLayout('stacked')}
                  className={`rounded-lg py-1.5 px-2 text-[12px] font-medium border transition-colors cursor-pointer ${
                    layout === 'stacked'
                      ? 'bg-surface-warm border-forest/50 text-ink'
                      : 'bg-surface border-border-hairline text-ink-muted hover:text-ink'
                  }`}
                >
                  উপর-নিচে
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setCardSize('actual')}
                  className={`rounded-lg py-1.5 px-2 text-[12px] font-medium border transition-colors cursor-pointer ${
                    cardSize === 'actual'
                      ? 'bg-surface-warm border-forest/50 text-ink'
                      : 'bg-surface border-border-hairline text-ink-muted hover:text-ink'
                  }`}
                >
                  আসল মাপ (85mm)
                </button>
                <button
                  type="button"
                  onClick={() => setCardSize('large')}
                  className={`rounded-lg py-1.5 px-2 text-[12px] font-medium border transition-colors cursor-pointer ${
                    cardSize === 'large'
                      ? 'bg-surface-warm border-forest/50 text-ink'
                      : 'bg-surface border-border-hairline text-ink-muted hover:text-ink'
                  }`}
                >
                  বড় মাপ
                </button>
              </div>

              <div>
                <label
                  htmlFor="a4-label-text"
                  className="block text-[11px] text-ink-muted mb-1"
                >
                  পেজের শিরোনাম · ঐচ্ছিক
                </label>
                <input
                  id="a4-label-text"
                  type="text"
                  value={labelText}
                  maxLength={80}
                  onChange={(e) => setLabelText(e.target.value)}
                  placeholder="যেমন: বাবার জাতীয় পরিচয়পত্র"
                  className="w-full rounded-lg border border-border-hairline bg-surface px-2.5 py-1.5 text-[13px] text-ink placeholder:text-ink-subtle focus:border-forest focus:outline-none"
                />
              </div>

              <div className="space-y-1.5 text-[12px] text-ink">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showBorder}
                    onChange={(e) => setShowBorder(e.target.checked)}
                    className="accent-forest h-3.5 w-3.5"
                  />
                  <span>কার্ডের চারপাশে হালকা বর্ডার রাখুন</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showSideCaptions}
                    onChange={(e) => setShowSideCaptions(e.target.checked)}
                    className="accent-forest h-3.5 w-3.5"
                  />
                  <span>নিচে সামনে / পিছনে লেখা রাখুন</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showShadow}
                    onChange={(e) => setShowShadow(e.target.checked)}
                    className="accent-forest h-3.5 w-3.5"
                  />
                  <span>হালকা ছায়া (Shadow) দিন</span>
                </label>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

function RangeRow({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (val: number) => void;
}) {
  return (
    <div>
      <div className="flex items-center justify-between text-[11px] mb-1">
        <span className="text-ink-muted">{label}</span>
        <span className="font-mono tabular-nums text-ink">{value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-forest cursor-pointer h-1.5"
      />
    </div>
  );
}

function PerspectiveCropper({
  srcCanvas,
  corners,
  onChangeCorners,
  onRotateLeft,
  onRotateRight,
  onResetCorners,
  onAutoDetect,
  isAutoDetecting,
  onDone,
}: {
  srcCanvas: HTMLCanvasElement;
  corners: QuadCorners;
  onChangeCorners: (corners: QuadCorners) => void;
  onRotateLeft: () => void;
  onRotateRight: () => void;
  onResetCorners: () => void;
  onAutoDetect: () => void;
  isAutoDetecting: boolean;
  onDone: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [draggingIdx, setDraggingIdx] = useState<number | null>(null);
  const previewUrl = useMemo(() => srcCanvas.toDataURL('image/jpeg', 0.9), [srcCanvas]);

  const updatePointer = useCallback(
    (clientX: number, clientY: number, idx: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0 || rect.height === 0) return;
      const x = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      const y = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
      const next = corners.map((p, i) => (i === idx ? { x, y } : p)) as QuadCorners;
      onChangeCorners(next);
    },
    [corners, onChangeCorners],
  );

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (draggingIdx === null) return;
    e.preventDefault();
    updatePointer(e.clientX, e.clientY, draggingIdx);
  };

  const handlePointerUp = () => {
    setDraggingIdx(null);
  };

  const polygonPoints = corners
    .map((p) => `${p.x * 100},${p.y * 100}`)
    .join(' ');

  return (
    <div className="w-full max-w-2xl flex flex-col items-center gap-3">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={onRotateLeft}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border-hairline bg-surface px-3 py-1.5 text-[12px] font-medium text-ink hover:bg-surface-muted cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>বামে ঘোরান</span>
        </button>
        <button
          type="button"
          onClick={onRotateRight}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border-hairline bg-surface px-3 py-1.5 text-[12px] font-medium text-ink hover:bg-surface-muted cursor-pointer"
        >
          <RotateCw className="h-3.5 w-3.5" />
          <span>ডানে ঘোরান</span>
        </button>
        <button
          type="button"
          onClick={onAutoDetect}
          disabled={isAutoDetecting}
          className="inline-flex items-center gap-1.5 rounded-lg border border-forest/30 bg-forest-soft px-3 py-1.5 text-[12px] font-medium text-forest hover:bg-forest/15 cursor-pointer disabled:opacity-50"
        >
          {isAutoDetecting ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" />
          )}
          <span>অটো ক্রপ</span>
        </button>
        <button
          type="button"
          onClick={onResetCorners}
          className="rounded-lg border border-border-hairline bg-surface px-3 py-1.5 text-[12px] font-medium text-ink-muted hover:text-ink cursor-pointer"
        >
          ৪ কোনা রিসেট
        </button>
        <button
          type="button"
          onClick={onDone}
          className="rounded-lg bg-forest px-3.5 py-1.5 text-[12px] font-medium text-white hover:bg-forest-hover cursor-pointer"
        >
          প্রিভিউ দেখুন
        </button>
      </div>

      <p className="text-[12px] text-ink-muted text-center">
        সবুজ ৪টি পয়েন্ট টেনে এনআইডি কার্ডের ৪টি কোনায় বসান, তারপর <strong>প্রিভিউ দেখুন</strong> চাপুন।
      </p>

      <div
        ref={containerRef}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className="relative select-none touch-none inline-block max-w-full rounded-lg overflow-hidden border border-border-strong bg-black/10"
      >
        <img
          src={previewUrl}
          alt="ক্রপ করার ছবি"
          draggable={false}
          className="max-h-[58vh] w-auto block pointer-events-none"
        />

        {/* SVG quad outline */}
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          <polygon
            points={polygonPoints}
            fill="rgba(26, 62, 49, 0.14)"
            stroke="#1a3e31"
            strokeWidth="0.6"
          />
        </svg>

        {/* 4 draggable corner handles */}
        {corners.map((p, idx) => (
          <button
            key={idx}
            type="button"
            aria-label={`কোনা ${idx + 1} সরান`}
            onPointerDown={(e) => {
              e.stopPropagation();
              (e.currentTarget as HTMLButtonElement).setPointerCapture(e.pointerId);
              setDraggingIdx(idx);
            }}
            style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-forest shadow-md cursor-grab active:cursor-grabbing active:scale-110 transition-transform"
          >
            <span className="h-2 w-2 rounded-full bg-white" />
          </button>
        ))}
      </div>
    </div>
  );
}
