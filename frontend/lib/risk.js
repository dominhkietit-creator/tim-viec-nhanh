/**
 * Job Risk Transparency Helpers (FE5.0B)
 * - Strictly prioritizes official backend `riskLevel` & `riskSignals` on saved jobs.
 * - Never defaults missing `riskLevel` to `LOW`.
 * - Neutral, advisory Vietnamese wording only — NEVER labels a job "lừa đảo" or "an toàn tuyệt đối".
 */

export const RISK_LEVEL_META = {
  LOW: {
    code: "LOW",
    label: "Ít dấu hiệu cần lưu ý",
    short: "Ít dấu hiệu lưu ý",
    tone: "success",
    tooltip: "Tin tuyển dụng hiện có ít dấu hiệu cần lưu ý dựa trên thông tin sẵn có.",
  },
  NEEDS_VERIFICATION: {
    code: "NEEDS_VERIFICATION",
    label: "Cần xác minh thêm",
    short: "Cần xác minh thêm",
    tone: "warning",
    tooltip: "Một số thông tin trong tin đăng hoặc hồ sơ doanh nghiệp nên được kiểm chứng thêm trước khi ứng tuyển.",
  },
  HIGH_CAUTION: {
    code: "HIGH_CAUTION",
    label: "Cần đặc biệt thận trọng",
    short: "Cần đặc biệt thận trọng",
    tone: "danger",
    tooltip: "Tin tuyển dụng có dấu hiệu nhạy cảm. Ứng viên nên xác minh trực tiếp với doanh nghiệp trước khi ứng tuyển hoặc giao dịch.",
  },
};

export const RISK_ADVISORY_DISCLAIMER =
  "Kết quả được tổng hợp từ các dấu hiệu trong tin đăng và thông tin hiện có. Người tìm việc nên chủ động xác minh trước khi ứng tuyển.";

export const SAFETY_GUIDE_HREF = "/career#tuyen-dung-an-toan";
export const TRUST_CENTER_HREF = "/help#trust-center";

const KNOWN_SIGNAL_FALLBACKS = {
  UNVERIFIED_COMPANY: "Doanh nghiệp chưa hoàn tất xác minh pháp nhân trên hệ thống.",
  MISSING_TAX_CODE: "Hồ sơ doanh nghiệp chưa cập nhật mã số thuế để đối chiếu.",
  MISSING_WEBSITE: "Doanh nghiệp chưa cung cấp website chính thức hoặc liên kết nguồn.",
  FEE_OR_DEPOSIT: "Tin tuyển dụng có nội dung liên quan đến yêu cầu đặt cọc hoặc đóng phí. Bạn nên xác minh trực tiếp với doanh nghiệp trước khi thực hiện giao dịch.",
  PERSONAL_EMAIL: "Thông tin liên hệ sử dụng tên miền email cá nhân thay vì email doanh nghiệp.",
  HIGH_INTERN_SALARY: "Mức thu nhập đề xuất cao bất thường so với cấp bậc thực tập sinh.",
  OPEN_REPORTS: "Tin tuyển dụng hiện đang có phản ánh từ người dùng và đang được xem xét.",
  CREDENTIAL_REQUEST: "Nội dung tin có dấu hiệu yêu cầu thông tin tài khoản hoặc giấy tờ nhạy cảm. Không cung cấp mật khẩu, mã OTP hay tài khoản ngân hàng.",
};

const RAW_ENUM_PATTERN = /^[A-Z][A-Z0-9_]{2,}$/;

export function normalizeRiskLevel(level) {
  if (!level || typeof level !== "string") return null;
  const key = level.trim().toUpperCase();
  return RISK_LEVEL_META[key] ? key : null;
}

export function getRiskMeta(level) {
  const normalized = normalizeRiskLevel(level);
  return normalized ? RISK_LEVEL_META[normalized] : null;
}

export function sanitizeRiskSignals(signals) {
  if (!Array.isArray(signals)) return [];
  const seen = new Set();
  const clean = [];
  for (const raw of signals) {
    if (typeof raw !== "string") continue;
    const trimmed = raw.trim();
    if (!trimmed) continue;
    let display = trimmed;
    if (RAW_ENUM_PATTERN.test(trimmed)) {
      display =
        KNOWN_SIGNAL_FALLBACKS[trimmed] ||
        "Phát hiện một dấu hiệu cần ứng viên kiểm chứng thêm từ thông tin tin đăng.";
    }
    if (!seen.has(display)) {
      seen.add(display);
      clean.push(display);
    }
  }
  return clean;
}

export function isUnverifiedCompanySignal(signal) {
  if (typeof signal !== "string") return false;
  const lower = signal.toLowerCase();
  return (
    signal.trim().toUpperCase() === "UNVERIFIED_COMPANY" ||
    lower.includes("xác minh pháp nhân") ||
    lower.includes("chưa xác minh doanh nghiệp")
  );
}

/**
 * Classifies sanitized risk signals into company-verification vs JD-content groups
 * without ever altering or lowering the official backend `riskLevel`.
 */
export function categorizeRiskSignals(signals) {
  const clean = sanitizeRiskSignals(signals);
  const verificationSignals = [];
  const contentSignals = [];
  for (const sig of clean) {
    if (isUnverifiedCompanySignal(sig)) {
      verificationSignals.push(sig);
    } else {
      contentSignals.push(sig);
    }
  }
  return {
    verificationSignals,
    contentSignals,
    onlyUnverifiedCompany:
      verificationSignals.length > 0 && contentSignals.length === 0,
  };
}

export function sanitizeRiskEvidence(raw) {
  if (typeof raw !== "string" || !raw.trim()) return "";
  const cleaned = raw
    .replace(/<[^>]*>/g, " ")
    .replace(/\b\d{4,}\b/g, "[***]")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.length <= 120 ? cleaned : `${cleaned.slice(0, 117)}...`;
}

/**
 * Backward-compatible adapter for Backend `riskFindings` and `evaluatorVersion`.
 * - When `job.riskFindings` is present (array of structured objects), groups into
 *   COMPANY_VERIFICATION / CONTENT_RISK / JOB_QUALITY without altering `riskLevel`.
 * - When absent (current contract), returns `hasStructuredFindings: false` and never invents data.
 */
export function adaptRiskFindings(job) {
  const evaluatorVersion =
    typeof job?.evaluatorVersion === "string" && job.evaluatorVersion.trim()
      ? job.evaluatorVersion.trim()
      : null;
  const raw = Array.isArray(job?.riskFindings) ? job.riskFindings : [];
  if (raw.length === 0) {
    return {
      hasStructuredFindings: false,
      evaluatorVersion,
      groups: { COMPANY_VERIFICATION: [], CONTENT_RISK: [], JOB_QUALITY: [] },
      recommendations: [],
    };
  }
  const groups = { COMPANY_VERIFICATION: [], CONTENT_RISK: [], JOB_QUALITY: [] };
  const recSet = new Set();
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const cat = String(item.category || "").toUpperCase();
    const bucket = cat in groups ? cat : "CONTENT_RISK";
    const entry = {
      signalCode: item.signalCode || "",
      category: bucket,
      severity: item.severity || "",
      title: item.title || "",
      explanation: item.explanation || "",
      evidence: sanitizeRiskEvidence(item.evidence || ""),
      recommendation: item.recommendation || "",
    };
    if (entry.title || entry.explanation) {
      groups[bucket].push(entry);
    }
    if (entry.recommendation) {
      recSet.add(entry.recommendation);
    }
  }
  return {
    hasStructuredFindings:
      groups.COMPANY_VERIFICATION.length +
        groups.CONTENT_RISK.length +
        groups.JOB_QUALITY.length >
      0,
    evaluatorVersion,
    groups,
    recommendations: [...recSet],
  };
}

export function isJobQualitySignal(signal) {
  if (typeof signal !== "string") return false;
  const lower = signal.toLowerCase();
  return (
    lower.includes("mô tả công việc") ||
    lower.includes("quá ngắn") ||
    lower.includes("thiếu thông tin") ||
    lower.includes("nguồn kiểm chứng") ||
    lower.includes("chưa rõ") ||
    lower.includes("dấu hiệu thông tin yếu")
  );
}

/**
 * Structures real backend risk data for the Admin Risk Moderation Drawer into
 * 4 transparent dimensions without inventing `riskFindings` or labeling jobs "lừa đảo":
 * 1. overall (backend riskLevel + neutral advisory meta)
 * 2. companyVerification (verification signals / COMPANY_VERIFICATION findings)
 * 3. contentSignals (content risk signals / CONTENT_RISK findings)
 * 4. jobQualitySignals (JD transparency signals / JOB_QUALITY findings)
 */
export function buildAdminRiskBreakdown(job) {
  const resolved = resolveJobRisk(job);
  const { findings, signals } = resolved;
  if (findings.hasStructuredFindings) {
    return {
      ...resolved,
      evaluatorVersion: findings.evaluatorVersion,
      structuredGroups: findings.groups,
      companyVerificationSignals: findings.groups.COMPANY_VERIFICATION.map((f) => f.explanation || f.title),
      contentRiskSignals: findings.groups.CONTENT_RISK.map((f) => f.explanation || f.title),
      jobQualitySignals: findings.groups.JOB_QUALITY.map((f) => f.explanation || f.title),
      usesStructuredFindings: true,
    };
  }
  const companyVerificationSignals = [];
  const contentRiskSignals = [];
  const jobQualitySignals = [];
  for (const sig of signals) {
    if (isUnverifiedCompanySignal(sig) || sig.toLowerCase().includes("mã số thuế") || sig.toLowerCase().includes("website chính thức")) {
      companyVerificationSignals.push(sig);
    } else if (isJobQualitySignal(sig)) {
      jobQualitySignals.push(sig);
    } else {
      contentRiskSignals.push(sig);
    }
  }
  return {
    ...resolved,
    evaluatorVersion: findings.evaluatorVersion,
    structuredGroups: null,
    companyVerificationSignals,
    contentRiskSignals,
    jobQualitySignals,
    usesStructuredFindings: false,
  };
}

/**
 * Backend-first risk resolver for saved jobs (Homepage, Search, Job Detail, Apply, Saved, Recruiter, Admin).
 * NEVER overwrites backend riskLevel with client heuristics and NEVER defaults missing riskLevel to LOW.
 */
export function resolveJobRisk(job) {
  const level = normalizeRiskLevel(job?.riskLevel);
  const meta = level ? RISK_LEVEL_META[level] : null;
  const signals = sanitizeRiskSignals(job?.riskSignals);
  const categories = categorizeRiskSignals(signals);
  const findings = adaptRiskFindings(job);
  return {
    level,
    meta,
    signals,
    ...categories,
    findings,
    source: level ? "BACKEND" : "UNAVAILABLE",
  };
}

// Client-side form-time preview heuristic ONLY for unsaved Recruiter JD drafts.
// Does NOT replace or override backend JobRiskEvaluator.
const MONEY = ["đóng phí", "đặt cọc", "chuyển tiền", "phí hồ sơ", "phí đào tạo", "nạp tiền", "mua đồng phục"];

export function analyzeRisk({
  title = "",
  description = "",
  requirements = "",
  benefits = "",
  salaryMax,
  level,
  company,
  sourceUrl,
}) {
  const text = `${title} ${description} ${requirements} ${benefits}`.toLowerCase();
  const signals = [];
  let high = false;

  if (MONEY.some((k) => text.includes(k))) {
    signals.push("Nội dung có dấu hiệu yêu cầu ứng viên đóng phí hoặc đặt cọc");
    high = true;
  }
  if (/hoa hồng (cực )?cao|thu nhập (cực )?khủng|lợi nhuận (cao|đảm bảo)/.test(text)) {
    signals.push("Nội dung mô tả mức thu nhập hoặc lợi nhuận khó kiểm chứng");
    high = true;
  }
  if ((level === "INTERN" || level === "FRESHER") && (salaryMax || 0) >= 20_000_000) {
    signals.push("Mức thu nhập cao hơn mặt bằng chung so với cấp bậc tuyển dụng");
  }
  if (/zalo|telegram/.test(text) && !/email/.test(text)) {
    signals.push("Kênh liên hệ chỉ nêu ứng dụng nhắn tin cá nhân");
  }
  if (company) {
    if (company.verificationStatus !== "VERIFIED") signals.push("Doanh nghiệp chưa hoàn tất xác minh pháp nhân");
    if (!company.website) signals.push("Doanh nghiệp chưa cập nhật website chính thức");
    if (!company.address) signals.push("Doanh nghiệp chưa bổ sung địa chỉ văn phòng");
  }
  if (!sourceUrl) signals.push("Chưa có liên kết nguồn để đối chiếu tin tuyển dụng");

  const riskLevel = high ? "HIGH_CAUTION" : signals.length >= 2 ? "NEEDS_VERIFICATION" : "LOW";
  return { riskLevel, riskSignals: signals, source: "CLIENT_PREVIEW" };
}
