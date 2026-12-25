import test from "node:test";
import assert from "node:assert/strict";
import {
  adaptMatchingResult,
  checkAnalysisRevisionFreshness,
  getCvReviewSectionLinks,
} from "../lib/ai-studio-helpers.js";
import {
  ADMIN_RISK_FILTER_RUNTIME_READY,
  buildAdminJobsQuery,
} from "../lib/admin-metrics.js";

test("FE5.2B: checkAnalysisRevisionFreshness detects CURRENT, STALE, WRONG_CV, and UNKNOWN honestly", () => {
  assert.equal(
    checkAnalysisRevisionFreshness({ cvId: 10, cvVersion: 3 }, { id: 10, version: 3 }).status,
    "CURRENT"
  );
  const stale = checkAnalysisRevisionFreshness({ cvId: 10, cvVersion: 2 }, { id: 10, version: 4 });
  assert.equal(stale.status, "STALE");
  assert.match(stale.message, /v2.*v4/);

  const wrongCv = checkAnalysisRevisionFreshness({ cvId: 10, cvVersion: 2 }, { id: 11, version: 2 });
  assert.equal(wrongCv.status, "WRONG_CV");

  const unknown = checkAnalysisRevisionFreshness({ cvId: 10 }, { id: 10 });
  assert.equal(unknown.status, "UNKNOWN");
});

test("FE5.2B: getCvReviewSectionLinks builds exact CV Builder section deep-links and flags undetected sections", () => {
  const links = getCvReviewSectionLinks(41, ["Thông tin cá nhân", "Học vấn", "Kỹ năng"]);
  assert.equal(links.length, 5);
  const skills = links.find((s) => s.key === "skills");
  const exp = links.find((s) => s.key === "experience");
  assert.equal(skills.href, "/cv-templates/builder?cvId=41&section=skills");
  assert.equal(skills.present, true);
  assert.equal(exp.href, "/cv-templates/builder?cvId=41&section=experience");
  assert.equal(exp.present, false);
});

test("FE5.2B: adaptMatchingResult supports both current V1 MatchView and proposed Matching V2 payload without recomputing scores", () => {
  const v1 = adaptMatchingResult(
    {
      id: 1,
      cvId: 10,
      cvVersion: 2,
      jobId: 91,
      jobVersion: 1,
      jobTitle: "Data Analyst",
      overallScore: 78,
      skillScore: 82,
      experienceScore: 65,
      matchedSkills: [1, 2],
      missingSkills: [3],
      explanation: "Rule-based match",
      algorithm: "RULES-v1",
    },
    [
      { skillId: 1, skillName: "Python" },
      { skillId: 2, skillName: "SQL" },
      { skillId: 3, skillName: "Power BI" },
    ]
  );
  assert.equal(v1.schemaVersion, "V1");
  assert.equal(v1.overallScore, 78);
  assert.equal(v1.matchedRequiredSkills.length, 2);
  assert.equal(v1.missingRequiredSkills.length, 1);

  const v2 = adaptMatchingResult({
    id: 2,
    cvId: 10,
    cvVersion: 3,
    jobId: 91,
    jobVersion: 2,
    jobTitle: "Data Analyst",
    overallScore: 84,
    skillScore: 88,
    experienceScore: 70,
    matchedRequiredSkills: [{ id: 1, name: "Python" }, { id: 2, name: "SQL" }],
    missingRequiredSkills: [{ id: 3, name: "ETL" }],
    preferredSkills: [{ id: 4, name: "Airflow" }],
    experienceGapMonths: 4,
    dataCompleteness: "COMPLETE",
    explanation: "Matching Engine V2",
    recommendations: ["Bổ sung dự án ETL"],
    engineVersion: "MATCHING-V2",
  });
  assert.equal(v2.schemaVersion, "V2");
  assert.equal(v2.overallScore, 84);
  assert.equal(v2.experienceGapMonths, 4);
  assert.equal(v2.dataCompleteness, "COMPLETE");
  assert.equal(v2.recommendations[0], "Bổ sung dự án ETL");
  assert.equal(v2.engineVersion, "MATCHING-V2");
});

test("FE5.2B: buildAdminJobsQuery gates riskLevel on capability flag and resets/preserves page cleanly", () => {
  // Backend 5.4B runtime is verified live -> default enabled
  assert.equal(ADMIN_RISK_FILTER_RUNTIME_READY, true);
  // Explicit legacy backend compatibility -> riskLevel omitted when disabled
  const gated = buildAdminJobsQuery({
    status: "PUBLISHED",
    keyword: "  Java  ",
    riskLevel: "HIGH_CAUTION",
    page: 0,
    size: 15,
    riskFilterEnabled: false,
  });
  assert.deepEqual(gated, {
    status: "PUBLISHED",
    keyword: "Java",
    riskLevel: undefined,
    page: 0,
    size: 15,
  });

  // Enabled -> riskLevel passed cleanly with status & keyword
  const enabled = buildAdminJobsQuery({
    status: "PUBLISHED",
    keyword: "Java",
    riskLevel: "HIGH_CAUTION",
    page: 0,
    size: 15,
    riskFilterEnabled: true,
  });
  assert.deepEqual(enabled, {
    status: "PUBLISHED",
    keyword: "Java",
    riskLevel: "HIGH_CAUTION",
    page: 0,
    size: 15,
  });

  // Invalid riskLevel ignored even when enabled
  const invalid = buildAdminJobsQuery({
    riskLevel: "FAKE_LEVEL",
    riskFilterEnabled: true,
  });
  assert.equal(invalid.riskLevel, undefined);
});
