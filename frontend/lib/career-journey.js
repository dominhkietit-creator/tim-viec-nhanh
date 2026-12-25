/**
 * Phase 6.0C — Personalized Career Journey Lite & Skill Gap Action Plan helpers.
 * - Pure, deterministic functions grounded strictly in real API state & Matching V2 output.
 * - Zero fake progress %, zero fabricated skills/metrics/chances, zero extra API or Gemini calls.
 */

export function buildCareerJourney({
  completionPct = null,
  cvs = [],
  apps = [],
  summary = null,
} = {}) {
  const cvList = Array.isArray(cvs) ? cvs : [];
  const appList = Array.isArray(apps) ? apps : [];
  const primaryCv = cvList.find((c) => c?.primary) || cvList[0] || null;
  const primaryCvId = primaryCv?.id ?? null;
  const latestApp = appList[0] || null;
  const latestJobId = latestApp?.jobId ?? null;

  const hasPct = typeof completionPct === "number" && Number.isFinite(completionPct);
  const appsTotal = Number(summary?.applicationsTotal ?? appList.length ?? 0);
  const appsInProgress = Number(summary?.applicationsInProgress ?? 0);
  const interviewsUpcoming = Number(summary?.interviewsUpcoming ?? 0);
  const interviewsAwaiting = Number(summary?.interviewsAwaitingResponse ?? 0);
  const offersAwaiting = Number(summary?.offersAwaitingResponse ?? 0);
  const invitationsAwaiting = Number(summary?.invitationsAwaitingResponse ?? 0);
  const savedJobs = Number(summary?.savedJobs ?? 0);

  const matchQuery = new URLSearchParams({ tab: "match" });
  if (primaryCvId) matchQuery.set("cvId", String(primaryCvId));
  if (latestJobId) matchQuery.set("jobId", String(latestJobId));

  const interviewQuery = new URLSearchParams({ tab: "interview" });
  if (primaryCvId) interviewQuery.set("cvId", String(primaryCvId));
  if (latestJobId) interviewQuery.set("jobId", String(latestJobId));

  const steps = [
    {
      id: "profile",
      label: "Hồ sơ",
      statusText: hasPct ? `${completionPct}%` : "Mở hồ sơ",
      done: hasPct && completionPct >= 80,
      href: "/profile",
    },
    {
      id: "cv",
      label: "CV cá nhân",
      statusText: cvList.length > 0 ? `${cvList.length} CV` : "Chưa có CV",
      done: cvList.length > 0,
      href: primaryCvId ? `/cv-templates/builder?cvId=${primaryCvId}` : "/cv-templates",
    },
    {
      id: "jobs",
      label: "Tìm việc",
      statusText: savedJobs > 0 ? `${savedJobs} đã lưu` : "Khám phá",
      done: savedJobs > 0 || appsTotal > 0,
      href: savedJobs > 0 ? "/saved" : "/jobs",
    },
    {
      id: "match",
      label: "So khớp AI",
      statusText: primaryCvId ? "Sẵn sàng" : "Cần CV",
      done: false,
      href: `/ai-studio?${matchQuery.toString()}`,
    },
    {
      id: "interview",
      label: "Luyện phỏng vấn",
      statusText: interviewsUpcoming > 0 ? `${interviewsUpcoming} lịch hẹn` : "Luyện tập",
      done: interviewsUpcoming > 0,
      href: `/ai-studio?${interviewQuery.toString()}`,
    },
    {
      id: "apply",
      label: "Ứng tuyển",
      statusText: appsTotal > 0 ? `${appsInProgress > 0 ? `${appsInProgress} đang xử lý` : `${appsTotal} đơn`}` : "Chưa nộp",
      done: appsTotal > 0,
      href: "/my-jobs",
    },
  ];

  // Dynamic next-step recommendations grounded in real state (max 2, never forced order)
  const recommendations = [];

  if (offersAwaiting > 0) {
    recommendations.push({
      id: "respond-offer",
      priority: "high",
      title: `Phản hồi ${offersAwaiting} thư mời nhận việc`,
      detail: "Kiểm tra điều khoản lương, ngày bắt đầu và phản hồi trước thời hạn.",
      cta: "Xem Offer",
      href: "/my-jobs/offers",
    });
  }

  if (interviewsAwaiting > 0) {
    recommendations.push({
      id: "confirm-interview",
      priority: "high",
      title: `Xác nhận ${interviewsAwaiting} lịch phỏng vấn`,
      detail: "Xác nhận tham gia và mở Interview Coach để luyện trả lời trước buổi hẹn.",
      cta: "Xem lịch hẹn",
      href: "/my-jobs/interviews",
    });
  } else if (interviewsUpcoming > 0 && recommendations.length < 2) {
    recommendations.push({
      id: "prep-interview",
      priority: "medium",
      title: "Luyện phỏng vấn cho lịch hẹn sắp tới",
      detail: "Thực hành chế độ Văn bản hoặc Giọng nói cục bộ ngay với CV hiện tại của bạn.",
      cta: "Mở Interview Coach",
      href: `/ai-studio?${interviewQuery.toString()}`,
    });
  }

  if (cvList.length === 0 && recommendations.length < 2) {
    recommendations.push({
      id: "create-first-cv",
      priority: "high",
      title: "Tạo bản CV đầu tiên chuẩn khổ A4",
      detail: "Chọn 1 trong 12 mẫu CV hoặc nhập nhanh từ hồ sơ cá nhân để bắt đầu so khớp và ứng tuyển.",
      cta: "Chọn mẫu CV",
      href: "/cv-templates",
    });
  } else if (primaryCvId && appsTotal === 0 && recommendations.length < 2) {
    recommendations.push({
      id: "match-before-apply",
      priority: "medium",
      title: "So khớp CV với tin tuyển dụng trước khi nộp",
      detail: "Kiểm tra kỹ năng bắt buộc còn thiếu và nhận kế hoạch cải thiện minh bạch bằng Matching V2.",
      cta: "So khớp CV ngay",
      href: `/ai-studio?${matchQuery.toString()}`,
    });
  } else if (primaryCvId && appsInProgress > 0 && recommendations.length < 2) {
    recommendations.push({
      id: "practice-active-app",
      priority: "medium",
      title: "Luyện phỏng vấn & rà soát khoảng trống kỹ năng",
      detail: "Chuẩn bị câu trả lời thực tế cho các vị trí bạn đang theo đuổi mà không cần nhập lại CV.",
      cta: "Mở Trợ lý AI",
      href: `/ai-studio?${matchQuery.toString()}`,
    });
  }

  if (invitationsAwaiting > 0 && recommendations.length < 2) {
    recommendations.push({
      id: "check-invitations",
      priority: "medium",
      title: `Xem ${invitationsAwaiting} lời mời ứng tuyển mới`,
      detail: "Nhà tuyển dụng chủ động mời bạn tham khảo vị trí phù hợp.",
      cta: "Xem lời mời",
      href: "/notifications?tab=invitations",
    });
  }

  if (hasPct && completionPct < 80 && recommendations.length < 2) {
    recommendations.push({
      id: "complete-profile",
      priority: "normal",
      title: `Hoàn thiện hồ sơ cá nhân (hiện đạt ${completionPct}%)`,
      detail: "Bổ sung kỹ năng, dự án hoặc kinh nghiệm thực tế để đồng bộ sang CV nhanh hơn.",
      cta: "Cập nhật hồ sơ",
      href: "/profile",
    });
  }

  return {
    primaryCvId,
    latestJobId,
    steps,
    recommendations: recommendations.slice(0, 2),
  };
}

export function buildSkillGapActionPlan(adapted, { cvId = null, jobId = null, jobSlug = null } = {}) {
  if (!adapted || typeof adapted !== "object") return null;

  const missingRequired = Array.isArray(adapted.missingRequiredSkills)
    ? adapted.missingRequiredSkills.filter(Boolean)
    : [];
  const missingPreferred = Array.isArray(adapted.missingPreferredSkills)
    ? adapted.missingPreferredSkills.filter(Boolean)
    : [];
  const relatedSkills = Array.isArray(adapted.relatedSkills) ? adapted.relatedSkills : [];
  const limitations = Array.isArray(adapted.limitations) ? adapted.limitations.filter(Boolean) : [];
  const exp = adapted.experience && typeof adapted.experience === "object" ? adapted.experience : null;

  const actions = [];

  if (missingRequired.length > 0) {
    actions.push({
      id: "required-gaps",
      priority: "high",
      badge: "Ưu tiên cao · Kỹ năng bắt buộc",
      title: `Bổ sung bằng chứng hoặc lộ trình cho ${missingRequired.length} kỹ năng bắt buộc`,
      skills: missingRequired,
      guidance:
        "Chỉ thêm vào CV những kỹ năng bạn thực sự đã dùng trong đồ án, thực tập hoặc công việc kèm kết quả cụ thể. Với kỹ năng chưa có, hãy chuẩn bị cách giải thích hướng học nhanh khi phỏng vấn.",
    });
  }

  if (missingPreferred.length > 0 || relatedSkills.length > 0) {
    const relatedNotes = relatedSkills
      .filter((r) => r?.missingSkill && Array.isArray(r.relatedCvSkills) && r.relatedCvSkills.length > 0)
      .map((r) => `${r.missingSkill} (CV đã có kỹ năng gần: ${r.relatedCvSkills.join(", ")})`);
    actions.push({
      id: "preferred-related-gaps",
      priority: "medium",
      badge: "Ưu tiên trung bình · Kỹ năng ưu tiên & liên quan",
      title:
        missingPreferred.length > 0
          ? `Cân nhắc làm rõ ${missingPreferred.length} kỹ năng ưu tiên hoặc kỹ năng chuyển đổi`
          : "Tận dụng kỹ năng liên quan sẵn có trong CV",
      skills: missingPreferred,
      relatedNotes,
      guidance:
        "Làm nổi bật các dự án sử dụng công nghệ tương đương để nhà tuyển dụng thấy khả năng thích nghi, không ghi nhận kỹ năng bạn chưa từng thực hành.",
    });
  }

  const expStatus = String(exp?.status || "").toUpperCase();
  if (expStatus === "BELOW_REQUIRED" || expStatus === "SIGNIFICANTLY_BELOW" || expStatus === "GAP") {
    actions.push({
      id: "experience-gap",
      priority: "medium",
      badge: "Khoảng trống kinh nghiệm",
      title: "Bù đắp khoảng trống số năm kinh nghiệm bằng dự án thực tế",
      skills: [],
      guidance:
        "Mô tả rõ vai trò, phạm vi kỹ thuật và sản phẩm bạn đã hoàn thành trong đồ án/thực tập để chứng minh năng lực thực chiến thay vì chỉ ghi mốc thời gian.",
    });
  }

  if (limitations.length > 0 || expStatus === "INSUFFICIENT_DATA" || expStatus === "UNKNOWN") {
    actions.push({
      id: "insufficient-data",
      priority: "info",
      badge: "Dữ liệu chưa đủ để đánh giá",
      title: "Một số hạng mục chưa đủ dữ liệu trong CV hoặc JD",
      skills: [],
      limitations,
      guidance:
        "Điểm số bị giới hạn bởi dữ liệu thiếu không đồng nghĩa năng lực bạn thấp. Hãy kiểm tra lại phần học vấn, mốc thời gian kinh nghiệm và danh sách kỹ năng trong CV.",
    });
  }

  if (actions.length === 0) {
    actions.push({
      id: "ready-interview",
      priority: "ready",
      badge: "Sẵn sàng chuẩn bị phỏng vấn",
      title: "CV đã đáp ứng các kỹ năng chính được nêu trong tin tuyển dụng",
      skills: [],
      guidance:
        "Chuyển sang luyện phỏng vấn để chuẩn bị ví dụ thực tế cho từng kỹ năng đã khớp và kiểm tra thông tin an toàn của tin đăng trước khi nộp hồ sơ.",
    });
  }

  const cvBuilderHref = cvId ? `/cv-templates/builder?cvId=${encodeURIComponent(String(cvId))}` : "/cv-templates/builder";
  const applyHref = jobSlug ? `/jobs/${encodeURIComponent(String(jobSlug))}/apply` : null;

  return {
    actions,
    summary: {
      missingRequiredCount: missingRequired.length,
      missingPreferredCount: missingPreferred.length,
      relatedCount: relatedSkills.length,
      insufficientDataCount: limitations.length,
    },
    links: {
      cvBuilderHref,
      interviewContext: { tab: "interview", cvId, jobId },
      applyHref,
    },
    disclaimer:
      "Kế hoạch hành động chỉ dựa trên kỹ năng và kinh nghiệm thực tế trong CV và JD — không tự bịa thành tích, không dự đoán xác suất trúng tuyển.",
  };
}
