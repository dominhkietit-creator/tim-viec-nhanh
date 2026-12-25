const SECTION_LABELS = {
  summary: "Giới thiệu bản thân",
  experience: "Kinh nghiệm làm việc",
  education: "Học vấn",
  skills: "Kỹ năng chuyên môn",
  projects: "Dự án nổi bật",
  certifications: "Chứng chỉ",
  languages: "Ngoại ngữ",
  awards: "Giải thưởng",
  activities: "Hoạt động",
  references: "Người tham chiếu",
  custom: "Mục tùy chỉnh",
};

function hasSectionData(sc, type) {
  if (!sc || typeof sc !== "object") return false;
  if (type === "summary") {
    return typeof sc.summary === "string" && sc.summary.trim().length > 0;
  }
  if (type === "skills") {
    if (Array.isArray(sc.skills)) return sc.skills.length > 0;
    if (Array.isArray(sc.skillGroups)) return sc.skillGroups.length > 0;
    return false;
  }
  if (type === "experience") {
    const arr = Array.isArray(sc.experience) ? sc.experience : sc.experiences;
    return Array.isArray(arr) && arr.length > 0;
  }
  if (type === "education") {
    const arr = Array.isArray(sc.education) ? sc.education : sc.educations;
    return Array.isArray(arr) && arr.length > 0;
  }
  const direct = sc[type];
  if (Array.isArray(direct)) return direct.length > 0;
  if (typeof direct === "string") return direct.trim().length > 0;
  return false;
}

/**
 * Inspect CV privacy & source metadata for job application transparency.
 *
 * Unifies Backend 4.3.1 contract (`design.hiddenSections` + `sections[].visible === false`)
 * and legacy `sections[].enabled === false`, including custom sections.
 *
 * After Backend 4.3.1 verified filtering hidden sections from PDF & V14 application
 * snapshots on QA, candidates are allowed to submit CVs with legitimately hidden sections
 * without deleting their editor data (`blockedForPrivacy: false`).
 */
export function inspectCvApplySafety(cv) {
  if (!cv) {
    return {
      isBuilderCv: false,
      hiddenSectionKeys: [],
      hiddenSectionLabels: [],
      hasHiddenSections: false,
      blockedForPrivacy: false,
    };
  }

  const sc = cv.structuredContent;
  const isBuilderCv =
    String(cv.sourceType || "").toUpperCase() === "BUILDER" ||
    Boolean(sc && typeof sc === "object");

  if (!isBuilderCv) {
    return {
      isBuilderCv: false,
      hiddenSectionKeys: [],
      hiddenSectionLabels: [],
      hasHiddenSections: false,
      blockedForPrivacy: false,
    };
  }

  const hiddenSet = new Set();
  const designHidden = sc?.design?.hiddenSections;
  if (Array.isArray(designHidden)) {
    for (const k of designHidden) {
      if (typeof k === "string" && k.trim()) hiddenSet.add(k.trim());
    }
  }
  const sectionsArr = Array.isArray(sc?.sections)
    ? sc.sections
    : Array.isArray(sc?.design?.sections)
      ? sc.design.sections
      : [];
  for (const s of sectionsArr) {
    if (!s || typeof s.type !== "string" || !s.type.trim()) continue;
    if (s.visible === false || s.enabled === false) {
      hiddenSet.add(s.type.trim());
    }
  }

  const hiddenWithData = [...hiddenSet].filter((key) => hasSectionData(sc, key));
  return {
    isBuilderCv: true,
    hiddenSectionKeys: hiddenWithData,
    hiddenSectionLabels: hiddenWithData.map((k) => SECTION_LABELS[k] || k),
    hasHiddenSections: hiddenWithData.length > 0,
    blockedForPrivacy: false,
  };
}

/**
 * Classifies backend POST /api/jobs/{jobId}/apply errors strictly by official backend ErrorCode
 * (never relying on Vietnamese message matching when an official code is present).
 *
 * Official Backend ErrorCode contract (job-recruitment-service):
 * - JOB_409_CV_VERSION (409): CV version changed since user selected it
 * - JOB_409_DUPLICATE_APPLY (409): candidate already applied
 * - JOB_422_JOB_CLOSED (422): job closed, unpublished, or expired
 * - JOB_404_JOB (404): job not found
 * - JOB_404_CV (404): CV not found
 * - JOB_403 / HTTP 403: forbidden
 * - JOB_409_STATE / other 409: other business conflict
 */
export function classifyApplicationError({ status, code, error, expectedVersion = null } = {}) {
  const upperCode = String(code || "").trim().toUpperCase();
  const msg = String(error || "").trim();

  if (upperCode === "JOB_409_CV_VERSION" || upperCode === "CV_VERSION_CONFLICT") {
    return {
      type: "CV_VERSION_CONFLICT",
      title: "Phiên bản CV đã thay đổi",
      message:
        "CV của bạn vừa được cập nhật ở một cửa sổ khác. Vui lòng xem lại phiên bản mới trước khi ứng tuyển.",
    };
  }

  if (upperCode === "JOB_409_DUPLICATE_APPLY" || upperCode === "DUPLICATE_APPLICATION") {
    return {
      type: "DUPLICATE_APPLICATION",
      title: "Bạn đã ứng tuyển vị trí này trước đó",
      message: msg || "Bạn đã nộp hồ sơ vào tin tuyển dụng này rồi. Hãy theo dõi tiến độ tại mục Việc của tôi.",
    };
  }

  if (upperCode === "JOB_422_JOB_CLOSED" || upperCode === "JOB_NOT_ACCEPTING_APPLICATIONS" || status === 422) {
    return {
      type: "JOB_CLOSED",
      title: "Tin tuyển dụng không còn nhận hồ sơ",
      message: msg || "Tin tuyển dụng này đã đóng hoặc hết hạn nộp hồ sơ.",
    };
  }

  if (upperCode === "JOB_404_JOB") {
    return {
      type: "JOB_NOT_FOUND",
      title: "Không tìm thấy tin tuyển dụng",
      message: msg || "Tin tuyển dụng này không còn tồn tại hoặc đã bị gỡ.",
    };
  }

  if (upperCode === "JOB_404_CV") {
    return {
      type: "CV_NOT_FOUND",
      title: "Không tìm thấy CV đã chọn",
      message: msg || "CV bạn chọn không còn tồn tại trong tài khoản. Vui lòng chọn CV khác.",
    };
  }

  if (upperCode === "JOB_403" || status === 403) {
    return {
      type: "FORBIDDEN",
      title: "Không có quyền thực hiện thao tác",
      message: msg || "Bạn không có quyền sử dụng CV hoặc nộp hồ sơ cho vị trí này.",
    };
  }

  // Fallback for legacy JOB_409 without specific code when expectedVersion was sent
  if (status === 409 && upperCode === "JOB_409" && expectedVersion != null && /CV đã thay đổi|phiên bản/i.test(msg)) {
    return {
      type: "CV_VERSION_CONFLICT",
      title: "Phiên bản CV đã thay đổi",
      message:
        "CV của bạn vừa được cập nhật ở một cửa sổ khác. Vui lòng xem lại phiên bản mới trước khi ứng tuyển.",
    };
  }

  if (status === 409) {
    return {
      type: "BUSINESS_CONFLICT",
      title: "Không thể hoàn tất do xung đột nghiệp vụ",
      message: msg || "Trạng thái tin tuyển dụng hoặc hồ sơ vừa thay đổi. Vui lòng tải lại và kiểm tra trước khi thử lại.",
    };
  }

  return {
    type: "GENERIC",
    title: "Không thể gửi hồ sơ ứng tuyển",
    message: msg || "Không thể gửi hồ sơ ứng tuyển. Vui lòng thử lại.",
  };
}
