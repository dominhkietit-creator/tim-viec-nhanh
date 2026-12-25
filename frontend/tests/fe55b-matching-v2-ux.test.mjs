import test from "node:test";
import assert from "node:assert/strict";
import {
  adaptMatchingResult,
  classifyAiError,
  describeMatchScore,
  describeV2DataCompleteness,
  describeV2ExperienceMatch,
  getEngineDisclosure,
} from "../lib/ai-studio-helpers.js";

test("FE5.5B: adaptMatchingResult parses full V2 response without recomputing scores", () => {
  const v2Payload = {
    cvId: 10,
    jobId: 20,
    jobTitle: "Backend Java Developer",
    overallScore: 84,
    scoreBreakdown: { skillScore: 82, experienceScore: 90 },
    matchedRequiredSkills: ["Java", "Spring Boot", "PostgreSQL"],
    missingRequiredSkills: ["Docker"],
    matchedPreferredSkills: ["Redis"],
    missingPreferredSkills: ["Kubernetes"],
    relatedSkills: [{ missingSkill: "Docker", relatedCvSkills: ["Linux"] }],
    experienceMatch: {
      status: "MEETS_REQUIREMENT",
      cvMonths: 36,
      requiredMonths: 24,
      notes: ["Kinh nghiệm CV đáp ứng yêu cầu tối thiểu 2 năm."],
    },
    dataCompleteness: "SUFFICIENT",
    explanations: [
      { code: "REQ_SKILLS", source: "RULE_V2", text: "Đáp ứng 3/4 kỹ năng bắt buộc." },
      { code: "EXP_MEETS", source: "RULE_V2", text: "Kinh nghiệm thực tế 3 năm vượt mức tối thiểu 2 năm." },
    ],
    limitations: ["Tin tuyển dụng chưa nêu rõ môi trường cloud ưu tiên."],
    recommendations: ["Bổ sung kinh nghiệm container hóa với Docker vào mục dự án."],
    engineType: "RULES_EXPLAINABLE_V2",
    engineVersion: "matching-v2.0",
    taxonomyVersion: "taxonomy-v1.0",
  };

  const adapted = adaptMatchingResult(v2Payload, []);
  assert.equal(adapted.schemaVersion, "V2");
  assert.equal(adapted.overallScore, 84);
  assert.equal(adapted.skillScore, 82);
  assert.equal(adapted.experienceScore, 90);
  assert.deepEqual(
    adapted.matchedRequiredSkills.map((s) => s.name),
    ["Java", "Spring Boot", "PostgreSQL"]
  );
  assert.deepEqual(
    adapted.missingRequiredSkills.map((s) => s.name),
    ["Docker"]
  );
  assert.deepEqual(
    adapted.matchedPreferredSkills.map((s) => s.name),
    ["Redis"]
  );
  assert.deepEqual(
    adapted.missingPreferredSkills.map((s) => s.name),
    ["Kubernetes"]
  );
  assert.equal(adapted.relatedSkills.length, 1);
  assert.equal(adapted.relatedSkills[0].missingSkill, "Docker");
  assert.deepEqual(adapted.relatedSkills[0].relatedCvSkills, ["Linux"]);
  assert.equal(adapted.explanations.length, 2);
  assert.equal(adapted.limitations.length, 1);
  assert.equal(adapted.recommendations.length, 1);
  assert.equal(adapted.engineType, "RULES_EXPLAINABLE_V2");
  assert.equal(adapted.engineVersion, "matching-v2.0");
  assert.equal(adapted.taxonomyVersion, "taxonomy-v1.0");
});

test("FE5.5B: INSUFFICIENT V2 result preserves null score and never renders 0%", () => {
  const insufficient = adaptMatchingResult(
    {
      cvId: 10,
      jobId: 21,
      jobTitle: "Nhân viên kinh doanh",
      overallScore: null,
      scoreBreakdown: { skillScore: null, experienceScore: null },
      matchedRequiredSkills: [],
      missingRequiredSkills: [],
      dataCompleteness: "INSUFFICIENT",
      explanations: [{ code: "INSUFFICIENT_DATA", source: "RULE_V2", text: "Thiếu dữ liệu kỹ năng có cấu trúc." }],
      engineType: "RULES_EXPLAINABLE_V2",
      engineVersion: "matching-v2.0",
    },
    []
  );

  assert.equal(insufficient.schemaVersion, "V2");
  assert.equal(insufficient.overallScore, null);
  const desc = describeMatchScore(insufficient.overallScore);
  assert.equal(desc.hasScore, false);
  assert.equal(desc.percent, null);
  assert.match(desc.label, /Chưa đủ dữ liệu/i);

  const comp = describeV2DataCompleteness(insufficient.dataCompleteness);
  assert.equal(comp.status, "INSUFFICIENT");
  assert.match(comp.note, /không đồng nghĩa với điểm 0%/i);
});

test("FE5.5B: V1 matching payload stays strictly V1 schema", () => {
  const v1 = adaptMatchingResult(
    {
      id: 99,
      cvId: 10,
      jobId: 20,
      jobTitle: "Java Dev",
      overallScore: 72,
      skillScore: 70,
      experienceScore: 80,
      matchedSkills: [1],
      missingSkills: [2],
      algorithm: "RULES-v1",
      explanation: "Khớp 1/2 kỹ năng.",
    },
    [
      { skillId: 1, skillName: "Java" },
      { skillId: 2, skillName: "Docker" },
    ]
  );

  assert.equal(v1.schemaVersion, "V1");
  assert.equal(v1.overallScore, 72);
  assert.deepEqual(
    v1.matchedRequiredSkills.map((s) => s.name),
    ["Java"]
  );
  assert.deepEqual(
    v1.missingRequiredSkills.map((s) => s.name),
    ["Docker"]
  );
});

test("FE5.5B: describeV2ExperienceMatch formats Vietnamese durations and never leaks raw enums", () => {
  const cases = [
    { status: "MEETS_REQUIREMENT", cvMonths: 30, requiredMonths: 24, expectLabel: /Đáp ứng/, expectCv: "2 năm 6 tháng" },
    { status: "ABOVE_REQUIREMENT", cvMonths: 60, requiredMonths: 24, expectLabel: /Vượt mức/, expectCv: "5 năm" },
    { status: "SLIGHTLY_BELOW", cvMonths: 18, requiredMonths: 24, expectLabel: /Gần đạt/, expectCv: "1 năm 6 tháng" },
    { status: "BELOW_REQUIREMENT", cvMonths: 6, requiredMonths: 36, expectLabel: /thấp hơn/, expectCv: "6 tháng" },
    { status: "NOT_SPECIFIED", cvMonths: 12, requiredMonths: null, expectLabel: /không yêu cầu/, expectCv: "1 năm" },
    { status: "INSUFFICIENT_DATA", cvMonths: null, requiredMonths: 24, expectLabel: /Chưa đủ dữ liệu/, expectCv: "Chưa rõ" },
  ];

  for (const c of cases) {
    const res = describeV2ExperienceMatch({
      status: c.status,
      cvMonths: c.cvMonths,
      requiredMonths: c.requiredMonths,
      notes: ["Ghi chú mẫu"],
    });
    assert.match(res.label, c.expectLabel);
    assert.equal(res.cvLabel, c.expectCv);
    assert.ok(!res.label.includes("_"), `Raw enum leaked: ${res.label}`);
  }
});

test("FE5.5B: Engine disclosure for RULES_EXPLAINABLE_V2 stays honest (never Gemini or ML)", () => {
  const disc = getEngineDisclosure("RULES_EXPLAINABLE_V2", "matching-v2.0");
  assert.equal(disc.kind, "rules");
  assert.ok(!/gemini|machine learning|deep learning/i.test(disc.label));
  assert.ok(!/gemini|machine learning|deep learning/i.test(disc.detail));
});

test("FE5.5B: 503 V2 disabled error classifies cleanly as unavailable without losing context", () => {
  const err = Object.assign(new Error("Tính năng so khớp CV nâng cao (V2) hiện đang tắt."), {
    status: 503,
    code: "AI_MATCHING_V2_DISABLED",
  });
  const info = classifyAiError(err);
  assert.equal(info.kind, "unavailable");
  assert.ok(info.title.length > 0);
  assert.ok(info.message.length > 0);
});
