// Pure client-side password strength helper aligned with backend RegisterRequest (@Size(min=8))
// and bcrypt 72-byte limit. Never blocks valid 8+ char passwords; extra checks are advisory only.

export function evaluatePasswordStrength(password = "") {
  const value = String(password || "");
  const byteLength = new TextEncoder().encode(value).length;
  const min8 = value.length >= 8;
  const within72Bytes = byteLength <= 72;
  const hasMixedCase = /[a-z]/.test(value) && /[A-Z]/.test(value);
  const hasNumber = /\d/.test(value);
  const hasSymbolOrLong = /[^A-Za-z0-9]/.test(value) || value.length >= 12;

  let score = 0;
  if (min8 && within72Bytes) {
    score = 1;
    if (hasMixedCase) score += 1;
    if (hasNumber) score += 1;
    if (hasSymbolOrLong) score += 1;
  }

  const levels = [
    { label: "Chưa đạt tối thiểu", tone: "slate" },
    { label: "Yếu", tone: "red" },
    { label: "Trung bình", tone: "amber" },
    { label: "Khá mạnh", tone: "sky" },
    { label: "Mạnh", tone: "emerald" },
  ];

  return {
    score, // 0..4
    label: levels[score].label,
    tone: levels[score].tone,
    byteLength,
    checks: {
      min8,
      within72Bytes,
      hasMixedCase,
      hasNumber,
      hasSymbolOrLong,
    },
  };
}
