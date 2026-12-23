/**
 * Bộ mẫu nội dung tuyển dụng soạn sẵn (Curated Templates — không phải nội dung do AI sinh ra).
 * Không tự điền mức lương hoặc thông tin doanh nghiệp không có căn cứ.
 */

export const JOB_TEMPLATES = [
  {
    id: "it-backend",
    category: "Công nghệ thông tin",
    title: "Lập trình viên Backend (Java / Node.js)",
    industry: "Công nghệ thông tin / Phần mềm",
    level: "JUNIOR",
    workType: "FULL_TIME",
    description:
      "Tham gia thiết kế, phát triển và tối ưu các dịch vụ REST API cho hệ thống sản phẩm.\nPhối hợp với đội ngũ Frontend, QA và Product để hoàn thiện tính năng theo sprint.\nViết unit test, review code và đảm bảo hiệu năng, an toàn dữ liệu hệ thống.",
    requirements:
      "Tốt nghiệp Cao đẳng/Đại học chuyên ngành CNTT hoặc tương đương\nNắm vững lập trình hướng đối tượng, cơ sở dữ liệu quan hệ (MySQL/PostgreSQL)\nHiểu rõ RESTful API, Git và quy trình phát triển phần mềm\nCó khả năng đọc hiểu tài liệu kỹ thuật tiếng Anh",
    benefits:
      "Môi trường kỹ thuật chuyên nghiệp, được mentor và review code định kỳ\nChế độ bảo hiểm và phúc lợi đầy đủ theo quy định pháp luật\nCơ hội đào tạo và phát triển lộ trình nghề nghiệp rõ ràng",
    suggestedSkills: ["Java", "Spring Boot", "MySQL", "Git", "REST API"],
  },
  {
    id: "sales-b2b",
    category: "Kinh doanh",
    title: "Chuyên viên Kinh doanh B2B",
    industry: "Kinh doanh & Bán hàng",
    level: "JUNIOR",
    workType: "FULL_TIME",
    description:
      "Tìm kiếm, tiếp cận và tư vấn giải pháp phù hợp cho khách hàng doanh nghiệp.\nXây dựng kế hoạch bán hàng, theo dõi pipeline và chăm sóc khách hàng sau ký kết.\nPhối hợp với bộ phận triển khai để đảm bảo trải nghiệm dịch vụ tốt nhất.",
    requirements:
      "Kỹ năng giao tiếp, thuyết trình và đàm phán tốt\nChủ động tìm kiếm khách hàng mới và bám sát mục tiêu doanh số\nBiết sử dụng công cụ CRM và tin học văn phòng thành thạo",
    benefits:
      "Chính sách hoa hồng minh bạch theo kết quả kinh doanh\nĐược đào tạo bài bản về sản phẩm và kỹ năng bán hàng B2B\nMôi trường năng động, ghi nhận đóng góp công bằng",
    suggestedSkills: ["Giao tiếp", "Đàm phán", "CRM", "Bán hàng B2B"],
  },
  {
    id: "marketing-digital",
    category: "Marketing",
    title: "Chuyên viên Digital Marketing",
    industry: "Marketing & Truyền thông",
    level: "JUNIOR",
    workType: "FULL_TIME",
    description:
      "Lập kế hoạch và triển khai các chiến dịch truyền thông đa kênh (Facebook, Google, SEO/Content).\nTheo dõi chỉ số hiệu quả chiến dịch (CTR, CPL, CPA) và đề xuất tối ưu định kỳ.\nPhối hợp cùng đội ngũ thiết kế sản xuất nội dung thu hút đúng tệp khách hàng.",
    requirements:
      "Hiểu biết nền tảng về Digital Marketing, Content và phân tích số liệu\nCó kinh nghiệm vận hành ít nhất một kênh quảng cáo hoặc quản trị nội dung\nTư duy sáng tạo, cẩn thận và làm việc nhóm tốt",
    benefits:
      "Ngân sách thử nghiệm chiến dịch rõ ràng, học hỏi thực chiến\nĐược tham gia các khóa đào tạo chuyên môn định kỳ\nChế độ phúc lợi đầy đủ theo quy định",
    suggestedSkills: ["Digital Marketing", "SEO", "Content Marketing", "Google Analytics"],
  },
  {
    id: "accounting-general",
    category: "Kế toán",
    title: "Nhân viên Kế toán tổng hợp",
    industry: "Tài chính - Kế toán - Ngân hàng",
    level: "JUNIOR",
    workType: "FULL_TIME",
    description:
      "Kiểm tra, đối chiếu chứng từ thu chi, công nợ và hạch toán các nghiệp vụ kế toán phát sinh.\nLập báo cáo thuế định kỳ và phối hợp hoàn thiện báo cáo tài chính.\nLưu trữ hồ sơ, chứng từ kế toán khoa học, đúng quy định.",
    requirements:
      "Tốt nghiệp chuyên ngành Kế toán, Kiểm toán hoặc Tài chính\nNắm vững chuẩn mực kế toán Việt Nam và quy định thuế hiện hành\nThành thạo Excel và phần mềm kế toán phổ biến (MISA hoặc tương đương)\nCẩn thận, trung thực và có trách nhiệm cao",
    benefits:
      "Môi trường làm việc ổn định, quy trình rõ ràng\nĐầy đủ BHXH, BHYT và các chế độ nghỉ lễ theo luật định\nHỗ trợ đào tạo cập nhật chính sách thuế mới",
    suggestedSkills: ["Kế toán", "Excel", "MISA", "Báo cáo tài chính"],
  },
  {
    id: "customer-support",
    category: "Chăm sóc khách hàng",
    title: "Chuyên viên Chăm sóc khách hàng",
    industry: "Dịch vụ khách hàng",
    level: "FRESHER",
    workType: "FULL_TIME",
    description:
      "Tiếp nhận và giải đáp thắc mắc của khách hàng qua điện thoại, email và kênh chat.\nGhi nhận phản hồi, phân loại vấn đề và phối hợp bộ phận kỹ thuật/vận hành xử lý kịp thời.\nChủ động khảo sát mức độ hài lòng và đề xuất cải tiến quy trình hỗ trợ.",
    requirements:
      "Giọng nói dễ nghe, giao tiếp lịch sự và kiên nhẫn\nKỹ năng xử lý tình huống và giải quyết vấn đề tốt\nSử dụng thành thạo tin học văn phòng và công cụ quản lý ticket",
    benefits:
      "Được đào tạo đầy đủ nghiệp vụ sản phẩm trước khi nhận việc\nMôi trường làm việc thân thiện, hỗ trợ lẫn nhau\nChế độ phúc lợi đầy đủ theo quy định",
    suggestedSkills: ["Chăm sóc khách hàng", "Giao tiếp", "Giải quyết vấn đề"],
  },
  {
    id: "hr-admin",
    category: "Hành chính nhân sự",
    title: "Nhân viên Hành chính – Nhân sự",
    industry: "Nhân sự & Hành chính",
    level: "JUNIOR",
    workType: "FULL_TIME",
    description:
      "Hỗ trợ công tác tuyển dụng: đăng tin, sàng lọc hồ sơ và điều phối lịch phỏng vấn.\nQuản lý hồ sơ nhân sự, chấm công, hợp đồng lao động và thủ tục hội nhập nhân viên mới.\nThực hiện các công tác hành chính văn phòng và gắn kết nội bộ.",
    requirements:
      "Tốt nghiệp chuyên ngành Quản trị nhân lực, Quản trị kinh doanh hoặc ngành liên quan\nHiểu biết cơ bản về Luật Lao động và quy trình tuyển dụng\nKỹ năng tổ chức công việc, giao tiếp và bảo mật thông tin tốt",
    benefits:
      "Tiếp cận toàn diện cả mảng tuyển dụng và C&B/hành chính\nMôi trường làm việc minh bạch, văn hóa doanh nghiệp cởi mở\nChế độ bảo hiểm và phúc lợi đầy đủ",
    suggestedSkills: ["Tuyển dụng", "Hành chính nhân sự", "Excel", "Giao tiếp"],
  },
  {
    id: "intern-general",
    category: "Thực tập sinh",
    title: "Thực tập sinh Chuyên môn (Có hướng dẫn 1-1)",
    industry: "Công nghệ thông tin / Phần mềm",
    level: "INTERN",
    workType: "INTERNSHIP",
    description:
      "Tham gia trực tiếp vào dự án thực tế dưới sự hướng dẫn của mentor giàu kinh nghiệm.\nThực hiện các đầu việc được phân công, báo cáo tiến độ và tiếp nhận phản hồi định kỳ.\nHoàn thành đánh giá cuối kỳ để xem xét cơ hội trở thành nhân viên chính thức.",
    requirements:
      "Sinh viên năm 3, năm 4 hoặc mới tốt nghiệp các ngành liên quan\nCó thể làm việc tối thiểu 24 giờ/tuần tại văn phòng hoặc theo lịch linh hoạt\nTinh thần ham học hỏi, chủ động và có trách nhiệm với công việc",
    benefits:
      "Hỗ trợ dấu mộc xác nhận thực tập và hướng dẫn hoàn thiện báo cáo\nĐược mentor kèm cặp trực tiếp trên bài toán thực tế\nCơ hội ký hợp đồng chính thức sau thời gian thực tập",
    suggestedSkills: ["Làm việc nhóm", "Git", "Tin học văn phòng"],
  },
  {
    id: "operations-staff",
    category: "Lao động phổ thông",
    title: "Nhân viên Vận hành / Kho bãi",
    industry: "Logistics & Chuỗi cung ứng",
    level: "FRESHER",
    workType: "FULL_TIME",
    description:
      "Thực hiện tiếp nhận, phân loại, sắp xếp và kiểm đếm hàng hóa theo quy trình kho.\nPhối hợp đóng gói, bàn giao đơn hàng đúng tiến độ và giữ gìn vệ sinh, an toàn lao động.\nBáo cáo kịp thời các trường hợp hàng hóa hư hỏng hoặc chênh lệch tồn kho.",
    requirements:
      "Sức khỏe tốt, chăm chỉ, trung thực và tuân thủ nội quy an toàn lao động\nCó thể làm việc theo ca linh hoạt theo lịch phân công\nKhông yêu cầu kinh nghiệm, sẽ được hướng dẫn quy trình cụ thể",
    benefits:
      "Môi trường làm việc an toàn, trang bị đầy đủ bảo hộ lao động\nTrả lương đúng hạn, chế độ bảo hiểm và phụ cấp theo quy định\nLộ trình nâng bậc tổ trưởng/giám sát kho rõ ràng",
    suggestedSkills: ["Quản lý kho", "An toàn lao động", "Làm việc nhóm"],
  },
];
