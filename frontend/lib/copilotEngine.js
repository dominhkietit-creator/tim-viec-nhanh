import {
  EDUCATION_RANK,
  JOBS,
  LOCATION_OPTIONS,
  matchesJobQuery,
  normalizeSearchText,
} from "./mockData.js";
import { reviewCvComprehensive } from "./cvReviewerEngine.js";

const LOCATION_ALIASES = [
  { loc: "Hồ Chí Minh", terms: ["ho chi minh", "hcm", "tphcm", "sai gon", "sg"] },
  { loc: "Hà Nội", terms: ["ha noi", "hn"] },
  { loc: "Đà Nẵng", terms: ["da nang", "dn"] },
  { loc: "Hải Phòng", terms: ["hai phong", "hp"] },
  { loc: "Cần Thơ", terms: ["can tho"] },
  { loc: "Bình Dương", terms: ["binh duong"] },
  { loc: "Remote", terms: ["remote", "tu xa", "tai nha", "wfh"] },
];

const EDUCATION_ALIASES = [
  { code: "MASTER", label: "Thạc sĩ", terms: ["thac si", "master"] },
  { code: "BACHELOR", label: "Đại học", terms: ["dai hoc", "cu nhan", "ky su", "nam cuoi", "nam 4"] },
  { code: "COLLEGE", label: "Cao đẳng", terms: ["cao dang"] },
  { code: "NONE", label: "Không yêu cầu bằng cấp", terms: ["khong can bang", "khong yeu cau bang", "trai nganh"] },
];

function extractFiltersFromText(rawText) {
  const norm = normalizeSearchText(rawText);

  let location = null;
  for (const item of LOCATION_ALIASES) {
    if (item.terms.some((t) => new RegExp(`(?<![a-z0-9])${t}(?![a-z0-9])`).test(norm))) {
      location = item.loc;
      break;
    }
  }

  let education = null;
  for (const item of EDUCATION_ALIASES) {
    if (item.terms.some((t) => norm.includes(t))) {
      education = item;
      break;
    }
  }

  // Extract salary threshold (e.g. "15 triệu", "trên 10tr", "từ 8 triệu")
  let minSalary = null;
  const salMatch = norm.match(/(?:tu|tren|>=|luong|muc)?\s*(\d{1,2})\s*(?:trieu|tr\b)/);
  if (salMatch) {
    minSalary = parseInt(salMatch[1], 10);
  }

  // Extract domain keyword
  const keywordCandidates = [
    "fpt",
    "shopee",
    "vinfast",
    "vng",
    "zalo",
    "momo",
    "viettel",
    "tiki",
    "bosch",
    "mindx",
    "kms",
    "sendo",
    "lap trinh",
    "frontend",
    "backend",
    "fullstack",
    "mobile",
    "flutter",
    "react",
    "next.js",
    "java",
    "python",
    "ai",
    "data",
    "marketing",
    "thiet ke",
    "ui/ux",
    "figma",
    "tai chinh",
    "logistics",
    "nhan su",
    "sales",
    "kinh doanh",
    "cskh",
    "thuc tap",
    "intern",
    "fresher",
    "qa",
    "kiem thu",
  ];
  const matchedKeywords = keywordCandidates.filter((k) => norm.includes(k));
  const primaryQuery = matchedKeywords[0] || "";

  return { location, education, minSalary, primaryQuery, matchedKeywords };
}

export function getContextSuggestions(pathname = "/") {
  if (pathname.startsWith("/jobs")) {
    return [
      "Tìm việc lập trình ở Hồ Chí Minh",
      "Lương FPT Software bậc Đại học bao nhiêu?",
      "Tập Deal lương với HR ảo",
    ];
  }
  if (pathname.startsWith("/ai-studio")) {
    return [
      "Sửa giúp câu: Tôi làm việc nhóm và chịu áp lực tốt",
      "Tại sao CV sinh viên hay bị đánh giá khuôn mẫu?",
      "Tập Deal lương với HR ảo",
    ];
  }
  return [
    "Tìm việc lập trình ở Hồ Chí Minh",
    "Lương FPT Software theo từng bậc học vấn?",
    "Tập Deal lương với HR ảo",
  ];
}

export function evaluateSalaryNegotiation(job, userPitch) {
  const clean = (userPitch || "").trim();
  const norm = normalizeSearchText(clean);
  const words = clean.split(/\s+/).filter(Boolean).length;

  if (words < 5) {
    return {
      text: `HR đang lắng nghe bạn đó! Bạn hãy trả lời đầy đủ hơn một chút (khoảng 1–3 câu): mức lương kỳ vọng cụ thể cho vị trí ${job.title} + lý do dựa trên trình độ học vấn, kỹ năng hoặc dự án thực tế của bạn nhé.`,
      score: null,
    };
  }

  const numMatch = norm.match(/(\d{1,2})(?:\s*[-–đến]\s*(\d{1,2}))?\s*(?:trieu|tr\b|m\b)/);
  const statedLow = numMatch ? parseInt(numMatch[1], 10) : null;
  const statedHigh = numMatch && numMatch[2] ? parseInt(numMatch[2], 10) : statedLow;

  const tiers = job.salaryTiers || [];
  const minAll = tiers.length ? Math.min(...tiers.map((t) => t.salaryMin)) : 8;
  const maxAll = tiers.length ? Math.max(...tiers.map((t) => t.salaryMax)) : job.salaryMin || 20;

  const hasEvidence = /(du an|do an|kinh nghiem|ky nang|react|java|python|marketing|sql|gpa|thuc tap|ket qua|%|toi uu)/i.test(
    norm
  );
  const hasPoliteFlex = /(linh hoat|trao doi|phu hop|nang luc|dong gop|mong muon|de xuat)/i.test(norm);

  let score = 55;
  const feedback = [];

  if (statedLow !== null) {
    if (statedLow >= minAll && statedHigh <= maxAll) {
      score += 20;
      const matchingTier = tiers.find(
        (t) => statedLow <= t.salaryMax && statedHigh >= t.salaryMin
      );
      feedback.push(
        `✓ Con số bạn đề xuất (${statedLow}${statedHigh !== statedLow ? `–${statedHigh}` : ""} triệu) nằm rất chuẩn trong khung công khai của doanh nghiệp${
          matchingTier ? ` (khớp bậc ${matchingTier.levelLabel} · ${matchingTier.educationLabel})` : ""
        }.`
      );
    } else if (statedLow > maxAll) {
      score += 5;
      feedback.push(
        `! Mức bạn nêu (${statedLow} triệu) đang cao hơn trần khung lương công khai (${maxAll} triệu). Bạn cần chứng minh kinh nghiệm vượt trội hoặc hỏi thêm về gói thưởng/lộ trình review.`
      );
    } else {
      score += 10;
      feedback.push(
        `! Mức bạn nêu (${statedLow} triệu) hơi thấp so với khung lương thấp nhất của vị trí (${minAll}–${maxAll} triệu) — đừng tự định giá thấp năng lực của mình nhé.`
      );
    }
  } else {
    feedback.push(
      `! Bạn chưa nêu một khoảng số cụ thể. Với bảng lương công khai ${minAll}–${maxAll} triệu, nên đưa ra khoảng hẹp (ví dụ ${minAll + 2}–${Math.min(maxAll, minAll + 6)} triệu) để HR dễ chốt.`
    );
  }

  if (hasEvidence) {
    score += 15;
    feedback.push("✓ Bạn đã gắn mức lương với dẫn chứng năng lực (dự án/kỹ năng/học vấn) — rất thuyết phục!");
  } else {
    feedback.push("• Thiếu dẫn chứng: Hãy nêu 1 kỹ năng chủ chốt hoặc 1 dự án thật để chứng minh bạn xứng đáng với mức lương đó.");
  }

  if (hasPoliteFlex) {
    score += 10;
    feedback.push("✓ Thái độ trao đổi chuyên nghiệp, cởi mở.");
  }

  const finalScore = Math.min(98, score);
  return {
    score: finalScore,
    text: `Đánh giá phần Deal lương của bạn: **${finalScore}/100 điểm**\n\n${feedback.join("\n")}\n\nBạn có thể thử trả lời lại để nâng điểm lên 90+, hoặc đổi sang doanh nghiệp khác để luyện thêm!`,
  };
}

export function runCopilotLocal({ message, pathname = "/" }) {
  const clean = (message || "").trim();
  const norm = normalizeSearchText(clean);

  if (!clean) {
    return {
      text: "Bạn cứ nhập câu hỏi về việc làm, khung lương theo học vấn hoặc dán 1 câu trong CV để mình hỗ trợ ngay nhé!",
      jobs: [],
      actions: [],
      engine: "COPILOT-LOCAL",
    };
  }

  // 1. Natural greetings & identity
  if (
    /^(chao|xin chao|hi|hello|hey|alo|chao ban|chao bot|helo|good morning|good evening)[!.?\s]*$/.test(
      norm
    )
  ) {
    return {
      text: "Chào bạn! Mình là **AI Copilot của JobConnect (Tìm Việc Nhanh)** — trợ lý đồng hành cùng sinh viên 24/7.\n\nMình có thể giúp bạn ngay 4 việc:\n• Tìm việc thật theo ngành, tỉnh/thành, mức lương & trình độ học vấn\n• Tra cứu khung lương phân bậc của từng doanh nghiệp\n• Soi nhanh câu CV khuôn mẫu & gợi ý sửa bằng trải nghiệm thật\n• Tập Deal lương & phỏng vấn với HR ảo\n\nBạn muốn bắt đầu từ đâu nào?",
      jobs: [],
      actions: [
        { label: "Tìm việc nhanh", href: "/jobs" },
        { label: "Phân tích CV bằng AI", href: "/ai-studio?tab=cv" },
      ],
      engine: "COPILOT-LOCAL",
    };
  }

  if (/^(cam on|thanks|thank you|tks|ok|oke|hay qua|tuyet|tam biet|bye)[!.?\s]*$/.test(norm)) {
    return {
      text: "Không có gì đâu! Chúc bạn sớm hoàn thiện CV thật thuyết phục và chạm đúng công việc ưng ý. Cần tìm việc, tra khung lương hay tập deal lương cứ gọi mình bất cứ lúc nào nhé!",
      jobs: [],
      actions: [],
      engine: "COPILOT-LOCAL",
    };
  }

  if (/(ban lam duoc gi|ban la ai|huong dan|tinh nang|khac biet)/.test(norm)) {
    return {
      text: "Mình là **AI Copilot của Tìm Việc Nhanh**, tập trung vào **3 chữ Minh Bạch** cho sinh viên:\n1. **Minh bạch khung lương theo trình độ** (xem rõ từng bậc Intern/Fresher/Junior & học vấn).\n2. **Minh bạch lý do CV chưa đủ tốt** (AI Career Mentor hướng dẫn tự sửa, không viết hộ sáo rỗng).\n3. **Minh bạch độ an toàn doanh nghiệp** (chỉ báo xác minh & chống tin rủi ro).\n\nBạn có thể gõ thử: *\"Tìm việc lập trình ở Hồ Chí Minh\"* hoặc *\"Lương FPT Software bậc Đại học bao nhiêu?\"* nhé!",
      jobs: [],
      actions: [
        { label: "Mở AI CV Reviewer", href: "/ai-studio?tab=cv" },
        { label: "Khám phá 20 việc làm", href: "/jobs" },
      ],
      engine: "COPILOT-LOCAL",
    };
  }

  // 2. Salary Negotiation trigger
  if (/(deal luong|thuong luong luong|hr ao|tap deal)/.test(norm)) {
    return {
      text: "Tuyệt vời! Mình đã chuyển sang chế độ **Tập Deal Lương với HR ảo**. Hãy chọn 1 doanh nghiệp ở thanh phía trên (Shopee, FPT Software, VinFast, VietCloud) rồi trả lời câu hỏi của HR nhé!",
      jobs: [],
      switchMode: "negotiate",
      actions: [],
      engine: "COPILOT-LOCAL",
    };
  }

  // 3. Safety / Risk / Privacy / Pricing FAQ
  if (/(lua dao|an toan|xac minh|rui ro|bao mat|quyen rieng tu)/.test(norm)) {
    return {
      text: "Trên **Tìm Việc Nhanh**, mọi tin tuyển dụng đều có **Lá chắn An toàn & Độ minh bạch**:\n• Huy hiệu **An toàn · Đã xác minh** dành cho doanh nghiệp đã đối chiếu pháp nhân & công khai khung lương rõ ràng.\n• Tin chưa xác minh sẽ gắn cảnh báo **Cần kiểm chứng thêm** kèm nút báo cáo tin bất thường.\n• CV của bạn chỉ được AI phân tích hoặc chia sẻ khi bạn chủ động đánh dấu đồng ý.",
      jobs: [],
      actions: [{ label: "Xem việc làm đã xác minh", href: "/jobs" }],
      engine: "COPILOT-LOCAL",
    };
  }

  if (/(goi pro|bang gia|phi|mien phi|b2b|nang cap)/.test(norm)) {
    return {
      text: "Hiện hệ thống có 3 gói rõ ràng:\n• **Free (0đ):** Tìm & ứng tuyển không giới hạn, tạo 2 CV, 5 lượt AI Reviewer/tháng.\n• **Pro Sinh viên (79.000đ/tháng theo năm):** 50 lượt phân tích CV-JD chuyên sâu, luyện phỏng vấn AI không giới hạn.\n• **B2B Doanh nghiệp:** Đăng tin tuyển gấp + 300 lượt Candidate Discovery/tháng.",
      jobs: [],
      actions: [{ label: "Xem chi tiết Bảng giá", href: "/pricing" }],
      engine: "COPILOT-LOCAL",
    };
  }

  // 4. Quick CV sentence critique / Career Mentor inside chat
  const looksLikeCvCheck =
    /(sua giup|cham cv|phan tich cv|diem yeu cv|cau cv|lam viec nhom|chiu ap luc|khuon mau)/.test(
      norm
    );
  if (looksLikeCvCheck && !/(tim viec|luong|fpt|shopee|vinfast)/.test(norm)) {
    const quotedMatch = clean.match(/[:“"](.{12,})/);
    const sampleToCheck = quotedMatch ? quotedMatch[1].replace(/[”"]$/, "") : clean;
    const quickReview = reviewCvComprehensive({ cvText: sampleToCheck });
    const sig = quickReview?.aiAssessment?.signals?.[0];

    if (sig) {
      return {
        text: `Mình vừa soi nhanh đoạn CV của bạn:\n• **Vấn đề:** ${sig.category}\n• **Lý do:** ${sig.explanation}\n• **Câu hỏi Mentor dành cho bạn:** ${sig.mentorQuestion}\n\nBạn có thể mở **AI Career Mentor** đầy đủ để sửa từng đoạn và theo dõi điểm CV tăng theo 6 tiêu chí nhé!`,
        jobs: [],
        actions: [{ label: "Mở AI Career Mentor", href: "/ai-studio?tab=cv" }],
        engine: "COPILOT-LOCAL",
      };
    }

    return {
      text: "Để CV sinh viên không bị đánh giá là khuôn mẫu, bạn nên tránh viết chung chung kiểu *\"làm việc nhóm tốt, chịu áp lực cao\"*. Thay vào đó, hãy gắn mỗi kỹ năng với **1 đồ án/dự án thật + vai trò cá nhân + kết quả đo được**.\n\nBạn có thể tải tệp PDF hoặc dán CV vào **AI CV Reviewer** để mình chấm điểm minh bạch theo 6 tiêu chí (tổng 100đ) ngay nhé!",
      jobs: [],
      actions: [{ label: "Phân tích CV ngay", href: "/ai-studio?tab=cv" }],
      engine: "COPILOT-LOCAL",
    };
  }

  // 5. Real Job Search & Multi-tier Salary Lookup
  const filters = extractFiltersFromText(clean);
  const isJobOrSalaryQuery =
    /(tim|viec|tuyen|luong|bac|hoc van|cong ty|vi tri|intern|fresher|junior|remote|moi nhat)/.test(
      norm
    ) ||
    Boolean(filters.location) ||
    Boolean(filters.education) ||
    Boolean(filters.minSalary) ||
    filters.matchedKeywords.length > 0;

  if (isJobOrSalaryQuery) {
    const matched = JOBS.filter((job) => {
      if (filters.location && job.location !== filters.location && job.workType !== filters.location) {
        return false;
      }
      if (filters.education) {
        const uRank = EDUCATION_RANK[filters.education.code] ?? 0;
        const jRank = EDUCATION_RANK[job.minEducation] ?? 0;
        const hasExact = job.salaryTiers?.some((t) => t.education === filters.education.code);
        if (filters.education.code === "NONE") {
          if (job.minEducation !== "NONE") return false;
        } else if (!hasExact && jRank > uRank) {
          return false;
        }
      }
      if (filters.minSalary && (job.salaryMin || 0) < filters.minSalary) {
        return false;
      }
      if (filters.primaryQuery && !matchesJobQuery(job, filters.primaryQuery)) {
        return false;
      }
      return true;
    })
      .sort((a, b) => b.matchScore - a.matchScore)
      .slice(0, 3);

    const params = new URLSearchParams();
    if (filters.primaryQuery) params.set("q", filters.primaryQuery);
    if (filters.location && LOCATION_OPTIONS.includes(filters.location)) {
      params.set("loc", filters.location);
    }
    const filterUrl = `/jobs${params.toString() ? `?${params.toString()}` : ""}`;

    if (matched.length > 0) {
      const top = matched[0];
      const asksSalary = /(luong|bac|dai ngo|bao nhieu|khung luong)/.test(norm);
      const tierLine =
        asksSalary && top.salaryTiers?.length
          ? `\n\nKhung lương công khai tại **${top.company} (${top.title})**:\n${top.salaryTiers
              .map((t) => `• **${t.levelLabel}** (${t.educationLabel}): **${t.salaryText}**`)
              .join("\n")}`
          : "";

      return {
        text: `Mình tìm thấy **${matched.length} vị trí phù hợp nhất** trên hệ thống${
          filters.location ? ` tại **${filters.location}**` : ""
        }${filters.education ? ` cho trình độ **${filters.education.label}**` : ""}${
          filters.minSalary ? ` (lương đến từ **${filters.minSalary} triệu+**)` : ""
        }:${tierLine}`,
        jobs: matched.map((j) => ({
          id: j.id,
          title: j.title,
          company: j.company,
          location: j.location,
          salary: j.salary,
          minEducationLabel: j.minEducationLabel,
          tierCount: j.salaryTiers?.length || 0,
          verified: j.verified,
          matchScore: j.matchScore,
          href: `/jobs?q=${encodeURIComponent(j.title)}`,
        })),
        actions: [{ label: "Áp dụng bộ lọc lên trang Việc làm", href: filterUrl }],
        engine: "COPILOT-LOCAL",
      };
    }

    return {
      text: "Hiện tại chưa có tin nào khớp đồng thời tất cả tiêu chí bạn vừa nêu. Bạn thử nới rộng địa điểm hoặc mức lương, hoặc mở trang **Tìm việc nhanh** để xem toàn bộ 20 tin tuyển dụng kèm bảng khung lương nhiều bậc nhé!",
      jobs: [],
      actions: [{ label: "Xem toàn bộ việc làm", href: "/jobs" }],
      engine: "COPILOT-LOCAL",
    };
  }

  // 6. Helpful conversational fallback (NEVER robotic!)
  const pageHint = pathname.startsWith("/jobs")
    ? "Bạn đang ở trang Tìm việc — hãy hỏi mình lọc việc theo ngành, thành phố hoặc tra khung lương từng doanh nghiệp nhé!"
    : "Bạn có thể hỏi mình tìm việc (VD: *\"Tìm việc lập trình ở HCM\"*), tra khung lương theo học vấn (VD: *\"Lương FPT Software bậc Đại học\"*), hoặc chuyển sang chế độ **Tập Deal Lương** ngay phía trên!";

  return {
    text: `Mình đã ghi nhận câu hỏi của bạn! ${pageHint}`,
    jobs: [],
    actions: [
      { label: "Tìm việc nhanh", href: "/jobs" },
      { label: "Mở AI CV Reviewer", href: "/ai-studio?tab=cv" },
    ],
    engine: "COPILOT-LOCAL",
  };
}
