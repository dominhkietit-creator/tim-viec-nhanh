import test from "node:test";
import assert from "node:assert/strict";
import {
  analyzeRisk,
  getRiskMeta,
  normalizeRiskLevel,
  resolveJobRisk,
  RISK_ADVISORY_DISCLAIMER,
  sanitizeRiskSignals,
} from "../lib/risk.js";

test("FE5.0B P0: Risk metadata uses neutral Vietnamese labels and NEVER defaults missing riskLevel to LOW", () => {
  assert.equal(getRiskMeta("LOW").label, "Ít dấu hiệu cần lưu ý");
  assert.equal(getRiskMeta("NEEDS_VERIFICATION").label, "Cần xác minh thêm");
  assert.equal(getRiskMeta("HIGH_CAUTION").label, "Cần đặc biệt thận trọng");

  // Missing or unknown riskLevel must return null (NEVER silently default to LOW)
  assert.equal(normalizeRiskLevel(null), null);
  assert.equal(normalizeRiskLevel(undefined), null);
  assert.equal(normalizeRiskLevel(""), null);
  assert.equal(normalizeRiskLevel("UNKNOWN_LEVEL"), null);
  assert.equal(getRiskMeta(null), null);

  // Neutral wording check: never accuses fraud or guarantees absolute safety
  for (const lvl of ["LOW", "NEEDS_VERIFICATION", "HIGH_CAUTION"]) {
    const meta = getRiskMeta(lvl);
    assert.doesNotMatch(meta.label.toLowerCase(), /lừa đảo|tuyệt đối|bảo đảm/);
  }
  assert.match(RISK_ADVISORY_DISCLAIMER, /chủ động xác minh/);
});

test("FE5.0B P0: resolveJobRisk strictly prioritizes backend riskLevel and sanitizes raw enum signals", () => {
  const backendJob = {
    id: 97,
    title: "Thực tập sinh đóng phí đào tạo",
    riskLevel: "HIGH_CAUTION",
    riskSignals: [
      "FEE_OR_DEPOSIT",
      "UNKNOWN_BACKEND_SIGNAL_CODE",
      "Doanh nghiệp chưa hoàn tất xác minh pháp nhân.",
      "Doanh nghiệp chưa hoàn tất xác minh pháp nhân.",
      "",
      null,
    ],
  };

  const resolved = resolveJobRisk(backendJob);
  assert.equal(resolved.source, "BACKEND");
  assert.equal(resolved.level, "HIGH_CAUTION");
  assert.equal(resolved.signals.length, 3);
  assert.match(resolved.signals[0], /đặt cọc|đóng phí/i);
  assert.doesNotMatch(resolved.signals[1], /^UNKNOWN_BACKEND_SIGNAL_CODE$/);

  const missingRiskJob = { id: 98, title: "Tuyển lập trình viên", riskLevel: null, riskSignals: [] };
  const unresolved = resolveJobRisk(missingRiskJob);
  assert.equal(unresolved.source, "UNAVAILABLE");
  assert.equal(unresolved.level, null);
  assert.equal(unresolved.meta, null);
});

test("FE5.0B P1: Client-side analyzeRisk explicitly tags output as CLIENT_PREVIEW and handles Vietnamese diacritics", () => {
  const preview = analyzeRisk({
    title: "Tuyển cộng tác viên nhập liệu",
    description: "Ứng viên cần đặt cọc 500.000đ phí hồ sơ trước khi nhận việc.",
    company: { verificationStatus: "UNVERIFIED", website: "" },
  });
  assert.equal(preview.source, "CLIENT_PREVIEW");
  assert.equal(preview.riskLevel, "HIGH_CAUTION");
  assert.ok(preview.riskSignals.length >= 2);

  const clean = sanitizeRiskSignals(["  Tín hiệu tiếng Việt có dấu rõ ràng  "]);
  assert.deepEqual(clean, ["Tín hiệu tiếng Việt có dấu rõ ràng"]);
});
