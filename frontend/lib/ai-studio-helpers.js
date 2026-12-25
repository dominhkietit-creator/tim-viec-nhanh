/**
 * Pure presentation & error-classification helpers for Career AI Studio (FE5.1B).
 * - Zero external dependencies, 100% unit-testable.
 * - Never recomputes backend matching weights (80/20) or invents AI scores.
 * - Never auto-retries paid AI requests or leaks sensitive tokens/keys.
 */

export const ALLOWANCE_RESET_FORMATTER = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Ho_Chi_Minh",
});

export const MAX_CV_PDF_BYTES = 10 * 1024 * 1024; // 10 MB

const VALID_TABS = new Set(["overview", "cv", "match", "interview"]);

/**
 * Resolves initial AI Studio tab + pre-selected jobId / cvId from URL search params.
 * Backward-compatible with ?tool=analysis|cv|match|interview, ?tab=..., ?job=..., ?jobId=..., ?cv=..., ?cvId=...
 */
export function resolveAiStudioRouteState(searchParams) {
  const get = (key) => {
    if (!searchParams) return "";
    if (typeof searchParams.get === "function") return (searchParams.get(key) || "").trim();
    return String(searchParams[key] ?? "").trim();
  };

  const rawTool = (get("tool") || get("tab") || "").toLowerCase();
  const selectedJob = get("jobId") || get("job") || "";
  const selectedCv = get("cvId") || get("cv") || "";

  let initialTab = "overview";
  if (rawTool === "cv" || rawTool === "analysis") {
    initialTab = "cv";
  } else if (rawTool === "match" || rawTool === "matching" || rawTool === "skill-gap") {
    initialTab = "match";
  } else if (rawTool === "interview") {
    initialTab = "interview";
  } else if (VALID_TABS.has(rawTool)) {
    initialTab = rawTool;
  } else if (selectedJob) {
    // Clicking "So khớp AI" from Job Detail (/ai-studio?jobId=...) opens Matching directly.
    initialTab = "match";
  }

  return { initialTab, selectedJob, selectedCv };
}

/**
 * Builds canonical /ai-studio URL preserving tab, cvId and jobId for refresh & back/forward stability.
 */
export function buildAiStudioUrl({ tab, cvId, jobId } = {}) {
  const params = new URLSearchParams();
  if (tab && tab !== "overview" && VALID_TABS.has(tab)) {
    params.set("tool", tab);
  }
  if (cvId) params.set("cvId", String(cvId));
  if (jobId) params.set("jobId", String(jobId));
  const qs = params.toString();
  return qs ? `/ai-studio?${qs}` : "/ai-studio";
}

/**
 * Honest disclosure of which backend engine produced an AI result.
 * Never presents RULES output as Gemini or a trained local ML model.
 */
export function getEngineDisclosure(engine, algorithm) {
  const raw = String(engine || algorithm || "").trim();
  const upper = raw.toUpperCase();

  if (upper.includes("GEMINI")) {
    return {
      kind: "gemini",
      label: "Phân tích nâng cao (Gemini)",
      shortLabel: "Gemini AI",
      detail: "Gợi ý được tổng hợp từ mô hình ngôn ngữ Gemini kết hợp dữ liệu hồ sơ của bạn.",
      tone: "indigo",
    };
  }

  if (
    upper.includes("RULE") ||
    upper.includes("WEIGHTED") ||
    upper.includes("MATCH") ||
    upper.includes("HEURISTIC")
  ) {
    return {
      kind: "rules",
      label: "Phân tích theo quy tắc hệ thống",
      shortLabel: "Quy tắc hệ thống",
      detail:
        "Kết quả được tính từ dữ liệu kỹ năng, kinh nghiệm và bộ quy tắc chuẩn hóa của Tìm Việc Nhanh.",
      tone: "slate",
    };
  }

  return {
    kind: "unknown",
    label: "Gợi ý tham khảo từ hệ thống",
    shortLabel: "Hệ thống",
    detail: "Thông tin chỉ mang tính chất tham khảo để hỗ trợ bạn chuẩn bị hồ sơ tốt hơn.",
    tone: "slate",
  };
}

/**
 * Interprets backend overallScore WITHOUT recomputing weights or turning null into 0%.
 */
export function describeMatchScore(overallScore) {
  if (overallScore === null || overallScore === undefined || Number.isNaN(Number(overallScore))) {
    return {
      hasScore: false,
      percent: null,
      label: "Chưa đủ dữ liệu đánh giá",
      tone: "slate",
      summary:
        "CV hoặc tin tuyển dụng hiện chưa có đủ thông tin kỹ năng/kinh nghiệm để tính mức độ phù hợp. Thiếu dữ liệu khác với điểm thấp.",
    };
  }

  const clamped = Math.max(0, Math.min(100, Math.round(Number(overallScore))));

  if (clamped === 0) {
    return {
      hasScore: true,
      percent: 0,
      label: "Chưa ghi nhận điểm trùng khớp",
      tone: "amber",
      summary:
        "Hồ sơ hiện chưa khớp kỹ năng cốt lõi của vị trí này — có thể hai ngành nghề đang khác nhau hoặc CV chưa liệt kê từ khóa chuyên môn tương ứng.",
    };
  }

  if (clamped >= 75) {
    return {
      hasScore: true,
      percent: clamped,
      label: "Mức độ phù hợp cao",
      tone: "emerald",
      summary: "Hồ sơ của bạn đáp ứng tốt phần lớn yêu cầu cốt lõi của vị trí này.",
    };
  }

  if (clamped >= 50) {
    return {
      hasScore: true,
      percent: clamped,
      label: "Phù hợp ở mức khá",
      tone: "sky",
      summary:
        "Bạn đã có nền tảng phù hợp; bổ sung thêm một số kỹ năng còn thiếu sẽ giúp hồ sơ nổi bật hơn.",
    };
  }

  return {
    hasScore: true,
    percent: clamped,
    label: "Còn khoảng cách kỹ năng",
    tone: "amber",
    summary:
      "Hồ sơ hiện mới khớp một phần yêu cầu. Bạn có thể xem chi tiết kỹ năng cần bổ sung hoặc cập nhật CV để phản ánh đủ kinh nghiệm.",
  };
}

/**
 * Assesses data completeness of a backend MatchView without inventing or recomputing scores.
 */
export function assessMatchCompleteness(match) {
  if (!match || typeof match !== "object") {
    return {
      status: "INSUFFICIENT",
      hasOverallScore: false,
      hasSkillScore: false,
      hasExperienceScore: false,
      note: "Chưa có dữ liệu đối chiếu từ hệ thống.",
    };
  }

  const hasOverallScore =
    match.overallScore !== null &&
    match.overallScore !== undefined &&
    !Number.isNaN(Number(match.overallScore));
  const hasSkillScore =
    match.skillScore !== null &&
    match.skillScore !== undefined &&
    !Number.isNaN(Number(match.skillScore));
  const hasExperienceScore =
    match.experienceScore !== null &&
    match.experienceScore !== undefined &&
    !Number.isNaN(Number(match.experienceScore));

  if (!hasOverallScore) {
    return {
      status: "INSUFFICIENT",
      hasOverallScore,
      hasSkillScore,
      hasExperienceScore,
      note: "Cả dữ liệu kỹ năng và kinh nghiệm đều chưa đủ để tính điểm phù hợp.",
    };
  }

  if (hasSkillScore && hasExperienceScore) {
    return {
      status: "COMPLETE",
      hasOverallScore,
      hasSkillScore,
      hasExperienceScore,
      note: "Đã đối chiếu cả tiêu chí kỹ năng và kinh nghiệm từ dữ liệu hiện có.",
    };
  }

  if (hasSkillScore && !hasExperienceScore) {
    return {
      status: "PARTIAL",
      hasOverallScore,
      hasSkillScore,
      hasExperienceScore,
      note: "Điểm hiện dựa trên tiêu chí kỹ năng (chưa có dữ liệu số tháng kinh nghiệm để so sánh).",
    };
  }

  return {
    status: "PARTIAL",
    hasOverallScore,
    hasSkillScore,
    hasExperienceScore,
    note: "Điểm hiện dựa trên tiêu chí kinh nghiệm (tin tuyển dụng hoặc CV chưa có đủ từ khóa kỹ năng).",
  };
}

/**
 * Maps backend HTTP errors & AI edge cases to clean, safe, actionable Vietnamese messages.
 * Never leaks raw tokens, API keys, stack traces, or internal hostnames.
 */
export function classifyAiError(error) {
  if (!error) {
    return {
      kind: "generic",
      title: "Chưa thể hoàn tất yêu cầu",
      message: "Đã xảy ra lỗi ngoài ý muốn. Vui lòng thử lại sau.",
      retryable: true,
    };
  }

  if (error.name === "AbortError") {
    return {
      kind: "aborted",
      title: "Đã hủy thao tác",
      message: "Yêu cầu đã được dừng lại.",
      retryable: false,
    };
  }

  const status = Number(error.status || error.statusCode || 0);
  const code = String(error.code || "").toUpperCase();
  const rawMsg = String(error.message || "").trim();
  const lower = rawMsg.toLowerCase();

  // Strip any accidental key/token leak or internal URL from error text
  const hasSensitiveLeak =
    /aiza[a-z0-9_-]{10,}|bearer\s+[a-z0-9._-]+|localhost:\d+|http:\/\/[a-z0-9.-]+:\d+/i.test(rawMsg);
  const safeMsg = hasSensitiveLeak ? "" : rawMsg;

  if (status === 401 || code.includes("UNAUTHORIZED")) {
    return {
      kind: "auth",
      title: "Phiên đăng nhập đã hết hạn",
      message: "Vui lòng đăng nhập lại để tiếp tục sử dụng Trợ lý AI.",
      retryable: false,
    };
  }

  if (
    status === 403 &&
    (code.includes("CONSENT") || lower.includes("consent") || lower.includes("cho phép"))
  ) {
    return {
      kind: "consent",
      title: "Chưa cấp quyền phân tích CV",
      message:
        "Hãy bật tùy chọn 'Cho phép AI phân tích CV' trước khi chạy phân tích, đối chiếu hoặc luyện phỏng vấn.",
      retryable: false,
    };
  }

  if (status === 403) {
    return {
      kind: "forbidden",
      title: "Không có quyền truy cập",
      message:
        safeMsg ||
        "Bạn không có quyền thao tác với tài nguyên này. Hãy kiểm tra lại CV đã chọn hoặc tài khoản đang đăng nhập.",
      retryable: false,
    };
  }

  if (
    status === 429 ||
    code.includes("QUOTA") ||
    code.includes("LIMIT") ||
    lower.includes("hết lượt") ||
    lower.includes("quota") ||
    lower.includes("rate limit")
  ) {
    return {
      kind: "quota",
      title: "Đã hết hạn mức AI",
      message:
        safeMsg ||
        "Bạn đã dùng hết số lượt AI trong chu kỳ hiện tại. Vui lòng chờ thời điểm làm mới hoặc xem các gói nâng cấp.",
      retryable: false,
    };
  }

  if (
    status === 503 ||
    status === 502 ||
    code.includes("GEMINI") ||
    code.includes("AI_UNAVAILABLE") ||
    lower.includes("gemini") ||
    lower.includes("chưa cấu hình") ||
    lower.includes("tạm thời không khả dụng") ||
    lower.includes("temporarily unavailable")
  ) {
    return {
      kind: "unavailable",
      title: "Dịch vụ AI nâng cao tạm thời chưa sẵn sàng",
      message:
        "Tính năng trò chuyện hoặc AI nâng cao hiện chưa được kích hoạt hoặc đang tạm gián đoạn. Bạn vẫn có thể dùng các công cụ phân tích CV và so khớp việc làm theo quy tắc hệ thống.",
      retryable: true,
    };
  }

  if (status === 408 || status === 504 || lower.includes("timeout") || lower.includes("quá lâu")) {
    return {
      kind: "timeout",
      title: "Yêu cầu xử lý quá lâu",
      message:
        "Hệ thống phản hồi chậm hơn dự kiến. Vui lòng kiểm tra kết nối và bấm thử lại thủ công nếu cần.",
      retryable: true,
    };
  }

  if (status === 413 || lower.includes("quá lớn") || lower.includes("too large")) {
    return {
      kind: "file_too_large",
      title: "Tệp CV vượt quá dung lượng cho phép",
      message: "Vui lòng chọn tệp PDF có dung lượng nhỏ hơn 10 MB.",
      retryable: false,
    };
  }

  if (
    lower.includes("encrypted") ||
    lower.includes("mật khẩu") ||
    lower.includes("image-only") ||
    lower.includes("scan") ||
    lower.includes("không đọc được") ||
    lower.includes("trích xuất")
  ) {
    return {
      kind: "pdf_unreadable",
      title: "Không thể đọc nội dung tệp PDF",
      message:
        safeMsg ||
        "Tệp PDF có thể đang đặt mật khẩu hoặc là ảnh quét không có lớp chữ. Hãy xuất lại PDF dạng văn bản hoặc tạo CV trực tiếp bằng CV Builder.",
      retryable: false,
    };
  }

  return {
    kind: "generic",
    title: "Không thể thực hiện yêu cầu",
    message: safeMsg || "Đã có lỗi xảy ra khi xử lý yêu cầu AI. Vui lòng thử lại sau.",
    retryable: true,
  };
}

/**
 * Validates a PDF file before uploading to /api/cvs/upload.
 */
export function validateCvPdfFile(file) {
  if (!file) {
    return { valid: false, message: "Vui lòng chọn tệp PDF trước khi tải lên." };
  }
  const name = String(file.name || "").toLowerCase();
  const type = String(file.type || "").toLowerCase();
  const isPdf = type === "application/pdf" || name.endsWith(".pdf");
  if (!isPdf) {
    return { valid: false, message: "Chỉ hỗ trợ định dạng tệp PDF (.pdf)." };
  }
  if (typeof file.size === "number" && file.size > MAX_CV_PDF_BYTES) {
    return { valid: false, message: "Tệp PDF vượt quá giới hạn 10 MB. Hãy nén nhẹ hơn rồi thử lại." };
  }
  if (typeof file.size === "number" && file.size === 0) {
    return { valid: false, message: "Tệp PDF đang trống, không thể tải lên." };
  }
  return { valid: true, message: "" };
}

export function formatAllowanceReset(value) {
  if (!value) return "Chưa rõ thời điểm làm mới";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Chưa rõ thời điểm làm mới";
  return `${ALLOWANCE_RESET_FORMATTER.format(date)} (UTC+7)`;
}

export function formatFileSizeKb(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function mapInterviewEnums(typeLabel, difficultyLabel) {
  const typeMap = {
    "Kết hợp": "MIXED",
    "Kỹ thuật": "TECHNICAL",
    "Hành vi": "BEHAVIORAL",
    MIXED: "MIXED",
    TECHNICAL: "TECHNICAL",
    BEHAVIORAL: "BEHAVIORAL",
  };
  const diffMap = {
    "Thực tập": "INTERN",
    "Mới tốt nghiệp": "FRESHER",
    Junior: "JUNIOR",
    INTERN: "INTERN",
    FRESHER: "FRESHER",
    JUNIOR: "JUNIOR",
  };
  return {
    interviewType: typeMap[typeLabel] || "MIXED",
    difficulty: diffMap[difficultyLabel] || "INTERN",
  };
}

/**
 * Computes the single most relevant next-action recommendation strictly from real user state.
 */
export function resolveSmartNextAction({ hasCvs, currentCv, currentJob, hasMatches, requestsRemaining }) {
  if (requestsRemaining === 0) {
    return {
      kind: "quota",
      title: "Bạn đã dùng hết lượt AI trong ngày",
      description: "Chờ thời điểm làm mới hạn mức bên dưới hoặc xem các gói nâng cấp để tiếp tục phân tích.",
      ctaLabel: "Xem các gói dịch vụ",
      href: "/pricing",
      targetTab: null,
    };
  }
  if (!hasCvs) {
    return {
      kind: "no-cv",
      title: "Tạo CV đầu tiên để bắt đầu",
      description: "Bạn chưa có CV nào trong hệ thống. Tạo CV chuẩn trên CV Builder hoặc tải tệp PDF lên để AI hỗ trợ.",
      ctaLabel: "Tạo CV mới",
      href: "/cv-templates",
      targetTab: null,
    };
  }
  if (hasMatches) {
    return {
      kind: "post-match",
      title: "Tiếp tục hoàn thiện hồ sơ sau khi đối chiếu",
      description: "Xem chi tiết kỹ năng còn thiếu hoặc luyện phỏng vấn ngay cho vị trí bạn đang nhắm tới.",
      ctaLabel: "Luyện phỏng vấn vị trí này",
      href: null,
      targetTab: "interview",
    };
  }
  if (currentCv && currentJob) {
    return {
      kind: "ready-match",
      title: `So khớp CV với vị trí ${currentJob.title}`,
      description: "Bạn đã có CV và tin tuyển dụng mục tiêu. Chạy đối chiếu để xem kỹ năng đã khớp và điểm cần bổ sung.",
      ctaLabel: "So khớp ngay",
      href: null,
      targetTab: "match",
    };
  }
  return {
    kind: "pick-job",
    title: "Chọn tin tuyển dụng hoặc phân tích CV của bạn",
    description: "Phân tích cấu trúc CV hiện tại hoặc quét nhanh danh sách việc làm phù hợp trên Tìm Việc Nhanh.",
    ctaLabel: "Phân tích CV",
    href: null,
    targetTab: "cv",
  };
}

/**
 * Filters published jobs by keyword (title/company/location) and optional savedJobIds Set without extra API calls.
 */
export function filterJobsForPicker(jobs, { query = "", onlySaved = false, savedJobIds = [] } = {}) {
  const list = Array.isArray(jobs) ? jobs : [];
  const savedSet = new Set((Array.isArray(savedJobIds) ? savedJobIds : []).map((id) => String(id)));
  const q = String(query || "").trim().toLowerCase();

  return list.filter((job) => {
    if (onlySaved && !savedSet.has(String(job.id))) return false;
    if (!q) return true;
    const hay = `${job.title || ""} ${job.companyName || ""} ${job.location || ""}`.toLowerCase();
    return hay.includes(q);
  });
}

/**
 * Checks whether an AI CV Analysis result belongs to the active CV and current revision.
 * - Never claims freshness when revision cannot be verified.
 * - Never allows reusing analysis from a different CV.
 */
export function checkAnalysisRevisionFreshness(analysis, currentCv) {
  if (!analysis || !currentCv) {
    return { status: "NONE", message: "" };
  }
  if (analysis.cvId != null && currentCv.id != null && String(analysis.cvId) !== String(currentCv.id)) {
    return {
      status: "WRONG_CV",
      message: "Kết quả phân tích này thuộc về một CV khác. Hãy chạy phân tích cho CV đang chọn.",
    };
  }
  const aVer = Number(analysis.cvVersion);
  const cVer = Number(currentCv.version);
  if (!Number.isFinite(aVer) || !Number.isFinite(cVer) || aVer <= 0 || cVer <= 0) {
    return {
      status: "UNKNOWN",
      message: "Chưa xác định được phiên bản của kết quả phân tích so với CV hiện tại.",
    };
  }
  if (aVer < cVer) {
    return {
      status: "STALE",
      message: `Kết quả phân tích này thuộc phiên bản cũ (v${aVer}), trong khi CV hiện tại là v${cVer}. Hãy phân tích lại sau khi chỉnh sửa.`,
    };
  }
  return {
    status: "CURRENT",
    message: `Kết quả tương ứng với phiên bản hiện tại (v${cVer}).`,
  };
}

export const CV_IMPROVEMENT_SECTIONS = [
  { key: "summary", label: "Giới thiệu bản thân", matchTerms: ["mục tiêu", "giới thiệu", "summary", "objective"] },
  { key: "experience", label: "Kinh nghiệm làm việc", matchTerms: ["kinh nghiệm", "experience", "làm việc"] },
  { key: "skills", label: "Kỹ năng chuyên môn", matchTerms: ["kỹ năng", "skill"] },
  { key: "education", label: "Học vấn", matchTerms: ["học vấn", "education", "đào tạo"] },
  { key: "projects", label: "Dự án tiêu biểu", matchTerms: ["dự án", "project"] },
];

/**
 * Builds direct CV Builder section deep-links and identifies canonical sections
 * not detected in backend `extraction.sections` (without inventing any ATS score).
 */
export function getCvReviewSectionLinks(cvId, detectedSections) {
  const detected = Array.isArray(detectedSections)
    ? detectedSections.map((s) => String(s || "").toLowerCase())
    : [];
  const hasDetection = detected.length > 0;

  return CV_IMPROVEMENT_SECTIONS.map((sec) => {
    const present = hasDetection
      ? detected.some((d) => sec.matchTerms.some((t) => d.includes(t)))
      : null;
    return {
      key: sec.key,
      label: sec.label,
      present,
      href: cvId
        ? `/cv-templates/builder?cvId=${encodeURIComponent(String(cvId))}&section=${sec.key}`
        : "/cv-templates",
    };
  });
}

/**
 * Forward- & backward-compatible adapter for CV Matching V1 (current) and proposed V2.
 * - NEVER recomputes matching scores or invents fields missing from the backend payload.
 */
export function adaptMatchingResult(rawMatch, jobSkills = []) {
  if (!rawMatch || typeof rawMatch !== "object") return null;

  const skillById = new Map(
    (Array.isArray(jobSkills) ? jobSkills : []).map((s) => [String(s.skillId ?? s.id), s.skillName ?? s.name])
  );

  const normalizeSkillList = (arr) => {
    if (!Array.isArray(arr)) return [];
    return arr
      .map((item) => {
        if (item && typeof item === "object") {
          return { id: item.id ?? item.skillId ?? item.name, name: item.name ?? item.skillName ?? "" };
        }
        const key = String(item ?? "").trim();
        if (!key) return null;
        const mapped = skillById.get(key);
        if (mapped) return { id: item, name: mapped };
        // V2 returns normalized string skill names directly (not numeric IDs)
        if (typeof item === "string" && !/^\d+$/.test(key)) {
          return { id: key, name: key };
        }
        return null;
      })
      .filter((x) => x && x.name);
  };

  const hasV2Required =
    Array.isArray(rawMatch.matchedRequiredSkills) || Array.isArray(rawMatch.missingRequiredSkills);
  const hasV2Preferred =
    Array.isArray(rawMatch.matchedPreferredSkills) || Array.isArray(rawMatch.missingPreferredSkills);

  const explanations = Array.isArray(rawMatch.explanations)
    ? rawMatch.explanations
        .map((e) =>
          e && typeof e === "object"
            ? { code: String(e.code || ""), source: String(e.source || ""), text: String(e.text || "") }
            : typeof e === "string" && e.trim()
              ? { code: "EXPLANATION", source: "", text: e.trim() }
              : null
        )
        .filter((e) => e && e.text)
    : [];

  const explanationText =
    typeof rawMatch.explanation === "string" && rawMatch.explanation.trim()
      ? rawMatch.explanation.trim()
      : explanations.map((e) => e.text).join(" ");

  const relatedSkills = Array.isArray(rawMatch.relatedSkills)
    ? rawMatch.relatedSkills
        .filter((r) => r && typeof r === "object" && r.missingSkill)
        .map((r) => ({
          missingSkill: String(r.missingSkill),
          relatedCvSkills: Array.isArray(r.relatedCvSkills) ? r.relatedCvSkills.map(String) : [],
        }))
    : [];

  const limitations = Array.isArray(rawMatch.limitations)
    ? rawMatch.limitations.filter((l) => typeof l === "string" && l.trim())
    : [];

  const isV2 = Boolean(
    hasV2Required ||
      hasV2Preferred ||
      rawMatch.engineVersion ||
      rawMatch.dataCompleteness ||
      rawMatch.engineType ||
      explanations.length > 0
  );

  return {
    id: rawMatch.id,
    cvId: rawMatch.cvId,
    cvVersion: rawMatch.cvVersion ?? null,
    jobId: rawMatch.jobId,
    jobVersion: rawMatch.jobVersion ?? null,
    jobTitle: rawMatch.jobTitle || "",
    overallScore: rawMatch.overallScore ?? null,
    skillScore: rawMatch.skillScore ?? rawMatch.scoreBreakdown?.skillScore ?? null,
    experienceScore: rawMatch.experienceScore ?? rawMatch.scoreBreakdown?.experienceScore ?? null,
    scoreBreakdown: rawMatch.scoreBreakdown || null,
    matchedRequiredSkills: hasV2Required
      ? normalizeSkillList(rawMatch.matchedRequiredSkills)
      : normalizeSkillList(rawMatch.matchedSkills),
    missingRequiredSkills: hasV2Required
      ? normalizeSkillList(rawMatch.missingRequiredSkills)
      : normalizeSkillList(rawMatch.missingSkills),
    matchedPreferredSkills: normalizeSkillList(rawMatch.matchedPreferredSkills),
    missingPreferredSkills: normalizeSkillList(rawMatch.missingPreferredSkills),
    preferredSkills: normalizeSkillList(rawMatch.preferredSkills),
    relatedSkills,
    experienceMatch: rawMatch.experienceMatch || null,
    experienceGapMonths:
      typeof rawMatch.experienceGapMonths === "number" ? rawMatch.experienceGapMonths : null,
    dataCompleteness: rawMatch.dataCompleteness || null,
    explanation: explanationText,
    explanations,
    limitations,
    recommendations: Array.isArray(rawMatch.recommendations)
      ? rawMatch.recommendations.filter((r) => typeof r === "string" && r.trim())
      : [],
    engineType: rawMatch.engineType || null,
    engineVersion: rawMatch.engineVersion || rawMatch.algorithm || null,
    taxonomyVersion: rawMatch.taxonomyVersion || null,
    computedAt: rawMatch.computedAt || null,
    schemaVersion: isV2 ? "V2" : "V1",
  };
}

/**
 * Maps V2 experienceMatch.status to human-readable Vietnamese copy without leaking technical enums.
 */
export function describeV2ExperienceMatch(experienceMatch) {
  if (!experienceMatch || typeof experienceMatch !== "object") {
    return null;
  }
  const status = String(experienceMatch.status || "").toUpperCase();
  const cvMonths =
    experienceMatch.cvMonths !== null &&
    experienceMatch.cvMonths !== undefined &&
    Number.isFinite(Number(experienceMatch.cvMonths))
      ? Number(experienceMatch.cvMonths)
      : null;
  const reqMonths =
    experienceMatch.requiredMonths !== null &&
    experienceMatch.requiredMonths !== undefined &&
    Number.isFinite(Number(experienceMatch.requiredMonths))
      ? Number(experienceMatch.requiredMonths)
      : null;
  const fmtMonths = (m) => {
    if (m === null) return "Chưa rõ";
    if (m === 0) return "0 tháng";
    const yrs = Math.floor(m / 12);
    const rem = m % 12;
    if (yrs > 0 && rem > 0) return `${yrs} năm ${rem} tháng`;
    if (yrs > 0) return `${yrs} năm`;
    return `${rem} tháng`;
  };

  let label = "Chưa đủ dữ liệu kinh nghiệm";
  let tone = "slate";
  if (status === "MEETS_REQUIREMENT") {
    label = "Đáp ứng yêu cầu kinh nghiệm";
    tone = "emerald";
  } else if (status === "ABOVE_REQUIREMENT") {
    label = "Vượt mức kinh nghiệm yêu cầu";
    tone = "sky";
  } else if (status === "SLIGHTLY_BELOW") {
    label = "Gần đạt mức kinh nghiệm yêu cầu";
    tone = "amber";
  } else if (status === "BELOW_REQUIREMENT") {
    label = "Kinh nghiệm hiện thấp hơn yêu cầu";
    tone = "amber";
  } else if (status === "NOT_SPECIFIED") {
    label = "Tin tuyển dụng không yêu cầu số năm tối thiểu";
    tone = "slate";
  }

  return {
    status,
    label,
    tone,
    cvLabel: fmtMonths(cvMonths),
    requiredLabel: reqMonths !== null ? fmtMonths(reqMonths) : "Không yêu cầu cụ thể",
    notes: Array.isArray(experienceMatch.notes)
      ? experienceMatch.notes.filter((n) => typeof n === "string" && n.trim())
      : [],
  };
}

/**
 * Maps V2 dataCompleteness enum to honest Vietnamese UI badge & guidance.
 */
export function describeV2DataCompleteness(dataCompleteness) {
  const raw = String(dataCompleteness || "").toUpperCase();
  if (raw === "SUFFICIENT") {
    return {
      status: "SUFFICIENT",
      label: "Dữ liệu đầy đủ",
      tone: "emerald",
      note: "CV và tin tuyển dụng có đủ thông tin kỹ năng/kinh nghiệm để phân tích chi tiết.",
    };
  }
  if (raw === "PARTIAL") {
    return {
      status: "PARTIAL",
      label: "Dữ liệu một phần",
      tone: "amber",
      note: "Một số mục kỹ năng hoặc mốc thời gian kinh nghiệm chưa đầy đủ; kết quả phản ánh dữ liệu hiện có.",
    };
  }
  if (raw === "INSUFFICIENT") {
    return {
      status: "INSUFFICIENT",
      label: "Chưa đủ dữ liệu",
      tone: "slate",
      note: "CV hoặc tin tuyển dụng thiếu thông tin kỹ năng/kinh nghiệm có cấu trúc. Thiếu dữ liệu không đồng nghĩa với điểm 0%.",
    };
  }
  return null;
}
