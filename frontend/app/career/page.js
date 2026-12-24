import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  FileText,
  FolderGit2,
  MessagesSquare,
  SearchCheck,
  ShieldAlert,
  Wand2,
} from "lucide-react";

export const metadata = {
  title: "Cẩm nang nghề nghiệp — Tìm Việc Nhanh",
  description:
    "Hướng dẫn thực tế cho sinh viên và người đi làm: viết CV, trình bày dự án, đọc tin tuyển dụng, chuẩn bị phỏng vấn và nhận diện tin tuyển dụng an toàn.",
  alternates: { canonical: "/career" },
};

const GUIDES = [
  {
    id: "viet-cv-sinh-vien",
    icon: FileText,
    tag: "Viết CV",
    title: "Cách viết CV cho sinh viên mới ra trường",
    summary:
      "Tập trung vào học vấn, kỹ năng thực hành, đồ án môn học và hoạt động câu lạc bộ thay vì cố kéo dài kinh nghiệm chưa liên quan.",
    tips: [
      "Giữ CV gọn trong 1 trang A4 nếu kinh nghiệm dưới 2 năm.",
      "Mở đầu mỗi gạch đầu dòng bằng động từ hành động và kết quả cụ thể.",
      "Dùng địa chỉ email chuyên nghiệp và kiểm tra lỗi chính tả trước khi xuất PDF.",
    ],
    href: "/cv-templates",
    cta: "Chọn mẫu CV sinh viên",
  },
  {
    id: "trinh-bay-du-an",
    icon: FolderGit2,
    tag: "Dự án cá nhân",
    title: "Cách trình bày dự án cá nhân gây ấn tượng",
    summary:
      "Nhà tuyển dụng quan tâm bạn đã giải quyết bài toán gì, đảm nhận vai trò nào và công nghệ sử dụng thực tế ra sao.",
    tips: [
      "Nêu rõ quy mô nhóm, vai trò cá nhân và phạm vi tính năng bạn trực tiếp làm.",
      "Gắn liên kết GitHub hoặc bản demo hoạt động được nếu có.",
      "Tránh chỉ liệt kê tên công nghệ mà không giải thích cách áp dụng.",
    ],
    href: "/cv-templates/builder",
    cta: "Thêm dự án vào CV",
  },
  {
    id: "doc-mo-ta-cong-viec",
    icon: SearchCheck,
    tag: "Tìm việc",
    title: "Cách đọc mô tả công việc (JD) hiệu quả",
    summary:
      "Tách bạch yêu cầu bắt buộc và điểm cộng để đánh giá đúng mức độ phù hợp trước khi dành thời gian chuẩn bị hồ sơ.",
    tips: [
      "Đối chiếu 3–5 kỹ năng cốt lõi xuất hiện lặp lại trong mô tả công việc.",
      "Xem kỹ địa điểm, hình thức làm việc, cấp bậc và hạn nộp hồ sơ.",
      "Lưu lại các tin phù hợp để so sánh và điều chỉnh CV sát từng vị trí.",
    ],
    href: "/jobs",
    cta: "Khám phá tin tuyển dụng",
  },
  {
    id: "chuan-bi-phong-van",
    icon: MessagesSquare,
    tag: "Phỏng vấn",
    title: "Chuẩn bị buổi phỏng vấn bài bản",
    summary:
      "Chuẩn bị sẵn 2–3 tình huống thực tế theo cấu trúc Bối cảnh – Nhiệm vụ – Hành động – Kết quả để trả lời mạch lạc, tự tin.",
    tips: [
      "Tìm hiểu sản phẩm, lĩnh vực và mô hình hoạt động của doanh nghiệp.",
      "Chuẩn bị sẵn 2 câu hỏi ngược lại về đội nhóm và kỳ vọng trong 3 tháng đầu.",
      "Kiểm tra micro, camera và đường truyền trước 10 phút nếu phỏng vấn trực tuyến.",
    ],
    href: "/ai-studio?tool=interview#interview",
    cta: "Luyện phỏng vấn AI",
  },
  {
    id: "su-dung-cv-builder",
    icon: Wand2,
    tag: "Công cụ CV",
    title: "Tận dụng CV Builder & Photo Studio đúng cách",
    summary:
      "Giữ bố cục dễ đọc cho cả nhà tuyển dụng lẫn hệ thống lọc hồ sơ, đồng thời chọn ảnh chân dung sáng rõ, lịch sự.",
    tips: [
      "Khi cắt ảnh chân dung, ưu tiên khung đầu và vai, tránh quá nhiều hậu cảnh.",
      "Với các vị trí kỹ thuật hoặc tập đoàn lớn, ưu tiên mẫu chữ rõ ràng như Pure ATS hoặc Ivory.",
      "Kiểm tra bản xem trước PDF trước khi nộp đơn để chắc chắn không ngắt trang xấu.",
    ],
    href: "/cv-templates/builder",
    cta: "Mở trình tạo CV",
  },
  {
    id: "tuyen-dung-an-toan",
    icon: ShieldAlert,
    tag: "An toàn",
    title: "Nhận biết dấu hiệu tuyển dụng đáng ngờ",
    summary:
      "Chủ động bảo vệ thông tin cá nhân và tài chính khi tìm kiếm cơ hội việc làm trực tuyến.",
    tips: [
      "Cảnh giác với yêu cầu đóng phí hồ sơ, cọc đồng phục hoặc chuyển khoản nhận việc.",
      "Ưu tiên doanh nghiệp đã được xác minh, có thông tin địa chỉ và mô tả công việc rõ ràng.",
      "Không chia sẻ mật khẩu tài khoản, mã OTP ngân hàng hoặc ảnh giấy tờ nhạy cảm qua chat lạ.",
    ],
    href: "/companies",
    cta: "Xem doanh nghiệp trên hệ thống",
  },
];

const INTERVIEW_QA = [
  [
    "Bạn từng giải quyết một vấn đề khó trong công việc hoặc đồ án như thế nào?",
    "Chọn một tình huống có kết quả cụ thể. Trình bày ngắn gọn bối cảnh, lựa chọn bạn đưa ra, cách phối hợp với nhóm và bài học rút ra.",
  ],
  [
    "Điều gì khiến bạn quan tâm đến vị trí và doanh nghiệp này?",
    "Liên hệ trực tiếp một nhiệm vụ trong mô tả công việc với thế mạnh hiện tại và định hướng phát triển 1–2 năm tới của bạn.",
  ],
  [
    "Khi nhiều đầu việc cùng đến hạn, bạn sắp xếp thứ tự ưu tiên ra sao?",
    "Nêu tiêu chí phân loại mức độ quan trọng và khẩn cấp, kèm một ví dụ thực tế về cách bạn trao đổi sớm khi cần điều chỉnh tiến độ.",
  ],
];

export default function CareerGuidePage() {
  return (
    <main id="main" className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 sm:px-6 sm:py-12">
      <header className="max-w-2xl">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-bold text-[#1A73A8]">
          <BookOpen size={13} aria-hidden="true" />
          Cẩm nang nghề nghiệp
        </span>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-[#12263F] sm:text-4xl">
          Hướng dẫn thực tế từ chuẩn bị CV đến phỏng vấn an toàn
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
          Tập hợp các nguyên tắc gọn gàng, dễ áp dụng ngay cho sinh viên và ứng viên đang tìm việc.
        </p>
      </header>

      <section className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3" aria-label="Chủ đề hướng dẫn">
        {GUIDES.map((g) => {
          const Icon = g.icon;
          return (
            <article
              key={g.id}
              id={g.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 scroll-mt-24"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex size-9 items-center justify-center rounded-xl bg-sky-50 text-[#1A73A8]">
                    <Icon size={18} aria-hidden="true" />
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                    {g.tag}
                  </span>
                </div>
                <h2 className="mt-3.5 text-base font-extrabold text-[#12263F]">{g.title}</h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">{g.summary}</p>
                <ul className="mt-3 space-y-1.5 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-700">
                  {g.tips.map((tip) => (
                    <li key={tip} className="flex items-start gap-2">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-[#329DD2]" aria-hidden="true" />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link
                href={g.href}
                className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#1A73A8] hover:underline"
              >
                <span>{g.cta}</span>
                <ArrowRight size={13} aria-hidden="true" />
              </Link>
            </article>
          );
        })}
      </section>

      <section id="cau-hoi-phong-van" className="mt-12 scroll-mt-20">
        <h2 className="text-xl font-extrabold tracking-tight text-[#12263F] sm:text-2xl">
          Câu hỏi phỏng vấn thường gặp
        </h2>
        <div className="mt-4 max-w-3xl space-y-3">
          {INTERVIEW_QA.map(([question, answer]) => (
            <details key={question} className="group rounded-2xl border border-slate-200 bg-white px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-[#12263F]">
                <span>{question}</span>
                <ChevronDown
                  size={17}
                  className="shrink-0 text-slate-400 transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{answer}</p>
            </details>
          ))}
        </div>
      </section>
    </main>
  );
}
