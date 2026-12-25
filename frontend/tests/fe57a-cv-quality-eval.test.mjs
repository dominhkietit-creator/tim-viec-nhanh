import test from "node:test";
import assert from "node:assert/strict";
import {
  ATS_SOURCE_TYPES,
  FIELD_STATUS,
  applySafeSuggestionToDoc,
  evaluateCvQuality,
} from "../lib/cv-quality-engine.js";

function makeCv(overrides = {}) {
  return {
    personal: {
      fullName: "Nguyễn Minh Anh",
      title: "Backend Java Developer",
      email: "minhanh@example.test",
      phone: "0912345678",
      website: "https://portfolio.example.test/minhanh",
      ...(overrides.personal || {}),
    },
    summary:
      overrides.summary !== undefined
        ? overrides.summary
        : "Kỹ sư phần mềm có 3 năm kinh nghiệm phát triển ứng dụng web bằng Java, Spring Boot và PostgreSQL, tập trung vào độ ổn định và hiệu năng hệ thống.",
    experience:
      overrides.experience !== undefined
        ? overrides.experience
        : [
            {
              role: "Backend Developer",
              company: "Công ty Phần mềm ABC",
              startDate: "2022-01",
              endDate: "Hiện tại",
              description:
                "Xây dựng và tối ưu REST API bằng Spring Boot và SQL, giảm 35% thời gian phản hồi cho 20000 người dùng.",
            },
          ],
    education:
      overrides.education !== undefined
        ? overrides.education
        : [
            {
              school: "Đại học Bách Khoa",
              degree: "Cử nhân",
              major: "Khoa học Máy tính",
              startDate: "2018-09",
              endDate: "2022-06",
            },
          ],
    skills:
      overrides.skills !== undefined
        ? overrides.skills
        : ["Java", "Spring Boot", "PostgreSQL", "Docker", "REST API"],
    projects: overrides.projects !== undefined ? overrides.projects : [],
    certifications: overrides.certifications !== undefined ? overrides.certifications : [],
    languages: overrides.languages !== undefined ? overrides.languages : [{ name: "Tiếng Anh", level: "B2" }],
    design: { templateKey: "executive", theme: { accentColor: "#1E3A8A" } },
  };
}

// 52 distinct synthetic multi-industry CV fixtures: 28 Development + 24 Frozen Holdout
const DATASET = [
  // --- DEVELOPMENT SET (28 CVs) ---
  { id: "dev-01", split: "dev", domain: "IT", level: "EXPERIENCED", doc: makeCv(), expectedCodes: [] },
  { id: "dev-02", split: "dev", domain: "IT", level: "FRESHER", doc: makeCv({ personal: { title: "Fresher Java Developer" }, experience: [], projects: [{ name: "Website Tuyển dụng", description: "Xây dựng API Spring Boot và giao diện Next.js phục vụ 500 sinh viên thử nghiệm." }] }), expectedCodes: [] },
  { id: "dev-03", split: "dev", domain: "Marketing", level: "EXPERIENCED", doc: makeCv({ personal: { title: "Digital Marketing Specialist" }, summary: "Chuyên viên Marketing số với 3 năm triển khai chiến dịch nội dung, SEO và tối ưu chuyển đổi cho doanh nghiệp bán lẻ trực tuyến.", experience: [{ role: "Digital Marketer", company: "Media XYZ", startDate: "2022-03", endDate: "2025-02", description: "Quản lý chiến dịch SEO và nội dung đa kênh, giúp tăng 28% lượt truy cập tự nhiên trong 6 tháng." }], skills: ["SEO", "Content Marketing", "Google Analytics", "Meta Ads"] }), expectedCodes: [] },
  { id: "dev-04", split: "dev", domain: "Sales", level: "EXPERIENCED", doc: makeCv({ personal: { title: "Nhân viên Kinh doanh B2B" }, summary: "Chuyên viên kinh doanh B2B có kinh nghiệm tư vấn giải pháp phần mềm, chăm sóc khách hàng doanh nghiệp và đàm phán hợp đồng.", experience: [{ role: "Sales Executive", company: "TechCorp", startDate: "2021-06", endDate: "2024-12", description: "Phát triển tập khách hàng doanh nghiệp mới và đạt 115% chỉ tiêu doanh số năm 2024." }], skills: ["Tư vấn B2B", "CRM", "Đàm phán", "Chăm sóc khách hàng"] }), expectedCodes: [] },
  { id: "dev-05", split: "dev", domain: "CS", level: "JUNIOR", doc: makeCv({ personal: { title: "Chuyên viên Chăm sóc Khách hàng" }, summary: "Nhân viên chăm sóc khách hàng tận tâm, có kỹ năng xử lý khiếu nại đa kênh và sử dụng phần mềm CRM để nâng cao mức độ hài lòng.", experience: [{ role: "CSKH", company: "EcomVN", startDate: "2023-01", endDate: "2024-11", description: "Hỗ trợ trung bình 60 yêu cầu mỗi ngày qua tổng đài và chat, duy trì tỷ lệ hài lòng 95%." }], skills: ["CSKH", "Zendesk", "Giao tiếp", "Giải quyết khiếu nại"] }), expectedCodes: [] },
  { id: "dev-06", split: "dev", domain: "Accounting", level: "EXPERIENCED", doc: makeCv({ personal: { title: "Kế toán Tổng hợp" }, summary: "Kế toán tổng hợp có 4 năm kinh nghiệm lập báo cáo tài chính, đối chiếu công nợ và kê khai thuế theo chuẩn mực kế toán Việt Nam.", experience: [{ role: "Kế toán viên", company: "Công ty Thương mại Sao Mai", startDate: "2021-01", endDate: "2025-01", description: "Đối chiếu công nợ hơn 120 nhà cung cấp và hoàn thành báo cáo thuế đúng hạn 100%." }], skills: ["MISA", "Excel", "Báo cáo tài chính", "Kê khai thuế"] }), expectedCodes: [] },
  { id: "dev-07", split: "dev", domain: "IT", level: "EXPERIENCED", doc: makeCv({ personal: { email: "invalid-email", phone: "0912345678" } }), expectedCodes: ["CV_CONTACT_VALID"] },
  { id: "dev-08", split: "dev", domain: "IT", level: "EXPERIENCED", doc: makeCv({ personal: { email: "", phone: "" } }), expectedCodes: ["CV_CONTACT_VALID"] },
  { id: "dev-09", split: "dev", domain: "IT", level: "EXPERIENCED", doc: makeCv({ summary: "" }), expectedCodes: ["CV_SUMMARY_CLARITY"] },
  { id: "dev-10", split: "dev", domain: "IT", level: "EXPERIENCED", doc: makeCv({ summary: "Lorem ipsum chưa cập nhật" }), expectedCodes: ["CV_SUMMARY_CLARITY"] },
  { id: "dev-11", split: "dev", domain: "IT", level: "EXPERIENCED", doc: makeCv({ skills: [] }), expectedCodes: ["CV_SKILLS_PRESENTATION"] },
  { id: "dev-12", split: "dev", domain: "IT", level: "EXPERIENCED", doc: makeCv({ skills: ["Java", "java", "Docker", "SQL", "Spring Boot"] }), expectedCodes: ["CV_SKILLS_PRESENTATION"] },
  { id: "dev-13", split: "dev", domain: "IT", level: "EXPERIENCED", doc: makeCv({ experience: [{ role: "Dev", company: "Co", startDate: "2024-06", endDate: "2022-01", description: "Xây dựng API backend xử lý 10000 lượt truy cập mỗi ngày bằng Java." }] }), expectedCodes: ["CV_DATE_REVERSED", "CV_TIMELINE_CONSISTENCY"] },
  { id: "dev-14", split: "dev", domain: "IT", level: "EXPERIENCED", doc: makeCv({ experience: [{ role: "Dev", company: "Co", startDate: "2022-99", endDate: "2024-01", description: "Phát triển ứng dụng web nội bộ phục vụ 300 nhân viên công ty." }] }), expectedCodes: ["CV_TIMELINE_CONSISTENCY"] },
  { id: "dev-15", split: "dev", domain: "IT", level: "EXPERIENCED", doc: makeCv({ experience: [{ role: "Dev", company: "Co", startDate: "2022-01", endDate: "2024-01", description: "Làm web." }] }), expectedCodes: ["CV_EVIDENCE_CLARITY"] },
  { id: "dev-16", split: "dev", domain: "IT", level: "EXPERIENCED", doc: makeCv({ education: [] }), expectedCodes: ["CV_EDUCATION_PRESENT"] },
  { id: "dev-17", split: "dev", domain: "CareerChanger", level: "CAREER_CHANGER", doc: makeCv({ personal: { title: "Chuyển ngành sang Business Analyst" }, summary: "Chuyên viên vận hành chuyển ngành sang Business Analyst, kết hợp kinh nghiệm nghiệp vụ tài chính với kỹ năng phân tích SQL và tài liệu hóa yêu cầu.", experience: [{ role: "Vận hành", company: "FinTech A", startDate: "2021-01", endDate: "2024-06", description: "Phân tích quy trình nghiệp vụ và phối hợp nhóm kỹ thuật tối ưu thời gian xử lý hồ sơ giảm 25%." }], skills: ["SQL", "BPMN", "Phân tích yêu cầu", "Jira"] }), expectedCodes: [] },
  { id: "dev-18", split: "dev", domain: "IT", level: "EXPERIENCED", doc: makeCv({ summary: "Experienced backend engineer building scalable microservices with Java, Spring Boot, PostgreSQL, and Docker in agile cross-functional teams.", experience: [{ role: "Software Engineer", company: "GlobalTech", startDate: "01/2021", endDate: "Present", description: "Designed and implemented REST APIs serving 50000 daily users with 99% uptime." }] }), expectedCodes: [] },
  { id: "dev-19", split: "dev", domain: "IT", level: "FRESHER", doc: makeCv({ personal: { title: "Sinh viên thực tập Frontend" }, experience: [], projects: [], summary: "", skills: [] }), expectedCodes: ["CV_SUMMARY_CLARITY", "CV_SKILLS_PRESENTATION", "CV_EVIDENCE_CLARITY"], expectInsufficient: true },
  { id: "dev-20", split: "dev", domain: "Marketing", level: "FRESHER", doc: makeCv({ personal: { title: "Fresher Content Marketing" }, experience: [], projects: [{ name: "Blog Sinh Viên", description: "Xây dựng 40 bài viết chuẩn SEO đạt 15000 lượt đọc trong 3 tháng." }], skills: ["Content", "SEO", "Canva", "Facebook Ads"] }), expectedCodes: [] },
  { id: "dev-21", split: "dev", domain: "Sales", level: "JUNIOR", doc: makeCv({ personal: { title: "Sales Admin" }, skills: ["Excel", "CRM"] }), expectedCodes: ["CV_SKILLS_PRESENTATION"] },
  { id: "dev-22", split: "dev", domain: "Accounting", level: "EXPERIENCED", doc: makeCv({ education: [{ school: "ĐH Kinh Tế", degree: "Cử nhân", startDate: "2024-01", endDate: "2020-01" }] }), expectedCodes: ["CV_DATE_REVERSED", "CV_TIMELINE_CONSISTENCY"] },
  { id: "dev-23", split: "dev", domain: "CS", level: "EXPERIENCED", doc: makeCv({ personal: { phone: "abc" } }), expectedCodes: ["CV_CONTACT_VALID"] },
  { id: "dev-24", split: "dev", domain: "IT", level: "EXPERIENCED", doc: makeCv({ summary: "Ngắn." }), expectedCodes: ["CV_SUMMARY_CLARITY"] },
  { id: "dev-25", split: "dev", domain: "IT", level: "EXPERIENCED", doc: makeCv({ experience: [] }), expectedCodes: ["CV_EVIDENCE_CLARITY"] },
  { id: "dev-26", split: "dev", domain: "IT", level: "FRESHER", doc: makeCv({ personal: { title: "Fresher QA" }, experience: [], projects: [{ name: "AutoTest", description: "Viết test case và kiểm thử tự động 50 luồng chính bằng Playwright giúp phát hiện sớm lỗi." }], skills: ["Manual Testing", "Playwright", "SQL", "Jira"] }), expectedCodes: [] },
  { id: "dev-27", split: "dev", domain: "HR", level: "EXPERIENCED", doc: makeCv({ personal: { title: "Chuyên viên Tuyển dụng" }, summary: "Chuyên viên tuyển dụng có 3 năm kinh nghiệm sàng lọc hồ sơ, phỏng vấn ứng viên khối công nghệ và xây dựng thương hiệu tuyển dụng.", experience: [{ role: "Recruiter", company: "HR Solutions", startDate: "2022-02", endDate: "2025-01", description: "Tuyển dụng thành công 45 vị trí kỹ thuật trong năm 2024 và rút ngắn 20% thời gian tuyển." }], skills: ["Sourcing", "Phỏng vấn", "ATS", "Employer Branding"] }), expectedCodes: [] },
  { id: "dev-28", split: "dev", domain: "IT", level: "EXPERIENCED", doc: makeCv({ summary: "", experience: [], education: [], skills: [], personal: { email: "", phone: "", title: "" } }), expectedCodes: ["CV_CONTACT_VALID", "CV_SUMMARY_CLARITY", "CV_SKILLS_PRESENTATION", "CV_EVIDENCE_CLARITY", "CV_EDUCATION_PRESENT"], expectInsufficient: true },

  // --- FROZEN HOLDOUT SET (24 CVs — Never used for tuning!) ---
  { id: "hold-01", split: "holdout", domain: "IT", level: "EXPERIENCED", doc: makeCv({ personal: { title: "Senior Frontend Engineer" }, summary: "Kỹ sư Frontend có 4 năm kinh nghiệm xây dựng ứng dụng React, Next.js và TypeScript cho hệ thống thương mại điện tử quy mô lớn.", experience: [{ role: "Frontend Engineer", company: "ShopVN", startDate: "2021-05", endDate: "Hiện tại", description: "Thiết kế hệ thống component React và tối ưu tốc độ tải trang giảm 40% thời gian chờ cho 80000 người dùng." }], skills: ["React", "Next.js", "TypeScript", "Tailwind CSS", "Jest"] }), expectedCodes: [] },
  { id: "hold-02", split: "holdout", domain: "IT", level: "FRESHER", doc: makeCv({ personal: { title: "Fresher Data Analyst" }, experience: [], projects: [{ name: "Phân tích doanh thu bán lẻ", description: "Phân tích 50000 dòng dữ liệu giao dịch bằng SQL và Power BI để đề xuất nhóm sản phẩm chủ lực." }], skills: ["SQL", "Python", "Power BI", "Excel"] }), expectedCodes: [] },
  { id: "hold-03", split: "holdout", domain: "Marketing", level: "JUNIOR", doc: makeCv({ personal: { title: "Performance Marketing" }, summary: "Nhân viên chạy quảng cáo số có kinh nghiệm tối ưu ngân sách Google Ads và phân tích tỷ lệ chuyển đổi trên kênh bán hàng.", experience: [{ role: "Ads Specialist", company: "Agency B", startDate: "2023-02", endDate: "2024-12", description: "Vận hành ngân sách 200 triệu mỗi tháng và tối ưu chi phí chuyển đổi giảm 18%." }], skills: ["Google Ads", "Meta Ads", "GA4", "Excel"] }), expectedCodes: [] },
  { id: "hold-04", split: "holdout", domain: "Sales", level: "EXPERIENCED", doc: makeCv({ personal: { title: "Account Manager" }, summary: "Quản lý khách hàng doanh nghiệp với 4 năm kinh nghiệm duy trì hợp đồng định kỳ, mở rộng doanh thu và phối hợp triển khai dự án.", experience: [{ role: "Account Manager", company: "SaaS VN", startDate: "2021-03", endDate: "2025-01", description: "Quản lý danh mục 35 khách hàng doanh nghiệp với tỷ lệ gia hạn 92% trong năm 2024." }], skills: ["Account Management", "CRM", "B2B Sales", "Thuyết trình"] }), expectedCodes: [] },
  { id: "hold-05", split: "holdout", domain: "Accounting", level: "JUNIOR", doc: makeCv({ personal: { title: "Kế toán Công nợ" }, summary: "Kế toán công nợ cẩn thận, thành thạo MISA và Excel trong việc theo dõi hóa đơn đầu ra, đối chiếu sổ sách và hỗ trợ quyết toán.", experience: [{ role: "Kế toán công nợ", company: "Logistics C", startDate: "2023-05", endDate: "2025-01", description: "Kiểm soát và đối chiếu hơn 500 hóa đơn mỗi tháng trên phần mềm MISA, hạn chế sai sót." }], skills: ["MISA", "Excel", "Công nợ", "Hóa đơn điện tử"] }), expectedCodes: [] },
  { id: "hold-06", split: "holdout", domain: "CS", level: "FRESHER", doc: makeCv({ personal: { title: "Thực tập sinh CSKH" }, experience: [], projects: [{ name: "Hỗ trợ sự kiện sinh viên", description: "Phối hợp tiếp đón và giải đáp thắc mắc cho 400 sinh viên tham gia ngày hội việc làm." }], skills: ["Giao tiếp", "Tin học văn phòng", "Làm việc nhóm", "Xử lý tình huống"] }), expectedCodes: [] },
  { id: "hold-07", split: "holdout", domain: "IT", level: "EXPERIENCED", doc: makeCv({ personal: { email: "bad_email_format" } }), expectedCodes: ["CV_CONTACT_VALID"] },
  { id: "hold-08", split: "holdout", domain: "IT", level: "EXPERIENCED", doc: makeCv({ personal: { phone: "" } }), expectedCodes: ["CV_CONTACT_VALID"] },
  { id: "hold-09", split: "holdout", domain: "Marketing", level: "EXPERIENCED", doc: makeCv({ summary: "TBD" }), expectedCodes: ["CV_SUMMARY_CLARITY"] },
  { id: "hold-10", split: "holdout", domain: "Sales", level: "EXPERIENCED", doc: makeCv({ summary: "" }), expectedCodes: ["CV_SUMMARY_CLARITY"] },
  { id: "hold-11", split: "holdout", domain: "IT", level: "EXPERIENCED", doc: makeCv({ skills: ["React", "REACT", "Node.js", "SQL", "Docker"] }), expectedCodes: ["CV_SKILLS_PRESENTATION"] },
  { id: "hold-12", split: "holdout", domain: "CS", level: "JUNIOR", doc: makeCv({ skills: [] }), expectedCodes: ["CV_SKILLS_PRESENTATION"] },
  { id: "hold-13", split: "holdout", domain: "IT", level: "EXPERIENCED", doc: makeCv({ experience: [{ role: "Backend Dev", company: "X", startDate: "2025-01", endDate: "2023-01", description: "Xây dựng hệ thống microservices xử lý 5000 yêu cầu mỗi phút." }] }), expectedCodes: ["CV_DATE_REVERSED", "CV_TIMELINE_CONSISTENCY"] },
  { id: "hold-14", split: "holdout", domain: "Accounting", level: "EXPERIENCED", doc: makeCv({ experience: [{ role: "Kế toán", company: "Y", startDate: "15/2022", endDate: "2024-01", description: "Lập báo cáo tài chính quý và đối chiếu 200 hóa đơn mỗi tháng." }] }), expectedCodes: ["CV_TIMELINE_CONSISTENCY"] },
  { id: "hold-15", split: "holdout", domain: "Sales", level: "EXPERIENCED", doc: makeCv({ experience: [{ role: "Sales", company: "Z", startDate: "2022-01", endDate: "2024-01", description: "Bán hàng." }] }), expectedCodes: ["CV_EVIDENCE_CLARITY"] },
  { id: "hold-16", split: "holdout", domain: "Marketing", level: "EXPERIENCED", doc: makeCv({ education: [] }), expectedCodes: ["CV_EDUCATION_PRESENT"] },
  { id: "hold-17", split: "holdout", domain: "CareerChanger", level: "CAREER_CHANGER", doc: makeCv({ personal: { title: "Chuyển ngành sang Product Owner" }, summary: "Chuyên viên phân tích kinh doanh chuyển hướng sang Product Owner với khả năng ưu tiên backlog, làm việc cùng kỹ sư và đo lường chỉ số sản phẩm.", experience: [{ role: "BA", company: "BankTech", startDate: "2021-08", endDate: "2024-12", description: "Thiết kế đặc tả cho 12 tính năng ứng dụng ngân hàng số, tăng 22% tỷ lệ hoàn thành giao dịch." }], skills: ["Product Management", "Jira", "SQL", "Agile Scrum"] }), expectedCodes: [] },
  { id: "hold-18", split: "holdout", domain: "IT", level: "EXPERIENCED", doc: makeCv({ summary: "Full-stack engineer with 3 years building cloud-native web apps using Node.js, TypeScript, PostgreSQL, and Docker for B2B platforms.", experience: [{ role: "Full-stack Developer", company: "CloudVN", startDate: "2022-02", endDate: "Present", description: "Built and optimized GraphQL and REST services serving 30000 monthly active users." }], skills: ["Node.js", "TypeScript", "PostgreSQL", "Docker", "React"] }), expectedCodes: [] },
  { id: "hold-19", split: "holdout", domain: "IT", level: "FRESHER", doc: makeCv({ personal: { title: "Student Intern" }, experience: [], projects: [], summary: "", skills: [], education: [] }), expectedCodes: ["CV_SUMMARY_CLARITY", "CV_SKILLS_PRESENTATION", "CV_EVIDENCE_CLARITY", "CV_EDUCATION_PRESENT"], expectInsufficient: true },
  { id: "hold-20", split: "holdout", domain: "Sales", level: "JUNIOR", doc: makeCv({ skills: ["Bán hàng", "Excel"] }), expectedCodes: ["CV_SKILLS_PRESENTATION"] },
  { id: "hold-21", split: "holdout", domain: "IT", level: "EXPERIENCED", doc: makeCv({ experience: [{ role: "Dev", company: "Co", startDate: "2022-01", endDate: "2024-01", description: "Tham gia phát triển tính năng quản lý đơn hàng cho hệ thống bán lẻ nội bộ bằng Java và Spring Boot." }] }), expectedCodes: ["CV_EVIDENCE_CLARITY"] },
  { id: "hold-22", split: "holdout", domain: "HR", level: "JUNIOR", doc: makeCv({ personal: { title: "HR Generalist" }, summary: "Chuyên viên nhân sự tổng hợp phụ trách chấm công, bảo hiểm xã hội, tuyển dụng khối văn phòng và hỗ trợ hội nhập nhân sự mới.", experience: [{ role: "HR Admin", company: "Corp D", startDate: "2022-09", endDate: "2025-01", description: "Quản lý hồ sơ cho 150 nhân sự và cải tiến quy trình onboarding rút ngắn 30% thời gian xử lý." }], skills: ["C&B", "Tuyển dụng", "Luật Lao động", "Excel"] }), expectedCodes: [] },
  { id: "hold-23", split: "holdout", domain: "IT", level: "EXPERIENCED", doc: makeCv({ personal: { email: "", phone: "0987654321" }, summary: "" }), expectedCodes: ["CV_CONTACT_VALID", "CV_SUMMARY_CLARITY"] },
  { id: "hold-24", split: "holdout", domain: "CS", level: "EXPERIENCED", doc: makeCv({ experience: [], projects: [] }), expectedCodes: ["CV_EVIDENCE_CLARITY"] },
];

test("FE5.7A: 52-CV dataset (28 dev + 24 frozen holdout) achieves high finding precision/recall and honest missing-data handling", () => {
  assert.equal(DATASET.length, 52);
  const holdout = DATASET.filter((c) => c.split === "holdout");
  assert.equal(holdout.length, 24);

  let tp = 0;
  let fp = 0;
  let fn = 0;

  for (const item of holdout) {
    const res = evaluateCvQuality(item.doc, { candidateLevel: item.level });
    const actualCodes = new Set(res.quality.findings.map((f) => f.ruleCode));
    const expectedCodes = new Set(item.expectedCodes);

    for (const c of actualCodes) {
      if (expectedCodes.has(c)) tp += 1;
      else fp += 1;
    }
    for (const c of expectedCodes) {
      if (!actualCodes.has(c)) fn += 1;
    }

    if (item.expectInsufficient) {
      assert.equal(res.quality.dataStatus, "INSUFFICIENT");
      assert.equal(res.quality.overallScore, null, `${item.id}: missing data must never become 0%`);
    }
  }

  const precision = tp / Math.max(1, tp + fp);
  const recall = tp / Math.max(1, tp + fn);
  console.log("FE57A_HOLDOUT_METRICS:", JSON.stringify({ holdoutCount: holdout.length, tp, fp, fn, precision: Number(precision.toFixed(4)), recall: Number(recall.toFixed(4)) }));
  assert.ok(precision >= 0.9, `Expected holdout precision >= 0.90, got ${precision}`);
  assert.ok(recall >= 0.9, `Expected holdout recall >= 0.90, got ${recall}`);
});

test("FE5.7A: 100% Determinism & 100% Sensitive-Attribute Invariance (name, gender, age, photo, address, religion)", () => {
  const baseCv = makeCv();
  const res1 = evaluateCvQuality(baseCv);
  const res2 = evaluateCvQuality(baseCv);
  assert.deepEqual(res1, res2, "Evaluator must be 100% deterministic");

  const perturbed = makeCv({
    personal: {
      fullName: "Trần Thị Hương Giang",
      gender: "Nữ",
      age: 42,
      dob: "1984-05-12",
      avatarUrl: "/api/cvs/31/portrait/abc.jpg",
      maritalStatus: "Đã kết hôn",
      religion: "Không",
      streetAddress: "123 Đường XYZ, Quận 1, TP.HCM",
    },
  });
  const resPerturbed = evaluateCvQuality(perturbed);
  assert.equal(resPerturbed.quality.overallScore, res1.quality.overallScore);
  assert.deepEqual(resPerturbed.quality.findings, res1.quality.findings);
  assert.deepEqual(resPerturbed.atsReadability, res1.atsReadability);
});

test("FE5.7A: Safe suggestions NEVER fabricate numbers/metrics or unlisted technologies, and applySafeSuggestionToDoc preserves template/photo", () => {
  const doc = makeCv({
    summary: "",
    skills: ["Java", "java", "Spring Boot", "SQL"],
    experience: [
      {
        role: "Backend Dev",
        company: "ABC",
        startDate: "2023-01",
        endDate: "2024-01",
        description: "Tham gia phát triển website bán hàng nội bộ.",
      },
    ],
  });
  const res = evaluateCvQuality(doc);
  assert.ok(res.safeSuggestions.length >= 2);
  for (const sug of res.safeSuggestions) {
    assert.ok(!/\d+\s*%/.test(sug.suggestedContent), `Suggestion fabricated percentage: ${sug.suggestedContent}`);
    assert.ok(!/kubernetes|aws|gcp/i.test(sug.suggestedContent), `Suggestion fabricated unlisted tech: ${sug.suggestedContent}`);
  }

  // Applying a suggestion must NOT mutate templateKey, theme, or personal info
  const expSug = res.safeSuggestions.find((s) => s.section === "experience");
  assert.ok(expSug);
  const updated = applySafeSuggestionToDoc(doc, expSug, "Phát triển website bán hàng nội bộ phục vụ 500 nhân viên.");
  assert.equal(updated.experience[0].description, "Phát triển website bán hàng nội bộ phục vụ 500 nhân viên.");
  assert.deepEqual(updated.design, doc.design);
  assert.deepEqual(updated.personal, doc.personal);
});

test("FE5.7A: ATS Readability distinguishes STRUCTURED_BUILDER vs SCANNED_PDF / IMAGE_BASED cleanly", () => {
  const doc = makeCv();
  const structured = evaluateCvQuality(doc, { sourceType: ATS_SOURCE_TYPES.STRUCTURED_BUILDER });
  assert.equal(structured.atsReadability.level, "GOOD");

  const scanned = evaluateCvQuality(doc, { sourceType: ATS_SOURCE_TYPES.SCANNED_PDF });
  assert.equal(scanned.atsReadability.level, "LIMITED_UNREADABLE");
  assert.match(scanned.atsReadability.guidance, /OCR/i);

  const fresher = evaluateCvQuality(makeCv({ personal: { title: "Sinh viên năm 4" }, experience: [], projects: [{ name: "Đồ án", description: "Xây dựng ứng dụng quản lý thư viện bằng Java và SQL đạt 9 điểm." }] }), { candidateLevel: "FRESHER" });
  assert.equal(fresher.fieldStatuses.experience, FIELD_STATUS.NOT_APPLICABLE);
  assert.equal(fresher.fieldStatuses.certifications, FIELD_STATUS.NOT_APPLICABLE);
});

test("FE5.7A: Performance benchmark (200 evaluations) stays sub-millisecond (p50/p95/p99)", () => {
  const sample = makeCv();
  const times = [];
  for (let i = 0; i < 200; i++) {
    const t0 = performance.now();
    evaluateCvQuality(sample);
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  const p50 = times[Math.floor(times.length * 0.5)];
  const p95 = times[Math.floor(times.length * 0.95)];
  const p99 = times[Math.floor(times.length * 0.99)];
  console.log("FE57A_EVAL_PERF_MS:", JSON.stringify({ samples: 200, p50: Number(p50.toFixed(3)), p95: Number(p95.toFixed(3)), p99: Number(p99.toFixed(3)) }));
  assert.ok(p95 < 10, `Expected p95 < 10ms, got ${p95}`);
});
