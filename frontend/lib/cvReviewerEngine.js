// =====================================================================
//  AI CAREER ASSISTANT — TRANSPARENT CV REVIEWER & MENTOR ENGINE
//  "AI có thể giúp sinh viên viết một CV đẹp,
//   nhưng TÌM VIỆC NHANH giúp sinh viên hiểu tại sao CV của mình chưa đủ tốt."
// =====================================================================

export const KNOWN_SKILLS = [
  { name: "React", aliases: ["reactjs", "react.js"] },
  { name: "Next.js", aliases: ["nextjs"] },
  { name: "JavaScript", aliases: ["js", "es6"] },
  { name: "TypeScript", aliases: ["ts"] },
  { name: "Java", aliases: ["java 17", "java 21", "jdk"] },
  { name: "Spring Boot", aliases: ["spring", "spring data", "spring security"] },
  { name: "Python", aliases: ["fastapi", "django", "flask"] },
  { name: "C++", aliases: ["cpp"] },
  { name: "SQL", aliases: ["mysql", "postgresql", "sql server", "nosql", "mongodb"] },
  { name: "Tailwind CSS", aliases: ["tailwind", "css", "html", "scss"] },
  { name: "Node.js", aliases: ["nodejs", "express"] },
  { name: "REST API", aliases: ["restful", "api", "graphql"] },
  { name: "Docker", aliases: ["kubernetes", "ci/cd"] },
  { name: "Git", aliases: ["github", "gitlab"] },
  { name: "Figma", aliases: ["ui/ux", "design system", "wireframe"] },
  { name: "Digital Marketing", aliases: ["marketing", "social media", "facebook ads", "google ads", "tiktok ads"] },
  { name: "SEO", aliases: ["content", "copywriting", "truyền thông"] },
  { name: "GA4", aliases: ["google analytics", "excel", "power bi", "looker"] },
  { name: "AI / NLP", aliases: ["llm", "machine learning", "prompt engineering", "langchain"] },
  { name: "Agile/Scrum", aliases: ["scrum", "jira", "trello"] },
];

// Các cụm từ khuôn mẫu / sáo rỗng thường xuất hiện khi viết chung chung hoặc sao chép máy móc từ AI
const CLICHE_PATTERNS = [
  {
    regex: /(?:làm việc nhóm|teamwork)\s*(?:tốt|hiệu quả|xuất sắc)?(?:\s*và\s*giải quyết vấn đề\s*(?:tốt|hiệu quả)?)?/i,
    category: "Khuôn mẫu kỹ năng mềm thiếu dẫn chứng",
    explanation:
      "Cụm từ 'làm việc nhóm / giải quyết vấn đề tốt' xuất hiện ở hầu hết CV sinh viên nhưng không cho nhà tuyển dụng thấy bạn từng xử lý tình huống thực tế nào.",
    missingInfo: "Bối cảnh đồ án/dự án nhóm, vấn đề khó khăn gặp phải, vai trò bạn đảm nhận và kết quả.",
    mentorQuestion:
      "Bạn có thể kể về một tình huống trong đồ án hoặc dự án nhóm mà bạn đã giải quyết được một vấn đề khó khăn không? Bạn đã đảm nhận vai trò gì và kết quả ra sao?",
    rewriteKind: "teamwork",
  },
  {
    regex: /(?:chịu được áp lực|áp lực cao|ham học hỏi|cầu tiến|nhiệt huyết|năng động|sáng tạo|tận tâm|chăm chỉ|trách nhiệm cao)/i,
    category: "Tính từ tự nhận xét thiếu minh chứng",
    explanation:
      "Sử dụng nhiều tính từ tự đánh giá bản thân (ham học hỏi, năng động, chịu áp lực...) mà không có hành động hoặc sản phẩm đi kèm khiến nội dung kém thuyết phục.",
    missingInfo: "Một hành động cụ thể chứng minh phẩm chất đó (ví dụ: tự học công nghệ mới trong bao lâu để hoàn thành đồ án, hoặc giao sản phẩm đúng hạn dưới lịch thi).",
    mentorQuestion:
      "Thay vì tự nhận xét bằng tính từ, bạn đã từng tự học một kỹ năng mới hoặc hoàn thành một công việc khó trong thời gian gấp như thế nào? Kết quả cụ thể là gì?",
    rewriteKind: "trait",
  },
  {
    regex: /(?:đóng góp vào sự phát triển của công ty|phát triển bản thân trong môi trường chuyên nghiệp|cống hiến hết mình|mang lại giá trị tối đa|vươn tới đỉnh cao)/i,
    category: "Mục tiêu nghề nghiệp khuôn mẫu",
    explanation:
      "Mục tiêu nghề nghiệp quá chung chung, có thể dán vào bất kỳ công ty hay ngành nghề nào nên không thể hiện rõ định hướng cá nhân của bạn.",
    missingInfo: "Vị trí cụ thể muốn ứng tuyển, lĩnh vực quan tâm, kỹ năng bạn đã sẵn sàng đóng góp và mục tiêu học hỏi trong 6–12 tháng tới.",
    mentorQuestion:
      "Bạn muốn ứng tuyển chính xác vào vị trí nào (ví dụ: Thực tập sinh Frontend, Fresher Java, Junior Marketing)? Trong 6 tháng đầu, bạn muốn đóng góp bằng kỹ năng nào của mình?",
    rewriteKind: "objective",
  },
  {
    regex: /(?:tối ưu hóa hiệu suất vượt trội|kỹ năng giao tiếp xuất sắc|tư duy đột phá|giải pháp toàn diện|thành thạo mọi công cụ|đam mê cháy bỏng)/i,
    category: "Thuật ngữ cường điệu / văn phong máy móc",
    explanation:
      "Cách diễn đạt phóng đại hoặc bóng bẩy quá mức thường tạo cảm giác văn phong máy móc, thiếu sự chân thực nếu không đi kèm số liệu hay tên công nghệ cụ thể.",
    missingInfo: "Tên công nghệ/công cụ thật sự đã dùng, phạm vi công việc bạn tự làm và con số đo lường thực tế (nếu có).",
    mentorQuestion:
      "Cụ thể bạn đã thực hiện công việc gì, dùng công cụ/công nghệ nào và kết quả thực tế đo được (hoặc phản hồi từ giảng viên/người dùng) là gì?",
    rewriteKind: "impact",
  },
];

// Kiểm tra xem một câu có chứa bằng chứng thực tế không
function hasConcreteEvidence(sentence) {
  return /(\d+\s*%|\d+\+|\d+\s*(người|user|sinh viên|màn hình|api|bảng|trang|tuần|tháng|giây|ms|triệu|lượt|thành viên)|github\.com|gitlab\.com|vercel\.app|https?:\/\/|gpa\s*\d|spring boot|next\.js|react|mysql|postgresql|docker|figma|ga4|facebook ads|google ads|python|c\+\+)/i.test(
    sentence
  );
}

function splitSentences(text) {
  return text
    .split(/(?:\r?\n)+|(?<=[.!?])\s+/)
    .map((s) => s.replace(/^[-•*▪]\s*/, "").trim())
    .filter((s) => s.length >= 8);
}

function extractDetectedSkills(text) {
  const lower = text.toLowerCase();
  const found = [];
  for (const skill of KNOWN_SKILLS) {
    const terms = [skill.name.toLowerCase(), ...skill.aliases];
    const matched = terms.some((term) => {
      const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, "i");
      return re.test(lower);
    });
    if (matched) found.push(skill.name);
  }
  return found;
}

function hasPersonalRole(text) {
  return /(phụ trách|đảm nhận|trực tiếp|xây dựng|thiết kế|triển khai|tối ưu|lập trình|viết api|phát triển|tôi đã|em đã|leader|nhóm trưởng|frontend|backend|lên kế hoạch|chạy chiến dịch)/i.test(
    text
  );
}

function hasQuantifiedResult(text) {
  return /(\d+\s*%|\d+\s*(người dùng|sinh viên|lượt|khách hàng|đơn hàng|bài viết|màn hình|api|endpoint|giây|ms|triệu|nghìn|dự án)|giảm\s+\d|tăng\s+\d|đạt\s+\d|top\s+\d|giải\s+(nhất|nhì|ba|khuyến khích))/i.test(
    text
  );
}

function hasSkillProficiency(text) {
  return /(cơ bản|trung bình|khá|thành thạo|nâng cao|intermediate|beginner|proficient|fluent|nắm vững|sử dụng tốt|\d\s*\/\s*5|toeic\s*\d|ielts\s*\d)/i.test(
    text
  );
}

export function isBinaryOrCorruptedText(text) {
  if (!text) return false;
  const controlChars = (text.match(/[\u0000-\u0008\u000E-\u001F\uFFFD]/g) || []).length;
  const pdfGarbage = /\b(endobj|endstream|FlateDecode|ASCII85Decode|xref)\b/.test(text);
  if (controlChars > 3 || pdfGarbage) return true;

  // Detect ASCII85 / encoded symbol soup like "ctk.3.#`ZjA4jN<rnZiJ-jkC,MYjs<Xps+k=`4GI!"
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  if (tokens.length >= 3) {
    const avgLen = tokens.reduce((sum, t) => sum + t.length, 0) / tokens.length;
    const garbled = tokens.filter(
      (t) =>
        /[`^~$<>\\[\]{}|]/.test(t) ||
        (t.length > 12 &&
          /[A-Za-z]/.test(t) &&
          /[!@#$%^&*+=;?,]/.test(t) &&
          !t.includes("@") &&
          !t.toLowerCase().includes("http"))
    ).length;
    if (avgLen > 20 || garbled / tokens.length > 0.15) return true;
  }
  return false;
}

/**
 * Đánh giá CV toàn diện theo 6 tiêu chí minh bạch (tổng 100 điểm),
 * phát hiện dấu hiệu khuôn mẫu, kiểm tra tính thuyết phục, thiếu sót,
 * so khớp JD (nếu có) và tạo kịch bản câu hỏi AI Career Mentor.
 */
export function reviewCvComprehensive({ cvText, jdText = "", fileName = "" }) {
  const text = (cvText || "").trim();
  if (!text || isBinaryOrCorruptedText(text)) {
    return null;
  }

  const sentences = splitSentences(text);
  const words = text.split(/\s+/).filter(Boolean).length;
  const detectedSkills = extractDetectedSkills(text);

  // ---- Tín hiệu cấu trúc thực tế trong CV ----
  const hasEmail = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text);
  const hasPhone = /(?:\+84|0)\d[\d\s.-]{8,11}/.test(text);
  const hasNameLine = sentences[0] && sentences[0].length <= 95 && !/^(mục tiêu|kỹ năng|dự án|kinh nghiệm)/i.test(sentences[0]);
  const hasLinks = /(github\.com|gitlab\.com|linkedin\.com|behance\.net|dribbble\.com|portfolio|vercel\.app|netlify\.app|https?:\/\/)/i.test(
    text
  );

  const objectiveSentence = sentences.find((s) =>
    /(mục tiêu|giới thiệu|ứng tuyển|mong muốn|định hướng|vị trí|thực tập sinh|fresher|junior)/i.test(s)
  );
  const hasSpecificRole = /(frontend|backend|fullstack|java|react|next\.js|web developer|ai|data|business analyst|ui\/ux|marketing|digital|tester|qa|mobile|kỹ sư phần mềm|lập trình viên)/i.test(
    objectiveSentence || text.slice(0, 350)
  );
  const objectiveIsClicheOnly =
    Boolean(objectiveSentence) &&
    /(đóng góp vào sự phát triển của công ty|môi trường chuyên nghiệp|cống hiến hết mình)/i.test(
      objectiveSentence
    ) &&
    !hasConcreteEvidence(objectiveSentence);

  const projectSentences = sentences.filter((s) =>
    /(dự án|đồ án|project|thực tập|intern|hệ thống|ứng dụng|website|chiến dịch|clb|câu lạc bộ|hackathon|freelance)/i.test(s)
  );
  const hasProjectsOrExp = projectSentences.length > 0;
  const projectHasRole = projectSentences.some((s) => hasPersonalRole(s));
  const projectHasTech = projectSentences.some((s) => extractDetectedSkills(s).length > 0);
  const projectHasResult = projectSentences.some((s) => hasQuantifiedResult(s));

  // Kiểm tra kỹ năng nào CÓ xuất hiện trong đoạn dự án/kinh nghiệm (có minh chứng)
  const projectCorpus = projectSentences.join(" ").toLowerCase();
  const provenSkills = detectedSkills.filter((skill) => {
    const def = KNOWN_SKILLS.find((k) => k.name === skill);
    const terms = [skill.toLowerCase(), ...(def?.aliases || [])];
    return terms.some((t) => projectCorpus.includes(t));
  });
  const unprovenSkills = detectedSkills.filter((s) => !provenSkills.includes(s));

  const hasEducation = /(đại học|đh |cao đẳng|học viện|chuyên ngành|khoa |sinh viên|university|bachelor|tốt nghiệp|202\d)/i.test(
    text
  );
  const hasGpaOrCert = /(gpa|\d\.\d{1,2}\s*\/\s*4|ielts|toeic|aws|chứng chỉ|certificate|giải\s+(nhất|nhì|ba)|học bổng)/i.test(
    text
  );
  const hasProficiency = hasSkillProficiency(text);

  // ===================================================================
  // NHÓM A: PHÂN TÍCH DẤU HIỆU NỘI DUNG KHUÔN MẪU / AI TẠO RA
  // ===================================================================
  const aiSignals = [];
  const seenQuotes = new Set();

  for (const sentence of sentences) {
    for (const pat of CLICHE_PATTERNS) {
      if (pat.regex.test(sentence)) {
        const concrete = hasConcreteEvidence(sentence);
        if (!concrete && !seenQuotes.has(sentence)) {
          seenQuotes.add(sentence);
          aiSignals.push({
            quote: sentence,
            category: pat.category,
            explanation: pat.explanation,
            missingInfo: pat.missingInfo,
            mentorQuestion: pat.mentorQuestion,
            rewriteKind: pat.rewriteKind,
            hasRealEvidenceNearby: false,
          });
        } else if (concrete && !seenQuotes.has(sentence) && pat.rewriteKind === "impact") {
          seenQuotes.add(sentence);
          aiSignals.push({
            quote: sentence,
            category: "Văn phong bóng bẩy nhưng có dẫn chứng thực tế",
            explanation:
              "Câu này dùng từ ngữ hơi khuôn mẫu kiểu AI hỗ trợ viết, nhưng điểm tốt là đã có dẫn chứng cụ thể đi kèm. Bạn chỉ cần rút gọn tính từ cường điệu để giọng văn tự nhiên hơn.",
            missingInfo: "Chỉ cần lược bớt từ ngữ hoa mỹ, giữ nguyên số liệu và công nghệ thật.",
            mentorQuestion:
              "Nếu kể lại kết quả này bằng giọng nói tự nhiên trong buổi phỏng vấn (không dùng từ hoa mỹ), bạn sẽ nói ngắn gọn trong 1–2 câu như thế nào?",
            rewriteKind: "polish",
            hasRealEvidenceNearby: true,
          });
        }
        break;
      }
    }
  }

  // Phát hiện thêm các câu nêu thuật ngữ nhưng không có dẫn chứng / vai trò
  const buzzwordEmptyCount = aiSignals.filter((s) => !s.hasRealEvidenceNearby).length;
  const polishOnlyCount = aiSignals.filter((s) => s.hasRealEvidenceNearby).length;
  const lackPersonalization =
    !hasProjectsOrExp || (!projectHasRole && !projectHasResult && detectedSkills.length > 0 && provenSkills.length === 0);

  let aiRiskLevel = "Ít dấu hiệu khuôn mẫu";
  let aiRiskTone = "low"; // low | medium | high
  let aiSummary =
    "Nội dung CV thể hiện trải nghiệm cụ thể và giọng văn cá nhân rõ ràng. Không thấy dấu hiệu sao chép khuôn mẫu đáng lo ngại.";

  if (buzzwordEmptyCount >= 3 || (buzzwordEmptyCount >= 2 && lackPersonalization)) {
    aiRiskLevel = "Có nhiều dấu hiệu nội dung thiếu cá nhân hóa";
    aiRiskTone = "high";
    aiSummary =
      "CV có nhiều câu văn chung chung, lặp lại mô-típ phổ biến mà thiếu bối cảnh hoặc dẫn chứng cá nhân. Lưu ý: đây là đánh giá về độ cụ thể của nội dung, không kết luận chắc chắn nguồn gốc soạn thảo.";
  } else if (buzzwordEmptyCount >= 1 || (polishOnlyCount >= 1 && !projectHasResult) || lackPersonalization) {
    aiRiskLevel = "Có một số dấu hiệu cần kiểm tra";
    aiRiskTone = "medium";
    aiSummary =
      polishOnlyCount > 0 && buzzwordEmptyCount === 0
        ? "Một vài câu mang văn phong trau chuốt giống nội dung có AI hỗ trợ biên tập, nhưng bạn đã đưa vào thông tin và dẫn chứng thực tế. Có thể tinh chỉnh lại câu chữ cho tự nhiên hơn."
        : "Một vài đoạn trong CV còn mang tính khuôn mẫu hoặc chưa gắn với trải nghiệm thật. Nên cụ thể hóa các đoạn này trước khi gửi nhà tuyển dụng.";
  }

  // ===================================================================
  // HỆ THỐNG CHẤM ĐIỂM MINH BẠCH (6 TIÊU CHÍ — TỔNG 100 ĐIỂM)
  // Không trừ điểm oan chỉ vì văn phong AI nếu nội dung có minh chứng thật!
  // ===================================================================
  // 1. Thông tin cá nhân (10đ)
  let personalScore = 0;
  const personalNotes = [];
  if (hasNameLine) { personalScore += 3; personalNotes.push("có họ tên/tiêu đề"); }
  if (hasEmail) { personalScore += 3; personalNotes.push("có email"); }
  if (hasPhone) { personalScore += 2; personalNotes.push("có số điện thoại"); }
  if (hasLinks) { personalScore += 2; personalNotes.push("có liên kết GitHub/Portfolio/LinkedIn"); }
  const personalReason =
    personalScore === 10
      ? "Đầy đủ thông tin liên hệ và liên kết hồ sơ chuyên môn."
      : `Đã ghi nhận: ${personalNotes.length ? personalNotes.join(", ") : "chưa đầy đủ thông tin liên hệ"}. ${
          !hasEmail ? "Thiếu email. " : ""
        }${!hasPhone ? "Thiếu số điện thoại. " : ""}${!hasLinks ? "Thiếu link GitHub/Portfolio/LinkedIn." : ""}`.trim();

  // 2. Mục tiêu nghề nghiệp (15đ)
  let objectiveScore = 0;
  let objectiveReason = "";
  if (!objectiveSentence) {
    objectiveScore = hasSpecificRole ? 5 : 0;
    objectiveReason =
      "Chưa có đoạn mục tiêu nghề nghiệp rõ ràng ở đầu CV để nhà tuyển dụng nắm nhanh định hướng của bạn.";
  } else if (objectiveIsClicheOnly) {
    objectiveScore = 6;
    objectiveReason =
      "Đã có mục tiêu nhưng nội dung còn chung chung, khuôn mẫu; cần nêu rõ vị trí mục tiêu và giá trị cụ thể bạn có thể đóng góp.";
  } else if (hasSpecificRole && words >= 30) {
    objectiveScore = 14;
    if (hasConcreteEvidence(objectiveSentence)) objectiveScore = 15;
    objectiveReason =
      "Nêu rõ vị trí mục tiêu và định hướng nghề nghiệp phù hợp với chuyên ngành.";
  } else {
    objectiveScore = 10;
    objectiveReason =
      "Có giới thiệu định hướng nhưng cần cụ thể hơn về vị trí ứng tuyển và mục tiêu 6–12 tháng tới.";
  }

  // 3. Kỹ năng chuyên môn (20đ)
  let skillScore = 0;
  if (detectedSkills.length >= 4) skillScore += 10;
  else if (detectedSkills.length >= 2) skillScore += 6;
  else if (detectedSkills.length === 1) skillScore += 3;

  if (provenSkills.length >= 3) skillScore += 7;
  else if (provenSkills.length >= 1) skillScore += 4;

  if (hasProficiency) skillScore += 3;

  const skillReason =
    detectedSkills.length === 0
      ? "Chưa nhận diện được nhóm kỹ năng chuyên môn cụ thể trong CV."
      : `Nhận diện ${detectedSkills.length} kỹ năng (${detectedSkills.slice(0, 5).join(", ")}), trong đó ${provenSkills.length} kỹ năng có xuất hiện trong dự án/kinh nghiệm${
          hasProficiency ? " và có ghi chú mức độ thành thạo." : "; chưa nêu rõ mức độ thành thạo."
        }`;

  // 4. Dự án và kinh nghiệm (25đ) — KHÔNG trừ điểm vì là sinh viên chưa đi làm chính thức!
  let projectScore = 0;
  if (hasProjectsOrExp) {
    projectScore += 8; // Có đồ án/dự án/thực tập/CLB đều được ghi nhận công bằng
    if (projectHasRole) projectScore += 6;
    if (projectHasTech) projectScore += 6;
    if (projectHasResult) projectScore += 5;
  }
  const projectReason = !hasProjectsOrExp
    ? "Chưa thấy mô tả dự án học tập, đồ án hoặc kinh nghiệm thực tập. Sinh viên chưa đi làm chính thức vẫn nên đưa 2–3 đồ án nổi bật vào CV."
    : `Có ${projectSentences.length} nội dung về dự án/kinh nghiệm: ${
        projectHasRole ? "có nêu vai trò cá nhân" : "chưa rõ vai trò cá nhân"
      }, ${projectHasTech ? "có nêu công nghệ/công cụ" : "thiếu công nghệ sử dụng"}, ${
        projectHasResult ? "có kết quả thực hiện" : "chưa nêu kết quả đầu ra"
      }.`;

  // 5. Học vấn và chứng chỉ (10đ)
  let educationScore = 0;
  if (hasEducation) educationScore += 6;
  if (hasGpaOrCert) educationScore += 4;
  const educationReason =
    educationScore === 10
      ? "Có đầy đủ thông tin học vấn cùng GPA hoặc chứng chỉ/thành tích nổi bật."
      : hasEducation
      ? "Đã có thông tin trường/ngành học; có thể bổ sung GPA (nếu tốt) hoặc chứng chỉ ngoại ngữ/chuyên môn."
      : "Chưa thấy thông tin trường học, chuyên ngành hoặc chứng chỉ liên quan.";

  // 6. Tính thuyết phục và minh chứng (20đ)
  let persuasionScore = 0;
  if (hasQuantifiedResult(text)) persuasionScore += 7;
  if (provenSkills.length >= 2) persuasionScore += 5;
  else if (provenSkills.length === 1) persuasionScore += 3;
  if (hasLinks) persuasionScore += 4;
  if (projectHasRole && words >= 40) persuasionScore += 4;
  // Giảm nhẹ nếu câu văn quá nhiều sáo rỗng KHÔNG kèm dẫn chứng (không phải vì nghi AI đơn thuần)
  if (buzzwordEmptyCount >= 2 && !hasQuantifiedResult(text)) {
    persuasionScore = Math.max(2, persuasionScore - 3);
  }
  const persuasionReason =
    persuasionScore >= 16
      ? "CV có sức thuyết phục cao nhờ kết hợp tốt giữa vai trò cá nhân, minh chứng sản phẩm và số liệu thực tế."
      : persuasionScore >= 10
      ? "Có nền tảng thuyết phục ở mức khá, nhưng cần tăng thêm số liệu kết quả hoặc dẫn chứng cụ thể cho từng kỹ năng."
      : "Nội dung còn thiên về liệt kê hoặc tự nhận xét, thiếu minh chứng cụ thể giúp nhà tuyển dụng kiểm chứng năng lực.";

  const criteria = [
    { id: "personal", label: "Thông tin cá nhân", score: personalScore, maxScore: 10, reason: personalReason },
    { id: "objective", label: "Mục tiêu nghề nghiệp", score: objectiveScore, maxScore: 15, reason: objectiveReason },
    { id: "skills", label: "Kỹ năng chuyên môn", score: skillScore, maxScore: 20, reason: skillReason },
    { id: "projects", label: "Dự án và kinh nghiệm", score: projectScore, maxScore: 25, reason: projectReason },
    { id: "education", label: "Học vấn và chứng chỉ", score: educationScore, maxScore: 10, reason: educationReason },
    { id: "persuasion", label: "Tính thuyết phục và minh chứng", score: persuasionScore, maxScore: 20, reason: persuasionReason },
  ];

  const totalScore = criteria.reduce((sum, c) => sum + c.score, 0);

  // ===================================================================
  // KHU VỰC 2: ĐIỂM MẠNH THỰC TẾ
  // ===================================================================
  const strengths = [];
  if (provenSkills.length > 0) {
    strengths.push({
      title: "Kỹ năng có minh chứng thực tế",
      detail: `Các kỹ năng ${provenSkills.join(", ")} không chỉ liệt kê mà còn được chứng minh qua dự án/kinh nghiệm.`,
    });
  } else if (detectedSkills.length > 0) {
    strengths.push({
      title: "Từ khóa kỹ năng nhận diện được",
      detail: `CV có nhắc đến nhóm kỹ năng: ${detectedSkills.join(", ")}.`,
    });
  }
  if (hasProjectsOrExp && projectHasRole && projectHasTech) {
    strengths.push({
      title: "Dự án trình bày rõ vai trò & công nghệ",
      detail: "Bạn đã nêu rõ công việc mình trực tiếp đảm nhận và công nghệ/công cụ áp dụng trong dự án.",
    });
  }
  if (hasQuantifiedResult(text)) {
    strengths.push({
      title: "Có số liệu và kết quả kiểm chứng",
      detail: "Các con số định lượng giúp nhà tuyển dụng hình dung ngay mức độ đóng góp thực tế của bạn.",
    });
  }
  if (hasLinks) {
    strengths.push({
      title: "Có liên kết kiểm chứng năng lực",
      detail: "Đường dẫn GitHub / Portfolio / LinkedIn giúp nhà tuyển dụng xem trực tiếp sản phẩm của bạn.",
    });
  }
  if (hasEducation && hasGpaOrCert) {
    strengths.push({
      title: "Nền tảng học vấn / thành tích rõ ràng",
      detail: "Thông tin học vấn kết hợp GPA hoặc chứng chỉ giúp tăng độ tin cậy cho hồ sơ sinh viên.",
    });
  }
  if (strengths.length === 0) {
    strengths.push({
      title: "Đã khởi tạo nội dung CV ban đầu",
      detail: "Bạn đã có khung thông tin cơ bản — hãy bổ sung dự án, kỹ năng và dẫn chứng theo các mục bên dưới để nâng cao sức thuyết phục.",
    });
  }

  // ===================================================================
  // KHU VỰC 4: PHÁT HIỆN THIẾU SÓT CHI TIẾT (ĐỦ 5 TRƯỜNG BẮT BUỘC)
  // ===================================================================
  const issues = [];

  if (!hasEmail || !hasPhone) {
    issues.push({
      id: "missing-personal",
      category: "Thiếu thông tin cá nhân",
      quote: hasNameLine ? sentences[0] : "Chưa tìm thấy phần thông tin liên hệ trong CV",
      problem: `Thiếu ${[!hasEmail && "Email", !hasPhone && "Số điện thoại"].filter(Boolean).join(" và ")}.`,
      severity: "Cao",
      reason: "Nhà tuyển dụng cần kênh liên hệ ngay lập tức để mời phỏng vấn khi thấy hồ sơ phù hợp.",
      fix: "Đặt Họ tên, Email chuyên nghiệp và Số điện thoại ở ngay phần đầu CV.",
    });
  }

  if (!objectiveSentence || objectiveIsClicheOnly) {
    issues.push({
      id: "weak-objective",
      category: "Mục tiêu nghề nghiệp chưa rõ ràng",
      quote: objectiveSentence || "Chưa có phần Mục tiêu nghề nghiệp trong CV",
      problem: objectiveIsClicheOnly
        ? "Mục tiêu nghề nghiệp còn chung chung, mang tính khuôn mẫu."
        : "CV chưa nêu rõ vị trí ứng tuyển và định hướng nghề nghiệp.",
      severity: "Trung bình",
      reason: "Nhà tuyển dụng thường chỉ đọc 10–15 giây đầu tiên; mục tiêu cụ thể giúp họ biết bạn có khớp vị trí đang tuyển hay không.",
      fix: "Viết 2–3 câu gồm: vị trí muốn ứng tuyển + 2 kỹ năng thế mạnh + điều bạn muốn đóng góp trong 6 tháng tới.",
    });
  }

  if (detectedSkills.length > 0 && unprovenSkills.length >= Math.ceil(detectedSkills.length / 2)) {
    issues.push({
      id: "unproven-skills",
      category: "Thiếu minh chứng năng lực",
      quote: `Kỹ năng liệt kê chưa thấy xuất hiện trong dự án: ${unprovenSkills.slice(0, 5).join(", ")}`,
      problem: "Nhiều kỹ năng chỉ được liệt kê ở mục Kỹ năng nhưng chưa có dự án hoặc công việc chứng minh.",
      severity: "Cao",
      reason: "Nhà tuyển dụng đánh giá cao kỹ năng đã từng áp dụng thực tế hơn là một danh sách dài không có bằng chứng.",
      fix: "Gắn các kỹ năng quan trọng nhất vào mô tả đồ án/dự án (nêu bạn đã dùng công nghệ đó để làm tính năng nào).",
    });
  }

  if (detectedSkills.length > 0 && !hasProficiency) {
    issues.push({
      id: "skill-proficiency",
      category: "Kỹ năng thiếu mức độ thành thạo",
      quote: `Các kỹ năng hiện có: ${detectedSkills.slice(0, 6).join(", ")}`,
      problem: "Chưa phân nhóm hoặc nêu mức độ thành thạo của từng kỹ năng.",
      severity: "Thấp",
      reason: "Giúp nhà tuyển dụng biết kỹ năng nào là thế mạnh chính và kỹ năng nào bạn mới ở mức làm quen cơ bản.",
      fix: "Chia rõ 'Thành thạo / Sử dụng tốt' và 'Cơ bản / Đã từng làm đồ án' hoặc phân theo nhóm (Frontend, Backend, Công cụ).",
    });
  }

  if (!hasProjectsOrExp || !projectHasRole || !projectHasResult) {
    issues.push({
      id: "project-detail",
      category: "Dự án thiếu mô tả chi tiết",
      quote: projectSentences[0] || "Chưa có mô tả đồ án, dự án cá nhân hoặc hoạt động thực tế",
      problem: !hasProjectsOrExp
        ? "Chưa có mục Dự án / Đồ án / Kinh nghiệm."
        : `Mô tả dự án còn thiếu ${[
            !projectHasRole && "vai trò cá nhân của bạn",
            !projectHasTech && "công nghệ/công cụ sử dụng",
            !projectHasResult && "kết quả hoặc số liệu đầu ra",
          ]
            .filter(Boolean)
            .join(", ")}.`,
      severity: "Cao",
      reason: "Với sinh viên chưa có nhiều kinh nghiệm đi làm chính thức, đồ án và dự án cá nhân chính là bằng chứng năng lực quan trọng nhất.",
      fix: "Mô tả mỗi dự án theo 3 ý: (1) Mục tiêu dự án, (2) Phần bạn trực tiếp làm + công nghệ dùng, (3) Kết quả đạt được.",
    });
  }

  if (!hasLinks) {
    issues.push({
      id: "missing-links",
      category: "Thiếu liên kết GitHub, Portfolio hoặc LinkedIn",
      quote: "Chưa thấy đường dẫn GitHub, Portfolio hoặc LinkedIn trong CV",
      problem: "Không có đường dẫn xác thực sản phẩm hoặc hồ sơ trực tuyến.",
      severity: "Trung bình",
      reason: "Một đường dẫn GitHub/Portfolio hoạt động tốt giúp CV sinh viên nổi bật hơn hẳn các CV chỉ có chữ.",
      fix: "Bổ sung link GitHub (với ngành IT), Portfolio/Behance (Thiết kế/Marketing) hoặc LinkedIn cập nhật.",
    });
  }

  if (!hasEducation) {
    issues.push({
      id: "missing-education",
      category: "Thiếu chứng chỉ hoặc thông tin học vấn cần thiết",
      quote: "Chưa tìm thấy thông tin trường học hoặc chuyên ngành",
      problem: "CV chưa cung cấp nền tảng học vấn (trường, ngành, niên khóa) hoặc chứng chỉ chuyên môn/ngoại ngữ.",
      severity: "Trung bình",
      reason: "Học vấn là thông tin bắt buộc đối với hồ sơ sinh viên thực tập hoặc mới ra trường.",
      fix: "Thêm Tên trường, Chuyên ngành, Năm dự kiến tốt nghiệp và GPA/Chứng chỉ (nếu có).",
    });
  }

  // Đưa các câu khuôn mẫu nghiêm trọng vào danh sách lỗi cần cải thiện
  for (const sig of aiSignals.filter((s) => !s.hasRealEvidenceNearby).slice(0, 2)) {
    issues.push({
      id: `cliche-${issues.length}`,
      category: "Thiếu minh chứng năng lực",
      quote: sig.quote,
      problem: sig.category,
      severity: "Trung bình",
      reason: sig.explanation,
      fix: `Bổ sung: ${sig.missingInfo}`,
    });
  }

  // ===================================================================
  // NHÓM D: SO SÁNH VỚI JOB DESCRIPTION (CHỈ KHI NGƯỜI DÙNG CUNG CẤP JD)
  // ===================================================================
  let jdMatch = null;
  const cleanJd = (jdText || "").trim();
  if (cleanJd.length >= 15) {
    const jdSkills = extractDetectedSkills(cleanJd);
    const matchedJdSkills = jdSkills.filter((s) => detectedSkills.includes(s));
    const missingJdSkills = jdSkills.filter((s) => !detectedSkills.includes(s));
    const matchedButUnproven = matchedJdSkills.filter((s) => unprovenSkills.includes(s));

    const matchPercent =
      jdSkills.length > 0
        ? Math.round((matchedJdSkills.length / jdSkills.length) * 100)
        : Math.min(80, Math.max(35, Math.round(totalScore * 0.85)));

    const jdSuggestions = [];
    if (missingJdSkills.length > 0) {
      jdSuggestions.push(
        `JD yêu cầu ${missingJdSkills.join(", ")} nhưng chưa thấy trong CV. Nếu bạn đã từng học hoặc làm đồ án với các kỹ năng này, hãy bổ sung kèm mô tả thực tế.`
      );
    }
    if (matchedButUnproven.length > 0) {
      jdSuggestions.push(
        `Bạn đã liệt kê ${matchedButUnproven.join(", ")} khớp với JD nhưng chưa có minh chứng trong dự án — hãy bổ sung phần ứng dụng thực tế vào mục Dự án.`
      );
    }
    if (!hasQuantifiedResult(text)) {
      jdSuggestions.push("Bổ sung kết quả đo lường cụ thể ở các dự án liên quan trực tiếp đến vị trí trong JD.");
    }
    if (jdSuggestions.length === 0) {
      jdSuggestions.push(
        "CV của bạn đã đáp ứng tốt các kỹ năng cốt lõi trong JD. Hãy chuẩn bị luyện phỏng vấn sâu về các dự án đã nêu."
      );
    }

    jdMatch = {
      matchPercent,
      jdSkills,
      matchedSkills: matchedJdSkills,
      missingSkills: missingJdSkills,
      unprovenMatchedSkills: matchedButUnproven,
      suggestions: jdSuggestions,
    };
  }

  // ===================================================================
  // KHU VỰC 5: DANH SÁCH MỤC HƯỚNG DẪN CHO AI CAREER MENTOR
  // Trích dẫn chính xác đoạn trong CV -> Giải thích -> Đặt câu hỏi gợi mở
  // ===================================================================
  const mentorTasks = [];
  for (const sig of aiSignals) {
    mentorTasks.push({
      id: `mentor-sig-${mentorTasks.length}`,
      quote: sig.quote,
      whyWeak: sig.explanation,
      missingInfo: sig.missingInfo,
      question: sig.mentorQuestion,
      rewriteKind: sig.rewriteKind,
      canReplaceInCv: true,
    });
  }

  // Nếu chưa có câu cliché nhưng dự án hoặc mục tiêu vẫn yếu -> tạo task mentor cho đúng đoạn đó
  if (mentorTasks.length < 2 && projectSentences[0] && (!projectHasRole || !projectHasResult)) {
    mentorTasks.push({
      id: "mentor-project-1",
      quote: projectSentences[0],
      whyWeak:
        "Đoạn mô tả dự án chưa làm rõ phần công việc bạn trực tiếp đảm nhận hoặc kết quả thực tế đạt được.",
      missingInfo: "Vai trò cá nhân của bạn, công nghệ/công cụ chính đã dùng và kết quả đầu ra.",
      question:
        "Trong dự án này, bạn trực tiếp làm tính năng/hạng mục nào, dùng công nghệ gì và kết quả thực tế (điểm đồ án, số người dùng, tốc độ cải thiện...) là gì?",
      rewriteKind: "project",
      canReplaceInCv: true,
    });
  }

  if (mentorTasks.length === 0) {
    const targetQuote =
      projectSentences[0] ||
      objectiveSentence ||
      sentences[0] ||
      text.slice(0, 140);
    mentorTasks.push({
      id: "mentor-refine-1",
      quote: targetQuote,
      whyWeak:
        "CV của bạn đã khá tốt! Bạn có thể nâng tầm sức thuyết phục hơn nữa bằng cách làm sắc nét tác động thực tế của thành quả này.",
      missingInfo: "Một chi tiết kỹ thuật khó nhất bạn đã xử lý hoặc bài học/kết quả cụ thể.",
      question:
        "Trong nội dung trên, thử thách khó nhất bạn từng tự tay giải quyết là gì và điều đó mang lại kết quả cụ thể nào?",
      rewriteKind: "impact",
      canReplaceInCv: true,
    });
  }

  // Mức độ hoàn thiện & thuyết phục
  const completenessLabel =
    totalScore >= 82 ? "Hoàn thiện cao" : totalScore >= 60 ? "Khá đầy đủ" : "Cần bổ sung nhiều mục";
  const persuasionLabel =
    persuasionScore >= 16
      ? "Thuyết phục tốt"
      : persuasionScore >= 10
      ? "Khá, cần thêm minh chứng"
      : "Chưa đủ sức thuyết phục";

  const overviewSummary =
    totalScore >= 82
      ? "CV thể hiện năng lực thực tế rõ ràng, có dự án và minh chứng cụ thể giúp nhà tuyển dụng dễ đánh giá. Chỉ cần tinh chỉnh một vài chi tiết nhỏ để tối ưu trước khi ứng tuyển."
      : totalScore >= 60
      ? "CV đã có nền tảng thông tin cơ bản, tuy nhiên một số kỹ năng và dự án vẫn cần bổ sung vai trò cá nhân hoặc dẫn chứng thực tế để tạo lợi thế cạnh tranh."
      : "CV hiện còn khá chung chung hoặc thiếu nhiều minh chứng năng lực cốt lõi. Hãy sử dụng AI Career Mentor bên dưới để bổ sung từng trải nghiệm thật của chính bạn.";

  return {
    totalScore,
    completenessLabel,
    persuasionLabel,
    issueCount: issues.length,
    overviewSummary,
    sourceLabel: fileName ? `Tệp: ${fileName} (${words} từ)` : `Văn bản (${words} từ)`,
    words,
    detectedSkills,
    provenSkills,
    unprovenSkills,
    criteria,
    strengths,
    aiAssessment: {
      level: aiRiskLevel,
      tone: aiRiskTone,
      summary: aiSummary,
      signals: aiSignals,
    },
    issues,
    jdMatch,
    mentorTasks,
  };
}

/**
 * Đánh giá câu trả lời của sinh viên trong AI Career Mentor và gợi ý cách viết lại
 * DỰA HOÀN TOÀN TRÊN THÔNG TIN NGƯỜI DÙNG CUNG CẤP (không bịa kinh nghiệm/số liệu).
 */
export function evaluateMentorAnswer(task, userAnswer) {
  const clean = (userAnswer || "").trim();
  const words = clean.split(/\s+/).filter(Boolean).length;

  if (words < 8) {
    return {
      readyToApply: false,
      feedback:
        "Câu trả lời của bạn còn quá ngắn nên chưa đủ dẫn chứng cụ thể. Hãy bổ sung thêm bạn đã làm hành động gì, dùng công cụ nào hoặc kết quả thực tế ra sao (không cần dài, khoảng 1–2 câu rõ ý).",
      suggestedRevision: "",
    };
  }

  const hasAction = hasPersonalRole(clean) || /(đã làm|xử lý|sửa|tạo|viết|phân tích|thực hiện|triển khai|chịu trách nhiệm|học|hoàn thành)/i.test(clean);
  const hasDetail = hasConcreteEvidence(clean) || words >= 18;

  if (!hasAction && !hasDetail) {
    return {
      readyToApply: false,
      feedback:
        "Bạn mới nêu ý chung chung — hãy nói cụ thể hơn: tên đồ án/công việc là gì, bạn đã trực tiếp làm phần nào và kết quả đạt được ra sao để mình giúp bạn sắp xếp lại câu văn thuyết phục hơn nhé.",
      suggestedRevision: "",
    };
  }

  // Giữ nguyên dữ kiện thật từ người dùng, chỉ biên tập cấu trúc súc tích & chuyên nghiệp
  const normalized = clean.replace(/\s+/g, " ").replace(/^[a-zà-ỹ]/, (c) => c.toUpperCase());
  const ended = /[.!?]$/.test(normalized) ? normalized : `${normalized}.`;

  let prefix = "";
  if (task.rewriteKind === "teamwork") prefix = "Kinh nghiệm phối hợp nhóm: ";
  else if (task.rewriteKind === "objective") prefix = "Mục tiêu nghề nghiệp: ";
  else if (task.rewriteKind === "project") prefix = "Vai trò & kết quả dự án: ";

  const suggestedRevision =
    normalized.toLowerCase().startsWith(prefix.toLowerCase().trim()) || !prefix
      ? ended
      : `${prefix}${ended}`;

  const qualityNote = hasConcreteEvidence(clean)
    ? "Rất tốt! Câu trả lời của bạn đã có chi tiết và dẫn chứng cụ thể từ trải nghiệm thật."
    : "Tốt! Bạn đã nêu được hành động thực tế. Nếu nhớ thêm con số hoặc tên công cụ/công nghệ cụ thể, bạn có thể sửa thêm trước khi xác nhận áp dụng.";

  return {
    readyToApply: true,
    feedback: `${qualityNote} Dưới đây là bản gợi ý được sắp xếp lại từ chính thông tin bạn vừa cung cấp (không thêm dữ kiện ngoài thực tế):`,
    suggestedRevision,
  };
}

export function detectCandidateProfileFromCv(cvText = "") {
  const text = String(cvText || "");
  const isStudent = /(sinh viên|năm\s*[1-4]|năm cuối|đang học|dự kiến tốt nghiệp)/i.test(text);

  let education = "NONE";
  let educationLabel = "Chưa ghi rõ trình độ học vấn trong CV";
  if (/(thạc sĩ|master|cao học|mba|msc)/i.test(text)) {
    education = "MASTER";
    educationLabel = "Thạc sĩ";
  } else if (/(đại học|đh |cử nhân|kỹ sư|bachelor|university)/i.test(text)) {
    education = "BACHELOR";
    educationLabel = isStudent ? "Đại học (Sinh viên đang học)" : "Đại học";
  } else if (/(cao đẳng|college|cđ )/i.test(text)) {
    education = "COLLEGE";
    educationLabel = isStudent ? "Cao đẳng (Đang theo học)" : "Cao đẳng";
  } else if (/(thpt|trung học phổ thông|tốt nghiệp cấp 3)/i.test(text)) {
    education = "HIGH_SCHOOL";
    educationLabel = "THPT";
  }

  let experienceMonths = 0;
  const yearMatch = text.match(/(\d+(?:[.,]\d+)?)\s*\+?\s*năm(?:\s+kinh nghiệm)?/i);
  const monthMatch = text.match(/(\d+)\s*\+?\s*tháng(?:\s+(?:kinh nghiệm|thực tập))?/i);
  if (yearMatch) {
    experienceMonths = Math.round(parseFloat(yearMatch[1].replace(",", ".")) * 12);
  } else if (monthMatch) {
    experienceMonths = parseInt(monthMatch[1], 10);
  } else if (/(thực tập sinh|intern)/i.test(text) && /(hiện tại|202\d)/i.test(text)) {
    experienceMonths = 4;
  }

  return { education, educationLabel, isStudent, experienceMonths };
}

const EDU_ORDER = { NONE: 0, HIGH_SCHOOL: 1, COLLEGE: 2, BACHELOR: 3, MASTER: 4 };

/**
 * Định vị bậc vị trí & khung lương phù hợp nhất của ứng viên trong 1 JD nhiều bậc,
 * dựa trên học vấn thực tế, kinh nghiệm thực tế và kỹ năng trong CV.
 */
export function matchCandidateToJobTiers(cvText, job) {
  if (!job?.salaryTiers?.length) return null;

  const profile = detectCandidateProfileFromCv(cvText);
  const cvSkills = extractDetectedSkills(cvText || "");
  const userEduRank = EDU_ORDER[profile.education] ?? 0;

  const sortedTiers = [...job.salaryTiers].sort((a, b) => a.salaryMin - b.salaryMin);

  let bestIndex = 0;
  for (let i = 0; i < sortedTiers.length; i++) {
    const tier = sortedTiers[i];
    const reqEduRank = EDU_ORDER[tier.education] ?? 0;
    const reqExp = tier.minExperienceMonths ?? 0;

    const eduOk = reqEduRank === 0 || userEduRank >= reqEduRank;
    const expOk = profile.experienceMonths >= reqExp;
    const internMatch = tier.level === "INTERN" && profile.isStudent;

    if (internMatch) {
      bestIndex = Math.max(bestIndex, i);
    } else if (eduOk && expOk) {
      bestIndex = i;
    } else if (reqEduRank === 0 && cvSkills.length >= 3 && expOk) {
      // Công bằng năng lực: nếu bậc không yêu cầu bằng cấp, kỹ năng thực tế vẫn đạt
      bestIndex = i;
    }
  }

  const recommendedTier = sortedTiers[bestIndex];
  const nextTier = sortedTiers[bestIndex + 1] || null;

  const reasonParts = [];
  reasonParts.push(`Trình độ ghi nhận từ CV: ${profile.educationLabel}`);
  reasonParts.push(
    profile.experienceMonths > 0
      ? `kinh nghiệm ước tính ~${profile.experienceMonths} tháng`
      : "chưa ghi nhận kinh nghiệm chính thức (phù hợp nhóm Thực tập / Fresher)"
  );
  if (recommendedTier.education === "NONE") {
    reasonParts.push("bậc này xét theo năng lực & sản phẩm thực tế, không cứng nhắc bằng cấp");
  }

  const upgradeSteps = [];
  if (nextTier) {
    const nextEduRank = EDU_ORDER[nextTier.education] ?? 0;
    if (nextEduRank > userEduRank) {
      upgradeSteps.push(
        `Hoàn thiện bậc học vấn (${nextTier.educationLabel}) hoặc chứng minh bằng dự án thực tế tương đương.`
      );
    }
    if ((nextTier.minExperienceMonths || 0) > profile.experienceMonths) {
      upgradeSteps.push(
        `Tích lũy thêm kinh nghiệm dự án/thực tế đạt mốc ${nextTier.minExperienceMonths} tháng trở lên.`
      );
    }
    if (job.missingSkills?.length) {
      upgradeSteps.push(
        `Bổ sung kỹ năng & minh chứng cho: ${job.missingSkills.join(", ")}.`
      );
    }
    if (nextTier.requirementNote) {
      upgradeSteps.push(`Đáp ứng tiêu chí bậc kế tiếp: ${nextTier.requirementNote}`);
    }
  }

  return {
    profile,
    recommendedTier,
    nextTier,
    allTiers: sortedTiers,
    reason: `Dựa trên ${reasonParts.join(", ")}, bạn phù hợp nhất với bậc ${recommendedTier.levelLabel} (${recommendedTier.salaryText}).`,
    upgradeSteps,
  };
}

// 3 BỘ CV MẪU DÙNG ĐỂ KIỂM THỬ & DEMO NGHIỆM THU
export const ACCEPTANCE_DEMO_CVS = {
  good: {
    label: "Mẫu 1: CV tốt, có dự án & minh chứng",
    text: `Nguyễn Minh Anh — Sinh viên năm cuối Kỹ thuật Phần mềm, ĐH Bách Khoa TP.HCM (2022–2026, GPA 3.68/4.0)
Email: minhanh.dev@email.com | SĐT: 0912 345 678 | GitHub: https://github.com/minhanh-dev

Mục tiêu nghề nghiệp:
Ứng tuyển vị trí Thực tập sinh / Fresher Frontend Developer (React, Next.js), áp dụng kỹ năng xây dựng giao diện tối ưu hiệu năng và học hỏi quy trình phát triển sản phẩm thực tế trong 6 tháng tới.

Kỹ năng chuyên môn:
- Sử dụng tốt: React, Next.js, JavaScript, Tailwind CSS, REST API, Git.
- Cơ bản: Java, Spring Boot, MySQL, Docker, Figma.

Dự án & Kinh nghiệm:
- Thực tập sinh Web Developer tại TechSpark Solutions (06/2025 – Hiện tại): Trực tiếp phụ trách xây dựng 12 màn hình bảng điều khiển tuyển dụng bằng React, Next.js và Tailwind CSS, giúp giảm 32% thời gian tải trang ban đầu cho hơn 1.200 người dùng sinh viên.
- Đồ án môn học: Hệ thống Tìm Việc Nhanh (Nhóm 4 thành viên): Đảm nhận vai trò Frontend Leader, thiết kế luồng tìm kiếm và kết nối REST API Spring Boot + MySQL, đạt điểm 9.2/10.`,
  },
  cliche: {
    label: "Mẫu 2: CV chung chung, khuôn mẫu",
    text: `Trần Văn Bảo
Mục tiêu nghề nghiệp:
Mong muốn đóng góp vào sự phát triển của công ty và phát triển bản thân trong môi trường chuyên nghiệp để cống hiến hết mình.

Giới thiệu & Kỹ năng:
Tôi là người ham học hỏi, cầu tiến, năng động, sáng tạo và chịu được áp lực cao.
Tôi có khả năng làm việc nhóm và giải quyết vấn đề tốt.
Kỹ năng giao tiếp xuất sắc, tư duy đột phá và đam mê cháy bỏng với công nghệ.
Kỹ năng: Java, Python, React, SQL, Docker, Marketing, Figma.`,
  },
  aiAssistedReal: {
    label: "Mẫu 3: AI hỗ trợ viết nhưng có dữ kiện thật",
    text: `Lê Thảo Vy — Sinh viên năm 4 Truyền thông & Marketing, ĐH Kinh tế TP.HCM (GPA 3.55/4.0)
Email: thaovy.mkt@email.com | SĐT: 0987 654 321 | Portfolio: https://behance.net/thaovy-mkt

Mục tiêu nghề nghiệp:
Ứng tuyển vị trí Thực tập sinh Digital Marketing, mang lại giá trị tối đa thông qua tối ưu hóa hiệu suất vượt trội cho chiến dịch Social Media và nội dung số.

Kỹ năng chuyên môn:
- Thành thạo: Digital Marketing, SEO, Content, GA4, Canva, Excel.
- Cơ bản: Figma, Google Ads, Facebook Ads.

Dự án thực tế:
- Trưởng ban Truyền thông Ngày hội Việc làm Sinh viên UEH (09/2025 – 11/2025): Trực tiếp lên kế hoạch nội dung và triển khai chiến dịch Digital Marketing kết hợp SEO và GA4, thu hút 2.400 lượt đăng ký (tăng 40% so với năm trước) với ngân sách 5 triệu đồng.
- Dự án môn Digital Marketing: Xây dựng chuỗi 18 bài viết tối ưu SEO và chạy thử nghiệm Facebook Ads cho thương hiệu cà phê sinh viên, đạt tỷ lệ nhấp CTR 4.2%.`,
  },
};
