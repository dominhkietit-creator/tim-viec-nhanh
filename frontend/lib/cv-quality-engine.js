/**
 * Independent, Deterministic, Versioned Explainable CV Quality, ATS Readability
 * & Safe CV Improvement Engine (Phase 5.7A).
 *
 * - Rule-based (`RULES`), NOT a trained ML model and NOT a hiring probability.
 * - Strictly separates: (1) CV Presentation Quality, (2) ATS Readability, (3) Job Fit (from Matching V2).
 * - 100% invariant to sensitive attributes (name, gender, age, photo, ethnicity, religion, marital status, street address).
 * - Fresher/Student-friendly: never penalizes missing work experience, certifications, or awards when NOT_APPLICABLE.
 * - Zero fabrication in suggestions: never invents skills, companies, dates, or fake metrics.
 */

export const CV_QUALITY_EVALUATOR_VERSION = "cv-quality-rules-v1.0";
export const CV_QUALITY_ENGINE_TYPE = "RULES_EXPLAINABLE_CV_V1";

export const FIELD_STATUS = Object.freeze({
  PRESENT: "PRESENT",
  MISSING: "MISSING",
  UNKNOWN: "UNKNOWN",
  NOT_APPLICABLE: "NOT_APPLICABLE",
  INVALID: "INVALID",
});

export const ATS_SOURCE_TYPES = Object.freeze({
  STRUCTURED_BUILDER: "STRUCTURED_BUILDER",
  UPLOADED_PDF: "UPLOADED_PDF",
  SCANNED_PDF: "SCANNED_PDF",
  IMAGE_BASED: "IMAGE_BASED",
  UNAVAILABLE: "UNAVAILABLE",
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /(?:\+?\d[\d\s().-]{7,16}\d)/;
const PLACEHOLDER_RE = /\b(lorem ipsum|chưa cập nhật|tbd|n\/a|xxx|test cv|sample text)\b/i;
const ACTION_VERB_RE = /(?:^|[\s,.;:-])(xây dựng|phát triển|thiết kế|triển khai|tối ưu|quản lý|phân tích|vận hành|kiểm thử|kiểm soát|phối hợp|hỗ trợ|chăm sóc|lập kế hoạch|đối chiếu|nghiên cứu|tuyển dụng|built|developed|designed|implemented|optimized|managed|analyzed|tested|led|created)(?=$|[\s,.;:-])/iu;
const METRIC_RE = /(\d+(?:[.,]\d+)?\s*(?:%|ms|giây|phút|giờ|tháng|năm|triệu|tỷ|nghìn|k\b|x\b)|(?<![\d/-])\d{2,}(?![\d/-]))/i;

/**
 * Parses flexible CV date strings (YYYY-MM, MM/YYYY, YYYY, Hiện tại/Present) into YYYYMM integer.
 * Returns { valid, value, isPresent, raw }.
 */
export function parseCvDate(raw) {
  const s = String(raw ?? "").trim();
  if (!s) return { valid: false, value: null, isPresent: false, raw: s };
  if (/^(hiện tại|nay|present|current|now)$/i.test(s)) {
    return { valid: true, value: 999912, isPresent: true, raw: s };
  }
  let m = s.match(/^(\d{4})[-/.](\d{1,2})$/);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]);
    if (y >= 1970 && y <= 2035 && mo >= 1 && mo <= 12) {
      return { valid: true, value: y * 100 + mo, isPresent: false, raw: s };
    }
    return { valid: false, value: null, isPresent: false, raw: s };
  }
  m = s.match(/^(\d{1,2})[-/.](\d{4})$/);
  if (m) {
    const mo = Number(m[1]);
    const y = Number(m[2]);
    if (y >= 1970 && y <= 2035 && mo >= 1 && mo <= 12) {
      return { valid: true, value: y * 100 + mo, isPresent: false, raw: s };
    }
    return { valid: false, value: null, isPresent: false, raw: s };
  }
  m = s.match(/^(\d{4})$/);
  if (m) {
    const y = Number(m[1]);
    if (y >= 1970 && y <= 2035) {
      return { valid: true, value: y * 100 + 1, isPresent: false, raw: s };
    }
  }
  return { valid: false, value: null, isPresent: false, raw: s };
}

function normalizeSkillNames(skills) {
  if (!Array.isArray(skills)) return [];
  const out = [];
  for (const s of skills) {
    if (typeof s === "string") {
      if (s.trim()) out.push(s.trim());
    } else if (s && typeof s === "object") {
      if (Array.isArray(s.items)) {
        for (const it of s.items) {
          const v = String(typeof it === "string" ? it : it?.name || "").trim();
          if (v) out.push(v);
        }
      } else if (typeof s.items === "string" && s.items.trim()) {
        for (const part of s.items.split(/[,;•\n]/)) {
          const v = part.trim();
          if (v) out.push(v);
        }
      } else {
        const v = String(s.name || s.skillName || s.label || "").trim();
        if (v) out.push(v);
      }
    }
  }
  return out;
}

function extractItemDescription(item) {
  if (!item || typeof item !== "object") return "";
  const desc = nonEmptyText(item.description || "");
  if (desc) return desc;
  if (Array.isArray(item.bullets)) {
    return item.bullets.map((b) => nonEmptyText(b)).filter(Boolean).join(" ");
  }
  return "";
}

function nonEmptyText(v) {
  return typeof v === "string" ? v.trim() : "";
}

function hasTextItems(arr, fields) {
  if (!Array.isArray(arr) || !arr.length) return false;
  return arr.some((item) => item && fields.some((f) => nonEmptyText(item[f]).length > 0));
}

function inferCandidateLevel(doc, explicitLevel) {
  const lvl = String(explicitLevel || "").toUpperCase();
  if (["STUDENT", "FRESHER", "JUNIOR", "EXPERIENCED", "CAREER_CHANGER"].includes(lvl)) {
    return lvl;
  }
  const exp = Array.isArray(doc?.experience) ? doc.experience : [];
  const headline = `${doc?.personal?.title || ""} ${doc?.summary || ""}`.toLowerCase();
  if (/sinh viên|thực tập|intern|student|fresher|mới tốt nghiệp/i.test(headline)) return "FRESHER";
  if (/chuyển ngành|career chang/i.test(headline)) return "CAREER_CHANGER";
  if (exp.length === 0) return "FRESHER";
  if (exp.length >= 2) return "EXPERIENCED";
  return "JUNIOR";
}

/**
 * Evaluates structured CV Builder document (and optional PDF extraction metadata)
 * into 3 strictly separated, explainable outputs:
 *  1) quality (completeness, clarity, structure, consistency, score with explicit formula/denominator)
 *  2) atsReadability (extractable text, heading consistency, contact/skills visibility — no fake ATS %)
 *  3) safeSuggestions (zero-fabrication section-level suggestions requiring user verification)
 */
export function evaluateCvQuality(doc, options = {}) {
  const safeDoc = doc && typeof doc === "object" ? doc : {};
  const personal = safeDoc.personal && typeof safeDoc.personal === "object" ? safeDoc.personal : {};
  const summary = nonEmptyText(safeDoc.summary || safeDoc.objective || "");
  const experience = Array.isArray(safeDoc.experience) ? safeDoc.experience : [];
  const education = Array.isArray(safeDoc.education) ? safeDoc.education : [];
  const projects = Array.isArray(safeDoc.projects) ? safeDoc.projects : [];
  const certifications = Array.isArray(safeDoc.certifications) ? safeDoc.certifications : [];
  const languages = Array.isArray(safeDoc.languages) ? safeDoc.languages : [];
  const skills = normalizeSkillNames(safeDoc.skills);
  const candidateLevel = inferCandidateLevel(safeDoc, options.candidateLevel);
  const isEntryLevel = candidateLevel === "STUDENT" || candidateLevel === "FRESHER";

  // 1. Field Validation Map (strictly schema-backed; ignores sensitive attributes like name/gender/age/photo/address)
  const email = nonEmptyText(personal.email);
  const phone = nonEmptyText(personal.phone);
  const roleTitle = nonEmptyText(personal.title || personal.headline || "");
  const portfolio = nonEmptyText(personal.website || personal.linkedin || personal.github || "");

  const fieldStatuses = {
    contactEmail: !email ? FIELD_STATUS.MISSING : EMAIL_RE.test(email) ? FIELD_STATUS.PRESENT : FIELD_STATUS.INVALID,
    contactPhone: !phone ? FIELD_STATUS.MISSING : PHONE_RE.test(phone) ? FIELD_STATUS.PRESENT : FIELD_STATUS.INVALID,
    targetRole: roleTitle ? FIELD_STATUS.PRESENT : FIELD_STATUS.MISSING,
    summary: !summary ? FIELD_STATUS.MISSING : PLACEHOLDER_RE.test(summary) ? FIELD_STATUS.INVALID : FIELD_STATUS.PRESENT,
    experience: hasTextItems(experience, ["role", "company", "description"])
      ? FIELD_STATUS.PRESENT
      : isEntryLevel
        ? FIELD_STATUS.NOT_APPLICABLE
        : FIELD_STATUS.MISSING,
    education: hasTextItems(education, ["school", "degree", "major"]) ? FIELD_STATUS.PRESENT : FIELD_STATUS.MISSING,
    skills: skills.length > 0 ? FIELD_STATUS.PRESENT : FIELD_STATUS.MISSING,
    projects: hasTextItems(projects, ["name", "description"])
      ? FIELD_STATUS.PRESENT
      : isEntryLevel && !hasTextItems(experience, ["role", "company", "description"])
        ? FIELD_STATUS.MISSING
        : FIELD_STATUS.NOT_APPLICABLE,
    certifications: hasTextItems(certifications, ["name", "issuer"])
      ? FIELD_STATUS.PRESENT
      : FIELD_STATUS.NOT_APPLICABLE,
    languages: hasTextItems(languages, ["name", "level"])
      ? FIELD_STATUS.PRESENT
      : FIELD_STATUS.NOT_APPLICABLE,
    portfolio: portfolio ? FIELD_STATUS.PRESENT : FIELD_STATUS.NOT_APPLICABLE,
  };

  // 2. Deterministic Rule Findings & Scoring Rubric
  const findings = [];
  const strengths = [];
  const criteria = [];

  const addCriterion = (ruleCode, label, weight, earned, applicable, severity, explanation, evidenceRef, action) => {
    criteria.push({
      ruleCode,
      label,
      weight: applicable ? weight : 0,
      earned: applicable ? earned : 0,
      applicableStatus: applicable ? "APPLICABLE" : FIELD_STATUS.NOT_APPLICABLE,
      severity,
      explanation,
      evidenceRef,
      recommendedAction: action,
      evaluatorVersion: CV_QUALITY_EVALUATOR_VERSION,
    });
    if (applicable && earned < weight) {
      findings.push({
        ruleCode,
        section: evidenceRef.split(".")[0],
        severity,
        explanation,
        evidenceRef,
        recommendedAction: action,
        evaluatorVersion: CV_QUALITY_EVALUATOR_VERSION,
      });
    } else if (applicable && earned === weight) {
      strengths.push(explanation);
    }
  };

  // Rule 1: Contact validity (Email + Phone) — weight 15
  const emailOk = fieldStatuses.contactEmail === FIELD_STATUS.PRESENT;
  const phoneOk = fieldStatuses.contactPhone === FIELD_STATUS.PRESENT;
  const contactEarned = (emailOk ? 8 : 0) + (phoneOk ? 7 : 0);
  addCriterion(
    "CV_CONTACT_VALID",
    "Thông tin liên hệ",
    15,
    contactEarned,
    true,
    contactEarned === 0 ? "HIGH" : contactEarned < 15 ? "MEDIUM" : "PASS",
    contactEarned === 15
      ? "Email và số điện thoại hợp lệ, giúp nhà tuyển dụng liên hệ dễ dàng."
      : !emailOk && !phoneOk
        ? "Thiếu hoặc sai định dạng cả email lẫn số điện thoại liên hệ."
        : !emailOk
          ? "Email đang thiếu hoặc chưa đúng định dạng chuẩn."
          : "Số điện thoại đang thiếu hoặc chưa đúng định dạng chuẩn.",
    "personal.contact",
    "Bổ sung email chuyên nghiệp và số điện thoại hợp lệ trong mục Thông tin cá nhân."
  );

  // Rule 2: Target Role & Professional Summary — weight 15
  const summaryWords = summary ? summary.split(/\s+/).filter(Boolean).length : 0;
  let summaryEarned = 0;
  if (roleTitle) summaryEarned += 5;
  if (fieldStatuses.summary === FIELD_STATUS.PRESENT) {
    if (summaryWords >= 18 && summaryWords <= 140) summaryEarned += 10;
    else if (summaryWords >= 8) summaryEarned += 6;
    else summaryEarned += 3;
  }
  addCriterion(
    "CV_SUMMARY_CLARITY",
    "Vị trí mục tiêu & Giới thiệu bản thân",
    15,
    summaryEarned,
    true,
    summaryEarned < 8 ? "MEDIUM" : summaryEarned < 15 ? "LOW" : "PASS",
    summaryEarned === 15
      ? "Có vị trí ứng tuyển rõ ràng và đoạn giới thiệu súc tích (18–140 từ)."
      : fieldStatuses.summary === FIELD_STATUS.INVALID
        ? "Mục Giới thiệu đang chứa văn bản mẫu/placeholder chưa hoàn thiện."
        : !summary
          ? "Chưa có đoạn giới thiệu bản thân hoặc mục tiêu nghề nghiệp."
          : summaryWords < 18
            ? "Đoạn giới thiệu hơi ngắn; nên bổ sung định hướng vị trí và thế mạnh cốt lõi."
            : "Đoạn giới thiệu hơi dài hoặc thiếu chức danh mục tiêu; nên cô đọng trong 2–4 câu.",
    "summary",
    "Viết 2–4 câu nêu rõ vị trí ứng tuyển, nền tảng chính và giá trị bạn mang lại."
  );

  // Rule 3: Skills Presentation & Deduplication — weight 20
  const lowerSkills = skills.map((s) => s.toLowerCase());
  const uniqueSkillCount = new Set(lowerSkills).size;
  const duplicateSkillsCount = skills.length - uniqueSkillCount;
  let skillsEarned = 0;
  if (uniqueSkillCount >= 4) skillsEarned = duplicateSkillsCount > 0 ? 16 : 20;
  else if (uniqueSkillCount >= 1) skillsEarned = 10;
  addCriterion(
    "CV_SKILLS_PRESENTATION",
    "Trình bày kỹ năng chuyên môn",
    20,
    skillsEarned,
    true,
    uniqueSkillCount === 0 ? "HIGH" : duplicateSkillsCount > 0 || uniqueSkillCount < 4 ? "MEDIUM" : "PASS",
    skillsEarned === 20
      ? `Trình bày ${uniqueSkillCount} kỹ năng rõ ràng, không trùng lặp.`
      : uniqueSkillCount === 0
        ? "Chưa liệt kê kỹ năng chuyên môn trong CV."
        : duplicateSkillsCount > 0
          ? `Phát hiện ${duplicateSkillsCount} kỹ năng bị trùng lặp tên.`
          : `Mới liệt kê ${uniqueSkillCount} kỹ năng; nên bổ sung thêm các kỹ năng thực tế liên quan vị trí.`,
    "skills",
    duplicateSkillsCount > 0
      ? "Gộp hoặc xóa các kỹ năng bị lặp lại để bảng kỹ năng gọn gàng."
      : "Liệt kê ít nhất 4 kỹ năng cốt lõi thực sự đã sử dụng."
  );

  // Rule 4: Experience / Projects Evidence (Fresher-friendly!) — weight 25
  const hasExp = hasTextItems(experience, ["role", "position", "company", "description"]) || experience.some((e) => extractItemDescription(e).length > 0);
  const hasProj = hasTextItems(projects, ["name", "title", "description"]) || projects.some((p) => extractItemDescription(p).length > 0);
  const evidenceItems = hasExp ? experience : hasProj ? projects : [];
  const evidenceSection = hasExp ? "experience" : "projects";

  let evEarned = 0;
  let weakDescCount = 0;
  let hasActionVerb = false;
  let hasMetric = false;
  if (evidenceItems.length > 0) {
    evEarned += 10;
    for (const item of evidenceItems) {
      const desc = extractItemDescription(item);
      if (desc.split(/\s+/).filter(Boolean).length < 10) weakDescCount += 1;
      if (ACTION_VERB_RE.test(desc)) hasActionVerb = true;
      if (METRIC_RE.test(desc)) hasMetric = true;
    }
    if (weakDescCount === 0) evEarned += 7;
    else if (weakDescCount < evidenceItems.length) evEarned += 4;
    if (hasActionVerb) evEarned += 4;
    if (hasMetric) evEarned += 4;
  }

  addCriterion(
    "CV_EVIDENCE_CLARITY",
    isEntryLevel ? "Kinh nghiệm hoặc Dự án thực tế" : "Minh chứng kinh nghiệm làm việc",
    25,
    evEarned,
    true,
    evEarned < 10 ? "HIGH" : evEarned < 20 ? "MEDIUM" : "PASS",
    evEarned === 25
      ? "Các mục kinh nghiệm/dự án có mô tả hành động cụ thể và kết quả định lượng rõ ràng."
      : evidenceItems.length === 0
        ? isEntryLevel
          ? "Chưa có mục Kinh nghiệm hoặc Dự án học tập/cá nhân để minh chứng năng lực."
          : "Chưa có mục Kinh nghiệm làm việc."
        : weakDescCount > 0
          ? `Có ${weakDescCount} mục mô tả quá ngắn (< 10 từ), chưa nêu rõ vai trò và kết quả.`
          : !hasMetric
            ? "Mô tả đã có hành động nhưng chưa có số liệu kết quả thực tế (nếu có)."
            : "Nên bắt đầu các ý mô tả bằng động từ hành động cụ thể.",
    evidenceSection,
    "Mô tả mỗi kinh nghiệm/dự án theo cấu trúc: việc bạn trực tiếp làm + công cụ + kết quả thực tế."
  );

  // Rule 5: Timeline & Date Consistency — weight 15 (applicable when experience or education has dates)
  let invalidDates = 0;
  let reversedRanges = 0;
  let dateChecks = 0;
  const checkTimeline = (items, sectionName) => {
    items.forEach((item, idx) => {
      const rawStart = nonEmptyText(item?.startDate);
      const rawEnd = nonEmptyText(item?.endDate);
      if (!rawStart && !rawEnd) return;
      dateChecks += 1;
      const pStart = rawStart ? parseCvDate(rawStart) : null;
      const pEnd = rawEnd ? parseCvDate(rawEnd) : null;
      if (pStart && !pStart.valid) invalidDates += 1;
      if (pEnd && !pEnd.valid) invalidDates += 1;
      if (pStart?.valid && pEnd?.valid && pStart.value > pEnd.value) {
        reversedRanges += 1;
        findings.push({
          ruleCode: "CV_DATE_REVERSED",
          section: sectionName,
          severity: "HIGH",
          explanation: `Mốc thời gian tại mục #${idx + 1} bị đảo ngược (${rawStart} → ${rawEnd}).`,
          evidenceRef: `${sectionName}[${idx}].dates`,
          recommendedAction: "Kiểm tra và chỉnh lại ngày bắt đầu nhỏ hơn hoặc bằng ngày kết thúc.",
          evaluatorVersion: CV_QUALITY_EVALUATOR_VERSION,
        });
      }
    });
  };
  checkTimeline(experience, "experience");
  checkTimeline(education, "education");

  const timelineApplicable = dateChecks > 0;
  const timelineEarned = invalidDates === 0 && reversedRanges === 0 ? 15 : reversedRanges > 0 ? 3 : 8;
  addCriterion(
    "CV_TIMELINE_CONSISTENCY",
    "Tính nhất quán mốc thời gian",
    15,
    timelineEarned,
    timelineApplicable,
    reversedRanges > 0 ? "HIGH" : invalidDates > 0 ? "MEDIUM" : "PASS",
    timelineEarned === 15
      ? "Các mốc thời gian hợp lệ và nhất quán theo trình tự."
      : `Phát hiện ${invalidDates} ngày sai định dạng và ${reversedRanges} khoảng thời gian bị đảo ngược.`,
    "experience.dates",
    "Chuẩn hóa mốc thời gian theo định dạng MM/YYYY hoặc YYYY-MM và kiểm tra thứ tự bắt đầu → kết thúc."
  );

  // Rule 6: Education completeness — weight 10
  const eduOk = fieldStatuses.education === FIELD_STATUS.PRESENT;
  addCriterion(
    "CV_EDUCATION_PRESENT",
    "Thông tin học vấn",
    10,
    eduOk ? 10 : 0,
    true,
    eduOk ? "PASS" : "LOW",
    eduOk ? "Thông tin học vấn được trình bày đầy đủ." : "Chưa có thông tin học vấn hoặc đào tạo.",
    "education",
    "Bổ sung trường học, chuyên ngành và thời gian đào tạo."
  );

  // Compute overall score strictly from applicable denominator — NEVER return 0% when insufficient data!
  const corePresentCount = [
    fieldStatuses.summary === FIELD_STATUS.PRESENT,
    hasExp || hasProj,
    fieldStatuses.skills === FIELD_STATUS.PRESENT,
    fieldStatuses.education === FIELD_STATUS.PRESENT,
  ].filter(Boolean).length;

  const denominator = criteria.reduce((acc, c) => acc + c.weight, 0);
  const numerator = criteria.reduce((acc, c) => acc + c.earned, 0);
  const dataStatus = corePresentCount < 2 ? "INSUFFICIENT" : corePresentCount < 4 ? "PARTIAL" : "SUFFICIENT";
  const overallScore =
    dataStatus === "INSUFFICIENT" || denominator === 0 ? null : Math.round((numerator / denominator) * 100);

  // 3. Separate ATS Readability Assessment (never fake ATS % or "100% compatible")
  const sourceType = options.sourceType || ATS_SOURCE_TYPES.STRUCTURED_BUILDER;
  const extractedText = typeof options.extractedText === "string" ? options.extractedText.trim() : null;
  const atsChecks = [];
  let atsLevel = "GOOD";
  let atsGuidance =
    "Dữ liệu CV dạng có cấu trúc giúp hệ thống tuyển dụng trích xuất văn bản, thông tin liên hệ và kỹ năng rõ ràng.";

  if (sourceType === ATS_SOURCE_TYPES.SCANNED_PDF || sourceType === ATS_SOURCE_TYPES.IMAGE_BASED) {
    atsLevel = "LIMITED_UNREADABLE";
    atsGuidance =
      "Tệp CV dạng ảnh/PDF scan hiện chưa hỗ trợ OCR tự động. Hãy xuất PDF có lớp văn bản chọn được hoặc tạo lại bằng CV Builder.";
    atsChecks.push({
      code: "ATS_TEXT_LAYER",
      status: "FAIL",
      label: "Lớp văn bản có thể trích xuất",
      detail: "Không phát hiện lớp văn bản trích xuất được trong tệp PDF dạng ảnh/scan.",
    });
  } else if (sourceType === ATS_SOURCE_TYPES.UNAVAILABLE) {
    atsLevel = "UNKNOWN";
    atsGuidance = "Chưa có dữ liệu trích xuất văn bản để đánh giá khả năng đọc ATS.";
  } else {
    const hasExtractableText =
      sourceType === ATS_SOURCE_TYPES.STRUCTURED_BUILDER
        ? corePresentCount >= 1
        : Boolean(extractedText && extractedText.length >= 60);
    atsChecks.push({
      code: "ATS_TEXT_LAYER",
      status: hasExtractableText ? "PASS" : "WARN",
      label: "Văn bản có thể trích xuất",
      detail: hasExtractableText
        ? "Nội dung CV là văn bản chọn được (không phải chữ in trong ảnh)."
        : "Nội dung văn bản trích xuất còn quá ít (< 60 ký tự).",
    });
    atsChecks.push({
      code: "ATS_CONTACT_VISIBLE",
      status: emailOk && phoneOk ? "PASS" : "WARN",
      label: "Nhận diện thông tin liên hệ",
      detail:
        emailOk && phoneOk
          ? "Email và số điện thoại ở dạng văn bản thuần, dễ nhận diện."
          : "Thiếu hoặc sai định dạng email/số điện thoại.",
    });
    atsChecks.push({
      code: "ATS_SKILLS_VISIBLE",
      status: uniqueSkillCount > 0 ? "PASS" : "WARN",
      label: "Hiển thị từ khóa kỹ năng",
      detail:
        uniqueSkillCount > 0
          ? `${uniqueSkillCount} kỹ năng hiển thị dạng từ khóa văn bản rõ ràng.`
          : "Chưa có danh sách kỹ năng dạng văn bản để hệ thống lọc nhận diện.",
    });
    const longUrls = [personal.website, personal.linkedin, personal.github].filter((u) => nonEmptyText(u).length > 80);
    atsChecks.push({
      code: "ATS_SECTION_STRUCTURE",
      status: longUrls.length === 0 && corePresentCount >= 2 ? "PASS" : "WARN",
      label: "Cấu trúc tiêu đề & liên kết",
      detail:
        longUrls.length > 0
          ? "Có đường dẫn portfolio dài quá 80 ký tự có thể bị ngắt dòng khi xuất PDF."
          : "Tiêu đề mục chuẩn hóa, thứ tự đọc từ trên xuống rõ ràng.",
    });

    const warnCount = atsChecks.filter((c) => c.status !== "PASS").length;
    atsLevel = warnCount === 0 ? "GOOD" : warnCount <= 2 ? "NEEDS_ATTENTION" : "LIMITED";
    if (warnCount > 0) {
      atsGuidance =
        "Một số mục cấu trúc hoặc từ khóa còn thiếu có thể làm giảm khả năng trích xuất tự động. Đây là đánh giá khả năng đọc (readability), không khẳng định tương thích 100% với mọi phần mềm ATS.";
    }
  }

  // 4. Safe, Zero-Fabrication Section-Level Improvement Suggestions
  const safeSuggestions = [];

  if (fieldStatuses.summary === FIELD_STATUS.MISSING || (fieldStatuses.summary === FIELD_STATUS.PRESENT && summaryWords < 18)) {
    const roleHint = roleTitle || "[vị trí bạn đang ứng tuyển]";
    const skillHint = skills.length > 0 ? skills.slice(0, 3).join(", ") : "[2–3 kỹ năng thực tế của bạn]";
    safeSuggestions.push({
      id: "sug-summary-clarity",
      ruleCode: "CV_SUMMARY_CLARITY",
      section: "summary",
      sectionLabel: "Giới thiệu bản thân",
      itemIndex: null,
      originalContent: summary || "(Chưa có nội dung)",
      suggestedContent: `Ứng viên vị trí ${roleHint} với nền tảng về ${skillHint}. Tập trung xây dựng sản phẩm chất lượng, phối hợp hiệu quả cùng đội ngũ và đóng góp giá trị thực tế cho [mục tiêu đóng góp của bạn].`,
      reason: "Giúp nhà tuyển dụng nắm nhanh định hướng nghề nghiệp và nền tảng cốt lõi trong 5 giây đầu tiên.",
      evidenceRef: "summary",
      requiresUserVerification: true,
    });
  }

  if (duplicateSkillsCount > 0) {
    const deduped = [];
    const seen = new Set();
    for (const s of skills) {
      const k = s.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        deduped.push(s);
      }
    }
    safeSuggestions.push({
      id: "sug-skills-dedupe",
      ruleCode: "CV_SKILLS_PRESENTATION",
      section: "skills",
      sectionLabel: "Kỹ năng chuyên môn",
      itemIndex: null,
      originalContent: skills.join(", "),
      suggestedContent: deduped.join(", "),
      reason: `Loại bỏ ${duplicateSkillsCount} kỹ năng bị trùng lặp mà không thêm kỹ năng ngoài dữ liệu gốc.`,
      evidenceRef: "skills",
      requiresUserVerification: false,
    });
  }

  evidenceItems.forEach((item, idx) => {
    const desc = extractItemDescription(item);
    const title = nonEmptyText(item?.role || item?.position || item?.name || item?.title || `Mục #${idx + 1}`);
    const words = desc ? desc.split(/\s+/).filter(Boolean).length : 0;
    if (desc && (words < 12 || !METRIC_RE.test(desc))) {
      safeSuggestions.push({
        id: `sug-${evidenceSection}-${idx}`,
        ruleCode: "CV_EVIDENCE_CLARITY",
        section: evidenceSection,
        sectionLabel: evidenceSection === "experience" ? `Kinh nghiệm · ${title}` : `Dự án · ${title}`,
        itemIndex: idx,
        originalContent: desc,
        suggestedContent: `${desc.replace(/\.+$/, "")}. Trực tiếp phụ trách [phần việc cụ thể của bạn] và đạt kết quả [điền số liệu hoặc đầu ra thực tế nếu có].`,
        reason: "Bổ sung phần việc cá nhân và kết quả thực tế (không tự bịa số liệu) giúp mô tả thuyết phục hơn.",
        evidenceRef: `${evidenceSection}[${idx}].description`,
        requiresUserVerification: true,
      });
    }
  });

  return {
    evaluatorVersion: CV_QUALITY_EVALUATOR_VERSION,
    engineType: CV_QUALITY_ENGINE_TYPE,
    candidateLevel,
    fieldStatuses,
    quality: {
      overallScore,
      dataStatus,
      formula: "round((earnedPoints / applicableWeight) * 100)",
      numerator,
      denominator,
      strengths,
      findings,
      criteria,
      disclaimer:
        "Điểm chất lượng phản ánh mức độ đầy đủ và rõ ràng của cấu trúc CV theo quy tắc hệ thống, không phải xác suất trúng tuyển.",
    },
    atsReadability: {
      sourceType,
      level: atsLevel,
      checks: atsChecks,
      guidance: atsGuidance,
    },
    safeSuggestions,
  };
}

/**
 * Applies a single user-approved suggestion to a CV document immutably.
 * - NEVER changes template, design, photo, personal info, or hidden sections.
 * - Uses the user's editedContent if provided.
 */
export function applySafeSuggestionToDoc(doc, suggestion, editedContent) {
  if (!doc || !suggestion) return doc;
  const content = String(editedContent ?? suggestion.suggestedContent ?? "").trim();
  if (!content) return doc;

  if (suggestion.section === "summary") {
    return { ...doc, summary: content };
  }
  if (suggestion.section === "skills") {
    const names = content
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const existing = Array.isArray(doc.skills) ? doc.skills : [];
    const nextSkills = names.map((name, i) => {
      const match = existing.find(
        (s) => String(typeof s === "string" ? s : s?.name || "").toLowerCase() === name.toLowerCase()
      );
      if (match && typeof match === "object") return { ...match, name };
      return { id: `skill-${i + 1}`, name, level: "Khá" };
    });
    return { ...doc, skills: nextSkills };
  }
  if (
    (suggestion.section === "experience" || suggestion.section === "projects") &&
    typeof suggestion.itemIndex === "number"
  ) {
    const arr = Array.isArray(doc[suggestion.section]) ? doc[suggestion.section] : [];
    if (!arr[suggestion.itemIndex]) return doc;
    const nextArr = arr.map((item, idx) =>
      idx === suggestion.itemIndex ? { ...item, description: content } : item
    );
    return { ...doc, [suggestion.section]: nextArr };
  }
  return doc;
}

const UNREPLACED_PLACEHOLDER_RE =
  /\[(điền số liệu[^\]]*|phần việc cụ thể[^\]]*|vị trí bạn[^\]]*|mục tiêu đóng góp[^\]]*|2–3 kỹ năng[^\]]*|nêu kết quả[^\]]*|placeholder[^\]]*)\]/giu;

/**
 * Detects unreplaced instructional placeholders before PDF export or job application.
 * - Allows draft saving; only warns the candidate without auto-modifying their content.
 */
export function detectUnreplacedPlaceholders(doc) {
  if (!doc || typeof doc !== "object") return [];
  const hits = [];
  const scan = (section, label, text) => {
    const str = String(text || "");
    if (!str) return;
    const matches = [...str.matchAll(UNREPLACED_PLACEHOLDER_RE)].map((m) => m[0]);
    if (matches.length > 0) {
      hits.push({ section, label, placeholders: [...new Set(matches)] });
    }
  };

  scan("personal", "Thông tin cá nhân", [doc.personal?.fullName, doc.personal?.title, doc.personal?.jobTitle].filter(Boolean).join(" "));
  scan("summary", "Giới thiệu bản thân", doc.summary || doc.objective);
  (Array.isArray(doc.experience) ? doc.experience : []).forEach((e, i) => {
    scan(`experience[${i}]`, `Kinh nghiệm #${i + 1}`, [e?.company, e?.role, e?.position, extractItemDescription(e)].filter(Boolean).join(" "));
  });
  (Array.isArray(doc.projects) ? doc.projects : []).forEach((p, i) => {
    scan(`projects[${i}]`, `Dự án #${i + 1}`, [p?.name, p?.title, extractItemDescription(p)].filter(Boolean).join(" "));
  });
  (Array.isArray(doc.education) ? doc.education : []).forEach((ed, i) => {
    scan(`education[${i}]`, `Học vấn #${i + 1}`, [ed?.school, ed?.degree, ed?.major, ed?.description].filter(Boolean).join(" "));
  });
  (Array.isArray(doc.skills) ? doc.skills : []).forEach((sk, i) => {
    const skText = typeof sk === "string"
      ? sk
      : [sk?.category, sk?.group, sk?.name, Array.isArray(sk?.items) ? sk.items.join(" ") : sk?.items].filter(Boolean).join(" ");
    scan(`skills[${i}]`, `Kỹ năng #${i + 1}`, skText);
  });
  return hits;
}
