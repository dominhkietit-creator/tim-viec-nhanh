import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { inspectCvApplySafety } from "../lib/cv-apply-safety.js";
import {
  buildCandidateProfilePayload,
  isSafeHttpUrl,
  validateCandidateProfile,
} from "../lib/candidate-workspace.js";
import {
  applyProfileFieldsToCv,
  checkAccentReadability,
  computeProfileCvDiff,
  createEmptyCvDocument,
  createHistoryState,
  createSampleCvDocument,
  CV_TEMPLATES_V2,
  getContrastRatio,
  normalizeCvDocument,
  pushHistory,
  redoHistory,
  reorderList,
  resolveTemplateKey,
  switchCvTemplate,
  toBackendCvPayload,
  undoHistory,
  validateCvDocument,
} from "../lib/cv-builder-v2.js";

test("FE4.4B defines 12 named editorial CV templates with palettes and backward-compatible aliases", () => {
  assert.equal(CV_TEMPLATES_V2.length, 12);
  const keys = CV_TEMPLATES_V2.map((t) => t.key);
  assert.deepEqual(keys, [
    "horizon",
    "executive",
    "blossom",
    "midnight",
    "atelier",
    "ivory",
    "forest",
    "ocean",
    "lavender",
    "blueprint",
    "prestige",
    "pure-ats",
  ]);
  assert.equal(resolveTemplateKey("modern-developer"), "midnight");
  assert.equal(resolveTemplateKey("minimal-pro"), "ivory");
  for (const tpl of CV_TEMPLATES_V2) {
    assert.ok(tpl.defaultTheme.accentColor);
    assert.ok(tpl.palettes.length >= 4);
    assert.ok(tpl.defaultOrder.length >= 10);
  }
});

test("WCAG contrast helper flags low-contrast colors and approves readable accents", () => {
  assert.ok(getContrastRatio("#12263F", "#FFFFFF") > 12);
  const bad = checkAccentReadability("#E2E8F0");
  assert.equal(bad.valid, true);
  assert.ok(bad.warning.length > 0);
  const good = checkAccentReadability("#1D6FA5");
  assert.equal(good.valid, true);
  assert.equal(good.warning, "");
});

test("switchCvTemplate preserves 100% of Vietnamese user content across all 6 templates", () => {
  const initial = createSampleCvDocument("minimal-pro");
  initial.personal.fullName = "Trần Thị Thanh Thảo";
  initial.summary = "Chuyên viên phân tích dữ liệu với tiếng Việt có dấu đầy đủ.";
  initial.experience[0].role = "Chuyên viên Dữ liệu Senior";

  let current = initial;
  for (const tpl of CV_TEMPLATES_V2) {
    current = switchCvTemplate(current, tpl.key);
    assert.equal(current.templateKey, tpl.key);
    assert.equal(current.design.templateKey, tpl.key);
    assert.equal(current.personal.fullName, "Trần Thị Thanh Thảo");
    assert.equal(current.summary, "Chuyên viên phân tích dữ liệu với tiếng Việt có dấu đầy đủ.");
    assert.equal(current.experience[0].role, "Chuyên viên Dữ liệu Senior");
  }
});

test("reorderList moves items cleanly without mutating the source array", () => {
  const original = ["summary", "experience", "education", "skills"];
  const moved = reorderList(original, 2, 0);
  assert.deepEqual(moved, ["education", "summary", "experience", "skills"]);
  assert.deepEqual(original, ["summary", "experience", "education", "skills"]);
});

test("Undo/Redo history stack tracks edits, restores previous states, and clears future on branch", () => {
  const doc0 = createSampleCvDocument("minimal-pro");
  const doc1 = { ...doc0, title: "CV Bản 1" };
  const doc2 = { ...doc1, title: "CV Bản 2" };
  const doc3 = { ...doc1, title: "CV Nhánh mới" };

  let h = createHistoryState(doc0);
  h = pushHistory(h, doc1);
  h = pushHistory(h, doc2);
  assert.equal(h.present.title, "CV Bản 2");

  h = undoHistory(h);
  assert.equal(h.present.title, "CV Bản 1");
  assert.equal(h.future.length, 1);

  h = redoHistory(h);
  assert.equal(h.present.title, "CV Bản 2");

  h = undoHistory(h);
  h = pushHistory(h, doc3);
  assert.equal(h.present.title, "CV Nhánh mới");
  assert.equal(h.future.length, 0);
});

test("normalizeCvDocument loads legacy DeveloperCvBuilder and CandidateWorkspace CVs without data loss", () => {
  const legacy = {
    id: 42,
    version: 3,
    title: "CV Lập trình viên cũ",
    templateId: 1,
    structuredContent: {
      personal: { fullName: "Lê Hoàng Nam", title: "Backend Java", address: "Đà Nẵng" },
      summary: "Kinh nghiệm Spring Boot.",
      experience: [{ role: "Fresher Java", company: "VietTech", period: "2024", detail: "Viết API\nTối ưu SQL" }],
      technicalSkills: "Java, Spring Boot, MySQL",
    },
  };
  const normalized = normalizeCvDocument(legacy, "modern-developer");
  assert.equal(normalized.id, 42);
  assert.equal(normalized.version, 3);
  assert.equal(normalized.personal.fullName, "Lê Hoàng Nam");
  assert.equal(normalized.personal.jobTitle, "Backend Java");
  assert.equal(normalized.personal.location, "Đà Nẵng");
  assert.deepEqual(normalized.experience[0].bullets, ["Viết API", "Tối ưu SQL"]);
  assert.equal(normalized.skills[0].items, "Java, Spring Boot, MySQL");
});

test("toBackendCvPayload preserves AI-compatible fields and passes expectedVersion for optimistic concurrency", () => {
  const doc = createSampleCvDocument("midnight");
  const payload = toBackendCvPayload(doc, { expectedVersion: 4 });
  assert.equal(payload.expectedVersion, 4);
  assert.equal(payload.structuredContent.schemaVersion, 2);
  assert.equal(payload.structuredContent.fullName, doc.personal.fullName);
  assert.ok(payload.structuredContent.technicalSkills.includes("React"));
  assert.equal(payload.structuredContent.design.layoutOptions.templateKey, "midnight");
});

test("validateCvDocument catches empty title, empty fullName, invalid email, and oversized summary", () => {
  const bad = createSampleCvDocument("minimal-pro");
  bad.title = "   ";
  bad.personal.fullName = "";
  bad.personal.email = "not-an-email";
  bad.summary = "x".repeat(5001);
  const errs = validateCvDocument(bad);
  assert.ok(errs.title);
  assert.ok(errs.fullName);
  assert.ok(errs.email);
  assert.ok(errs.summary);

  const good = createSampleCvDocument("minimal-pro");
  assert.deepEqual(validateCvDocument(good), {});
});

test("CvBuilderWorkspace enforces 409 conflict recovery, beforeunload protection, and zero localStorage PII", () => {
  const src = fs.readFileSync(path.join(process.cwd(), "components/cv-builder/CvBuilderWorkspace.jsx"), "utf8");
  assert.match(src, /err\.status === 409/);
  assert.match(src, /beforeunload/);
  assert.doesNotMatch(src, /localStorage\.setItem/);
  assert.doesNotMatch(src, /dangerouslySetInnerHTML/);
});

import { initials } from "../lib/format.js";

test("initials() strips parenthetical tags like (Minh họa)/(QA) and handles Vietnamese/single/empty names cleanly", () => {
  assert.equal(initials("Nguyễn Minh Khôi (Minh họa)"), "MK");
  assert.equal(initials("Trần Minh Khôi (QA)"), "MK");
  assert.equal(initials("Phạm Quốc Hưng"), "QH");
  assert.equal(initials("Trần Gia Bảo"), "GB");
  assert.equal(initials("Vũ Khánh Linh"), "KL");
  assert.equal(initials("Minh"), "MI");
  assert.equal(initials("   "), "");
});

test("Each of 12 templates has distinct synthetic Vietnamese demo content", () => {
  const names = CV_TEMPLATES_V2.map((t) => createSampleCvDocument(t.key).personal.fullName);
  assert.equal(new Set(names).size, 12);
  assert.ok(names.includes("Nguyễn Minh Anh"));
  assert.ok(names.includes("Đặng Khánh Vy"));
  assert.ok(names.includes("Bùi Thảo Nhi"));
  assert.ok(names.includes("Nguyễn Hữu Thành"));
});

test("computeProfileCvDiff and applyProfileFieldsToCv only apply user-selected fields without silent overwrites", () => {
  const blank = createEmptyCvDocument("minimal-pro");
  blank.personal.fullName = "Tên riêng trong CV";
  const account = { fullName: "Nguyễn Văn Hồ Sơ", email: "hoso@example.test", phone: "0912345678" };
  const candidate = { desiredPosition: "Backend Engineer", desiredLocation: "Hà Nội", bio: "Kinh nghiệm Java." };

  const diff = computeProfileCvDiff(blank, account, candidate);
  assert.equal(diff.find((d) => d.key === "fullName")?.status, "different");
  assert.equal(diff.find((d) => d.key === "email")?.status, "new");

  // Select ONLY email and jobTitle -> fullName MUST stay untouched
  const merged = applyProfileFieldsToCv(blank, account, candidate, ["email", "jobTitle"]);
  assert.equal(merged.personal.fullName, "Tên riêng trong CV");
  assert.equal(merged.personal.email, "hoso@example.test");
  assert.equal(merged.personal.jobTitle, "Backend Engineer");
});

test("inspectCvApplySafety detects hiddenSections, visible=false, legacy enabled=false & allows submission after Backend 4.3.1", () => {
  // Uploaded PDF -> completely unaffected
  const uploaded = inspectCvApplySafety({ id: 1, title: "My Resume.pdf", sourceType: "UPLOAD" });
  assert.equal(uploaded.isBuilderCv, false);
  assert.equal(uploaded.hasHiddenSections, false);
  assert.equal(uploaded.blockedForPrivacy, false);

  // Builder CV with hidden education (hiddenSections) & hidden custom (visible=false) -> detected & allowed
  const withHidden = inspectCvApplySafety({
    id: 2,
    title: "Executive CV",
    sourceType: "BUILDER",
    structuredContent: {
      education: [{ school: "ĐH Bách Khoa" }],
      certifications: [],
      custom: [{ heading: "Ghi chú riêng", detail: "Nội dung ẩn" }],
      sections: [{ type: "custom", visible: false, order: 90 }],
      design: { hiddenSections: ["education", "certifications"] },
    },
  });
  assert.equal(withHidden.isBuilderCv, true);
  assert.equal(withHidden.hasHiddenSections, true);
  assert.equal(withHidden.blockedForPrivacy, false);
  assert.deepEqual(withHidden.hiddenSectionKeys, ["education", "custom"]);
  assert.deepEqual(withHidden.hiddenSectionLabels, ["Học vấn", "Mục tùy chỉnh"]);

  // Legacy enabled=false with empty data -> no false positive
  const cleanHidden = inspectCvApplySafety({
    id: 3,
    title: "Clean CV",
    sourceType: "BUILDER",
    structuredContent: {
      summary: "Tóm tắt",
      certifications: [],
      sections: [{ type: "certifications", enabled: false, order: 50 }],
    },
  });
  assert.equal(cleanHidden.isBuilderCv, true);
  assert.equal(cleanHidden.hasHiddenSections, false);
  assert.equal(cleanHidden.blockedForPrivacy, false);
});

test("FE4.5 Profile V2 URL validation, payload preservation, and record-level Profile-to-CV import", () => {
  assert.equal(isSafeHttpUrl("https://github.com/demo"), true);
  assert.equal(isSafeHttpUrl("javascript:alert(1)"), false);
  assert.equal(isSafeHttpUrl("data:text/html,<script>"), false);

  const errs = validateCandidateProfile({ githubUrl: "javascript:alert(1)", skills: "React, SQL" });
  assert.ok(errs.githubUrl);

  const payload = buildCandidateProfilePayload({
    desiredPosition: "Backend Engineer",
    skills: "Java, Spring Boot",
    githubUrl: "https://github.com/demo",
    openToWork: true,
    careerIndustry: "Fintech",
  });
  assert.equal(payload.skills, "Java, Spring Boot");
  assert.equal(payload.githubUrl, "https://github.com/demo");
  assert.equal(payload.openToWork, true);
  assert.equal(payload.careerIndustry, "Fintech");

  // Record-level Profile V2 import preserves template, theme & hiddenSections
  const cv = createEmptyCvDocument("atelier");
  cv.design.sections = cv.design.sections.map((s) => (s.type === "certifications" ? { ...s, enabled: false } : s));
  const profileV2 = {
    workExperience: [{ id: 10, company: "Công ty A", position: "Lead Dev", location: "HCM", startDate: "2024-01-01", currentlyWorking: true, description: "Xây dựng ATS" }],
    projects: [{ id: 20, projectName: "Dự án X", role: "Owner", technologies: "Next.js, Java" }],
    certifications: [{ id: 30, certificateName: "AWS SA", organization: "AWS", issueDate: "2024-05-01" }],
    languages: [{ id: 40, language: "Tiếng Anh", proficiency: "FLUENT", certificate: "IELTS 7.5" }],
  };
  const diff = computeProfileCvDiff(cv, { fullName: "Nguyễn An" }, { skills: "React, Java", githubUrl: "https://github.com/an" }, profileV2);
  assert.ok(diff.some((d) => d.key === "v2-exp-10" && d.status === "new"));
  assert.ok(diff.some((d) => d.key === "v2-proj-20" && d.status === "new"));

  // Select ONLY work experience #10 and skills (NOT project #20)
  const merged = applyProfileFieldsToCv(cv, { fullName: "Nguyễn An" }, { skills: "React, Java" }, ["skills", "v2-exp-10"], profileV2);
  assert.equal(merged.templateKey, "atelier");
  assert.equal(merged.experience.length, 1);
  assert.equal(merged.experience[0].company, "Công ty A");
  assert.equal(merged.projects.length, 0);
  assert.equal(merged.skills[0].items, "React, Java");
  assert.equal(merged.design.sections.find((s) => s.type === "certifications")?.enabled, false);
});

test("FE4.5 next.config.mjs explicitly rewrites /api/candidates/me/profile-v2 without exposing /internal", () => {
  const cfg = fs.readFileSync(path.resolve("next.config.mjs"), "utf8");
  assert.ok(cfg.includes('"/api/candidates/me/profile-v2"'));
  assert.ok(cfg.includes('"/api/candidates/me/profile-v2/:path*"'));
  assert.equal(cfg.includes('source: "/internal'), false);
});

test("FE4.5.1 classifyApplicationError distinguishes CV version conflict, duplicate apply, closed job, and other 409 conflicts", async () => {
  const { classifyApplicationError } = await import("../lib/cv-apply-safety.js");

  const dup = classifyApplicationError({
    status: 409,
    code: "JOB_409_DUPLICATE_APPLY",
    error: "ignored text",
    expectedVersion: 2,
  });
  assert.equal(dup.type, "DUPLICATE_APPLICATION");

  const stale = classifyApplicationError({
    status: 409,
    code: "JOB_409_CV_VERSION",
    error: "ignored text",
    expectedVersion: 1,
  });
  assert.equal(stale.type, "CV_VERSION_CONFLICT");

  const closed = classifyApplicationError({
    status: 422,
    code: "JOB_422_JOB_CLOSED",
    error: "ignored text",
    expectedVersion: 2,
  });
  assert.equal(closed.type, "JOB_CLOSED");

  assert.equal(classifyApplicationError({ status: 404, code: "JOB_404_JOB" }).type, "JOB_NOT_FOUND");
  assert.equal(classifyApplicationError({ status: 404, code: "JOB_404_CV" }).type, "CV_NOT_FOUND");
  assert.equal(classifyApplicationError({ status: 403, code: "JOB_403" }).type, "FORBIDDEN");

  const other409 = classifyApplicationError({
    status: 409,
    code: "JOB_409_STATE",
    error: "Không thể chuyển trạng thái không hợp lệ",
    expectedVersion: 2,
  });
  assert.equal(other409.type, "BUSINESS_CONFLICT");
});

test("FE4.5.2 saveCandidateProfileSafely uses single PUT with expectedVersion when backend returns version", async () => {
  const { saveCandidateProfileSafely } = await import("../lib/candidate-workspace.js");
  const calls = [];
  const fakeApi = async (path, opts) => {
    calls.push({ path, method: opts.method || "GET", body: opts.body });
    return { ...opts.body, version: 4 };
  };
  const res = await saveCandidateProfileSafely({
    apiRequest: fakeApi,
    session: { accessToken: "tok" },
    loadedProfile: { skills: "React", expectedSalaryMin: 20000000, version: 3 },
    patch: { skills: "React, Next.js" },
  });
  assert.equal(res.ok, true);
  assert.equal(calls.length, 1); // Zero extra pre-read GET!
  assert.equal(calls[0].method, "PUT");
  assert.equal(calls[0].body.expectedVersion, 3);
  assert.equal(calls[0].body.expectedSalaryMin, 20000000);
});

test("FE4.5.1 mergeCandidateProfilePatch preserves concurrent non-overlapping edits and flags same-field conflicts", async () => {
  const { mergeCandidateProfilePatch } = await import("../lib/candidate-workspace.js");
  const loaded = { skills: "React", expectedSalaryMin: 20000000, expectedSalaryMax: 30000000, openToWork: false };
  // Tab B already updated salary on server
  const latestServer = { skills: "React", expectedSalaryMin: 30000000, expectedSalaryMax: 40000000, openToWork: false };

  // Tab A updates skills -> non-overlapping: salary from Tab B MUST be preserved!
  const nonOverlap = mergeCandidateProfilePatch(loaded, latestServer, { skills: "React, Docker" });
  assert.equal(nonOverlap.hasConflict, false);
  assert.equal(nonOverlap.payload.skills, "React, Docker");
  assert.equal(nonOverlap.payload.expectedSalaryMin, 30000000);
  assert.equal(nonOverlap.payload.expectedSalaryMax, 40000000);

  // Tab A also edits expectedSalaryMin to 25M -> overlapping same-field conflict MUST be flagged!
  const overlap = mergeCandidateProfilePatch(loaded, latestServer, { expectedSalaryMin: 25000000 });
  assert.equal(overlap.hasConflict, true);
  assert.deepEqual(overlap.conflictingFields, ["expectedSalaryMin"]);
});

test("FE4.5.1 Profile-to-CV repeated import deduplicates records and keeps hidden sections + template/theme untouched", () => {
  const cv = createEmptyCvDocument("forest");
  cv.design.sections = cv.design.sections.map((s) => (s.type === "certifications" ? { ...s, enabled: false } : s));
  const profileV2 = {
    workExperience: [{ id: 1, company: "Sao Việt", position: "Frontend Dev", startDate: "2024-01-01", currentlyWorking: true }],
    projects: [{ id: 2, projectName: "ATS Platform", role: "Lead", technologies: "React" }],
    certifications: [{ id: 3, certificateName: "AWS Dev", organization: "AWS", issueDate: "2024-05-01" }],
    languages: [{ id: 4, language: "Tiếng Anh", proficiency: "FLUENT", certificate: "IELTS 7.5" }],
  };
  const keys = ["skills", "v2-exp-1", "v2-proj-2", "v2-cert-3", "v2-lang-4"];
  const first = applyProfileFieldsToCv(cv, { fullName: "Minh" }, { skills: "React, Next.js" }, keys, profileV2);
  const second = applyProfileFieldsToCv(first, { fullName: "Minh" }, { skills: "React, Next.js, Docker" }, keys, profileV2);

  assert.equal(second.experience.length, 1);
  assert.equal(second.projects.length, 1);
  assert.equal(second.certifications.length, 1);
  assert.equal(second.languages.length, 1);
  assert.equal(second.skills.length, 1);
  assert.equal(second.skills[0].items, "React, Next.js, Docker");
  assert.equal(second.templateKey, "forest");
  assert.equal(second.design.sections.find((s) => s.type === "certifications")?.enabled, false);
});
