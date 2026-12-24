import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { evaluatePasswordStrength } from "../lib/password-strength.js";

const FRONTEND_ROOT = path.resolve(import.meta.dirname, "..");
const readRel = (rel) => fs.readFileSync(path.join(FRONTEND_ROOT, rel), "utf8");

test("FE4.7A evaluatePasswordStrength aligns with backend min-8 and 72-byte limit", () => {
  const shortPw = evaluatePasswordStrength("abc123");
  assert.equal(shortPw.score, 0);
  assert.equal(shortPw.checks.min8, false);

  const basicValid = evaluatePasswordStrength("abcdefgh");
  assert.equal(basicValid.score, 1);
  assert.equal(basicValid.checks.min8, true);
  assert.equal(basicValid.checks.within72Bytes, true);

  const strongPw = evaluatePasswordStrength("TimViecNhanh@2026");
  assert.equal(strongPw.score, 4);
  assert.equal(strongPw.checks.hasMixedCase, true);
  assert.equal(strongPw.checks.hasNumber, true);
  assert.equal(strongPw.checks.hasSymbolOrLong, true);

  const over72 = evaluatePasswordStrength("a".repeat(73));
  assert.equal(over72.checks.within72Bytes, false);
  assert.equal(over72.score, 0);
});

test("FE4.7A AuthForm gates local demo accounts strictly to localhost and includes password UX", () => {
  const src = readRel("components/AuthForm.jsx");
  assert.match(src, /window\.location\.hostname === "localhost" \|\| window\.location\.hostname === "127\.0\.0\.1"/);
  assert.match(src, /PasswordStrengthMeter/);
  assert.match(src, /getModifierState\("CapsLock"\)/);
  assert.doesNotMatch(src, /DEMO_SEED_PASSWORD\s*[:=]\s*["'][^"']+["']/);
});

test("FE4.7A EmployersLandingClient uses live /api/plans with zero private recruiter API calls", () => {
  const src = readRel("components/EmployersLandingClient.jsx");
  assert.match(src, /apiRequest\("\/api\/plans"/);
  assert.match(src, /Giao diện minh họa/);
  assert.doesNotMatch(src, /\/api\/recruiter\//);
  assert.doesNotMatch(src, /\/api\/applications/);
});

test("FE4.7A HelpCenterClient supports client search, 8 categories, and invents no fake contact channels", () => {
  const src = readRel("components/HelpCenterClient.jsx");
  assert.match(src, /CV Builder & Photo Studio/);
  assert.match(src, /Quyền riêng tư/);
  assert.match(src, /Nhà tuyển dụng/);
  assert.match(src, /Không tìm thấy câu hỏi phù hợp/);
  assert.doesNotMatch(src, /1900|hotline|support@|ticket/i);
});
