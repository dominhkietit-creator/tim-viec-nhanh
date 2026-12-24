import test from "node:test";
import assert from "node:assert/strict";
import { adaptMatchingResult, describeMatchScore, getEngineDisclosure } from "../lib/ai-studio-helpers.js";

test("FE5.5A: adaptMatchingResult resolves all 3 V2 schema fields (preferred lists, explanations[], engineType) while preserving V1", () => {
  const v2Payload = {
    cvId: 10,
    cvVersion: 2,
    jobId: 91,
    jobVersion: 1,
    jobTitle: "Backend Java Developer",
    overallScore: 86.5,
    scoreBreakdown: { skillScore: 83.3, experienceScore: 100.0, skillWeight: 0.8, experienceWeight: 0.2 },
    matchedRequiredSkills: ["Java", "Spring Boot"],
    missingRequiredSkills: ["Kubernetes"],
    matchedPreferredSkills: ["PostgreSQL"],
    missingPreferredSkills: ["Redis"],
    relatedSkills: [{ missingSkill: "Kubernetes", relatedCvSkills: ["docker"] }],
    experienceGapMonths: 0,
    dataCompleteness: "COMPLETE",
    explanations: [
      { code: "SKILL_SCORE", source: "CV skills", text: "Khớp 2/3 kỹ năng bắt buộc và 1/2 ưu tiên." },
      { code: "OVERALL_SCORE", source: "Available", text: "80% kỹ năng + 20% kinh nghiệm." },
    ],
    limitations: ["Kỹ năng liên quan chỉ để tham khảo."],
    recommendations: ["Đối chiếu kỹ năng bắt buộc còn thiếu."],
    engineType: "RULES",
    engineVersion: "explainable-skills-experience-v2.1",
    taxonomyVersion: "tvn-skills-v2.1",
  };

  const adapted = adaptMatchingResult(v2Payload);
  assert.equal(adapted.schemaVersion, "V2");
  assert.equal(adapted.overallScore, 86.5);
  assert.equal(adapted.skillScore, 83.3);
  assert.equal(adapted.experienceScore, 100.0);
  assert.deepEqual(adapted.matchedRequiredSkills.map((s) => s.name), ["Java", "Spring Boot"]);
  assert.deepEqual(adapted.matchedPreferredSkills.map((s) => s.name), ["PostgreSQL"]);
  assert.deepEqual(adapted.missingPreferredSkills.map((s) => s.name), ["Redis"]);
  assert.equal(adapted.explanations.length, 2);
  assert.equal(adapted.relatedSkills[0].missingSkill, "Kubernetes");
  assert.equal(adapted.engineType, "RULES");
  assert.equal(adapted.engineVersion, "explainable-skills-experience-v2.1");
  assert.equal(getEngineDisclosure(adapted.engineType, adapted.engineVersion).kind, "rules");
});

test("FE5.5A: adaptMatchingResult never turns null overallScore into 0% and preserves INSUFFICIENT metadata", () => {
  const insufficient = adaptMatchingResult({
    cvId: 10,
    jobId: 91,
    overallScore: null,
    skillScore: null,
    experienceScore: null,
    matchedRequiredSkills: [],
    missingRequiredSkills: ["Java"],
    matchedPreferredSkills: [],
    missingPreferredSkills: [],
    dataCompleteness: "INSUFFICIENT",
    explanations: [{ code: "SKILL_DATA_MISSING", source: "CV", text: "Thiếu dữ liệu kỹ năng." }],
    engineType: "RULES",
    engineVersion: "explainable-skills-experience-v2.1",
  });
  assert.equal(insufficient.overallScore, null);
  assert.equal(insufficient.dataCompleteness, "INSUFFICIENT");
  assert.equal(describeMatchScore(insufficient.overallScore).hasScore, false);
  assert.equal(describeMatchScore(insufficient.overallScore).percent, null);
});
