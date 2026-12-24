import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  clampPhotoState,
  commitPhotoGestureHistory,
  computeExportDimensions,
  createPhotoHistory,
  DEFAULT_PHOTO_STATE,
  formatPhotoUploadError,
  getAvatarSizeMultiplier,
  isPersistableAvatarUrl,
  isPrivateCvPortraitUrl,
  isSystemUserAvatarUrl,
  MAX_BACKEND_PHOTO_BYTES,
  MAX_DECODE_PIXELS,
  MAX_PHOTO_INPUT_BYTES,
  MAX_SOURCE_EDGE_PX,
  pushPhotoHistory,
  readImageHeaderDimensions,
  redoPhotoHistory,
  sniffImageMagicBytes,
  undoPhotoHistory,
  updatePhotoPresentTransient,
  validatePhotoFile,
} from "../lib/cv-photo-studio.js";
import {
  createEmptyCvDocument,
  switchCvTemplate,
  toBackendCvPayload,
} from "../lib/cv-builder-v2.js";

test("sniffImageMagicBytes accepts real JPEG, PNG, WebP and rejects SVG/HTML/arbitrary bytes", () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
  const svg = new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'></svg>");

  assert.equal(sniffImageMagicBytes(jpeg), "image/jpeg");
  assert.equal(sniffImageMagicBytes(png), "image/png");
  assert.equal(sniffImageMagicBytes(webp), "image/webp");
  assert.equal(sniffImageMagicBytes(svg), null);
  assert.equal(sniffImageMagicBytes(new Uint8Array([1, 2, 3])), null);
});

test("validatePhotoFile enforces 10 MB limit, blocks SVG, and verifies magic bytes", async () => {
  const svgFile = new File(["<svg></svg>"], "avatar.svg", { type: "image/svg+xml" });
  const rSvg = await validatePhotoFile(svgFile);
  assert.equal(rSvg.ok, false);

  const spoofedJpg = new File(["not-a-real-jpeg-file-123456"], "fake.jpg", { type: "image/jpeg" });
  const rSpoof = await validatePhotoFile(spoofedJpg);
  assert.equal(rSpoof.ok, false);

  const validPngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 1, 2]);
  const validPng = new File([validPngBytes], "portrait.png", { type: "image/png" });
  const rValid = await validatePhotoFile(validPng);
  assert.equal(rValid.ok, true);
  assert.equal(rValid.mime, "image/png");

  const oversized = { name: "huge.jpg", type: "image/jpeg", size: MAX_PHOTO_INPUT_BYTES + 1 };
  const rHuge = await validatePhotoFile(oversized);
  assert.equal(rHuge.ok, false);
});

test("isPersistableAvatarUrl and toBackendCvPayload strictly strip blob: and data: base64 URLs", () => {
  assert.equal(isPersistableAvatarUrl("blob:http://localhost:3000/abc-123"), false);
  assert.equal(isPersistableAvatarUrl("data:image/jpeg;base64,/9j/4AAQ"), false);
  assert.equal(isPersistableAvatarUrl("javascript:alert(1)"), false);
  assert.equal(isPersistableAvatarUrl("https://cdn.example.com/avatar.jpg"), true);
  assert.equal(isPersistableAvatarUrl("/images/hero-vietnam-pro.jpg"), true);

  const doc = createEmptyCvDocument("executive");
  doc.personal.avatarUrl = "blob:http://localhost:3000/temp-portrait";
  const payload = toBackendCvPayload(doc);
  assert.equal(payload.structuredContent.personal.avatarUrl, "");

  doc.personal.avatarUrl = "data:image/png;base64,iVBORw0KGgo=";
  const payload2 = toBackendCvPayload(doc);
  assert.equal(payload2.structuredContent.personal.avatarUrl, "");
});

test("Photo Studio parameter-only Undo/Redo history & export dimension guardrails", () => {
  let h = createPhotoHistory(DEFAULT_PHOTO_STATE);
  h = pushPhotoHistory(h, { zoom: 1.5, brightness: 12 });
  h = pushPhotoHistory(h, { rotate90: 90, grayscale: true });
  assert.equal(h.present.rotate90, 90);
  assert.equal(h.present.grayscale, true);

  h = undoPhotoHistory(h);
  assert.equal(h.present.rotate90, 0);
  assert.equal(h.present.zoom, 1.5);

  h = redoPhotoHistory(h);
  assert.equal(h.present.rotate90, 90);

  // Never upscales small images; caps large images at 760px long edge
  const smallDim = computeExportDimensions(clampPhotoState({ aspect: "1:1" }), 400, 400);
  assert.deepEqual(smallDim, { width: 400, height: 400 });

  const largePortrait = computeExportDimensions(clampPhotoState({ aspect: "3:4" }), 3000, 4000);
  assert.deepEqual(largePortrait, { width: 570, height: 760 });
});

test("switchCvTemplate preserves applied portrait and frame style while keeping pure-ats photo-free by default", () => {
  const doc = createEmptyCvDocument("executive");
  doc.personal.avatarUrl = "blob:http://localhost:3000/temp-portrait";
  doc.design.theme.showAvatar = true;
  doc.design.theme.avatarShape = "portrait";
  doc.design.theme.avatarBorder = "accent";

  const switchedCreative = switchCvTemplate(doc, "blossom");
  assert.equal(switchedCreative.personal.avatarUrl, "blob:http://localhost:3000/temp-portrait");
  assert.equal(switchedCreative.design.theme.showAvatar, true);
  assert.equal(switchedCreative.design.theme.avatarShape, "portrait");
  assert.equal(switchedCreative.design.theme.avatarBorder, "accent");

  const switchedAts = switchCvTemplate(doc, "pure-ats");
  assert.equal(switchedAts.design.theme.showAvatar, false);
});

test("FE4.6A.1 gesture-batched Undo/Redo collapses a continuous slider/drag into 1 Undo step", () => {
  let h = createPhotoHistory(DEFAULT_PHOTO_STATE);
  const baseline = h.present;

  // Simulate dragging brightness slider across 25 intermediate ticks
  for (let v = 1; v <= 25; v += 1) {
    h = updatePhotoPresentTransient(h, { brightness: v });
  }
  assert.equal(h.present.brightness, 25);
  assert.equal(h.past.length, 0);

  // Release pointer -> single history commit
  h = commitPhotoGestureHistory(h, baseline);
  assert.equal(h.past.length, 1);
  assert.equal(h.present.brightness, 25);

  // One Undo returns all the way to 0 (not 24!)
  h = undoPhotoHistory(h);
  assert.equal(h.present.brightness, 0);

  // One Redo returns to 25
  h = redoPhotoHistory(h);
  assert.equal(h.present.brightness, 25);
});

test("FE4.6A.1 memory guardrails, non-passive wheel, stale-decode guard, and PNG checkerboard", () => {
  assert.equal(MAX_SOURCE_EDGE_PX, 2048);
  assert.equal(MAX_DECODE_PIXELS, 25_000_000);

  // Pre-decode PNG IHDR header parsing (6000x5000 = 30 MP -> rejected before pixel decode)
  const pngHeader = new Uint8Array(24);
  pngHeader.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  const view = new DataView(pngHeader.buffer);
  view.setUint32(16, 6000, false);
  view.setUint32(20, 5000, false);
  assert.deepEqual(readImageHeaderDimensions(pngHeader), { width: 6000, height: 5000 });

  const modalSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, "../components/cv-builder/CvPhotoStudioModal.jsx"),
    "utf8"
  );
  assert.match(modalSrc, /addEventListener\("wheel",\s*handleWheel,\s*\{\s*passive:\s*false\s*\}\)/);
  assert.match(modalSrc, /loadSeqRef/);
  assert.match(modalSrc, /previewEl\.width\s*=\s*0/);
  assert.match(modalSrc, /repeating-conic-gradient/);
});

test("FE4.6A.2/3 P0 print allowlist is scoped to body:has(.cv-print-root) and excludes ToastHost without visibility:hidden", () => {
  const printCss = fs.readFileSync(
    path.resolve(import.meta.dirname, "../components/cv-builder/cv-print.css"),
    "utf8"
  );
  const uiSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, "../components/ui.jsx"),
    "utf8"
  );
  assert.match(printCss, /body:has\(\.cv-print-root\) > \*:not\(:has\(\.cv-print-root\)\):not\(\.cv-print-root\)/);
  assert.match(printCss, /\[aria-live\]/);
  assert.match(printCss, /\[role="dialog"\]/);
  assert.doesNotMatch(printCss, /visibility:\s*hidden/i);
  assert.match(printCss, /\.cv-photo-slider/);
  assert.match(uiSrc, /cv-no-print print:hidden/);
});

test("FE4.6A.2 avatarSize multipliers, Executive/Blossom portrait sizing, and mobile Photo Studio", () => {
  assert.equal(getAvatarSizeMultiplier("sm"), 0.85);
  assert.equal(getAvatarSizeMultiplier("md"), 1.0);
  assert.equal(getAvatarSizeMultiplier("lg"), 1.18);
  assert.equal(getAvatarSizeMultiplier("unknown"), 1.0);

  const modalSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, "../components/cv-builder/CvPhotoStudioModal.jsx"),
    "utf8"
  );
  assert.match(modalSrc, /Chỉnh ảnh CV/);
  assert.match(modalSrc, /h-\[100dvh\]/);
  assert.match(modalSrc, /cv-photo-slider/);
  assert.match(modalSrc, /Ưu tiên khung đầu và vai/);

  const rendererSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, "../components/cv-builder/CvTemplateRenderer.jsx"),
    "utf8"
  );
  assert.match(rendererSrc, /renderAvatar\(112,\s*\{\s*darkBg:\s*true\s*\}\)/);
  assert.match(rendererSrc, /renderAvatar\(88,\s*\{\s*fallbackBg:\s*accent\s*\}\)/);
});

test("FE4.6B private portrait URL guard strictly scopes Authorization and formats upload errors cleanly", () => {
  const validHex = "a".repeat(64);
  assert.equal(isPrivateCvPortraitUrl(`/api/cvs/42/portrait/${validHex}.jpg`), true);
  assert.equal(isPrivateCvPortraitUrl(`/api/cvs/42/portrait/${validHex}.png`), true);
  assert.equal(isPrivateCvPortraitUrl(`https://evil.example/api/cvs/42/portrait/${validHex}.jpg`), false);
  assert.equal(isPrivateCvPortraitUrl(`/api/cvs/42/portrait/${validHex}.webp`), false);
  assert.equal(isPrivateCvPortraitUrl("blob:http://localhost:3000/abc"), false);
  assert.equal(isSystemUserAvatarUrl(`/api/users/7/avatar/${validHex}.jpg`), true);
  assert.equal(MAX_BACKEND_PHOTO_BYTES, 2 * 1024 * 1024);

  assert.match(formatPhotoUploadError({ status: 413 }), /2 MB/);
  assert.match(formatPhotoUploadError({ status: 409 }), /cập nhật/);
  assert.doesNotMatch(formatPhotoUploadError({ status: 409 }), /409|JWT|Blob|MySQL|PDFBox/i);

  const hookSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, "../lib/useAuthorizedPortraitUrl.js"),
    "utf8"
  );
  assert.match(hookSrc, /if \(!isPrivateCvPortraitUrl\(url\)\)/);
  assert.match(hookSrc, /URL\.revokeObjectURL/);

  const profileSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, "../components/Profile.jsx"),
    "utf8"
  );
  assert.match(profileSrc, /mode="avatar"/);
  assert.match(profileSrc, /uploadAccountAvatar/);
  assert.match(profileSrc, /patchSessionUser/);
});
