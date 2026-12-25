import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = path.resolve(process.cwd());
const REPO_ROOT = path.resolve(ROOT, "..");

test("FE6.0B EVAL-01: seed-demo-showcase supports safe --dry-run (0 writes) and refuses NODE_ENV=production", () => {
  const scriptPath = path.join(REPO_ROOT, "docker", "seed-demo-showcase.mjs");
  const out = execFileSync(process.execPath, [scriptPath, "--dry-run"], { encoding: "utf8" });
  const parsed = JSON.parse(out);
  assert.equal(parsed.mode, "DRY_RUN");
  assert.equal(parsed.writesPerformed, 0);
  assert.equal(parsed.sharedDbTouched, false);
  assert.equal(parsed.companiesPlanned, 8);
  assert.equal(parsed.statusBreakdown.VERIFIED, 4);
  assert.equal(parsed.statusBreakdown.PENDING, 2);
  assert.equal(parsed.statusBreakdown.UNVERIFIED, 1);
  assert.equal(parsed.statusBreakdown.REJECTED, 1);
  assert.ok(parsed.sampleViolationReportsPlanned >= 2);

  assert.throws(() => {
    execFileSync(process.execPath, [scriptPath, "--dry-run"], {
      env: { ...process.env, NODE_ENV: "production" },
      stdio: "pipe",
    });
  });
});

test("FE6.0B EVAL-02: Pricing resolves role-accurate CTAs and never leaks Candidate active badge to Admin", () => {
  const src = fs.readFileSync(path.join(ROOT, "components", "Pricing.jsx"), "utf8");
  assert.match(src, /const isRoleMatch = Boolean\(role && role === plan\?\.targetRole\)/);
  assert.match(src, /const isCurrentPlan = Boolean\(isRoleMatch && activePlanCode && activePlanCode === plan\?\.code\)/);
  assert.match(src, /if \(role === "ADMIN"\)/);
  assert.match(src, /href: "\/admin\/plans"/);
  assert.match(src, /Đăng nhập để nâng cấp/);
  assert.match(src, /Quản trị tuyển dụng ATS, lưu Application Snapshot bất biến/);
  assert.match(src, /cổng thanh toán thử nghiệm \(Sandbox\)/);
});

test("FE6.0B EVAL-05 & EVAL-06: JobsExplorer renders up to 4 real API skills and CompaniesDirectory shows verification status without stagger dim", () => {
  const jobsSrc = fs.readFileSync(path.join(ROOT, "components", "JobsExplorer.jsx"), "utf8");
  assert.match(jobsSrc, /data-testid="job-card-skills"/);
  assert.match(jobsSrc, /job\.skills\.slice\(0, 4\)/);

  const compSrc = fs.readFileSync(path.join(ROOT, "components", "CompaniesDirectoryClient.jsx"), "utf8");
  assert.doesNotMatch(compSrc, /className="tvn-stagger mt-6 grid/);
  assert.match(compSrc, /Đã xác minh/);
  assert.match(compSrc, /Chưa xác minh/);
  assert.match(compSrc, /vị trí đang mở/);
});

test("FE6.0B EVAL-07: Admin AI Usage removes engineering stub copy and Admin Payments displays dynamic Sandbox reconciliation strip", () => {
  const aiUsageSrc = fs.readFileSync(path.join(ROOT, "app", "admin", "ai-usage", "page-client.jsx"), "utf8");
  assert.doesNotMatch(aiUsageSrc, /Backend chưa tính chi phí thực theo từng model/);
  assert.match(aiUsageSrc, /không phản ánh chi phí vận hành máy chủ/);

  const paymentsSrc = fs.readFileSync(path.join(ROOT, "app", "admin", "payments", "page-client.jsx"), "utf8");
  assert.match(paymentsSrc, /data-testid="admin-payments-sandbox-summary"/);
  assert.match(paymentsSrc, /Dữ liệu đối soát Sandbox \(không tính doanh thu thật\)/);
});
