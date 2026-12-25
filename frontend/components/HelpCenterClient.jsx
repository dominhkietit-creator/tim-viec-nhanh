"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  ChevronDown,
  Flag,
  Headphones,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";

const CATEGORIES = [
  { key: "all", label: "Tất cả" },
  { key: "account", label: "Tài khoản" },
  { key: "profile", label: "Hồ sơ ứng viên" },
  { key: "cv", label: "CV Builder & Photo Studio" },
  { key: "jobs", label: "Tìm việc" },
  { key: "apply", label: "Ứng tuyển" },
  { key: "privacy", label: "Quyền riêng tư" },
  { key: "employer", label: "Nhà tuyển dụng" },
  { key: "pricing", label: "Gói dịch vụ" },
];

const FAQ_ITEMS = [
  {
    id: "acc-forgot",
    category: "account",
    q: "Tôi quên mật khẩu tài khoản thì lấy lại như thế nào?",
    a: "Truy cập trang Quên mật khẩu, nhập email đã đăng ký để nhận mã OTP gồm 6 chữ số (có hiệu lực 10 phút), sau đó đặt mật khẩu mới tối thiểu 8 ký tự.",
    href: "/forgot-password",
    cta: "Đặt lại mật khẩu",
  },
  {
    id: "acc-change",
    category: "account",
    q: "Làm sao để đổi mật khẩu khi đang đăng nhập?",
    a: "Vào trang Hồ sơ cá nhân, chuyển sang mục Tài khoản & Bảo mật, nhập mật khẩu hiện tại để nhận mã OTP xác nhận và cập nhật mật khẩu mới.",
    href: "/profile",
    cta: "Mở Hồ sơ cá nhân",
  },
  {
    id: "prof-update",
    category: "profile",
    q: "Tôi có thể cập nhật kinh nghiệm, dự án và kỹ năng ở đâu?",
    a: "Trang Hồ sơ cá nhân cho phép bạn quản lý thông tin liên hệ, kinh nghiệm làm việc, học vấn, dự án, chứng chỉ, ngoại ngữ và tự động tính tỷ lệ hoàn thiện hồ sơ.",
    href: "/profile",
    cta: "Cập nhật hồ sơ",
  },
  {
    id: "prof-import",
    category: "profile",
    q: "Tôi có thể chuyển nhanh dữ liệu từ Hồ sơ cá nhân sang CV không?",
    a: "Có. Trong trình tạo CV (CV Builder), bấm nút 'Từ hồ sơ' để chọn chính xác các mục bạn muốn đưa vào CV mà không tự ý ghi đè nội dung đã chỉnh sửa.",
    href: "/cv-templates/builder",
    cta: "Mở CV Builder",
  },
  {
    id: "cv-builder",
    category: "cv",
    q: "Tôi có thể đổi mẫu CV mà không mất nội dung đã viết không?",
    a: "Có. CV Builder hỗ trợ 12 mẫu thiết kế chuyên nghiệp; bạn có thể chuyển đổi qua lại giữa các mẫu, sắp xếp thứ tự mục, hoàn tác/làm lại và xuất PDF A4 trực tiếp từ trình duyệt.",
    href: "/cv-templates",
    cta: "Xem 12 mẫu CV",
  },
  {
    id: "cv-photo",
    category: "cv",
    q: "Photo Studio xử lý ảnh chân dung CV như thế nào?",
    a: "Photo Studio cho phép tải ảnh JPG/PNG/WebP (tối đa 10 MB), cắt theo tỷ lệ 1:1 hoặc 3:4, xoay, chỉnh sáng/tương phản và chọn khung ảnh trực tiếp trên trình duyệt. Bạn có thể xuất PDF ngay hoặc tải ảnh đã chỉnh về máy.",
    href: "/cv-templates/builder",
    cta: "Chỉnh ảnh trên CV",
  },
  {
    id: "cv-versions",
    category: "cv",
    q: "Tôi có thể xem lại hoặc khôi phục phiên bản CV cũ không?",
    a: "Khi đã đăng nhập và lưu CV trên hệ thống, bạn có thể mở mục Lịch sử phiên bản ngay trong CV Builder để xem các mốc cập nhật và khôi phục lại bản mong muốn.",
    href: "/my-jobs",
    cta: "Quản lý CV của tôi",
  },
  {
    id: "jobs-search",
    category: "jobs",
    q: "Làm sao để lọc việc làm theo địa điểm, cấp bậc hoặc lưu tin xem sau?",
    a: "Trang Tìm việc làm cung cấp thanh tìm kiếm theo từ khóa, bộ lọc địa điểm, hình thức làm việc, cấp bậc và sắp xếp. Bạn có thể bấm biểu tượng lưu trên mỗi tin để xem lại ở mục Việc đã lưu.",
    href: "/jobs",
    cta: "Tìm việc làm ngay",
  },
  {
    id: "apply-track",
    category: "apply",
    q: "Tôi theo dõi trạng thái hồ sơ đã ứng tuyển ở đâu?",
    a: "Mục Việc của tôi hiển thị danh sách các tin đã nộp kèm trạng thái công khai do nhà tuyển dụng cập nhật (Đã nộp, Đang xem xét, Phỏng vấn, Đề nghị tuyển dụng...). Bạn cũng có thể rút đơn khi đơn còn ở giai đoạn chờ xử lý.",
    href: "/my-jobs",
    cta: "Xem đơn ứng tuyển",
  },
  {
    id: "apply-pdf",
    category: "apply",
    q: "Sự khác nhau giữa nộp bằng CV đã lưu và tải tệp PDF cá nhân là gì?",
    a: "Khi chọn CV đã lưu, hệ thống gửi bản chụp PDF tiêu chuẩn tại thời điểm ứng tuyển. Nếu muốn giữ nguyên thiết kế riêng từ máy tính, bạn có thể chọn tải lên tệp PDF cá nhân ngay tại màn hình ứng tuyển.",
    href: "/jobs",
    cta: "Khám phá tin tuyển dụng",
  },
  {
    id: "priv-consent",
    category: "privacy",
    q: "Tôi kiểm soát quyền hiển thị hồ sơ và quyền phân tích CV bằng AI ở đâu?",
    a: "Tại mục Quyền riêng tư trong Hồ sơ cá nhân, bạn có thể chủ động bật hoặc tắt quyền cho phép nhà tuyển dụng tìm kiếm hồ sơ cũng như quyền cho phép AI phân tích CV.",
    href: "/profile",
    cta: "Quản lý quyền riêng tư",
  },
  {
    id: "priv-hidden",
    category: "privacy",
    q: "Các mục tôi ẩn trong CV Builder có bị gửi kèm khi ứng tuyển không?",
    a: "Không. Những mục bạn đánh dấu ẩn trong CV Builder được loại khỏi bản xuất PDF và bản chụp ứng tuyển mà không làm mất dữ liệu gốc trong trình soạn thảo.",
    href: "/cv-templates/builder",
    cta: "Mở trình tạo CV",
  },
  {
    id: "emp-start",
    category: "employer",
    q: "Doanh nghiệp bắt đầu đăng tin và quản lý ứng viên như thế nào?",
    a: "Đăng ký tài khoản loại Nhà tuyển dụng, cập nhật hồ sơ doanh nghiệp, gửi hồ sơ xác minh và tạo tin tuyển dụng. Khi tin được duyệt, bạn có thể quản lý hồ sơ qua ATS Kanban, đặt lịch phỏng vấn và gửi Offer.",
    href: "/employers",
    cta: "Giải pháp Nhà tuyển dụng",
  },
  {
    id: "pricing-plans",
    category: "pricing",
    q: "Xem quyền lợi và mức giá các gói dịch vụ hiện hành ở đâu?",
    a: "Trang Gói dịch vụ hiển thị đầy đủ các gói dành cho Ứng viên và Nhà tuyển dụng cùng hạn mức sử dụng thực tế đang được hệ thống áp dụng.",
    href: "/pricing",
    cta: "Xem Gói dịch vụ",
  },
];

function normalizeVi(str = "") {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase();
}

export default function HelpCenterClient() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");

  const filtered = useMemo(() => {
    const q = normalizeVi(query.trim());
    return FAQ_ITEMS.filter((item) => {
      if (category !== "all" && item.category !== category) return false;
      if (!q) return true;
      return normalizeVi(`${item.q} ${item.a}`).includes(q);
    });
  }, [query, category]);

  return (
    <main id="main" className="mx-auto w-full max-w-[1080px] flex-1 px-4 py-8 sm:px-6 sm:py-12">
      {/* Header + Search */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-[#1A73A8]">
            <Headphones size={20} aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#12263F] sm:text-3xl">
              Trung tâm hỗ trợ
            </h1>
            <p className="mt-0.5 text-sm text-slate-600">
              Tra cứu nhanh hướng dẫn sử dụng tài khoản, hồ sơ, CV Builder, ứng tuyển và quản lý tuyển dụng.
            </p>
          </div>
        </div>

        <div className="relative mt-5 max-w-xl">
          <Search
            size={16}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm câu hỏi (ví dụ: đổi mật khẩu, ẩn mục CV, rút đơn, xác minh)…"
            aria-label="Tìm kiếm câu hỏi hỗ trợ"
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-colors focus:border-[#329DD2] focus:bg-white focus:ring-2 focus:ring-[#329DD2]/20"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Xóa từ khóa tìm kiếm"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <X size={15} aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Category Filters */}
        <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Lọc chủ đề hỗ trợ">
          {CATEGORIES.map((cat) => {
            const active = category === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                aria-pressed={active}
                onClick={() => setCategory(cat.key)}
                className={`min-h-[32px] rounded-full border px-3 text-[12px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? "border-[#12263F] bg-[#12263F] text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Results */}
      <section className="mt-6" aria-label="Danh sách câu hỏi thường gặp">
        <p className="mb-3 text-xs font-semibold text-slate-500">
          Hiển thị {filtered.length} câu hỏi phù hợp
        </p>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-sm font-bold text-[#12263F]">Không tìm thấy câu hỏi phù hợp</p>
            <p className="mt-1 text-xs text-slate-600">
              Thử nhập từ khóa ngắn hơn hoặc chọn lại danh mục “Tất cả”.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setCategory("all");
              }}
              className="mt-4 inline-flex min-h-[36px] items-center rounded-full border border-slate-300 bg-white px-4 text-xs font-bold text-[#12263F] hover:bg-slate-50 cursor-pointer"
            >
              Xóa bộ lọc
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((item) => (
              <details
                key={item.id}
                className="group rounded-2xl border border-slate-200 bg-white px-5 py-4"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-[#12263F]">
                  <span>{item.q}</span>
                  <ChevronDown
                    size={17}
                    className="shrink-0 text-slate-400 transition-transform group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{item.a}</p>
                <Link
                  href={item.href}
                  className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-[#1A73A8] hover:underline"
                >
                  <span>{item.cta}</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </Link>
              </details>
            ))}
          </div>
        )}
      </section>

      {/* Phase 6.0C — Recruitment Trust Center */}
      <section
        id="trust-center"
        aria-labelledby="trust-center-heading"
        className="mt-10 scroll-mt-24 rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="flex items-start gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-[#0284C7]">
              <ShieldCheck size={22} aria-hidden="true" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#0369A1]">
                An toàn &amp; Minh bạch tuyển dụng
              </span>
              <h2 id="trust-center-heading" className="mt-0.5 text-xl font-extrabold tracking-tight text-[#12263F] sm:text-2xl">
                Trung tâm An toàn Tuyển dụng
              </h2>
              <p className="mt-1 max-w-2xl text-sm text-slate-600">
                Giải thích minh bạch cách hệ thống hiển thị trạng thái xác minh doanh nghiệp, mức độ lưu ý của tin tuyển dụng và các nguyên tắc giúp ứng viên tự bảo vệ mình.
              </p>
            </div>
          </div>
          <Link
            href="/jobs"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-4 py-1.5 text-xs font-bold text-[#12263F] hover:border-sky-200 hover:bg-sky-50 hover:text-[#0369A1]"
          >
            Xem việc làm đang mở
            <ArrowRight size={13} aria-hidden="true" />
          </Link>
        </div>

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          {/* 1. Verification Statuses */}
          <div className="rounded-2xl border border-slate-200/90 bg-slate-50/50 p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Building2 size={17} className="text-[#0284C7]" aria-hidden="true" />
              <h3 className="text-sm font-extrabold text-[#12263F]">Trạng thái xác minh doanh nghiệp</h3>
            </div>
            <ul className="space-y-2 text-xs leading-relaxed text-slate-700">
              <li>
                <strong className="text-emerald-800">Đã xác minh:</strong> Doanh nghiệp đã cung cấp thông tin pháp nhân (mã số thuế, tài liệu đối chiếu) và được Quản trị viên phê duyệt. <em>Lưu ý: Đã xác minh không đồng nghĩa an toàn tuyệt đối cho mọi thỏa thuận lao động.</em>
              </li>
              <li>
                <strong className="text-amber-800">Đang chờ duyệt / Cần bổ sung:</strong> Doanh nghiệp đã gửi hồ sơ xác minh và đang chờ Quản trị viên kiểm tra.
              </li>
              <li>
                <strong className="text-slate-800">Chưa xác minh:</strong> Doanh nghiệp chưa hoàn tất bước xác minh pháp nhân trên hệ thống. <em>Chưa xác minh không đồng nghĩa lừa đảo</em> — ứng viên nên kiểm tra thêm website, địa chỉ và thông tin liên hệ chính thức.
              </li>
              <li>
                <strong className="text-red-800">Bị từ chối / Thu hồi:</strong> Hồ sơ xác minh không đạt yêu cầu hoặc bị thu hồi sau kiểm duyệt.
              </li>
            </ul>
          </div>

          {/* 2. Job Risk Levels */}
          <div className="rounded-2xl border border-slate-200/90 bg-slate-50/50 p-5 space-y-3">
            <div className="flex items-center gap-2">
              <AlertTriangle size={17} className="text-amber-600" aria-hidden="true" />
              <h3 className="text-sm font-extrabold text-[#12263F]">3 mức độ lưu ý từ Job Risk Engine</h3>
            </div>
            <ul className="space-y-2 text-xs leading-relaxed text-slate-700">
              <li>
                <strong className="text-emerald-800">Ít dấu hiệu cần lưu ý:</strong> Chưa phát hiện tín hiệu rủi ro nổi bật trong dữ liệu hiện có của tin đăng và doanh nghiệp.
              </li>
              <li>
                <strong className="text-amber-800">Cần xác minh thêm:</strong> Tin đăng thiếu thông tin đối chiếu hoặc doanh nghiệp chưa xác minh pháp nhân; bạn nên kiểm tra thêm trước khi ứng tuyển.
              </li>
              <li>
                <strong className="text-red-800">Cần đặc biệt thận trọng:</strong> Nội dung tin xuất hiện các dấu hiệu nhạy cảm (ví dụ đề cập thu phí, đặt cọc, mức thu nhập bất thường hoặc có báo cáo từ ứng viên). Hệ thống <strong>không tự kết luận lừa đảo</strong> mà hiển thị rõ dấu hiệu để bạn chủ động cân nhắc.
              </li>
            </ul>
          </div>
        </div>

        {/* 3. Red Flags + Privacy + Reporting */}
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-5 space-y-2.5">
            <div className="flex items-center gap-2">
              <ShieldAlert size={17} className="text-amber-700" aria-hidden="true" />
              <h3 className="text-sm font-extrabold text-[#12263F]">5 dấu hiệu đáng ngờ cần cảnh giác</h3>
            </div>
            <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-700">
              <li>Yêu cầu chuyển khoản phí giữ chỗ, phí đồng phục, phí hồ sơ hoặc mua sản phẩm trước khi nhận việc.</li>
              <li>Hứa hẹn thu nhập cao bất thường cho vị trí thực tập sinh / chưa yêu cầu kinh nghiệm.</li>
              <li>Liên hệ phỏng vấn qua tài khoản cá nhân thiếu minh bạch, thúc giục chuyển sang ứng dụng nhắn tin lạ.</li>
              <li>Yêu cầu cung cấp mã OTP, mật khẩu ngân hàng, tài khoản ví điện tử hoặc ảnh CCCD 2 mặt quá sớm.</li>
              <li>Mô tả công việc mơ hồ, không rõ địa điểm làm việc hoặc thông tin công ty không thể đối chiếu.</li>
            </ul>
          </div>

          <div
            id="trust-center-report"
            className="rounded-2xl border border-slate-200/90 bg-white p-5 space-y-3 scroll-mt-24"
          >
            <div className="flex items-center gap-2">
              <Lock size={17} className="text-[#0284C7]" aria-hidden="true" />
              <h3 className="text-sm font-extrabold text-[#12263F]">Bảo vệ thông tin &amp; Báo cáo vi phạm</h3>
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              Bạn có thể ẩn các mục nhạy cảm trong CV Builder trước khi nộp và kiểm soát quyền cho phép nhà tuyển dụng tìm kiếm hồ sơ tại mục{" "}
              <Link href="/profile?tab=privacy" className="font-bold text-[#0369A1] hover:underline">
                Quyền riêng tư
              </Link>.
            </p>
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs leading-relaxed text-slate-700 space-y-1.5">
              <p className="flex items-center gap-1.5 font-bold text-[#12263F]">
                <Flag size={13} className="text-red-600" aria-hidden="true" />
                Cách báo cáo tin tuyển dụng đáng ngờ
              </p>
              <p>
                Mở trang chi tiết tin tuyển dụng, bấm nút <strong>Báo cáo tin</strong> (khi đã đăng nhập) và chọn lý do cụ thể. Phản ánh được chuyển trực tiếp vào hàng đợi kiểm duyệt để Quản trị viên xem xét và quyết định ẩn tin thủ công.
              </p>
              <p className="text-[11px] text-slate-500">
                Lưu ý minh bạch: Hệ thống hiện tiếp nhận báo cáo kiểm duyệt tin trong nền tảng và chưa có cổng giải quyết tranh chấp pháp lý tự động.
              </p>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
