import test from "node:test";
import assert from "node:assert/strict";
import { detectUnreplacedPlaceholders, evaluateCvQuality } from "../lib/cv-quality-engine.js";

test("FE5.7B: detectUnreplacedPlaceholders flags suggestion placeholders before PDF export/apply without mutating draft", () => {
  const draft = {
    summary: "Ứng viên [vị trí bạn đang ứng tuyển] tập trung đóng góp cho [mục tiêu đóng góp của bạn].",
    experience: [
      {
        role: "Backend Dev",
        description: "Phát triển API. Trực tiếp phụ trách [phần việc cụ thể của bạn] và đạt kết quả [điền số liệu hoặc đầu ra thực tế nếu có].",
      },
    ],
    projects: [{ name: "Shop", bullets: ["Xây dựng giao diện React phục vụ 500 sinh viên."] }],
  };

  const hits = detectUnreplacedPlaceholders(draft);
  assert.equal(hits.length, 2);
  assert.equal(hits[0].section, "summary");
  assert.equal(hits[1].section, "experience[0]");
  assert.ok(hits[1].placeholders.some((p) => p.includes("điền số liệu")));

  // Clean CV has 0 placeholder hits
  const clean = {
    summary: "Kỹ sư phần mềm có 3 năm kinh nghiệm Java và Spring Boot.",
    experience: [{ role: "Dev", bullets: ["Tối ưu truy vấn SQL giảm 30% độ trễ."] }],
    projects: [],
  };
  assert.deepEqual(detectUnreplacedPlaceholders(clean), []);
});

test("FE5.7B: evaluateCvQuality supports CV Builder V2 grouped skills and bullet arrays", () => {
  const builderV2Doc = {
    personal: {
      fullName: "Lê Hoàng Nam",
      title: "Giám đốc Vận hành",
      email: "nam@demo-cv.test",
      phone: "0909731558",
    },
    summary:
      "Nhà quản lý cấp cao với 8 năm kinh nghiệm điều hành tăng trưởng kinh doanh B2B và tối ưu hóa vận hành chuỗi cung ứng tại thị trường Việt Nam.",
    skills: [
      { id: "ex-sk-1", group: "Lãnh đạo & Chiến lược", items: "Quản trị P&L, Hoạch định OKR/KPI, Đàm phán hợp đồng lớn" },
      { category: "Vận hành", items: ["CRM Enterprise", "Quản trị rủi ro"] },
    ],
    experience: [
      {
        position: "Giám đốc Phát triển Kinh doanh",
        company: "Tập đoàn ABC",
        startDate: "05/2022",
        endDate: "Hiện tại",
        bullets: [
          "Điều hành doanh số khu vực tăng trưởng 148% sau 2 năm và duy trì tỷ lệ gia hạn hợp đồng đạt 91%.",
        ],
      },
    ],
    education: [{ school: "Đại học Kinh tế Quốc dân", degree: "MBA", startDate: "2019", endDate: "2021" }],
  };

  const res = evaluateCvQuality(builderV2Doc);
  assert.equal(res.quality.dataStatus, "SUFFICIENT");
  assert.equal(res.fieldStatuses.skills, "PRESENT");
  assert.equal(res.fieldStatuses.experience, "PRESENT");
  assert.ok(res.quality.overallScore >= 90);
  assert.equal(res.atsReadability.level, "GOOD");
});


test("FE5.7B.1: detectUnreplacedPlaceholders covers education, V2 grouped skills, nested bullets, and has 0 false positives on real CVs", () => {
  const complexDraft = {
    personal: { fullName: "Nguyễn Văn A", title: "[vị trí bạn đang ứng tuyển]" },
    summary: "Ứng viên Java Backend với mục tiêu [mục tiêu đóng góp của bạn].",
    skills: [
      { group: "Kỹ năng chính", items: "Java, [2–3 kỹ năng cốt lõi]" },
      { category: "Công cụ", items: ["Docker", "MySQL"] },
    ],
    experience: [
      {
        company: "Công ty Minh họa",
        bullets: ["Tối ưu truy vấn đạt [điền số liệu cụ thể]"],
      },
    ],
    projects: [{ name: "API Gateway", bullets: ["Xử lý [nêu kết quả thực tế]"] }],
    education: [{ school: "ĐH Bách Khoa", description: "Đồ án tốt nghiệp [placeholder môn học]" }],
  };

  const hits = detectUnreplacedPlaceholders(complexDraft);
  const sections = hits.map((h) => h.section);
  assert.ok(sections.includes("personal"));
  assert.ok(sections.includes("summary"));
  assert.ok(sections.includes("skills[0]"));
  assert.ok(sections.includes("experience[0]"));
  assert.ok(sections.includes("projects[0]"));
  assert.ok(sections.includes("education[0]"));
  assert.equal(hits.length, 6);

  // Zero false positives on valid CVs that use brackets for normal annotations (e.g., [Remote], [IELTS 7.0], [2024])
  const validBracketCv = {
    personal: { fullName: "Trần Minh Anh", title: "Frontend Engineer [React/Next.js]" },
    summary: "Kỹ sư giao diện [Full-time / Hybrid] với 4 năm kinh nghiệm xây dựng sản phẩm thương mại.",
    skills: [{ group: "Frontend", items: "React [v18], Next.js [App Router], TypeScript" }],
    experience: [{ role: "Senior FE", bullets: ["Giảm LCP từ 3.2s xuống 1.4s [Core Web Vitals]."] }],
    education: [{ school: "ĐH KHTN [TP.HCM]", degree: "Cử nhân CNTT [2020]" }],
  };
  assert.deepEqual(detectUnreplacedPlaceholders(validBracketCv), []);
});
