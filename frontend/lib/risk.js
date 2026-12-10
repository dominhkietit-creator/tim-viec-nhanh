// Bộ quy tắc chỉ báo rủi ro (mô phỏng FR-05). Chỉ ghi "cần xác minh" – KHÔNG kết luận lừa đảo.
const MONEY = ["đóng phí", "đặt cọc", "chuyển tiền", "phí hồ sơ", "phí đào tạo", "nạp tiền", "mua đồng phục"];

export function analyzeRisk({ title = "", description = "", requirements = "", benefits = "", salaryMin, salaryMax, level, company, sourceUrl }) {
  const text = `${title} ${description} ${requirements} ${benefits}`.toLowerCase();
  const signals = [];
  let high = false;

  if (MONEY.some((k) => text.includes(k))) {
    signals.push("Nội dung có dấu hiệu yêu cầu ứng viên đóng phí/đặt cọc");
    high = true;
  }
  if (/hoa hồng (cực )?cao|thu nhập (cực )?khủng|lợi nhuận (cao|đảm bảo)/.test(text)) {
    signals.push("Hứa hẹn thu nhập/lợi nhuận quá cao, khó kiểm chứng");
    high = true;
  }
  if ((level === "INTERN" || level === "FRESHER") && (salaryMax || 0) >= 20_000_000) {
    signals.push("Mức thu nhập cao bất thường so với cấp bậc tuyển dụng");
  }
  if (/zalo|telegram/.test(text) && !/email/.test(text)) {
    signals.push("Kênh liên hệ chỉ qua ứng dụng nhắn tin cá nhân");
  }
  if (company) {
    if (company.verificationStatus !== "VERIFIED") signals.push("Doanh nghiệp chưa hoàn tất xác minh pháp nhân");
    if (!company.website) signals.push("Doanh nghiệp chưa có website chính thức");
    if (!company.address) signals.push("Thiếu địa chỉ văn phòng");
  }
  if (!sourceUrl) signals.push("Chưa có liên kết nguồn để đối chiếu tin tuyển dụng");

  const level_ = high ? "HIGH_CAUTION" : signals.length >= 2 ? "NEEDS_VERIFICATION" : "LOW";
  return { riskLevel: level_, riskSignals: signals };
}
