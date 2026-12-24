import Link from "next/link";
import {
  ArrowRight,
  FileText,
  GitCompare,
  Image as ImageIcon,
  LayoutTemplate,
  MessagesSquare,
  ScanLine,
  Sparkles,
} from "lucide-react";

export const metadata = {
  title: "Công cụ ứng tuyển — Tìm Việc Nhanh",
  description:
    "Bộ công cụ hỗ trợ ứng viên: tạo CV chuyên nghiệp, chỉnh ảnh chân dung CV, góp ý CV, đối chiếu việc làm và luyện phỏng vấn AI.",
  alternates: { canonical: "/tools" },
};

const TOOLS = [
  {
    href: "/cv-templates/builder",
    icon: FileText,
    badge: "Miễn phí",
    title: "Trình tạo CV chuyên nghiệp",
    desc: "Soạn thảo trực tiếp, kéo thả sắp xếp mục, lưu lịch sử phiên bản và xuất bản in PDF A4 sắc nét.",
    cta: "Tạo CV ngay",
  },
  {
    href: "/cv-templates",
    icon: LayoutTemplate,
    badge: "12 mẫu",
    title: "Thư viện mẫu CV theo ngành",
    desc: "Chọn nhanh giữa các bố cục tối giản (Pure ATS, Ivory) đến hiện đại, sáng tạo (Executive, Blossom, Midnight).",
    cta: "Khám phá mẫu CV",
  },
  {
    href: "/cv-templates/builder?template=executive",
    icon: ImageIcon,
    badge: "Tích hợp CV",
    title: "Chỉnh ảnh chân dung CV (Photo Studio)",
    desc: "Cắt khung 1:1 hoặc 3:4, xoay, chỉnh ánh sáng và đổi khung viền ngay trong trình duyệt trước khi xuất PDF.",
    cta: "Mở Photo Studio",
  },
  {
    href: "/ai-studio?tool=cv#analysis",
    icon: ScanLine,
    badge: "Trợ lý AI",
    title: "Góp ý & phân tích CV",
    desc: "Nhận diện kỹ năng nổi bật từ tệp CV PDF và gợi ý cách diễn đạt rõ ràng, sát yêu cầu nhà tuyển dụng.",
    cta: "Phân tích CV",
  },
  {
    href: "/ai-studio?tool=match#match",
    icon: GitCompare,
    badge: "Trợ lý AI",
    title: "Đối chiếu CV với tin tuyển dụng",
    desc: "So khớp mức độ phù hợp giữa hồ sơ của bạn và tin tuyển dụng cụ thể, chỉ ra các kỹ năng cần bổ sung.",
    cta: "Đối chiếu ngay",
  },
  {
    href: "/ai-studio?tool=interview#interview",
    icon: MessagesSquare,
    badge: "Trợ lý AI",
    title: "Luyện phỏng vấn theo vị trí",
    desc: "Thực hành trả lời câu hỏi phỏng vấn theo cấp độ và loại hình (Kỹ thuật, Hành vi, Kết hợp).",
    cta: "Bắt đầu luyện tập",
  },
];

export default function ToolsPage() {
  return (
    <main id="main" className="mx-auto w-full max-w-[1200px] flex-1 px-4 py-8 sm:px-6 sm:py-12">
      <header className="max-w-2xl">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-bold text-[#1A73A8]">
          <Sparkles size={13} aria-hidden="true" />
          Công cụ ứng tuyển
        </span>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-[#12263F] sm:text-4xl">
          Mọi công cụ cần thiết để chuẩn bị hồ sơ nổi bật
        </h1>
        <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
          Kết hợp trình soạn thảo CV linh hoạt và trợ lý AI để hoàn thiện hồ sơ trước khi gửi tới nhà tuyển dụng.
        </p>
      </header>

      <section className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-label="Danh sách công cụ">
        {TOOLS.map((t) => {
          const Icon = t.icon;
          return (
            <Link
              key={t.title}
              href={t.href}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-[#329DD2]"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex size-10 items-center justify-center rounded-xl bg-sky-50 text-[#1A73A8]">
                    <Icon size={20} aria-hidden="true" />
                  </span>
                  <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                    {t.badge}
                  </span>
                </div>
                <h2 className="mt-4 text-base font-extrabold text-[#12263F] group-hover:text-[#1A73A8]">
                  {t.title}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{t.desc}</p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#1A73A8]">
                {t.cta}
                <ArrowRight size={13} className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </Link>
          );
        })}
      </section>
    </main>
  );
}
