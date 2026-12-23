/**
 * Job Quality Assistant (Rule-based độc lập — không phải AI matching hay AI fraud detection)
 * và tiện ích xuất báo cáo CSV có bảo vệ CSV Formula Injection.
 */

export function evaluateJobQuality(form, { skills = [], company = null, risk = null } = {}) {
  const title = String(form?.title || "").trim();
  const description = String(form?.description || "").trim();
  const requirements = String(form?.requirements || "").trim();
  const benefits = String(form?.benefits || "").trim();
  const location = String(form?.location || "").trim();
  const expiresAt = String(form?.expiresAt || "").trim();
  const today = new Date().toISOString().slice(0, 10);

  const hasValidSalary = Boolean(
    form?.salaryNegotiable ||
      (Number(form?.salaryMin) > 0 &&
        (!form?.salaryMax || Number(form.salaryMax) >= Number(form.salaryMin))) ||
      (Array.isArray(form?.salaryTiers) &&
        form.salaryTiers.length > 0 &&
        form.salaryTiers.some((t) => Number(t.salaryMin) > 0 || Number(t.salaryMax) > 0))
  );

  const criteria = [
    {
      key: "title",
      fieldId: "job-field-title",
      label: "Tiêu đề rõ ràng (≥ 8 ký tự)",
      passed: title.length >= 8,
      weight: 12,
      tip: "Nêu rõ vị trí và chuyên môn chính (ví dụ: Lập trình viên Backend Java).",
    },
    {
      key: "description",
      fieldId: "job-field-description",
      label: "Mô tả công việc đủ chi tiết (≥ 80 ký tự)",
      passed: description.length >= 80,
      weight: 15,
      tip: "Bổ sung nhiệm vụ hàng ngày, sản phẩm/dự án và quy mô nhóm làm việc.",
    },
    {
      key: "requirements",
      fieldId: "job-field-requirements",
      label: "Yêu cầu ứng viên cụ thể (≥ 50 ký tự)",
      passed: requirements.length >= 50,
      weight: 15,
      tip: "Liệt kê rõ kỹ năng cốt lõi, kinh nghiệm hoặc đồ án thực tế mong muốn.",
    },
    {
      key: "skills",
      fieldId: "job-field-skills",
      label: "Kỹ năng chuẩn hóa (≥ 2 kỹ năng)",
      passed: skills.length >= 2,
      weight: 12,
      tip: "Chọn tối thiểu 2 kỹ năng từ từ điển để tối ưu tìm kiếm và gợi ý ứng viên.",
    },
    {
      key: "salary",
      fieldId: "job-field-salary",
      label: "Thông tin lương minh bạch hoặc thỏa thuận",
      passed: hasValidSalary,
      weight: 10,
      tip: "Công khai khoảng lương hoặc khung lương nhiều bậc giúp tăng tỷ lệ ứng tuyển.",
    },
    {
      key: "location",
      fieldId: "job-field-location",
      label: "Địa điểm làm việc rõ ràng",
      passed: location.length >= 3,
      weight: 8,
      tip: "Ghi rõ tỉnh/thành phố hoặc hình thức Remote/Hybrid.",
    },
    {
      key: "benefits",
      fieldId: "job-field-benefits",
      label: "Quyền lợi đầy đủ (≥ 30 ký tự)",
      passed: benefits.length >= 30,
      weight: 8,
      tip: "Nêu rõ chế độ lương thưởng, bảo hiểm, đào tạo hoặc phụ cấp thực tế.",
    },
    {
      key: "expiresAt",
      fieldId: "job-field-expiresAt",
      label: "Hạn ứng tuyển hợp lệ ở tương lai",
      passed: Boolean(expiresAt && expiresAt > today),
      weight: 8,
      tip: "Chọn ngày hết hạn trong tương lai (khuyến nghị 14–30 ngày).",
    },
    {
      key: "company",
      fieldId: "job-field-title",
      label: "Hồ sơ doanh nghiệp đã xác minh",
      passed: company?.verificationStatus === "VERIFIED",
      weight: 6,
      tip: "Hoàn tất xác minh pháp nhân doanh nghiệp để tăng độ tin cậy của tin.",
    },
    {
      key: "risk",
      fieldId: "job-field-description",
      label: "Không có dấu hiệu rủi ro bất thường",
      passed: !risk || (risk.riskSignals?.length || 0) === 0,
      weight: 6,
      tip: "Rà soát lại nội dung tránh các từ khóa dễ gây hiểu nhầm hoặc thiếu nguồn kiểm chứng.",
    },
  ];

  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  const earnedWeight = criteria.filter((c) => c.passed).reduce((sum, c) => sum + c.weight, 0);
  const score = Math.round((earnedWeight * 100) / totalWeight);
  const missing = criteria.filter((c) => !c.passed);

  return {
    score,
    completedCount: criteria.length - missing.length,
    totalCriteria: criteria.length,
    missing,
    suggestions: missing.slice(0, 4).map((m) => ({ key: m.key, fieldId: m.fieldId, label: m.label, tip: m.tip })),
    criteria,
  };
}

/**
 * Trung hòa các ký tự kích hoạt công thức Excel/Sheets để chống CSV Formula Injection.
 */
export function sanitizeCsvCell(value) {
  const str = value == null ? "" : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  const escaped = neutralized.replaceAll('"', '""');
  return `"${escaped}"`;
}

export function buildJobsCsv(jobs, appStatsByJobId = new Map(), maxRows = 500) {
  const headers = [
    "Tiêu đề",
    "Ngành nghề",
    "Trạng thái",
    "Ngày tạo",
    "Ngày đăng",
    "Hạn ứng tuyển",
    "Số lượng cần tuyển",
    "Tổng hồ sơ",
    "Hồ sơ phỏng vấn",
    "Hồ sơ đã gửi Offer",
  ];
  const rows = [headers.map(sanitizeCsvCell).join(",")];
  for (const job of (jobs || []).slice(0, maxRows)) {
    const stat = appStatsByJobId.get(job.id) || { total: 0, interviewing: 0, offered: 0 };
    const cols = [
      job.title || "",
      job.industry || "",
      job.status || "",
      job.postedAt || "",
      job.publishedAt || "",
      job.expiresAt || "",
      job.headcount ?? 1,
      stat.total ?? 0,
      stat.interviewing ?? 0,
      stat.offered ?? 0,
    ];
    rows.push(cols.map(sanitizeCsvCell).join(","));
  }
  return `\uFEFF${rows.join("\r\n")}`;
}
