import test from "node:test";
import assert from "node:assert/strict";
import {
  ACCEPTANCE_DEMO_CVS,
  evaluateMentorAnswer,
  matchCandidateToJobTiers,
  reviewCvComprehensive,
} from "../lib/cvReviewerEngine.js";
import { JOBS } from "../lib/mockData.js";

test("Empty or corrupted CV returns null and never invents a score", () => {
  assert.equal(reviewCvComprehensive({ cvText: "" }), null);
  assert.equal(reviewCvComprehensive({ cvText: "   \n  " }), null);
  assert.equal(
    reviewCvComprehensive({ cvText: "obj endobj stream FlateDecode endstream" }),
    null
  );
});

test("Acceptance Cases 1, 2, 3 produce distinct, transparent scores and assessments", () => {
  const case1 = reviewCvComprehensive({ cvText: ACCEPTANCE_DEMO_CVS.good.text });
  const case2 = reviewCvComprehensive({ cvText: ACCEPTANCE_DEMO_CVS.cliche.text });
  const case3 = reviewCvComprehensive({
    cvText: ACCEPTANCE_DEMO_CVS.aiAssistedReal.text,
  });

  // 1. All 6 criteria sum transparently to totalScore / 100
  for (const r of [case1, case2, case3]) {
    assert.equal(r.criteria.length, 6);
    assert.equal(
      r.criteria.reduce((s, c) => s + c.maxScore, 0),
      100
    );
    assert.equal(
      r.criteria.reduce((s, c) => s + c.score, 0),
      r.totalScore
    );
    assert.equal(r.jdMatch, null, "No JD provided -> must not guess JD match");
  }

  // Case 1: Good CV with clear projects & evidence -> high score, low cliche signs
  assert.ok(case1.totalScore >= 85, `Expected Case 1 >= 85, got ${case1.totalScore}`);
  assert.equal(case1.aiAssessment.level, "Ít dấu hiệu khuôn mẫu");

  // Case 2: Generic, cliche CV -> low score, high lack-of-personalization warning
  assert.ok(case2.totalScore <= 45, `Expected Case 2 <= 45, got ${case2.totalScore}`);
  assert.equal(
    case2.aiAssessment.level,
    "Có nhiều dấu hiệu nội dung thiếu cá nhân hóa"
  );
  assert.ok(case2.aiAssessment.signals.length >= 2);
  assert.ok(case2.issues.length >= 4);

  // Case 3: AI-assisted phrasing BUT real concrete evidence & numbers -> still high score!
  assert.ok(
    case3.totalScore >= 80,
    `Case 3 has real evidence so must NOT be penalized heavily (got ${case3.totalScore})`
  );
  assert.equal(case3.aiAssessment.level, "Có một số dấu hiệu cần kiểm tra");
  assert.ok(case3.totalScore > case2.totalScore + 35);

  console.log("ACCEPTANCE_SUMMARY", {
    case1: { score: case1.totalScore, aiLevel: case1.aiAssessment.level, issues: case1.issueCount },
    case2: { score: case2.totalScore, aiLevel: case2.aiAssessment.level, issues: case2.issueCount },
    case3: { score: case3.totalScore, aiLevel: case3.aiAssessment.level, issues: case3.issueCount },
  });
});

test("Optional JD comparison evaluates matched, missing, and unproven skills", () => {
  const res = reviewCvComprehensive({
    cvText: ACCEPTANCE_DEMO_CVS.good.text,
    jdText: "Tuyển Frontend Engineer: yêu cầu React, Next.js, TypeScript, Docker, GraphQL.",
  });
  assert.ok(res.jdMatch);
  assert.ok(res.jdMatch.matchedSkills.includes("React"));
  assert.ok(res.jdMatch.missingSkills.includes("TypeScript"));
});

test("AI Career Mentor asks for real evidence and builds revision only from user input", () => {
  const case2 = reviewCvComprehensive({ cvText: ACCEPTANCE_DEMO_CVS.cliche.text });
  const teamworkTask = case2.mentorTasks.find((t) =>
    /làm việc nhóm/i.test(t.quote)
  );
  assert.ok(teamworkTask, "Should detect teamwork cliche quote for Mentor");

  const weakReply = evaluateMentorAnswer(teamworkTask, "Tôi làm tốt lắm");
  assert.equal(weakReply.readyToApply, false);

  const realReply = evaluateMentorAnswer(
    teamworkTask,
    "Trong đồ án nhóm 4 người môn Web, mình phụ trách sửa lỗi API tìm kiếm Spring Boot và tối ưu truy vấn MySQL giúp giảm thời gian tải xuống còn 0.5 giây"
  );
  assert.equal(realReply.readyToApply, true);
  assert.match(realReply.suggestedRevision, /Spring Boot/);
  assert.match(realReply.suggestedRevision, /0\.5 giây/);
});

test("AI matches candidate education & experience to exact JD salary tier and upgrade path", () => {
  const fptJob = JOBS.find((j) => j.id === "job-fpt");
  assert.ok(fptJob.salaryTiers.length === 3);

  const studentFit = matchCandidateToJobTiers(ACCEPTANCE_DEMO_CVS.good.text, fptJob);
  assert.equal(studentFit.profile.education, "BACHELOR");
  assert.equal(studentFit.recommendedTier.level, "FRESHER");
  assert.equal(studentFit.nextTier.level, "JUNIOR");
  assert.ok(studentFit.upgradeSteps.length >= 1);

  const seniorCv =
    "Nguyễn Văn A — Tốt nghiệp Đại học Bách Khoa, 2 năm kinh nghiệm phát triển Java Spring Boot, React, Docker.";
  const seniorFit = matchCandidateToJobTiers(seniorCv, fptJob);
  assert.equal(seniorFit.recommendedTier.level, "JUNIOR");
  assert.equal(seniorFit.nextTier, null);
});
