import { APP_STATUS, EDUCATION, WORK_TYPES } from "./format.js";

export const PROFILE_COMPLETION_FIELDS = [
  { key: "fullName", source: "account", label: "Họ và tên", section: "account" },
  { key: "phone", source: "account", label: "Số điện thoại", section: "account" },
  { key: "desiredPosition", source: "candidate", label: "Vị trí mong muốn", section: "career" },
  { key: "desiredLocation", source: "candidate", label: "Địa điểm làm việc", section: "career" },
  { key: "desiredWorkType", source: "candidate", label: "Hình thức làm việc", section: "career" },
  { key: "expectedSalary", source: "candidate", label: "Mức lương kỳ vọng", section: "career" },
  { key: "university", source: "candidate", label: "Trường học / Cơ sở đào tạo", section: "education" },
  { key: "major", source: "candidate", label: "Chuyên ngành", section: "education" },
  { key: "educationLevel", source: "candidate", label: "Trình độ học vấn", section: "education" },
  { key: "graduationYear", source: "candidate", label: "Năm tốt nghiệp", section: "education" },
  { key: "bio", source: "candidate", label: "Giới thiệu bản thân", section: "career" },
];

/**
 * Computes profile completion strictly from real persisted fields returned by
 * GET /api/users/me and GET /api/candidates/me. Never fabricates hidden metrics.
 */
export function computeProfileCompletion(account, candidate) {
  if (!account && !candidate) {
    return { filled: 0, total: PROFILE_COMPLETION_FIELDS.length, percent: 0, missing: PROFILE_COMPLETION_FIELDS };
  }

  let filled = 0;
  const missing = [];

  for (const field of PROFILE_COMPLETION_FIELDS) {
    let hasValue = false;
    if (field.source === "account") {
      const val = account?.[field.key];
      hasValue = typeof val === "string" ? val.trim().length > 0 : Boolean(val);
    } else if (field.key === "expectedSalary") {
      hasValue =
        (candidate?.expectedSalaryMin !== null && candidate?.expectedSalaryMin !== undefined && Number(candidate.expectedSalaryMin) > 0) ||
        (candidate?.expectedSalaryMax !== null && candidate?.expectedSalaryMax !== undefined && Number(candidate.expectedSalaryMax) > 0);
    } else if (field.key === "graduationYear") {
      hasValue = candidate?.graduationYear !== null && candidate?.graduationYear !== undefined && String(candidate.graduationYear).trim() !== "";
    } else {
      const val = candidate?.[field.key];
      hasValue = typeof val === "string" ? val.trim().length > 0 : Boolean(val);
    }

    if (hasValue) filled += 1;
    else missing.push(field);
  }

  const total = PROFILE_COMPLETION_FIELDS.length;
  const percent = total > 0 ? Math.round((filled / total) * 100) : 0;
  return { filled, total, percent, missing };
}

export function isSafeHttpUrl(url) {
  if (typeof url !== "string") return false;
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (!/^https?:\/\/[^\s]+$/i.test(trimmed)) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Validates PUT /api/candidates/me payload against CANDIDATE_API_CONTRACT.md & Profile V2 limits.
 */
export function validateCandidateProfile(values = {}) {
  const errors = {};
  const trim = (v) => (typeof v === "string" ? v.trim() : "");

  if (trim(values.university).length > 150) errors.university = "Tên trường tối đa 150 ký tự.";
  if (trim(values.major).length > 120) errors.major = "Chuyên ngành tối đa 120 ký tự.";
  if (trim(values.desiredPosition).length > 150) errors.desiredPosition = "Vị trí mong muốn tối đa 150 ký tự.";
  if (trim(values.desiredLocation).length > 100) errors.desiredLocation = "Địa điểm mong muốn tối đa 100 ký tự.";
  if (trim(values.bio).length > 5000) errors.bio = "Giới thiệu bản thân tối đa 5.000 ký tự.";
  if (trim(values.skills).length > 1000) errors.skills = "Danh sách kỹ năng tối đa 1.000 ký tự.";
  if (trim(values.careerIndustry).length > 150) errors.careerIndustry = "Ngành nghề tối đa 150 ký tự.";
  if (trim(values.careerAvailability).length > 30) errors.careerAvailability = "Thời điểm sẵn sàng tối đa 30 ký tự.";

  for (const [field, label] of [
    ["githubUrl", "GitHub"],
    ["linkedinUrl", "LinkedIn"],
    ["portfolioUrl", "Portfolio"],
    ["personalWebsite", "Website cá nhân"],
  ]) {
    const val = trim(values[field]);
    if (val.length > 500) {
      errors[field] = `Liên kết ${label} tối đa 500 ký tự.`;
    } else if (val && !isSafeHttpUrl(val)) {
      errors[field] = `Liên kết ${label} phải bắt đầu bằng http:// hoặc https:// hợp lệ.`;
    }
  }

  if (values.educationLevel && !Object.hasOwn(EDUCATION, values.educationLevel)) {
    errors.educationLevel = "Trình độ học vấn không hợp lệ.";
  }
  if (values.desiredWorkType && !Object.hasOwn(WORK_TYPES, values.desiredWorkType)) {
    errors.desiredWorkType = "Hình thức làm việc không hợp lệ.";
  }

  if (values.graduationYear !== "" && values.graduationYear !== null && values.graduationYear !== undefined) {
    const year = Number(values.graduationYear);
    if (!Number.isInteger(year) || year < 1990 || year > 2100) {
      errors.graduationYear = "Năm tốt nghiệp phải nằm trong khoảng 1990 – 2100.";
    }
  }

  const hasMin = values.expectedSalaryMin !== "" && values.expectedSalaryMin !== null && values.expectedSalaryMin !== undefined;
  const hasMax = values.expectedSalaryMax !== "" && values.expectedSalaryMax !== null && values.expectedSalaryMax !== undefined;
  const minVal = hasMin ? Number(values.expectedSalaryMin) : null;
  const maxVal = hasMax ? Number(values.expectedSalaryMax) : null;

  if (hasMin && (!Number.isFinite(minVal) || minVal < 0)) {
    errors.expectedSalaryMin = "Mức lương tối thiểu phải là số không âm.";
  }
  if (hasMax && (!Number.isFinite(maxVal) || maxVal < 0)) {
    errors.expectedSalaryMax = "Mức lương tối đa phải là số không âm.";
  }
  if (minVal !== null && maxVal !== null && Number.isFinite(minVal) && Number.isFinite(maxVal) && minVal > maxVal) {
    errors.expectedSalaryMax = "Mức lương tối đa phải lớn hơn hoặc bằng mức tối thiểu.";
  }

  return errors;
}

/**
 * Builds a complete PUT /api/candidates/me replacement payload (never partial).
 */
export function buildCandidateProfilePayload(values = {}) {
  const cleanStr = (v) => {
    if (typeof v !== "string") return null;
    const trimmed = v.trim();
    return trimmed.length > 0 ? trimmed : null;
  };
  const cleanNum = (v) => {
    if (v === "" || v === null || v === undefined) return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  };

  return {
    university: cleanStr(values.university),
    major: cleanStr(values.major),
    educationLevel: values.educationLevel || null,
    graduationYear: cleanNum(values.graduationYear),
    desiredPosition: cleanStr(values.desiredPosition),
    desiredLocation: cleanStr(values.desiredLocation),
    desiredWorkType: values.desiredWorkType || null,
    expectedSalaryMin: cleanNum(values.expectedSalaryMin),
    expectedSalaryMax: cleanNum(values.expectedSalaryMax),
    bio: cleanStr(values.bio),
    skills: cleanStr(values.skills),
    githubUrl: cleanStr(values.githubUrl),
    linkedinUrl: cleanStr(values.linkedinUrl),
    portfolioUrl: cleanStr(values.portfolioUrl),
    personalWebsite: cleanStr(values.personalWebsite),
    careerIndustry: cleanStr(values.careerIndustry),
    careerAvailability: cleanStr(values.careerAvailability),
    openToWork: Boolean(values.openToWork),
  };
}

/**
 * 3-way merge for PUT /api/candidates/me (full replacement endpoint) to prevent
 * Tab A from silently wiping Tab B's changes on non-overlapping fields, while
 * detecting real same-field conflicts so user edits are never silently overwritten.
 */
export function mergeCandidateProfilePatch(loadedProfile, latestServer, patch = {}) {
  const base = buildCandidateProfilePayload(loadedProfile || {});
  const server = buildCandidateProfilePayload(latestServer || loadedProfile || {});
  const nextPatch = buildCandidateProfilePayload({ ...base, ...patch });
  const patchKeys = Object.keys(patch || {});

  const conflictingFields = [];
  const merged = { ...server };

  for (const key of patchKeys) {
    if (!(key in base)) continue;
    const baseVal = base[key];
    const serverVal = server[key];
    const userVal = nextPatch[key];

    // If another tab changed the exact same field to a different value than what the user is saving
    if (serverVal !== baseVal && serverVal !== userVal) {
      conflictingFields.push(key);
    }
    merged[key] = userVal;
  }

  return {
    payload: merged,
    conflictingFields,
    hasConflict: conflictingFields.length > 0,
  };
}

/**
 * Safe PUT /api/candidates/me wrapper aligned with Backend 4.5 optimistic locking:
 * - When loadedProfile.version is present (Backend 4.5+), sends PUT directly with
 *   expectedVersion (eliminating extra pre-read GET) while preserving full-replacement semantics.
 * - On HTTP 409 conflict: never silently overwrites and never auto-retries; returns conflict
 *   state (with optional fresh server snapshot) so the UI keeps user edits and lets them reload.
 * - If forceOverwrite=true (explicit user confirmation after conflict), fetches latest version
 *   and re-submits with fresh expectedVersion.
 */
export async function saveCandidateProfileSafely({
  apiRequest,
  session,
  loadedProfile,
  patch,
  forceOverwrite = false,
}) {
  const hasServerVersion = loadedProfile?.version != null;

  // Fast path (Backend 4.5 optimistic locking): single PUT with expectedVersion, no extra GET!
  if (hasServerVersion && !forceOverwrite) {
    const body = {
      ...buildCandidateProfilePayload({ ...loadedProfile, ...patch }),
      expectedVersion: Number(loadedProfile.version),
    };
    try {
      const updated = await apiRequest("/api/candidates/me", {
        session,
        method: "PUT",
        body,
      });
      return { ok: true, conflict: false, data: updated };
    } catch (err) {
      if (err?.status === 409) {
        const latestServer = await apiRequest("/api/candidates/me", { session }).catch(() => null);
        return {
          ok: false,
          conflict: true,
          latestServer,
          conflictingFields: Object.keys(patch || {}),
          error:
            err.message ||
            "Hồ sơ của bạn vừa được cập nhật ở một cửa sổ khác. Vui lòng tải lại bản mới nhất trước khi lưu.",
        };
      }
      throw err;
    }
  }

  // Explicit overwrite after conflict OR legacy fallback when backend does not return version
  const latestServer = await apiRequest("/api/candidates/me", { session });
  const { payload, conflictingFields, hasConflict } = mergeCandidateProfilePatch(
    loadedProfile,
    latestServer,
    patch
  );

  if (hasConflict && !forceOverwrite) {
    return {
      ok: false,
      conflict: true,
      latestServer,
      conflictingFields,
      error: "Hồ sơ của bạn vừa được cập nhật ở một cửa sổ khác. Vui lòng xem lại bản mới nhất trước khi lưu đè.",
    };
  }

  const body =
    latestServer?.version != null
      ? { ...payload, expectedVersion: Number(latestServer.version) }
      : payload;

  try {
    const updated = await apiRequest("/api/candidates/me", {
      session,
      method: "PUT",
      body,
    });
    return { ok: true, conflict: false, data: updated };
  } catch (err) {
    if (err?.status === 409) {
      return {
        ok: false,
        conflict: true,
        latestServer,
        conflictingFields: Object.keys(patch || {}),
        error:
          err.message ||
          "Hồ sơ của bạn vừa được cập nhật ở một cửa sổ khác. Vui lòng tải lại bản mới nhất trước khi lưu.",
      };
    }
    throw err;
  }
}

/**
 * Per CANDIDATE_API_CONTRACT.md: Candidate withdrawal is allowed only for legacy PENDING or REVIEWED.
 */
export function canWithdrawApplication(status) {
  return status === "PENDING" || status === "REVIEWED";
}

/**
 * Normalizes a public Candidate Application History item.
 * Excludes any recruiter-private fields (actor, reason, internal notes, recruiterStage).
 */
export function normalizeApplicationHistoryItem(item) {
  if (!item || typeof item !== "object") return null;
  return {
    id: item.id ?? null,
    action: item.action ?? null,
    fromStatus: item.fromStatus ?? null,
    toStatus: item.toStatus ?? null,
    publicStatus: item.publicStatus ?? null,
    publicStatusLabel: item.publicStatusLabel ?? null,
    occurredAt: item.occurredAt || item.createdAt || item.changedAt || null,
  };
}

export const PUBLIC_STATUS_META = {
  APPLIED: { label: "Đã nộp hồ sơ", tone: "neutral", stepIndex: 0 },
  PENDING: { label: "Đã nộp hồ sơ", tone: "neutral", stepIndex: 0 },
  SCREENING: { label: "Đang xem xét", tone: "primary", stepIndex: 1 },
  IN_REVIEW: { label: "Đang xem xét", tone: "primary", stepIndex: 1 },
  REVIEWED: { label: "Đang xem xét", tone: "primary", stepIndex: 1 },
  INTERVIEWING: { label: "Phỏng vấn", tone: "warning", stepIndex: 2 },
  OFFERED: { label: "Thư mời nhận việc", tone: "success", stepIndex: 3 },
  OFFER_ACTIVE: { label: "Thư mời nhận việc", tone: "success", stepIndex: 3 },
  OFFER_ACCEPTED: { label: "Đã chấp nhận thư mời", tone: "success", stepIndex: 3 },
  OFFER_DECLINED: { label: "Đã từ chối thư mời", tone: "neutral", stepIndex: 3 },
  OFFER_WITHDRAWN: { label: "Thư mời đã thu hồi", tone: "warning", stepIndex: 2 },
  HIRED: { label: "Xác nhận tuyển dụng", tone: "success", stepIndex: 4 },
  REJECTED: { label: "Hồ sơ chưa phù hợp", tone: "danger", stepIndex: -1 },
  WITHDRAWN: { label: "Đã rút đơn", tone: "neutral", stepIndex: -1 },
};

export const PUBLIC_TIMELINE_MILESTONES = [
  { key: "APPLIED", label: "Đã nộp hồ sơ" },
  { key: "SCREENING", label: "Đang xem xét" },
  { key: "INTERVIEWING", label: "Phỏng vấn" },
  { key: "OFFERED", label: "Thư mời nhận việc" },
  { key: "HIRED", label: "Xác nhận tuyển dụng" },
];

/**
 * Resolves Candidate application status preferring new backend `publicStatus`
 * contract fields when present, falling back cleanly to legacy `status`.
 * NEVER infers HIRED, OFFER_WITHDRAWN, or OFFER_ACCEPTED from legacy status.
 */
export function resolveCandidatePublicStatus(app) {
  if (!app || typeof app !== "object") {
    return {
      code: "PENDING",
      label: "Đã nộp hồ sơ",
      tone: "neutral",
      updatedAt: null,
      offerStatus: null,
      isOfferWithdrawn: false,
      isOfferReplaced: false,
      isTerminalNegative: false,
      source: "legacy",
    };
  }

  const hasPublic = Boolean(app.publicStatus);
  const code = hasPublic ? String(app.publicStatus) : String(app.status || "PENDING");
  const offerStatus = app.publicOfferStatus ? String(app.publicOfferStatus) : null;
  const meta = PUBLIC_STATUS_META[code] || APP_STATUS[code] || { label: code, tone: "neutral", stepIndex: 0 };

  return {
    code,
    label: app.publicStatusLabel || meta.label || code,
    tone: meta.tone || "neutral",
    updatedAt: app.publicStatusUpdatedAt || app.updatedAt || app.appliedAt || null,
    offerStatus,
    isOfferWithdrawn: code === "OFFER_WITHDRAWN" || offerStatus === "WITHDRAWN",
    isOfferReplaced: offerStatus === "REPLACED" || offerStatus === "ACTIVE_REPLACEMENT",
    isTerminalNegative: code === "REJECTED" || code === "WITHDRAWN",
    source: hasPublic ? "publicStatus" : "legacy",
  };
}

/**
 * Builds the 5-step public Candidate Application Timeline STRICTLY from real
 * backend events. NEVER marks an earlier step as completed merely because it
 * precedes the current stage, and NEVER fabricates timestamps.
 */
export function buildPublicApplicationTimeline(app, historyItems = []) {
  const resolved = resolveCandidatePublicStatus(app);
  const code = resolved.code;
  const meta = PUBLIC_STATUS_META[code];
  const currentStep = typeof meta?.stepIndex === "number" ? meta.stepIndex : 0;

  // Record ONLY milestones that have real backend evidence (appliedAt or real history events)
  const recordedTime = {};
  if (app?.appliedAt) {
    recordedTime[0] = app.appliedAt;
  }

  let hasOfferWithdrawnEvent = false;
  let offerSentCount = 0;

  for (const ev of historyItems) {
    if (!ev) continue;
    if (ev.action === "OFFER_WITHDRAWN") hasOfferWithdrawnEvent = true;
    if (ev.action === "OFFER_SENT") offerSentCount += 1;

    const evCode = ev.publicStatus || ev.toStatus;
    const evMeta = PUBLIC_STATUS_META[evCode];
    if (evMeta && evMeta.stepIndex >= 0 && ev.occurredAt) {
      // Do not mark OFFERED as completed when the Offer was subsequently withdrawn and not active
      if (evMeta.stepIndex === 3 && resolved.isOfferWithdrawn && resolved.offerStatus === "WITHDRAWN") {
        continue;
      }
      if (!recordedTime[evMeta.stepIndex]) {
        recordedTime[evMeta.stepIndex] = ev.occurredAt;
      }
    }
  }

  if (currentStep >= 0 && resolved.updatedAt && !recordedTime[currentStep]) {
    recordedTime[currentStep] = resolved.updatedAt;
  }

  const steps = PUBLIC_TIMELINE_MILESTONES.map((m, idx) => {
    let state = "upcoming";
    if (!resolved.isTerminalNegative && idx === currentStep) {
      state = "current";
    } else if (recordedTime[idx]) {
      // Completed ONLY when real evidence exists for this specific milestone
      state = "completed";
    } else if (!resolved.isTerminalNegative && idx < currentStep) {
      // Earlier stage without recorded event is NOT falsely marked completed
      state = "skipped";
    }
    return {
      key: m.key,
      label: m.label,
      state,
      occurredAt: recordedTime[idx] || null,
    };
  });

  const isReplacementOffer =
    resolved.isOfferReplaced ||
    (hasOfferWithdrawnEvent && offerSentCount >= 2 && resolved.offerStatus === "SENT");

  let notice = null;
  if (resolved.isOfferWithdrawn) {
    notice = {
      tone: "warning",
      title: "Thư mời nhận việc trước đó đã được thu hồi",
      detail:
        "Thư mời nhận việc trước đó không còn hiệu lực. Hồ sơ của bạn hiện đang được xử lý theo trạng thái mới nhất từ nhà tuyển dụng.",
    };
  } else if (isReplacementOffer) {
    notice = {
      tone: "primary",
      title: "Có thư mời nhận việc mới thay thế",
      detail: "Nhà tuyển dụng đã gửi thư mời nhận việc mới thay thế cho thư mời trước đó.",
    };
  } else if (code === "REJECTED") {
    notice = {
      tone: "danger",
      title: "Hồ sơ chưa phù hợp ở đợt tuyển dụng này",
      detail: "Cảm ơn bạn đã ứng tuyển. Bạn có thể tiếp tục khám phá các vị trí phù hợp khác trên hệ thống.",
    };
  } else if (code === "WITHDRAWN") {
    notice = {
      tone: "neutral",
      title: "Bạn đã rút đơn ứng tuyển",
      detail: "Đơn ứng tuyển này đã kết thúc theo yêu cầu của bạn.",
    };
  }

  return { resolved, steps, notice, hasOfferWithdrawnEvent, isReplacementOffer };
}

const MONOGRAM_PALETTES = [
  "bg-sky-50 text-[#12263F] border-sky-200/80",
  "bg-indigo-50 text-indigo-900 border-indigo-200/80",
  "bg-emerald-50 text-emerald-900 border-emerald-200/80",
  "bg-amber-50 text-amber-900 border-amber-200/80",
  "bg-rose-50 text-rose-900 border-rose-200/80",
  "bg-violet-50 text-violet-900 border-violet-200/80",
];

export function getCompanyMonogram(name = "") {
  const words = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return "DN";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[words.length - 1][0]).toUpperCase();
}

export function getMonogramTone(name = "") {
  let hash = 0;
  const text = String(name || "");
  for (let i = 0; i < text.length; i += 1) {
    hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  }
  return MONOGRAM_PALETTES[hash % MONOGRAM_PALETTES.length];
}

export const APPLICATION_CV_SNAPSHOT_UNAVAILABLE_TEXT =
  "Chưa có bản CV lưu tại thời điểm ứng tuyển.";

/**
 * Resolves CV snapshot presentation for GET /api/candidates/me/applications (Backend 4.6.1).
 * - APPLICATION_CV_SNAPSHOT: displays real cvTitle, cvVersion, and snapshotAt/appliedAt.
 * - UNAVAILABLE: never substitutes live CV, never invents a version, and never exposes raw enums.
 */
export function resolveApplicationCvSnapshot(item = {}) {
  const source = String(item?.source || "").trim().toUpperCase();
  const title = String(item?.cvTitle || "").trim();
  const rawVersion = item?.cvVersion;
  const parsedVersion =
    rawVersion !== null && rawVersion !== undefined && rawVersion !== "" && Number.isFinite(Number(rawVersion))
      ? Number(rawVersion)
      : null;

  if (source === "APPLICATION_CV_SNAPSHOT") {
    return {
      hasSnapshot: true,
      title: title || "Bản CV đã nộp",
      version: parsedVersion,
      snapshotAt: item?.snapshotAt || item?.appliedAt || null,
      unavailableMessage: "",
    };
  }

  return {
    hasSnapshot: false,
    title: "",
    version: null,
    snapshotAt: null,
    unavailableMessage: APPLICATION_CV_SNAPSHOT_UNAVAILABLE_TEXT,
  };
}
