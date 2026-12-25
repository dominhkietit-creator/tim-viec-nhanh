import { randomBytes } from "node:crypto";
import { execFileSync } from "node:child_process";
import { appendFile, readFile } from "node:fs/promises";

if (!process.argv.includes("--apply") || !process.argv.includes("--project=tvn-demo")) {
  throw new Error("Refusing to seed the shared environment; require --apply --project=tvn-demo.");
}

const envFile = new URL("../.env.demo", import.meta.url);
const envText = await readFile(envFile, "utf8");
const env = Object.fromEntries(envText.split(/\r?\n/).filter((line) => /^[A-Z_]+=/.test(line)).map((line) => {
  const separator = line.indexOf("=");
  return [line.slice(0, separator), line.slice(separator + 1).trim().replace(/^(['"])(.*)\1$/, "$2")];
}));
const frontendPort = Number(env.DEMO_FRONTEND_PORT || 3050);
if (frontendPort !== 3050) {
  throw new Error("Demo fixture target must use its isolated frontend port 3050.");
}
for (const service of ["frontend", "mysql"]) {
  const containers = execFileSync("docker", [
    "ps", "-q",
    "--filter", "label=com.docker.compose.project=tvn-demo",
    "--filter", `label=com.docker.compose.service=${service}`,
  ], { encoding: "utf8" }).trim();
  if (!containers) {
    throw new Error(`Refusing to seed without a running tvn-demo ${service} container.`);
  }
}
const base = `http://127.0.0.1:${frontendPort}`;
const includeAi = process.argv.includes("--include-ai");
if (includeAi && env.AI_MODE !== "RULES") {
  throw new Error("AI fixture calls require AI_MODE=RULES in .env.demo to prevent paid provider requests.");
}
const domain = "tvn.example.test";
const marker = "Hồ sơ mẫu Tìm Việc Nhanh";
function createDemoVerificationPdf() {
  const content = "BT /F1 16 Tf 50 740 Td (DEMO ONLY - NOT LEGAL EVIDENCE) Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ];
  let document = "%PDF-1.4\n";
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(new TextEncoder().encode(document).length);
    document += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }
  const xrefOffset = new TextEncoder().encode(document).length;
  document += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  document += offsets.slice(1).map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`).join("");
  document += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return new TextEncoder().encode(document);
}
const demoVerificationPdf = createDemoVerificationPdf();

async function api(path, { token, method = "GET", body, key, allow = [] } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/json";
  if (token) headers.Authorization = `Bearer ${token}`;
  if (key) headers["Idempotency-Key"] = key;
  const response = await fetch(base + path, {
    headers, method, body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  });
  if (allow.includes(response.status)) return null;
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(`${method} ${path}: HTTP ${response.status}${error?.message ? ` · ${error.message}` : ""}`);
  }
  if (response.status === 204) return null;
  const result = await response.json();
  return Object.hasOwn(result, "data") ? result.data : result;
}

async function allPages(path, token) {
  const items = [];
  for (let page = 0; ; page++) {
    const result = await api(`${path}?size=50&page=${page}`, { token });
    items.push(...result.content);
    if (page + 1 >= result.totalPages || result.content.length === 0) return items;
  }
}

async function ensureVerificationDocument(token) {
  const assets = await api("/api/companies/me/assets", { token });
  if (assets.some((asset) => asset.fileName === "demo-not-legal-evidence.pdf")) return;

  const form = new FormData();
  form.append("file", new Blob([demoVerificationPdf], { type: "application/pdf" }), "demo-not-legal-evidence.pdf");
  const response = await fetch(`${base}/api/companies/me/assets?kind=VERIFICATION_DOCUMENT`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: form,
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(`POST /api/companies/me/assets: HTTP ${response.status}${error?.message ? ` · ${error.message}` : ""}`);
  }
}

const locations = ["TP. Hồ Chí Minh", "Hà Nội", "Đà Nẵng", "Cần Thơ", "Hải Phòng", "Bình Dương"];
const companies = [
  ["Công ty TNHH Công nghệ VietCloud", "Nền tảng quản lý vận tải"],
  ["Công ty CP Giáo dục Số EduNext", "Giáo dục trực tuyến"],
  ["Đông Dương Logistics Tech", "Logistics"],
  ["Công ty CP Phần mềm Sài Gòn Tech", "Phần mềm quản trị"],
  ["Hòa Bình Data Analytics", "Phân tích dữ liệu"],
  ["Tân Tiến E-Commerce", "Thương mại điện tử"],
  ["An Dương Cloud Systems", "Hạ tầng đám mây"],
  ["Hoàng Gia Product Lab", "Thiết kế sản phẩm"],
  ["Minh Khang Retail Data", "Phân tích bán lẻ"],
  ["Bình Minh FinTech JSC", "Dịch vụ công nghệ"],
  ["Phương Đông Mobile Tech", "Ứng dụng di động"],
  ["Nam Việt Software Studio", "Sản phẩm số"],
];
const tracks = [
  ["Backend Java", "phát triển API quản lý đơn hàng và tích hợp hệ thống", ["Java", "Spring Boot", "MySQL"]],
  ["Frontend React", "xây dựng màn hình quản trị và tối ưu trải nghiệm người dùng", ["ReactJS", "Next.js", "TypeScript"]],
  ["Phân tích dữ liệu", "làm sạch dữ liệu, viết báo cáo và theo dõi chỉ số vận hành", ["Python", "SQL", "Power BI"]],
  ["DevOps", "tự động hóa quy trình build, triển khai và giám sát dịch vụ", ["Docker", "Linux", "Git"]],
  ["Kiểm thử phần mềm", "thiết kế ca kiểm thử và kiểm tra luồng thanh toán", ["Postman", "SQL", "Git"]],
  ["Mobile Flutter", "phát triển giao diện và tích hợp API cho ứng dụng di động", ["Flutter", "Dart", "Git"]],
  ["Thiết kế UI/UX", "nghiên cứu người dùng, tạo nguyên mẫu và bàn giao thiết kế", ["Figma", "Giao tiếp"]],
  ["Backend Node.js", "phát triển dịch vụ quản trị tài khoản và báo cáo", ["Node.js", "TypeScript", "MySQL"]],
];
const extraSkills = ["TypeScript", "Python", "SQL", "Power BI", "Docker", "Linux", "Postman", "Flutter", "Dart", "Figma", "Node.js"];
const lastNames = ["Nguyễn", "Trần", "Lê", "Phạm", "Võ", "Đặng"];
const firstNames = ["An Bình", "Minh Anh", "Gia Hân", "Nhật Linh", "Thanh Vy"];
const sampleNumber = (index) => String(index + 1).padStart(2, "0");
const sessions = [];

async function signIn(email, password, user) {
  let session = await api("/api/auth/login", { method: "POST", body: { email, password }, allow: user ? [401] : [] });
  if (!session) {
    session = await api("/api/auth/register", { method: "POST", body: { email, password, ...user } });
  }
  sessions.push(session.refreshToken);
  return session.accessToken;
}

let samplePassword = env.DEMO_SEED_PASSWORD;
try {
  const admin = await signIn(env.ADMIN_EMAIL || "admin@tvn.vn", env.ADMIN_PASSWORD);
  if (!samplePassword) {
    samplePassword = randomBytes(18).toString("hex");
    await appendFile(envFile, `${envText.endsWith("\n") ? "" : "\n"}DEMO_SEED_PASSWORD=${samplePassword}\n`);
  }

  const skills = new Map((await api("/api/skills")).map((skill) => [skill.name.toLowerCase(), skill.id]));
  for (const name of extraSkills) {
    if (!skills.has(name.toLowerCase())) {
      const skill = await api("/api/admin/skills", { token: admin, method: "POST", body: { name, category: "TECHNICAL", aliases: [] } });
      skills.set(skill.name.toLowerCase(), skill.id);
    }
  }
  const skillIds = (names) => names.map((name) => {
    const id = skills.get(name.toLowerCase());
    if (!id) throw new Error(`Không tìm thấy kỹ năng ${name}`);
    return id;
  });

  const listings = [];
  for (const [index, [name, industry]] of companies.entries()) {
    const number = sampleNumber(index);
    const recruiter = await signIn(`recruiter${number}@${domain}`, samplePassword, { fullName: `Tuyển dụng ${name}`, role: "RECRUITER" });
    const website = `https://congty${number}.${domain}`;
    const location = locations[index % locations.length];
    let company = await api("/api/companies/me", { token: recruiter, allow: [404] });
    if (!company) company = await api("/api/companies", {
      token: recruiter, method: "POST",
      body: { name, taxCode: `99000000${number}`, website, industry, companySize: index % 2 ? "20–50 nhân sự" : "50–150 nhân sự", address: location, description: `${marker}. Doanh nghiệp hoạt động trong lĩnh vực ${industry.toLowerCase()}.` },
    });
    if (company.website !== website) throw new Error(`Tài khoản tuyển dụng ${number} đang gắn với doanh nghiệp khác`);
    await ensureVerificationDocument(recruiter);
    if (company.verificationStatus === "UNVERIFIED") {
      company = await api("/api/companies/me/verification", { token: recruiter, method: "POST" });
    }
    if (company.verificationStatus === "PENDING") {
      company = await api(`/api/admin/companies/${company.id}/verification`, { token: admin, method: "PATCH", body: { status: "VERIFIED" } });
    }

    const existing = await allPages("/api/recruiter/jobs", recruiter);
    const subscription = await api("/api/subscriptions/me", { token: recruiter });
    const activeJobLimit = Number(subscription.maxActiveJobs);
    if (!Number.isInteger(activeJobLimit) || activeJobLimit < 0) {
      throw new Error(`Không đọc được hạn mức tin đang hoạt động của tài khoản tuyển dụng ${number}`);
    }
    let activeJobCount = existing.filter((job) => ["PUBLISHED", "PENDING_REVIEW"].includes(job.status)).length;
    for (const [track, [role, work, names]] of tracks.entries()) {
      const position = (index + track) % 4;
      const level = ["INTERN", "FRESHER", "JUNIOR", "MIDDLE"][position];
      const label = ["Thực tập sinh", "Fresher", "Junior", "Middle"][position];
      const sourceUrl = `${website}/tuyen-dung/${track + 1}`;
      let job = existing.find((item) => item.sourceUrl === sourceUrl);
      if (!job) job = await api("/api/jobs", {
        token: recruiter, method: "POST",
        body: {
          title: `${label} ${role} · ${name}`,
          description: `${marker}. Gia nhập nhóm ${name} để ${work}. Tham gia lập kế hoạch hàng tuần và trình bày kết quả trong buổi đánh giá sản phẩm.`,
          requirements: `Kiến thức về ${names.join(", ")}. Có dự án học tập hoặc kinh nghiệm phù hợp với cấp bậc. Biết phối hợp với đồng đội và ghi lại các quyết định kỹ thuật.`,
          benefits: position === 0 ? "Mentor kỹ thuật, phụ cấp thực tập và lịch làm việc linh hoạt." : "Ngân sách học tập, ngày làm việc linh hoạt và đánh giá năng lực định kỳ.",
          level, workType: position === 0 ? "INTERNSHIP" : ["FULL_TIME", "HYBRID", "REMOTE", "PART_TIME"][(index + track * 2) % 4],
          location, salaryMin: [4, 8, 12, 20][position] * 1_000_000, salaryMax: [7, 13, 19, 32][position] * 1_000_000,
          salaryNegotiable: false, minEducation: "COLLEGE", minExperienceMonths: [0, 3, 12, 24][position],
          sourceUrl, expiresAt: new Date(Date.now() + 180 * 86_400_000).toISOString(),
          skills: skillIds(names).map((skillId, rank) => ({ skillId, isRequired: rank < 2, weight: 5 - rank })),
        },
      });
      const published = track !== 7 || index % 3 === 0;
      if (job.status === "DRAFT" && (published || index % 3 === 1) && activeJobCount < activeJobLimit) {
        job = await api(`/api/jobs/${job.id}/submit`, { token: recruiter, method: "PATCH" });
        if (["PUBLISHED", "PENDING_REVIEW"].includes(job.status)) activeJobCount++;
      }
      if (published && job.status === "PENDING_REVIEW") {
        job = await api(`/api/admin/jobs/${job.id}/moderation`, { token: admin, method: "PATCH", body: { status: "PUBLISHED" } });
      }
      listings.push({ ...job, track });
    }
    console.log(`Doanh nghiệp ${number}/${companies.length}: ${name}`);
  }

  const published = listings.filter((job) => job.status === "PUBLISHED");
  let applicationCount = 0;
  let interviewCount = 0;
  for (let index = 0; index < 30; index++) {
    const number = sampleNumber(index);
    const fullName = `${lastNames[index % lastNames.length]} ${firstNames[Math.floor(index / lastNames.length)]}`;
    const email = `candidate${number}@${domain}`;
    const candidate = await signIn(email, samplePassword, { fullName, role: "CANDIDATE" });
    const profile = await api("/api/candidates/me", { token: candidate });
    if (!profile.consentCvAnalysis || !profile.consentRecruiterDiscovery) {
      await api("/api/candidates/me/consents", { token: candidate, method: "PATCH", body: { consentCvAnalysis: true, consentRecruiterDiscovery: true } });
    }
    const track = index % tracks.length;
    const [role, work, names] = tracks[track];
    const title = `CV mẫu ${number} · ${role}`;
    const cvs = await allPages("/api/cvs", candidate);
    const cv = cvs.find((item) => item.title === title) || await api("/api/cvs", {
      token: candidate, method: "POST",
      body: {
        title, structuredContent: { fullName, email, summary: `Ứng viên quan tâm đến ${role}, từng ${work}.`, projects: [{ name: "Dự án học tập", description: `Sử dụng ${names.join(", ")} trong một nhóm ba thành viên.` }] },
        skills: skillIds(names).map((skillId) => ({ skillId, proficiency: "INTERMEDIATE", years: 1 })),
        totalExperienceMonths: index % 18, projectCount: 1,
      },
    });
    const applications = await allPages("/api/candidates/me/applications", candidate);
    const target = published.filter((job) => job.track === track);
    const sampleJobs = [0, 1, 2].map((offset) => target[(index + offset) % target.length]).filter(Boolean);
    for (const job of sampleJobs) {
      if (!applications.some((item) => item.jobId === job.id)) {
        await api(`/api/jobs/${job.id}/apply`, { token: candidate, method: "POST", body: { cvId: cv.id, coverLetter: `Đơn ứng tuyển mẫu cho vị trí ${role}. Em muốn vận dụng kỹ năng ${names[0]} vào sản phẩm thực tế.` } });
      }
      applicationCount++;
    }
    if (includeAi && index < 8 && sampleJobs.length) {
      const [job] = sampleJobs;
      await api(`/api/ai/cvs/${cv.id}/analyze`, { token: candidate, method: "POST", key: `seed-analysis-${cv.id}-v${cv.version}` });
      await api(`/api/ai/cvs/${cv.id}/matches/${job.id}`, { token: candidate, method: "POST" });
      let interview = await api("/api/ai/interviews", {
        token: candidate, method: "POST", key: `seed-interview-${cv.id}-${job.id}-v${cv.version}`,
        body: { cvId: cv.id, jobId: job.id, interviewType: "MIXED", difficulty: "FRESHER", questionCount: 3 },
      });
      while (interview.status === "IN_PROGRESS") {
        const question = interview.messages.find((message) => message.candidateAnswer == null);
        interview = await api(`/api/ai/interviews/${interview.id}/answers`, {
          token: candidate, method: "POST",
          body: { turnOrder: question.turnOrder, answer: `Trong dự án nhóm, em dùng ${names[0]} để giải quyết một yêu cầu cụ thể. Em viết kiểm thử, đối chiếu kết quả với yêu cầu ban đầu và ghi lại thay đổi để nhóm có thể kiểm tra.` },
        });
      }
      interviewCount++;
    }
    if ((index + 1) % 5 === 0) console.log(`Hồ sơ ứng viên: ${index + 1}/30`);
  }
  console.log(`Hoàn tất: ${companies.length} doanh nghiệp, ${listings.length} tin (${published.length} đã xuất bản), 30 CV, ${applicationCount} đơn và ${interviewCount} phiên phỏng vấn.`);
} finally {
  for (const refreshToken of sessions) {
    await api("/api/auth/logout", { method: "POST", body: { refreshToken } }).catch(() => {});
  }
}
