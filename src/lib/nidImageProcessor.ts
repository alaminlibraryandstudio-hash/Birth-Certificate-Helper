export interface NormalizedPoint {
  x: number; // 0..1 relative to rotated image width
  y: number; // 0..1 relative to rotated image height
}

export type QuadCorners = [
  NormalizedPoint, // top-left
  NormalizedPoint, // top-right
  NormalizedPoint, // bottom-right
  NormalizedPoint, // bottom-left
];

export type EnhancePreset = 'original' | 'color' | 'bw';

export interface EnhanceSettings {
  preset: EnhancePreset;
  brightness: number; // -50..50
  contrast: number; // -50..80
  saturation: number; // -100..60
  sharpness: number; // 0..100
}

export type A4LayoutMode = 'side-by-side' | 'stacked';
export type A4CardSize = 'actual' | 'large';

export interface A4SheetOptions {
  layout: A4LayoutMode;
  cardSize: A4CardSize;
  showBorder: boolean;
  labelText: string;
  showSideCaptions: boolean;
  showShadow: boolean;
  dpiScale: number; // 1 = ~96dpi preview (794x1123), 3.123 = 300dpi (2480x3508)
}

export const DEFAULT_CORNERS: QuadCorners = [
  { x: 0.04, y: 0.04 },
  { x: 0.96, y: 0.04 },
  { x: 0.96, y: 0.96 },
  { x: 0.04, y: 0.96 },
];

export const ENHANCE_PRESETS: Record<EnhancePreset, EnhanceSettings> = {
  original: {
    preset: 'original',
    brightness: 0,
    contrast: 0,
    saturation: 0,
    sharpness: 0,
  },
  color: {
    preset: 'color',
    brightness: 3,
    contrast: 16,
    saturation: 10,
    sharpness: 52,
  },
  bw: {
    preset: 'bw',
    brightness: 14,
    contrast: 44,
    saturation: -100,
    sharpness: 58,
  },
};

/**
 * Transforms normalized 0..1 corner points from an unrotated photo into
 * the coordinate space of the clockwise-rotated canvas.
 */
export function rotateNormalizedCorners(
  corners: QuadCorners,
  rotationDeg: number,
): QuadCorners {
  const normRot = ((rotationDeg % 360) + 360) % 360;
  return corners.map((p) => {
    const x = Math.min(1, Math.max(0, p.x));
    const y = Math.min(1, Math.max(0, p.y));
    if (normRot === 90) return { x: 1 - y, y: x };
    if (normRot === 180) return { x: 1 - x, y: 1 - y };
    if (normRot === 270) return { x: y, y: 1 - x };
    return { x, y };
  }) as QuadCorners;
}

/**
 * Checks whether a normalized quadrilateral is reasonably large and well-formed
 * (not collapsed or degenerate).
 */
export function isValidCardQuad(corners: QuadCorners): boolean {
  // Shoelace area formula
  let area = 0;
  for (let i = 0; i < 4; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % 4];
    area += a.x * b.y - b.x * a.y;
  }
  const absArea = Math.abs(area) * 0.5;
  if (absArea < 0.05 || absArea > 0.995) return false;
  // Ensure consistent winding (convexity check via cross products)
  const crossSigns: number[] = [];
  for (let i = 0; i < 4; i++) {
    const p0 = corners[i];
    const p1 = corners[(i + 1) % 4];
    const p2 = corners[(i + 2) % 4];
    const dx1 = p1.x - p0.x;
    const dy1 = p1.y - p0.y;
    const dx2 = p2.x - p1.x;
    const dy2 = p2.y - p1.y;
    crossSigns.push(dx1 * dy2 - dy1 * dx2);
  }
  const allPos = crossSigns.every((c) => c > 1e-4);
  const allNeg = crossSigns.every((c) => c < -1e-4);
  return allPos || allNeg;
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('ছবিটি লোড করা যায়নি।'));
    img.src = src;
  });
}

/**
 * Draws an image rotated by 0/90/180/270 degrees onto an offscreen canvas.
 */
export function createRotatedCanvas(
  img: HTMLImageElement,
  rotationDeg: number,
  maxDim = 1800,
): HTMLCanvasElement {
  const normRot = ((rotationDeg % 360) + 360) % 360;
  const swap = normRot === 90 || normRot === 270;
  const origW = img.naturalWidth || img.width;
  const origH = img.naturalHeight || img.height;

  const scale = Math.min(1, maxDim / Math.max(origW, origH));
  const drawW = Math.max(1, Math.round(origW * scale));
  const drawH = Math.max(1, Math.round(origH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = swap ? drawH : drawW;
  canvas.height = swap ? drawW : drawH;

  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((normRot * Math.PI) / 180);
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
  return canvas;
}

/**
 * Solves an 8x8 linear system Ax = b via Gaussian elimination with partial pivoting.
 */
function solveLinear8(matrix: number[][], rhs: number[]): number[] | null {
  const n = 8;
  const A = matrix.map((row, i) => [...row, rhs[i]]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxVal = Math.abs(A[col][col]);
    for (let r = col + 1; r < n; r++) {
      const v = Math.abs(A[r][col]);
      if (v > maxVal) {
        maxVal = v;
        pivotRow = r;
      }
    }
    if (maxVal < 1e-10) return null;
    if (pivotRow !== col) {
      const tmp = A[col];
      A[col] = A[pivotRow];
      A[pivotRow] = tmp;
    }

    const pivot = A[col][col];
    for (let j = col; j <= n; j++) {
      A[col][j] /= pivot;
    }

    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = A[r][col];
      for (let j = col; j <= n; j++) {
        A[r][j] -= factor * A[col][j];
      }
    }
  }

  return A.map((row) => row[n]);
}

/**
 * Computes the homography matrix mapping destination rectangle (0..w, 0..h)
 * back to the source quadrilateral points (in source pixel coordinates).
 */
export function computeHomographyDstToSrc(
  dstW: number,
  dstH: number,
  srcPts: Array<{ x: number; y: number }>,
): number[] | null {
  const dstPts = [
    { x: 0, y: 0 },
    { x: dstW, y: 0 },
    { x: dstW, y: dstH },
    { x: 0, y: dstH },
  ];

  const A: number[][] = [];
  const b: number[] = [];

  for (let i = 0; i < 4; i++) {
    const { x, y } = dstPts[i];
    const { x: u, y: v } = srcPts[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }

  const h = solveLinear8(A, b);
  if (!h) return null;
  return [...h, 1];
}

/**
 * Warps the selected quad from srcCanvas into a straight CR80 NID card canvas
 * using inverse homography and bilinear interpolation.
 */
export function warpQuadToCardCanvas(
  srcCanvas: HTMLCanvasElement,
  corners: QuadCorners,
  outW = 1011,
  outH = 638,
): HTMLCanvasElement {
  const dst = document.createElement('canvas');
  dst.width = outW;
  dst.height = outH;
  const dstCtx = dst.getContext('2d');
  const srcCtx = srcCanvas.getContext('2d');
  if (!dstCtx || !srcCtx) return dst;

  const srcW = srcCanvas.width;
  const srcH = srcCanvas.height;

  const srcPts = corners.map((p) => ({
    x: p.x * (srcW - 1),
    y: p.y * (srcH - 1),
  }));

  const H = computeHomographyDstToSrc(outW - 1, outH - 1, srcPts);
  if (!H) {
    dstCtx.drawImage(srcCanvas, 0, 0, outW, outH);
    return dst;
  }

  const srcData = srcCtx.getImageData(0, 0, srcW, srcH).data;
  const dstImg = dstCtx.createImageData(outW, outH);
  const dstData = dstImg.data;

  const [h0, h1, h2, h3, h4, h5, h6, h7] = H;

  for (let y = 0; y < outH; y++) {
    const h1y = h1 * y + h2;
    const h4y = h4 * y + h5;
    const h7y = h7 * y + 1;
    let dstIdx = y * outW * 4;

    for (let x = 0; x < outW; x++) {
      const denom = h6 * x + h7y;
      const sx = (h0 * x + h1y) / denom;
      const sy = (h3 * x + h4y) / denom;

      if (sx >= 0 && sx < srcW - 1 && sy >= 0 && sy < srcH - 1) {
        const x0 = Math.floor(sx);
        const y0 = Math.floor(sy);
        const fx = sx - x0;
        const fy = sy - y0;
        const fx1 = 1 - fx;
        const fy1 = 1 - fy;

        const w00 = fx1 * fy1;
        const w10 = fx * fy1;
        const w01 = fx1 * fy;
        const w11 = fx * fy;

        const i00 = (y0 * srcW + x0) * 4;
        const i10 = i00 + 4;
        const i01 = i00 + srcW * 4;
        const i11 = i01 + 4;

        dstData[dstIdx] =
          srcData[i00] * w00 +
          srcData[i10] * w10 +
          srcData[i01] * w01 +
          srcData[i11] * w11;
        dstData[dstIdx + 1] =
          srcData[i00 + 1] * w00 +
          srcData[i10 + 1] * w10 +
          srcData[i01 + 1] * w01 +
          srcData[i11 + 1] * w11;
        dstData[dstIdx + 2] =
          srcData[i00 + 2] * w00 +
          srcData[i10 + 2] * w10 +
          srcData[i01 + 2] * w01 +
          srcData[i11 + 2] * w11;
        dstData[dstIdx + 3] = 255;
      } else {
        dstData[dstIdx] = 255;
        dstData[dstIdx + 1] = 255;
        dstData[dstIdx + 2] = 255;
        dstData[dstIdx + 3] = 255;
      }
      dstIdx += 4;
    }
  }

  dstCtx.putImageData(dstImg, 0, 0);
  return dst;
}

function clampByte(v: number): number {
  return v < 0 ? 0 : v > 255 ? 255 : v;
}

/**
 * Applies Photoshop-style Brightness, Contrast, Saturation, B&W paper clean-up,
 * and unsharp-mask sharpness directly on a card canvas.
 */
export function applyEnhancement(
  inputCanvas: HTMLCanvasElement,
  settings: EnhanceSettings,
): HTMLCanvasElement {
  const w = inputCanvas.width;
  const h = inputCanvas.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;

  const inCtx = inputCanvas.getContext('2d');
  const outCtx = out.getContext('2d');
  if (!inCtx || !outCtx) return out;

  const isNeutral =
    settings.preset === 'original' &&
    settings.brightness === 0 &&
    settings.contrast === 0 &&
    settings.saturation === 0 &&
    settings.sharpness === 0;

  if (isNeutral) {
    outCtx.drawImage(inputCanvas, 0, 0);
    return out;
  }

  const srcImg = inCtx.getImageData(0, 0, w, h);
  const src = srcImg.data;
  const dstImg = outCtx.createImageData(w, h);
  const dst = dstImg.data;

  const brightnessOffset = settings.brightness * 2.1;
  const cVal = settings.contrast * 2.2;
  const contrastFactor = (259 * (cVal + 255)) / (255 * (259 - cVal));
  const satFactor = 1 + settings.saturation / 100;
  const isBW = settings.preset === 'bw';

  // Auto-level subtle lift: keep color preset natural (never blow out mint/pink security patterns)
  let whitePoint = 255;
  if (settings.preset === 'bw' || settings.preset === 'color') {
    const hist = new Uint32Array(256);
    const step = 4 * 8; // sample every 8th pixel for speed
    for (let i = 0; i < src.length; i += step) {
      const lum = Math.round(0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2]);
      hist[lum]++;
    }
    const totalSamples = Math.floor(src.length / step);
    const percentile = isBW ? 0.94 : 0.98;
    const target = Math.floor(totalSamples * percentile);
    let acc = 0;
    for (let b = 0; b < 256; b++) {
      acc += hist[b];
      if (acc >= target) {
        whitePoint = Math.max(isBW ? 165 : 195, b);
        break;
      }
    }
  }
  const wpGain =
    settings.preset === 'original'
      ? 1
      : isBW
        ? Math.min(1.42, 248 / whitePoint)
        : Math.min(1.14, 238 / whitePoint);

  for (let i = 0; i < src.length; i += 4) {
    let r = src[i] * wpGain + brightnessOffset;
    let g = src[i + 1] * wpGain + brightnessOffset;
    let b = src[i + 2] * wpGain + brightnessOffset;

    r = contrastFactor * (r - 128) + 128;
    g = contrastFactor * (g - 128) + 128;
    b = contrastFactor * (b - 128) + 128;

    const gray = 0.299 * r + 0.587 * g + 0.114 * b;

    if (isBW) {
      // Gentle S-curve / paper-white lift for crisp photocopy readability
      let luma = gray;
      if (luma > 205) luma = 205 + (luma - 205) * 1.45;
      if (luma < 90) luma = luma * 0.85;
      const v = clampByte(luma);
      dst[i] = v;
      dst[i + 1] = v;
      dst[i + 2] = v;
    } else {
      dst[i] = clampByte(gray + (r - gray) * satFactor);
      dst[i + 1] = clampByte(gray + (g - gray) * satFactor);
      dst[i + 2] = clampByte(gray + (b - gray) * satFactor);
    }
    dst[i + 3] = 255;
  }

  // Optional 3x3 sharpening pass (gentle unsharp filter for razor-sharp NID text)
  if (settings.sharpness > 0) {
    const amount = (settings.sharpness / 100) * 0.85;
    const copy = new Uint8ClampedArray(dst);
    const rowStride = w * 4;

    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * rowStride + x * 4;
        for (let c = 0; c < 3; c++) {
          const center = copy[idx + c];
          const avg =
            (copy[idx - 4 + c] +
              copy[idx + 4 + c] +
              copy[idx - rowStride + c] +
              copy[idx + rowStride + c]) *
            0.25;
          dst[idx + c] = clampByte(center + (center - avg) * amount);
        }
      }
    }
  }

  outCtx.putImageData(dstImg, 0, 0);
  return out;
}

/**
 * Renders Front and Back NID canvases onto a true A4 (210mm x 297mm) white sheet.
 */
export function renderA4Sheet(
  frontCanvas: HTMLCanvasElement | null,
  backCanvas: HTMLCanvasElement | null,
  options: A4SheetOptions,
): HTMLCanvasElement {
  // Base 96dpi A4 = 794 x 1123; 300dpi A4 = 2480 x 3508
  const baseW = 794;
  const baseH = 1123;
  const scale = options.dpiScale;
  const pageW = Math.round(baseW * scale);
  const pageH = Math.round(baseH * scale);

  const page = document.createElement('canvas');
  page.width = pageW;
  page.height = pageH;
  const ctx = page.getContext('2d');
  if (!ctx) return page;

  // Crisp pure white A4 paper background
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, pageW, pageH);

  // CR80 ID card aspect ratio: 85.6mm x 53.98mm
  const pxPerMm = pageW / 210;
  const hasTwo = Boolean(frontCanvas && backCanvas);

  let cardMmW = options.cardSize === 'large' ? 115 : 85.6;
  if (options.layout === 'side-by-side' && hasTwo) {
    // Fit two cards comfortably side-by-side within 210mm width with margins & center gap
    cardMmW = options.cardSize === 'large' ? 94 : 85.6;
  } else if (options.layout === 'stacked') {
    cardMmW = options.cardSize === 'large' ? 115 : 85.6;
  }

  const cardW = Math.round(cardMmW * pxPerMm);
  const cardH = Math.round((cardMmW * (53.98 / 85.6)) * pxPerMm);
  const gap = Math.round((options.layout === 'side-by-side' ? 10 : 6.5) * pxPerMm);
  const radius = options.layout === 'stacked' ? 0 : Math.round(1.6 * pxPerMm);

  let startY = Math.round((options.layout === 'stacked' ? 26 : 28) * pxPerMm);

  // Optional clean title line at top of A4
  if (options.labelText.trim()) {
    ctx.fillStyle = '#1b1e1b';
    ctx.font = `600 ${Math.round(5.2 * pxPerMm)}px "Hind Siliguri", "Noto Sans Bengali", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(options.labelText.trim(), pageW / 2, Math.round(16 * pxPerMm));
    startY = Math.round(30 * pxPerMm);
  }

  const drawCardAt = (
    card: HTMLCanvasElement,
    x: number,
    y: number,
    caption: string,
  ) => {
    ctx.save();
    if (options.showShadow) {
      ctx.shadowColor = 'rgba(0, 0, 0, 0.14)';
      ctx.shadowBlur = Math.round(3.5 * pxPerMm);
      ctx.shadowOffsetX = 0;
      ctx.shadowOffsetY = Math.round(1.2 * pxPerMm);
      ctx.fillStyle = '#ffffff';
      roundRectPath(ctx, x, y, cardW, cardH, radius);
      ctx.fill();
      ctx.shadowColor = 'transparent';
    }

    roundRectPath(ctx, x, y, cardW, cardH, radius);
    ctx.clip();
    ctx.drawImage(card, x, y, cardW, cardH);
    ctx.restore();

    if (options.showBorder) {
      ctx.save();
      ctx.strokeStyle = '#9b968b';
      ctx.lineWidth = Math.max(1, Math.round(0.32 * pxPerMm));
      roundRectPath(ctx, x, y, cardW, cardH, radius);
      ctx.stroke();
      ctx.restore();
    }

    if (options.showSideCaptions && caption) {
      ctx.save();
      ctx.fillStyle = '#5c5a54';
      ctx.font = `500 ${Math.round(3.6 * pxPerMm)}px "Hind Siliguri", "Noto Sans Bengali", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillText(caption, x + cardW / 2, y + cardH + Math.round(2.5 * pxPerMm));
      ctx.restore();
    }
  };

  if (options.layout === 'side-by-side') {
    const totalW = hasTwo ? cardW * 2 + gap : cardW;
    const x1 = Math.round((pageW - totalW) / 2);
    if (frontCanvas) {
      drawCardAt(frontCanvas, x1, startY, 'সামনের পাশ (Front)');
    }
    if (backCanvas) {
      const x2 = hasTwo ? x1 + cardW + gap : x1;
      drawCardAt(backCanvas, x2, startY, 'পিছনের পাশ (Back)');
    }
  } else {
    const x = Math.round((pageW - cardW) / 2);
    const captionGap = options.showSideCaptions ? Math.round(8 * pxPerMm) : 0;
    if (frontCanvas) {
      drawCardAt(frontCanvas, x, startY, 'সামনের পাশ (Front)');
    }
    if (backCanvas) {
      const y2 = frontCanvas ? startY + cardH + gap + captionGap : startY;
      drawCardAt(backCanvas, x, y2, 'পিছনের পাশ (Back)');
    }
  }

  return page;
}

function roundRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/**
 * Prints an A4 image data URL cleanly via a hidden iframe (never window.open).
 */
export function printA4DataUrl(dataUrl: string): void {
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(`<!doctype html>
<html>
<head>
<meta charset="utf-8" />
<title>NID A4 Print</title>
<style>
  @page { size: A4 portrait; margin: 0; }
  html, body { margin: 0; padding: 0; width: 210mm; height: 297mm; background: #fff; }
  img { width: 210mm; height: 297mm; display: block; object-fit: contain; }
</style>
</head>
<body>
  <img src="${dataUrl}" onload="setTimeout(function(){ window.focus(); window.print(); }, 120);" />
</body>
</html>`);
  doc.close();

  window.setTimeout(() => {
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  }, 60_000);
}
