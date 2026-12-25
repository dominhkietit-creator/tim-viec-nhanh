import test from "node:test";
import assert from "node:assert/strict";
import {
  buildPhotoUploadFormData,
  formatPhotoUploadError,
  isPrivateCvPortraitUrl,
} from "../lib/cv-photo-studio.js";
import {
  createEmptyCvDocument,
  normalizeCvDocument,
  prepareDuplicateCvDocument,
  switchCvTemplate,
  toBackendCvPayload,
} from "../lib/cv-builder-v2.js";
import { uploadCvPortrait, deleteCvPortrait, duplicateCv, mapApplicationFromBackend } from "../lib/apiClient.js";
import {
  APPLICATION_CV_SNAPSHOT_UNAVAILABLE_TEXT,
  resolveApplicationCvSnapshot,
} from "../lib/candidate-workspace.js";
import {
  canDragAtsCard,
  computeAtsKpis,
  matchesAtsStageFilter,
  resolveKanbanColumnKey,
} from "../lib/ats-workflow.js";

const HEX64 = "a1b2c3d4".repeat(8);
const PRIVATE_PORTRAIT_URL = `/api/cvs/42/portrait/${HEX64}.jpg`;
const PUBLIC_AVATAR_URL = `/api/users/14/avatar/${HEX64}.jpg`;

test("FE4.7B behavioral: prepareDuplicateCvDocument strips private portrait URLs but preserves public/non-private fields", () => {
  const doc = createEmptyCvDocument("executive");
  doc.title = "CV Backend Java";
  doc.personal.fullName = "Nguyễn Văn A";
  doc.personal.avatarUrl = PRIVATE_PORTRAIT_URL;

  const dup = prepareDuplicateCvDocument(doc);
  assert.equal(dup.title, "CV Backend Java (Bản sao)");
  assert.equal(dup.personal.fullName, "Nguyễn Văn A");
  assert.equal(dup.personal.avatarUrl, "");
  // Original document is untouched
  assert.equal(doc.personal.avatarUrl, PRIVATE_PORTRAIT_URL);

  // Public account avatar URL is safe to preserve if explicitly set
  doc.personal.avatarUrl = PUBLIC_AVATAR_URL;
  const dupPublic = prepareDuplicateCvDocument(doc);
  assert.equal(dupPublic.personal.avatarUrl, PUBLIC_AVATAR_URL);
});

test("FE4.7B behavioral: persisted private portrait survives toBackendCvPayload, normalizeCvDocument, hide, and template switch", () => {
  const doc = createEmptyCvDocument("executive");
  doc.title = "CV Chính";
  doc.personal.fullName = "Trần Minh Quân";
  doc.personal.avatarUrl = PRIVATE_PORTRAIT_URL;
  doc.design.theme.showAvatar = true;
  doc.design.theme.avatarShape = "portrait";
  doc.design.theme.avatarSize = "lg";

  // 1. Persisted URL survives backend PUT payload (while blob:/data: are stripped)
  const payload = toBackendCvPayload(doc, { expectedVersion: 4 });
  assert.equal(payload.expectedVersion, 4);
  assert.equal(payload.structuredContent.personal.avatarUrl, PRIVATE_PORTRAIT_URL);
  assert.equal(payload.structuredContent.design.layoutOptions.avatarSize, "lg");

  // 2. Reload / normalizeCvDocument restores exact persisted portrait URL & avatarSize
  const reloaded = normalizeCvDocument(
    { id: 42, version: 5, title: payload.title, structuredContent: payload.structuredContent },
    "executive"
  );
  assert.equal(reloaded.personal.avatarUrl, PRIVATE_PORTRAIT_URL);
  assert.equal(reloaded.design.theme.avatarSize, "lg");

  // 3. Hiding avatar does NOT delete persisted portrait URL
  reloaded.design.theme.showAvatar = false;
  const hiddenPayload = toBackendCvPayload(reloaded, { expectedVersion: 5 });
  assert.equal(hiddenPayload.structuredContent.personal.avatarUrl, PRIVATE_PORTRAIT_URL);
  assert.equal(hiddenPayload.structuredContent.design.layoutOptions.showAvatar, false);

  // 4. Switching template preserves portrait URL & avatarSize
  reloaded.design.theme.showAvatar = true;
  const switched = switchCvTemplate(reloaded, "blossom");
  assert.equal(switched.personal.avatarUrl, PRIVATE_PORTRAIT_URL);
  assert.equal(switched.design.theme.avatarSize, "lg");
  assert.equal(switched.design.theme.showAvatar, true);
});

test("FE4.7B behavioral: uploadCvPortrait & deleteCvPortrait send expectedVersion, FormData 'file', Bearer JWT, and do NOT auto-retry 409", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, opts) => {
    calls.push({ url, opts });
    if (String(url).includes("expectedVersion=99")) {
      return new Response(
        JSON.stringify({ success: false, code: "CONFLICT", message: "Version mismatch" }),
        { status: 409, headers: { "Content-Type": "application/json" } }
      );
    }
    return new Response(
      JSON.stringify({
        success: true,
        data: {
          id: 42,
          version: 6,
          structuredContent: { personal: { avatarUrl: PRIVATE_PORTRAIT_URL } },
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };

  try {
    const blob = new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xe0])], { type: "image/jpeg" });
    const form = buildPhotoUploadFormData(blob, "image/jpeg", "portrait");
    const uploaded = await uploadCvPortrait(42, 5, form, { accessToken: "jwt-cand-token" });

    assert.equal(uploaded.version, 6);
    assert.equal(uploaded.structuredContent.personal.avatarUrl, PRIVATE_PORTRAIT_URL);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "/api/cvs/42/portrait?expectedVersion=5");
    assert.equal(calls[0].opts.method, "POST");
    assert.equal(calls[0].opts.headers.Authorization, "Bearer jwt-cand-token");
    assert.equal(calls[0].opts.body instanceof FormData, true);
    assert.equal(calls[0].opts.body.has("file"), true);

    // Stale expectedVersion -> HTTP 409 rejects cleanly on FIRST attempt (zero auto-retry!)
    const before409Calls = calls.length;
    await assert.rejects(
      () => uploadCvPortrait(42, 99, form, { accessToken: "jwt-cand-token" }),
      (err) => err.status === 409
    );
    assert.equal(calls.length, before409Calls + 1);
    assert.doesNotMatch(formatPhotoUploadError({ status: 409 }), /409|JWT|MySQL|Blob/i);

    // Delete portrait sends DELETE with expectedVersion
    const deleted = await deleteCvPortrait(42, 6, { accessToken: "jwt-cand-token" });
    assert.equal(deleted.version, 6);
    assert.equal(calls[calls.length - 1].url, "/api/cvs/42/portrait?expectedVersion=6");
    assert.equal(calls[calls.length - 1].opts.method, "DELETE");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("FE4.7B behavioral: private portrait URL check refuses external hosts and non-JPG/PNG extensions", () => {
  assert.equal(isPrivateCvPortraitUrl(PRIVATE_PORTRAIT_URL), true);
  assert.equal(isPrivateCvPortraitUrl(`/api/cvs/42/portrait/${HEX64}.png`), true);
  assert.equal(isPrivateCvPortraitUrl(`https://attacker.test${PRIVATE_PORTRAIT_URL}`), false);
  assert.equal(isPrivateCvPortraitUrl(`/api/cvs/42/portrait/${HEX64}.svg`), false);
  assert.equal(isPrivateCvPortraitUrl(`/api/internal/cvs/42/portrait/${HEX64}.jpg`), false);
});

test("Backend 4.6.1 behavioral: resolveApplicationCvSnapshot handles APPLICATION_CV_SNAPSHOT and UNAVAILABLE without leaking enums or fake versions", () => {
  const snap = resolveApplicationCvSnapshot({
    id: 101,
    cvId: 42,
    cvTitle: "CV Kỹ sư Backend Java",
    cvVersion: 5,
    snapshotAt: "2026-12-24T01:30:00Z",
    appliedAt: "2026-12-24T01:30:00Z",
    source: "APPLICATION_CV_SNAPSHOT",
  });
  assert.equal(snap.hasSnapshot, true);
  assert.equal(snap.title, "CV Kỹ sư Backend Java");
  assert.equal(snap.version, 5);
  assert.equal(snap.snapshotAt, "2026-12-24T01:30:00Z");
  assert.equal(snap.unavailableMessage, "");

  // UNAVAILABLE must NOT invent a version, substitute live CV, or expose technical enum
  const missing = resolveApplicationCvSnapshot({
    id: 102,
    cvId: 42,
    cvTitle: "Should not be shown if UNAVAILABLE",
    cvVersion: 9,
    snapshotAt: null,
    appliedAt: "2026-12-24T01:00:00Z",
    source: "UNAVAILABLE",
  });
  assert.equal(missing.hasSnapshot, false);
  assert.equal(missing.title, "");
  assert.equal(missing.version, null);
  assert.equal(missing.snapshotAt, null);
  assert.equal(missing.unavailableMessage, APPLICATION_CV_SNAPSHOT_UNAVAILABLE_TEXT);
  assert.doesNotMatch(missing.unavailableMessage, /UNAVAILABLE|APPLICATION_CV_SNAPSHOT|LIVE_CV_FALLBACK/i);
});

test("FE4.7B.1 P0 behavioral: ATS WITHDRAWN never maps to REJECTED, keeps INTERVIEWING after offer withdrawal, blocks terminal drag, and counts KPIs accurately", () => {
  const withdrawnApp = { id: 1, status: "WITHDRAWN", recruitmentStage: "WITHDRAWN", shortlisted: true };
  const rejectedApp = { id: 2, status: "REJECTED", recruitmentStage: "REJECTED", shortlisted: false };
  const offerWithdrawnApp = { id: 3, status: "INTERVIEWING", recruitmentStage: "INTERVIEWING", offerStatus: "WITHDRAWN", shortlisted: true };
  const offerAcceptedApp = { id: 4, status: "OFFERED", recruitmentStage: "OFFER_ACCEPTED", shortlisted: true };
  const hiredApp = { id: 5, status: "OFFERED", recruitmentStage: "HIRED", shortlisted: true };
  const appliedApp = { id: 6, status: "PENDING", recruitmentStage: "APPLIED", shortlisted: false };

  assert.equal(resolveKanbanColumnKey(withdrawnApp), "WITHDRAWN");
  assert.equal(resolveKanbanColumnKey(rejectedApp), "REJECTED");
  assert.equal(resolveKanbanColumnKey(offerWithdrawnApp), "INTERVIEWING");
  assert.equal(resolveKanbanColumnKey(offerAcceptedApp), "OFFERED");
  assert.equal(resolveKanbanColumnKey(hiredApp), "HIRED");

  assert.equal(canDragAtsCard(withdrawnApp), false);
  assert.equal(canDragAtsCard(hiredApp), false);
  assert.equal(canDragAtsCard(rejectedApp), false);
  assert.equal(canDragAtsCard(offerAcceptedApp), false);
  assert.equal(canDragAtsCard(offerWithdrawnApp), true);
  assert.equal(canDragAtsCard(appliedApp), true);

  const kpis = computeAtsKpis([withdrawnApp, rejectedApp, offerWithdrawnApp, offerAcceptedApp, hiredApp, appliedApp]);
  assert.equal(kpis.total, 6);
  assert.equal(kpis.applied, 1);
  assert.equal(kpis.interviewing, 1);
  assert.equal(kpis.offered, 1);
  assert.equal(kpis.hired, 1);
  assert.equal(kpis.rejected, 1);
  assert.equal(kpis.withdrawn, 1);
  assert.equal(kpis.shortlisted, 3); // excludes withdrawnApp

  assert.equal(matchesAtsStageFilter(withdrawnApp, "WITHDRAWN"), true);
  assert.equal(matchesAtsStageFilter(withdrawnApp, "REJECTED"), false);
  assert.equal(matchesAtsStageFilter(hiredApp, "HIRED"), true);
  assert.equal(matchesAtsStageFilter(hiredApp, "OFFERED"), false);
});

test("FE4.7B.1 P0 behavioral: duplicateCv calls official POST /api/cvs/{id}/duplicate?title=... and returns independent portrait URL", async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, opts) => {
    calls.push({ url, opts });
    return new Response(
      JSON.stringify({
        success: true,
        data: {
          id: 99,
          version: 1,
          title: "CV Backend (Bản sao)",
          structuredContent: { personal: { avatarUrl: `/api/cvs/99/portrait/${HEX64}.jpg` } },
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };
  try {
    const cloned = await duplicateCv(42, "CV Backend (Bản sao)", { accessToken: "jwt-cand-token" });
    assert.equal(cloned.id, 99);
    assert.equal(cloned.structuredContent.personal.avatarUrl, `/api/cvs/99/portrait/${HEX64}.jpg`);
    assert.notEqual(cloned.structuredContent.personal.avatarUrl, PRIVATE_PORTRAIT_URL);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].opts.method, "POST");
    assert.equal(calls[0].url, `/api/cvs/42/duplicate?title=${encodeURIComponent("CV Backend (Bản sao)")}`);
    assert.equal(calls[0].opts.headers.Authorization, "Bearer jwt-cand-token");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("FE4.8A behavioral: mapApplicationFromBackend prefers backend candidateName, distinguishes applicationId vs candidateId, and falls back safely", () => {
  const withName = mapApplicationFromBackend({
    id: 41,
    jobId: 97,
    candidateId: 54,
    candidateName: "Nguyễn Thanh Vy",
    cvId: 39,
    status: "PENDING",
  });
  assert.equal(withName.id, 41);
  assert.equal(withName.candidateId, 54);
  assert.equal(withName.candidateName, "Nguyễn Thanh Vy");

  const withoutName = mapApplicationFromBackend({
    id: 42,
    jobId: 97,
    candidateId: 54,
    cvId: 39,
    status: "PENDING",
  });
  assert.equal(withoutName.id, 42);
  assert.equal(withoutName.candidateId, 54);
  assert.equal(withoutName.candidateName, "Ứng viên #54");
});
