// =====================================================================
//  CV PHOTO STUDIO ENGINE — Zero-dependency pure browser Canvas API
//  Handles magic-byte validation, EXIF orientation, parameter-only
//  Undo/Redo history, non-destructive preview rendering & optimized export.
// =====================================================================

export const MAX_PHOTO_INPUT_BYTES = 10 * 1024 * 1024; // 10 MB local browser input cap
export const MAX_BACKEND_PHOTO_BYTES = 2 * 1024 * 1024; // 2 MB backend upload cap
export const MAX_BACKEND_PHOTO_PIXELS = 12_000_000; // 12 MP backend pixel cap
// Working canvas cap after resize (<= 2048×2048 ≈ 16 MB RGBA RAM).
// Pre-decode header check caps raw pixel count at 25 MP (<= ~95 MiB RGBA peak during decode)
// BEFORE calling createImageBitmap / Image decode so decompression bombs are rejected cheaply.
export const MAX_SOURCE_EDGE_PX = 2048;
export const MAX_DECODE_PIXELS = 25_000_000;
export const TARGET_EXPORT_LONG_EDGE_PX = 760; // Crisp 600–900px portrait range (<= 0.58 MP)
export const TARGET_EXPORT_MAX_BYTES = 300 * 1024; // Target ~100–300 KB

export const PRIVATE_CV_PORTRAIT_RE = /^\/api\/cvs\/\d+\/portrait\/[a-f0-9]{64}\.(?:jpg|png)$/i;
export const PUBLIC_USER_AVATAR_RE = /^\/api\/users\/\d+\/avatar\/[a-f0-9]{64}\.(?:jpg|png)$/i;

/**
 * Strictly verifies whether a URL is a private CV portrait endpoint owned by this system.
 * Authorization headers may ONLY be sent when this returns true.
 */
export function isPrivateCvPortraitUrl(url) {
  return typeof url === "string" && PRIVATE_CV_PORTRAIT_RE.test(url.trim());
}

export function isSystemUserAvatarUrl(url) {
  return typeof url === "string" && PUBLIC_USER_AVATAR_RE.test(url.trim());
}

export const ALLOWED_PHOTO_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);

export const PHOTO_ASPECT_OPTIONS = [
  { key: "1:1", label: "1:1", ratio: 1 },
  { key: "3:4", label: "3:4", ratio: 3 / 4 },
  { key: "4:5", label: "4:5", ratio: 4 / 5 },
  { key: "free", label: "Tự do", ratio: null },
];

export const PHOTO_FRAME_OPTIONS = [
  { key: "circle", label: "Tròn" },
  { key: "rounded", label: "Bo góc" },
  { key: "square", label: "Vuông" },
  { key: "portrait", label: "Chân dung 3:4" },
];

export const PHOTO_BORDER_OPTIONS = [
  { key: "none", label: "Không viền" },
  { key: "thin", label: "Viền mảnh" },
  { key: "accent", label: "Theo màu mẫu" },
];

export const PHOTO_SIZE_OPTIONS = [
  { key: "sm", label: "Nhỏ", scale: 0.85 },
  { key: "md", label: "Vừa", scale: 1.0 },
  { key: "lg", label: "Lớn", scale: 1.18 },
];

export function getAvatarSizeMultiplier(sizeKey) {
  const found = PHOTO_SIZE_OPTIONS.find((s) => s.key === sizeKey);
  return found ? found.scale : 1.0;
}

export const PHOTO_BG_OPTIONS = [
  { key: "#FFFFFF", label: "Trắng", swatch: "#FFFFFF" },
  { key: "#F1F5F9", label: "Xám sáng", swatch: "#F1F5F9" },
  { key: "#E0F2FE", label: "Xanh nhạt", swatch: "#E0F2FE" },
  { key: "#FEF3C7", label: "Kem", swatch: "#FEF3C7" },
  { key: "transparent", label: "Trong suốt", swatch: "transparent" },
];

export const DEFAULT_PHOTO_STATE = Object.freeze({
  aspect: "1:1",
  freeRatio: 1,
  zoom: 1,
  offsetX: 0, // -1 .. 1 relative to crop box
  offsetY: 0, // -1 .. 1 relative to crop box
  rotate90: 0, // 0 | 90 | 180 | 270
  straighten: 0, // -45 .. 45 degrees
  flipX: false,
  brightness: 0, // -40 .. 40
  contrast: 0, // -40 .. 40
  saturation: 0, // -100 .. 40
  temperature: 0, // -30 .. 30
  grayscale: false,
  frameShape: "rounded",
  frameBorder: "thin",
  framePadding: 0, // 0 | 2 | 4 px
  frameSize: "md", // "sm" | "md" | "lg"
  canvasBg: "#FFFFFF",
});

/**
 * Inspects the first 12 bytes of a file to verify real image format
 * (never trusting file extensions alone; strictly rejects SVG/HTML/arbitrary binaries).
 */
export function sniffImageMagicBytes(bytes) {
  if (!bytes || bytes.length < 12) return null;
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  // JPEG: FF D8 FF
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    b[0] === 0x89 &&
    b[1] === 0x50 &&
    b[2] === 0x4e &&
    b[3] === 0x47 &&
    b[4] === 0x0d &&
    b[5] === 0x0a &&
    b[6] === 0x1a &&
    b[7] === 0x0a
  ) {
    return "image/png";
  }
  // WebP: RIFF....WEBP
  if (
    b[0] === 0x52 &&
    b[1] === 0x49 &&
    b[2] === 0x46 &&
    b[3] === 0x46 &&
    b[8] === 0x57 &&
    b[9] === 0x45 &&
    b[10] === 0x42 &&
    b[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

/**
 * Reads image pixel dimensions directly from binary file headers (PNG IHDR,
 * WebP VP8/VP8L/VP8X, JPEG SOF0-SOF3) BEFORE decoding pixels into RAM.
 * Returns { width, height } or null if dimensions are outside the inspected slice.
 */
export function readImageHeaderDimensions(bytes) {
  if (!bytes || bytes.length < 24) return null;
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength);

  // PNG: IHDR width (bytes 16..19), height (bytes 20..23) big-endian
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) {
    return { width: view.getUint32(16, false), height: view.getUint32(20, false) };
  }

  // WebP: RIFF....WEBP
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45) {
    const chunk = String.fromCharCode(b[12], b[13], b[14], b[15]);
    if (chunk === "VP8X" && b.length >= 30) {
      const w = 1 + (b[24] | (b[25] << 8) | (b[26] << 16));
      const h = 1 + (b[27] | (b[28] << 8) | (b[29] << 16));
      return { width: w, height: h };
    }
    if (chunk === "VP8L" && b.length >= 25) {
      const bits = view.getUint32(21, true);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    if (chunk === "VP8 " && b.length >= 30) {
      return { width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff };
    }
    return null;
  }

  // JPEG: walk markers until SOF0..SOF3 / SOF5..SOF7 / SOF9..SOF11 / SOF13..SOF15
  if (b[0] === 0xff && b[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < b.length) {
      if (b[offset] !== 0xff) {
        offset += 1;
        continue;
      }
      while (offset < b.length && b[offset] === 0xff) offset += 1;
      if (offset >= b.length) break;
      const marker = b[offset++];
      if (marker === 0xd9 || marker === 0xda) break; // EOI or SOS
      if (marker >= 0xd0 && marker <= 0xd8) continue; // standalone markers
      if (offset + 2 > b.length) break;
      const segLen = view.getUint16(offset, false);
      if (segLen < 2) break;
      const isSof =
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf);
      if (isSof && offset + 7 < b.length) {
        const height = view.getUint16(offset + 3, false);
        const width = view.getUint16(offset + 5, false);
        return { width, height };
      }
      offset += segLen;
    }
  }
  return null;
}

/**
 * Validates file size, real magic bytes, AND pre-decode header pixel dimensions before decoding.
 */
export async function validatePhotoFile(file) {
  if (!file) {
    return { ok: false, error: "Chưa chọn tệp ảnh." };
  }
  if (file.type === "image/svg+xml" || /\.svg$/i.test(file.name || "")) {
    return { ok: false, error: "Không hỗ trợ tệp SVG vì lý do bảo mật. Vui lòng dùng JPG, PNG hoặc WebP." };
  }
  if (file.size <= 0) {
    return { ok: false, error: "Tệp ảnh trống hoặc không hợp lệ." };
  }
  if (file.size > MAX_PHOTO_INPUT_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return { ok: false, error: `Ảnh có dung lượng ${mb} MB, vượt giới hạn tối đa 10 MB.` };
  }
  try {
    const headerBuf = await file.slice(0, 65536).arrayBuffer();
    const headerBytes = new Uint8Array(headerBuf);
    const detected = sniffImageMagicBytes(headerBytes);
    if (!detected || !ALLOWED_PHOTO_MIMES.has(detected)) {
      return {
        ok: false,
        error: "Định dạng tệp không hợp lệ. Chỉ hỗ trợ ảnh JPEG, PNG hoặc WebP thực tế.",
      };
    }
    const dims = readImageHeaderDimensions(headerBytes);
    if (dims && dims.width * dims.height > MAX_DECODE_PIXELS) {
      const mp = ((dims.width * dims.height) / 1_000_000).toFixed(1);
      return {
        ok: false,
        error: `Ảnh có độ phân giải ${dims.width}×${dims.height}px (${mp} MP), vượt giới hạn an toàn 25 MP.`,
      };
    }
    return { ok: true, mime: detected, dimensions: dims };
  } catch {
    return { ok: false, error: "Không thể đọc dữ liệu tệp ảnh." };
  }
}

/**
 * Checks whether an avatarUrl is safe to persist to backend/JSON.
 * Strictly blocks blob:, data:, and javascript: URLs so base64 or ephemeral
 * object URLs are NEVER stored in MySQL, localStorage, or CV version history.
 */
export function isPersistableAvatarUrl(url) {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (/^(blob:|data:|javascript:)/i.test(trimmed)) return false;
  if (trimmed.startsWith("/")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function clampNumber(val, min, max) {
  const n = Number(val);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

export function clampPhotoState(raw = {}) {
  const merged = { ...DEFAULT_PHOTO_STATE, ...(raw || {}) };
  const rot = ((Math.round(Number(merged.rotate90) / 90) * 90) % 360 + 360) % 360;
  return {
    aspect: PHOTO_ASPECT_OPTIONS.some((a) => a.key === merged.aspect) ? merged.aspect : "1:1",
    freeRatio: clampNumber(merged.freeRatio, 0.5, 2.0),
    zoom: Number(clampNumber(merged.zoom, 1, 3).toFixed(2)),
    offsetX: Number(clampNumber(merged.offsetX, -1, 1).toFixed(3)),
    offsetY: Number(clampNumber(merged.offsetY, -1, 1).toFixed(3)),
    rotate90: rot,
    straighten: Math.round(clampNumber(merged.straighten, -45, 45)),
    flipX: Boolean(merged.flipX),
    brightness: Math.round(clampNumber(merged.brightness, -40, 40)),
    contrast: Math.round(clampNumber(merged.contrast, -40, 40)),
    saturation: Math.round(clampNumber(merged.saturation, -100, 40)),
    temperature: Math.round(clampNumber(merged.temperature, -30, 30)),
    grayscale: Boolean(merged.grayscale),
    frameShape: PHOTO_FRAME_OPTIONS.some((f) => f.key === merged.frameShape) ? merged.frameShape : "rounded",
    frameBorder: PHOTO_BORDER_OPTIONS.some((b) => b.key === merged.frameBorder) ? merged.frameBorder : "thin",
    framePadding: [0, 2, 4].includes(Number(merged.framePadding)) ? Number(merged.framePadding) : 0,
    frameSize: PHOTO_SIZE_OPTIONS.some((s) => s.key === merged.frameSize) ? merged.frameSize : "md",
    canvasBg: PHOTO_BG_OPTIONS.some((c) => c.key === merged.canvasBg) ? merged.canvasBg : "#FFFFFF",
  };
}

// Parameter-only Undo/Redo history (never duplicates bitmaps in memory)
const MAX_PHOTO_HISTORY = 40;

export function createPhotoHistory(initial = DEFAULT_PHOTO_STATE) {
  return { past: [], present: clampPhotoState(initial), future: [] };
}

export function pushPhotoHistory(history, patchOrNext) {
  const nextRaw = typeof patchOrNext === "function" ? patchOrNext(history.present) : { ...history.present, ...patchOrNext };
  const next = clampPhotoState(nextRaw);
  if (JSON.stringify(next) === JSON.stringify(history.present)) return history;
  return {
    past: [...history.past, history.present].slice(-MAX_PHOTO_HISTORY),
    present: next,
    future: [],
  };
}

/**
 * Updates the current present state in place during continuous gestures
 * (slider drag, pointer pan, pinch-to-zoom) without flooding the Undo stack.
 */
export function updatePhotoPresentTransient(history, patchOrNext) {
  const nextRaw = typeof patchOrNext === "function" ? patchOrNext(history.present) : { ...history.present, ...patchOrNext };
  const next = clampPhotoState(nextRaw);
  if (JSON.stringify(next) === JSON.stringify(history.present)) return history;
  return {
    ...history,
    present: next,
  };
}

/**
 * Commits a completed continuous gesture as ONE single Undo step using the
 * baseline state captured when the gesture began.
 */
export function commitPhotoGestureHistory(history, baselinePresent) {
  if (!baselinePresent) return history;
  const baseline = clampPhotoState(baselinePresent);
  if (JSON.stringify(baseline) === JSON.stringify(history.present)) return history;
  return {
    past: [...history.past, baseline].slice(-MAX_PHOTO_HISTORY),
    present: history.present,
    future: [],
  };
}

export function undoPhotoHistory(history) {
  if (!history.past.length) return history;
  const previous = history.past[history.past.length - 1];
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future].slice(0, MAX_PHOTO_HISTORY),
  };
}

export function redoPhotoHistory(history) {
  if (!history.future.length) return history;
  const next = history.future[0];
  return {
    past: [...history.past, history.present].slice(-MAX_PHOTO_HISTORY),
    present: next,
    future: history.future.slice(1),
  };
}

export function getAspectRatioValue(state, sourceWidth = 1, sourceHeight = 1) {
  const opt = PHOTO_ASPECT_OPTIONS.find((a) => a.key === state.aspect);
  if (opt?.ratio) return opt.ratio;
  if (state.aspect === "free") {
    return clampNumber(state.freeRatio || sourceWidth / Math.max(1, sourceHeight), 0.5, 2.0);
  }
  return 1;
}

/**
 * Computes export pixel dimensions targeting 600–900px on the long edge
 * without upscaling small source images.
 */
export function computeExportDimensions(state, sourceWidth, sourceHeight) {
  const ratio = getAspectRatioValue(state, sourceWidth, sourceHeight);
  const srcLong = Math.max(1, Number(sourceWidth) || 0, Number(sourceHeight) || 0);
  const longEdge = Math.min(TARGET_EXPORT_LONG_EDGE_PX, Math.max(240, srcLong));
  if (ratio >= 1) {
    return { width: Math.round(longEdge), height: Math.max(1, Math.round(longEdge / ratio)) };
  }
  return { width: Math.max(1, Math.round(longEdge * ratio)), height: Math.round(longEdge) };
}

/**
 * Decodes an uploaded File/Blob into a memory-safe downscaled HTMLCanvasElement
 * respecting EXIF orientation via createImageBitmap when available.
 */
export async function decodeSourceToWorkingCanvas(source) {
  let bitmap = null;
  let img = null;
  let objUrl = null;
  try {
    if (typeof createImageBitmap === "function" && source instanceof Blob) {
      try {
        bitmap = await createImageBitmap(source, { imageOrientation: "from-image" });
      } catch {
        bitmap = await createImageBitmap(source);
      }
    }

    let naturalW = 0;
    let naturalH = 0;
    let drawable = null;

    if (bitmap) {
      naturalW = bitmap.width;
      naturalH = bitmap.height;
      drawable = bitmap;
    } else {
      img = new Image();
      if (typeof source === "string") {
        img.crossOrigin = "anonymous";
        img.src = source;
      } else {
        objUrl = URL.createObjectURL(source);
        img.src = objUrl;
      }
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = () => reject(new Error("Không thể giải mã hình ảnh. Hãy thử tệp khác."));
      });
      naturalW = img.naturalWidth || img.width;
      naturalH = img.naturalHeight || img.height;
      drawable = img;
    }

    if (!naturalW || !naturalH) {
      throw new Error("Kích thước ảnh không hợp lệ.");
    }
    if (naturalW * naturalH > MAX_DECODE_PIXELS) {
      throw new Error("Độ phân giải ảnh vượt quá giới hạn an toàn (25 MP). Vui lòng chọn ảnh nhỏ hơn.");
    }

    const scale = Math.min(1, MAX_SOURCE_EDGE_PX / Math.max(naturalW, naturalH));
    const w = Math.max(1, Math.round(naturalW * scale));
    const h = Math.max(1, Math.round(naturalH * scale));

    const workCanvas = document.createElement("canvas");
    workCanvas.width = w;
    workCanvas.height = h;
    const ctx = workCanvas.getContext("2d");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(drawable, 0, 0, w, h);

    return {
      canvas: workCanvas,
      width: w,
      height: h,
      originalWidth: naturalW,
      originalHeight: naturalH,
    };
  } finally {
    if (bitmap && typeof bitmap.close === "function") bitmap.close();
    if (objUrl) URL.revokeObjectURL(objUrl);
  }
}

/**
 * Renders the working source canvas into a target canvas with all non-destructive
 * crop, pan, zoom, rotation, flip, color adjustments, and canvas background applied.
 */
export function renderPhotoToCanvas(targetCanvas, sourceCanvas, rawState, { bypassAdjustments = false } = {}) {
  if (!targetCanvas || !sourceCanvas) return;
  const state = clampPhotoState(rawState);
  const w = targetCanvas.width;
  const h = targetCanvas.height;
  const ctx = targetCanvas.getContext("2d");
  if (!ctx) return;

  ctx.clearRect(0, 0, w, h);

  // Canvas background fill (visible behind transparent PNG/WebP or rotated/unfilled edges)
  if (state.canvasBg && state.canvasBg !== "transparent") {
    ctx.fillStyle = state.canvasBg;
    ctx.fillRect(0, 0, w, h);
  }

  const totalAngleRad = ((state.rotate90 + state.straighten) * Math.PI) / 180;
  const swapAxes = state.rotate90 === 90 || state.rotate90 === 270;
  const effW = swapAxes ? sourceCanvas.height : sourceCanvas.width;
  const effH = swapAxes ? sourceCanvas.width : sourceCanvas.height;

  // Base "cover" scale so image fills crop box cleanly at zoom = 1
  const baseScale = Math.max(w / Math.max(1, effW), h / Math.max(1, effH));
  const finalScale = baseScale * state.zoom;

  // Max pan bounds so user can adjust freely without losing the image completely
  const maxShiftX = Math.max(w * 0.45, (effW * finalScale - w) * 0.5 + w * 0.15);
  const maxShiftY = Math.max(h * 0.45, (effH * finalScale - h) * 0.5 + h * 0.15);
  const tx = w / 2 + state.offsetX * maxShiftX;
  const ty = h / 2 + state.offsetY * maxShiftY;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  if (!bypassAdjustments) {
    const bVal = 100 + state.brightness;
    const cVal = 100 + state.contrast;
    const sVal = state.grayscale ? 0 : 100 + state.saturation;
    ctx.filter = `brightness(${bVal}%) contrast(${cVal}%) saturate(${sVal}%)`;
  } else {
    ctx.filter = "none";
  }

  ctx.translate(tx, ty);
  ctx.rotate(totalAngleRad);
  ctx.scale(state.flipX ? -finalScale : finalScale, finalScale);
  ctx.drawImage(sourceCanvas, -sourceCanvas.width / 2, -sourceCanvas.height / 2);
  ctx.restore();

  // Lightweight color temperature overlay (warm amber / cool sky)
  if (!bypassAdjustments && !state.grayscale && state.temperature !== 0) {
    ctx.save();
    ctx.globalCompositeOperation = "soft-light";
    const alpha = Math.min(0.28, Math.abs(state.temperature) / 100);
    ctx.fillStyle = state.temperature > 0 ? `rgba(255, 168, 76, ${alpha})` : `rgba(86, 168, 255, ${alpha})`;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }
}

/**
 * Exports the edited photo as an optimized Blob via Canvas.toBlob()
 * (strips EXIF, targets ~100–300KB JPEG or PNG when transparent).
 */
export async function exportEditedPhotoBlob(sourceCanvas, rawState) {
  const state = clampPhotoState(rawState);
  const { width, height } = computeExportDimensions(state, sourceCanvas.width, sourceCanvas.height);

  const outCanvas = document.createElement("canvas");
  outCanvas.width = width;
  outCanvas.height = height;
  renderPhotoToCanvas(outCanvas, sourceCanvas, state);

  const wantTransparent = state.canvasBg === "transparent";
  const mime = wantTransparent ? "image/png" : "image/jpeg";

  const toBlobPromise = (type, quality) =>
    new Promise((resolve) => {
      outCanvas.toBlob((blob) => resolve(blob), type, quality);
    });

  let blob = await toBlobPromise(mime, wantTransparent ? undefined : 0.86);
  if (!wantTransparent && blob && blob.size > TARGET_EXPORT_MAX_BYTES) {
    const smaller = await toBlobPromise("image/jpeg", 0.76);
    if (smaller && smaller.size < blob.size) blob = smaller;
  }
  if (!wantTransparent && blob && blob.size > MAX_BACKEND_PHOTO_BYTES) {
    const compact = await toBlobPromise("image/jpeg", 0.65);
    if (compact && compact.size < blob.size) blob = compact;
  }

  // Release canvas backing store promptly
  outCanvas.width = 0;
  outCanvas.height = 0;

  if (!blob) throw new Error("Không thể xuất ảnh đã chỉnh sửa.");
  if (blob.size > MAX_BACKEND_PHOTO_BYTES) {
    throw new Error("Ảnh sau khi xử lý vượt quá 2 MB. Hãy thử chọn nền màu (JPEG) thay vì PNG trong suốt.");
  }
  return {
    blob,
    mime,
    width,
    height,
    sizeKB: Math.max(1, Math.round(blob.size / 1024)),
  };
}

/**
 * Builds a backend-compatible FormData with field "file" and canonical .jpg/.png filename.
 */
export function buildPhotoUploadFormData(blob, mime = "image/jpeg", baseName = "portrait") {
  const isPng = mime === "image/png" || blob?.type === "image/png";
  const ext = isPng ? "png" : "jpg";
  const safeMime = isPng ? "image/png" : "image/jpeg";
  const form = new FormData();
  const file =
    typeof File !== "undefined"
      ? new File([blob], `${baseName}.${ext}`, { type: safeMime })
      : blob;
  form.append("file", file, `${baseName}.${ext}`);
  return form;
}

/**
 * Translates HTTP upload errors into clear, non-technical Vietnamese messages.
 */
export function formatPhotoUploadError(error) {
  const status = error?.status;
  if (status === 413) return "Ảnh vượt quá giới hạn tối đa 2 MB. Vui lòng thử ảnh nhỏ hơn.";
  if (status === 400) return error?.message || "Định dạng ảnh chưa hợp lệ. Hệ thống chỉ hỗ trợ ảnh JPG hoặc PNG.";
  if (status === 409) return "Hồ sơ CV vừa được cập nhật ở một cửa sổ khác. Hãy tải bản mới nhất trước khi lưu ảnh.";
  if (status === 401) return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại để lưu ảnh.";
  if (status === 403) return "Bạn không có quyền cập nhật ảnh cho tài liệu này.";
  return error?.message || "Không thể lưu ảnh lúc này. Vui lòng thử lại.";
}
