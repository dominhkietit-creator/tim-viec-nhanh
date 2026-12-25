import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildCareerJourney, buildSkillGapActionPlan } from "../lib/career-journey.js";
import { TRUST_CENTER_HREF } from "../lib/risk.js";

test("FE6.0C Career Journey Lite builds grounded 6-step journey & preserves CV/Job context without faking progress", () => {
  const emptyJourney = buildCareerJourney({ completionPct: 30, cvs: [], apps: [], summary: null });
  assert.equal(emptyJourney.steps.length, 6);
  assert.equal(emptyJourney.steps.find((s) => s.id === "cv")?.done, false);
  assert.equal(emptyJourney.recommendations[0]?.id, "create-first-cv");

  const activeJourney = buildCareerJourney({
    completionPct: 85,
    cvs: [{ id: 12, title: "CV Backend Java", primary: true }],
    apps: [{ id: 90, jobId: 77 }],
    summary: {
      applicationsTotal: 2,
      applicationsInProgress: 1,
      interviewsUpcoming: 1,
      interviewsAwaitingResponse: 1,
      offersAwaitingResponse: 0,
      invitationsAwaitingResponse: 0,
      savedJobs: 3,
    },
  });
  const matchStep = activeJourney.steps.find((s) => s.id === "match");
  const interviewStep = activeJourney.steps.find((s) => s.id === "interview");
  assert.ok(matchStep.href.includes("cvId=12") && matchStep.href.includes("jobId=77"));
  assert.ok(interviewStep.href.includes("cvId=12") && interviewStep.href.includes("jobId=77"));
  assert.equal(activeJourney.recommendations[0]?.id, "confirm-interview");
  assert.ok(activeJourney.recommendations.length <= 2);
});

test("FE6.0C Skill Gap Action Plan classifies required, preferred, related, experience & insufficient data without fabrication", () => {
  const plan = buildSkillGapActionPlan(
    {
      missingRequiredSkills: ["Docker", "Spring Security"],
      missingPreferredSkills: ["Redis"],
      relatedSkills: [{ missingSkill: "PostgreSQL", relatedCvSkills: ["MySQL"] }],
      experience: { status: "BELOW_REQUIRED" },
      limitations: ["JD chưa ghi rõ số năm kinh nghiệm tối thiểu cho nhóm kỹ năng phụ."],
    },
    { cvId: 12, jobId: 77, jobSlug: "backend-java-77" }
  );

  assert.ok(plan);
  assert.deepEqual(
    plan.actions.map((a) => a.id),
    ["required-gaps", "preferred-related-gaps", "experience-gap", "insufficient-data"]
  );
  assert.deepEqual(plan.actions[0].skills, ["Docker", "Spring Security"]);
  assert.equal(plan.links.cvBuilderHref, "/cv-templates/builder?cvId=12");
  assert.equal(plan.links.applyHref, "/jobs/backend-java-77/apply");
  assert.match(plan.disclaimer, /không tự bịa/i);

  const readyPlan = buildSkillGapActionPlan({
    missingRequiredSkills: [],
    missingPreferredSkills: [],
    relatedSkills: [],
    experience: { status: "MEETS_OR_EXCEEDS" },
    limitations: [],
  });
  assert.equal(readyPlan.actions.length, 1);
  assert.equal(readyPlan.actions[0].id, "ready-interview");
});

test("FE6.0C Recruitment Trust Center exposes honest disclaimers and links from JobSafetyPanel & CompanyDetailClient", async () => {
  assert.equal(TRUST_CENTER_HREF, "/help#trust-center");
  const helpSrc = await readFile(new URL("../components/HelpCenterClient.jsx", import.meta.url), "utf8");
  const safetySrc = await readFile(new URL("../components/JobSafetyPanel.jsx", import.meta.url), "utf8");
  const companySrc = await readFile(new URL("../components/CompanyDetailClient.jsx", import.meta.url), "utf8");

  assert.match(helpSrc, /id="trust-center"/);
  assert.match(helpSrc, /Chưa xác minh không đồng nghĩa lừa đảo/i);
  assert.match(helpSrc, /Đã xác minh không đồng nghĩa an toàn tuyệt đối/i);
  assert.match(helpSrc, /chưa có cổng giải quyết tranh chấp pháp lý tự động/i);
  assert.match(safetySrc, /TRUST_CENTER_HREF/);
  assert.match(companySrc, /\/help#trust-center/);
});
