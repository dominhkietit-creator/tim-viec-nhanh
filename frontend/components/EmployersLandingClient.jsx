"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BriefcaseBusiness,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  FileCheck2,
  History,
  Kanban,
  MessageSquareText,
  ShieldCheck,
  Users,
} from "lucide-react";
import { apiRequest } from "@/lib/apiClient";

const SHOWCASE_TABS = [
  {
    key: "dashboard",
    label: "Dashboard",
    title: "Tổng quan tuyển dụng theo thời gian thực",
    desc: "Nắm bắt ngay số tin đang hiển thị, hồ sơ chờ sàng lọc, lịch phỏng vấn tuần này và tỷ lệ chuyển đổi giữa các vòng.",
    icon: BarChart3,
    bullets: [
      "Theo dõi phễu ứng tuyển từ lúc nhận hồ sơ đến khi xác nhận tuyển",
      "Nhắc việc ưu tiên: hồ sơ mới, lịch phỏng vấn sắp diễn ra, tin sắp hết hạn",
      "Giám sát hạn mức tin đăng theo gói dịch vụ doanh nghiệp",
    ],
  },
  {
    key: "ats",
    label: "ATS Kanban",
    title: "Quản lý hồ sơ ứng viên trực quan hai chế độ",
    desc: "Chuyển đổi linh hoạt giữa bảng danh sách chi tiết và bảng Kanban kéo thả để cả nhóm tuyển dụng phối hợp đồng bộ.",
    icon: Kanban,
    bullets: [
      "Kéo thả trạng thái hồ sơ qua từng giai đoạn có kiểm soát quyền",
      "Xem CV, chấm điểm đánh giá nội bộ và lưu ghi chú riêng theo từng ứng viên",
      "Ghi nhận lịch sử thay đổi trạng thái minh bạch, tránh sót hồ sơ",
    ],
  },
  {
    key: "jobs",
    label: "Quản lý tin",
    title: "Vòng đời tin tuyển dụng đầy đủ, rõ ràng",
    desc: "Soạn thảo, lưu nháp, xem trước, gửi kiểm duyệt, sao chép tin cũ và gia hạn tin chỉ trong vài thao tác.",
    icon: BriefcaseBusiness,
    bullets: [
      "Theo dõi trạng thái kiểm duyệt và lý do cần bổ sung (nếu có)",
      "Đóng, mở lại hoặc gia hạn hạn nộp theo quy tắc gói dịch vụ",
      "Điều hướng trực tiếp từ từng tin sang danh sách ứng viên tương ứng",
    ],
  },
  {
    key: "interviews",
    label: "Lịch phỏng vấn",
    title: "Lên lịch và đánh giá phỏng vấn tập trung",
    desc: "Tạo lịch phỏng vấn trực tuyến hoặc trực tiếp, gửi thông tin rõ ràng cho ứng viên và tổng hợp phản hồi sau buổi trao đổi.",
    icon: CalendarClock,
    bullets: [
      "Quản lý lịch phỏng vấn theo ngày, đổi lịch hoặc hủy có ghi nhận lý do",
      "Gắn đường dẫn phòng họp trực tuyến hoặc địa điểm công ty",
      "Lưu nhận xét chuyên môn và đề xuất vòng tiếp theo ngay trên hồ sơ",
    ],
  },
  {
    key: "offers",
    label: "Quản lý Offer",
    title: "Tạo thư mời và theo dõi xác nhận nhận việc",
    desc: "Chuẩn hóa mức lương đề nghị, ngày nhận việc, hạn phản hồi và trạng thái đồng ý hoặc thu hồi Offer trên một màn hình.",
    icon: FileCheck2,
    bullets: [
      "Quản lý toàn bộ thư mời đã gửi, đang chờ phản hồi hoặc đã xác nhận",
      "Hỗ trợ thu hồi Offer cũ và phát hành thư mời thay thế khi cần điều chỉnh",
      "Xác nhận tuyển dụng thành công ngay khi ứng viên chấp nhận đề nghị",
    ],
  },
];

const JOURNEY_STEPS = [
  {
    step: "01",
    label: "Đăng tin",
    title: "Tạo tin chuẩn chỉnh & gửi kiểm duyệt",
    detail: "Điền mô tả công việc, yêu cầu kỹ năng, khoảng lương và hạn nộp. Lưu nháp hoặc sao chép từ tin cũ để tiết kiệm thời gian.",
  },
  {
    step: "02",
    label: "Nhận hồ sơ",
    title: "Tập trung hồ sơ & bản chụp CV",
    detail: "Mọi đơn ứng tuyển được gom theo từng vị trí cùng bản chụp CV tại thời điểm ứng viên nộp để đảm bảo nhất quán.",
  },
  {
    step: "03",
    label: "Sàng lọc",
    title: "Đánh dấu tiềm năng & ghi chú nội bộ",
    detail: "Lọc ứng viên theo trạng thái, chấm điểm đánh giá và lưu ghi chú trao đổi nội bộ mà không ảnh hưởng đến ứng viên.",
  },
  {
    step: "04",
    label: "Phỏng vấn",
    title: "Đặt lịch & tổng hợp nhận xét",
    detail: "Thiết lập thời gian, thời lượng, hình thức phỏng vấn và lưu lại đánh giá sau mỗi buổi trao đổi ngay trong hồ sơ.",
  },
  {
    step: "05",
    label: "Thư mời",
    title: "Phát hành Offer rõ ràng, minh bạch",
    detail: "Gửi đề nghị tuyển dụng với thông tin lương, ngày bắt đầu và thời hạn xác nhận; theo dõi phản hồi trực tiếp.",
  },
  {
    step: "06",
    label: "Tuyển dụng",
    title: "Xác nhận nhận việc & đo lường hiệu quả",
    detail: "Hoàn tất chuyển trạng thái Đã tuyển và theo dõi báo cáo hiệu quả tuyển dụng theo từng chiến dịch trên Dashboard.",
  },
];

const CORE_FEATURES = [
  {
    icon: Users,
    title: "Quản lý ứng viên tập trung",
    desc: "Xem đầy đủ danh sách hồ sơ theo từng tin tuyển dụng với tìm kiếm, bộ lọc trạng thái và bảng Kanban trực quan.",
  },
  {
    icon: History,
    title: "Lịch sử xử lý minh bạch",
    desc: "Ghi nhận đầy đủ các mốc chuyển trạng thái hồ sơ giúp nhóm tuyển dụng dễ dàng đối chiếu khi bàn giao.",
  },
  {
    icon: MessageSquareText,
    title: "Ghi chú & đánh giá nội bộ",
    desc: "Lưu nhận xét chuyên môn, chấm điểm và đánh dấu ứng viên tiềm năng ngay trong ngăn chi tiết hồ sơ.",
  },
  {
    icon: CalendarClock,
    title: "Lên lịch phỏng vấn linh hoạt",
    desc: "Đặt lịch, đổi lịch phỏng vấn trực tiếp hoặc trực tuyến và lưu phản hồi phỏng vấn ngay trên từng ứng viên.",
  },
  {
    icon: FileCheck2,
    title: "Quản lý Offer có kiểm soát",
    desc: "Theo dõi trạng thái thư mời, thu hồi khi cần điều chỉnh và xác nhận tuyển dụng thành công đúng quy trình.",
  },
  {
    icon: ShieldCheck,
    title: "Xác minh doanh nghiệp uy tín",
    desc: "Gửi hồ sơ xác minh doanh nghiệp và theo dõi lịch sử xét duyệt để gia tăng độ tin cậy với ứng viên.",
  },
];

const EMPLOYER_FAQS = [
  {
    q: "Doanh nghiệp cần làm gì để bắt đầu đăng tin tuyển dụng?",
    a: "Bạn chỉ cần tạo tài khoản Nhà tuyển dụng, hoàn thiện thông tin doanh nghiệp và gửi hồ sơ xác minh. Sau khi tạo tin, tin sẽ được kiểm duyệt trước khi hiển thị công khai.",
  },
  {
    q: "Hồ sơ ứng viên và ghi chú nội bộ có bị hiển thị cho ứng viên không?",
    a: "Không. Ghi chú nội bộ, điểm đánh giá của nhà tuyển dụng và dữ liệu xử lý nội bộ chỉ hiển thị trong không gian doanh nghiệp. Ứng viên chỉ nhìn thấy trạng thái công khai phù hợp.",
  },
  {
    q: "Tôi có thể quản lý nhiều vị trí tuyển dụng cùng lúc không?",
    a: "Có. Số lượng tin đang hiển thị đồng thời phụ thuộc vào hạn mức gói dịch vụ hiện tại của doanh nghiệp; bạn có thể đóng hoặc sao chép tin bất kỳ lúc nào.",
  },
  {
    q: "Nếu cần nâng cấp gói dịch vụ hoặc kiểm tra hạn mức thì xem ở đâu?",
    a: "Sau khi đăng nhập tài khoản Nhà tuyển dụng, mục Gói dịch vụ hiển thị đầy đủ hạn mức tin đang hoạt động, lượt khám phá hồ sơ và các gói đang áp dụng.",
  },
];

function formatVnd(amount) {
  if (amount == null) return "Liên hệ";
  if (Number(amount) === 0) return "Miễn phí";
  return `${Number(amount).toLocaleString("vi-VN")} đ`;
}

function ShowcaseMockup({ tabKey }) {
  if (tabKey === "ats") {
    const cols = [
      { name: "Mới ứng tuyển", count: 4, cards: ["Nguyễn Minh Anh · Frontend", "Trần Quốc Bảo · Java"] },
      { name: "Phỏng vấn", count: 2, cards: ["Lê Thu Hà · Product Analyst"] },
      { name: "Thư mời", count: 1, cards: ["Phạm Gia Huy · Backend"] },
    ];
    return (
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {cols.map((col) => (
          <div key={col.name} className="rounded-xl border border-slate-200 bg-slate-50/90 p-2.5">
            <div className="mb-2 flex items-center justify-between text-[11px] font-bold text-[#12263F]">
              <span>{col.name}</span>
              <span className="rounded-full bg-white px-2 py-0.5 text-[10px] text-slate-600 border border-slate-200">{col.count}</span>
            </div>
            <div className="space-y-1.5">
              {col.cards.map((c) => (
                <div key={c} className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-[11px] font-semibold text-slate-700 shadow-2xs">
                  {c}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (tabKey === "jobs") {
    const rows = [
      { title: "Kỹ sư Backend Java (Spring Boot)", status: "Đang hiển thị", tone: "bg-emerald-50 text-emerald-700 border-emerald-200" },
      { title: "Chuyên viên Phân tích Dữ liệu", status: "Chờ duyệt", tone: "bg-amber-50 text-amber-700 border-amber-200" },
      { title: "Thực tập sinh Frontend React", status: "Bản nháp", tone: "bg-slate-100 text-slate-600 border-slate-200" },
    ];
    return (
      <div className="space-y-2">
        {rows.map((r) => (
          <div key={r.title} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
            <span className="text-xs font-bold text-[#12263F]">{r.title}</span>
            <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${r.tone}`}>{r.status}</span>
          </div>
        ))}
      </div>
    );
  }

  if (tabKey === "interviews") {
    const slots = [
      { time: "09:30 · Thứ 5", candidate: "Lê Thu Hà — Vòng chuyên môn", mode: "Trực tuyến" },
      { time: "14:00 · Thứ 6", candidate: "Phạm Gia Huy — Trao đổi Offer", mode: "Tại văn phòng" },
    ];
    return (
      <div className="space-y-2.5">
        {slots.map((s) => (
          <div key={s.candidate} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-3">
            <div>
              <p className="text-[11px] font-bold text-[#1A73A8]">{s.time}</p>
              <p className="text-xs font-bold text-[#12263F]">{s.candidate}</p>
            </div>
            <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#1A73A8] border border-sky-200">{s.mode}</span>
          </div>
        ))}
      </div>
    );
  }

  if (tabKey === "offers") {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-extrabold text-[#12263F]">Thư mời tuyển dụng · Kỹ sư Backend</p>
            <p className="text-[11px] text-slate-600">Ứng viên: Phạm Gia Huy · Ngày nhận việc dự kiến</p>
          </div>
          <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
            Đã gửi Offer
          </span>
        </div>
        <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-2.5 text-[11px] font-semibold text-slate-600">
          <span className="rounded-lg bg-slate-50 px-2.5 py-1 border border-slate-200">Lịch sử phản hồi rõ ràng</span>
          <span className="rounded-lg bg-slate-50 px-2.5 py-1 border border-slate-200">Xác nhận tuyển 1 bước</span>
        </div>
      </div>
    );
  }

  // Default: Dashboard preview
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: "Tin đang mở", val: "08" },
          { label: "Hồ sơ mới", val: "24" },
          { label: "Lịch tuần này", val: "05" },
        ].map((k) => (
          <div key={k.label} className="rounded-xl border border-slate-200 bg-white p-2.5">
            <p className="text-[10px] font-semibold text-slate-500">{k.label}</p>
            <p className="mt-0.5 text-lg font-extrabold tabular-nums text-[#12263F]">{k.val}</p>
          </div>
        ))}
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-3">
        <p className="mb-2 text-[11px] font-bold text-[#12263F]">Tiến độ phễu tuyển dụng</p>
        <div className="space-y-1.5">
          {[
            { name: "Ứng tuyển", pct: "100%" },
            { name: "Sàng lọc", pct: "68%" },
            { name: "Phỏng vấn", pct: "36%" },
            { name: "Thư mời", pct: "18%" },
          ].map((b) => (
            <div key={b.name} className="flex items-center gap-2 text-[11px]">
              <span className="w-20 shrink-0 text-slate-600">{b.name}</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-[#329DD2]" style={{ width: b.pct }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function EmployersLandingClient() {
  const [activeTab, setActiveTab] = useState("dashboard");
  const [activeStep, setActiveStep] = useState(0);
  const [recruiterPlans, setRecruiterPlans] = useState([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [plansError, setPlansError] = useState(false);

  useEffect(() => {
    const abort = new AbortController();
    apiRequest("/api/plans", { signal: abort.signal })
      .then((res) => {
        if (abort.signal.aborted) return;
        const list = Array.isArray(res) ? res : Array.isArray(res?.data) ? res.data : [];
        const filtered = list.filter((p) => p.targetRole === "RECRUITER" && p.isActive !== false);
        setRecruiterPlans(filtered);
        setPlansError(false);
      })
      .catch(() => {
        if (!abort.signal.aborted) setPlansError(true);
      })
      .finally(() => {
        if (!abort.signal.aborted) setPlansLoading(false);
      });
    return () => abort.abort();
  }, []);

  const currentTab = SHOWCASE_TABS.find((t) => t.key === activeTab) || SHOWCASE_TABS[0];
  const currentJourney = JOURNEY_STEPS[activeStep] || JOURNEY_STEPS[0];

  return (
    <main id="main" className="bg-canvas text-ink">
      {/* A. HERO */}
      <section className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-center gap-8 px-4 py-10 sm:px-6 md:py-14 lg:grid-cols-12 lg:gap-10 lg:py-16">
          <div className="lg:col-span-6">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-3 py-1 text-xs font-bold text-[#1A73A8]">
              <BriefcaseBusiness size={13} aria-hidden="true" />
              Giải pháp cho Nhà tuyển dụng
            </span>
            <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[#12263F] sm:text-4xl sm:leading-[1.16]">
              Quản lý tuyển dụng tập trung từ đăng tin đến thư mời nhận việc
            </h1>
            <p className="mt-3.5 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
              Đăng tin tuyển dụng, sàng lọc hồ sơ trên bảng Kanban, đặt lịch phỏng vấn và theo dõi Offer trong một không gian làm việc gọn gàng, minh bạch cho doanh nghiệp.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href="/register?role=RECRUITER&next=/recruiter"
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-[#329DD2] px-6 text-sm font-bold text-white shadow-sm transition-colors hover:bg-[#2388BC] sm:flex-none"
                >
                  <span>Đăng ký tuyển dụng</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
                <Link
                  href="/login?next=/recruiter"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-slate-300 bg-white px-5 text-sm font-bold text-[#12263F] transition-colors hover:border-slate-400 hover:bg-slate-50"
                >
                  Đăng nhập
                </Link>
              </div>
              <a
                href="#giai-phap"
                className="inline-flex min-h-[36px] w-fit items-center px-1 text-sm font-semibold text-[#1A73A8] hover:underline sm:px-2"
              >
                Xem tính năng
              </a>
            </div>
            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-slate-600">
              <li className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-emerald-600 shrink-0" aria-hidden="true" />
                ATS bảng danh sách &amp; Kanban
              </li>
              <li className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-emerald-600 shrink-0" aria-hidden="true" />
                Lịch phỏng vấn &amp; Offer tập trung
              </li>
              <li className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-emerald-600 shrink-0" aria-hidden="true" />
                Xác minh doanh nghiệp minh bạch
              </li>
            </ul>
          </div>

          {/* Right Product Preview Mockup (lightweight HTML/CSS, zero private API calls) */}
          <div className="lg:col-span-6">
            <div className="rounded-2xl border border-slate-200 bg-[#F7F9FC] p-4 shadow-sm sm:p-5">
              <div className="mb-3 flex items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full bg-slate-300" aria-hidden="true" />
                  <span className="size-2.5 rounded-full bg-slate-300" aria-hidden="true" />
                  <span className="text-xs font-bold text-[#12263F]">Recruiter Workspace · ATS</span>
                </div>
                <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[10px] font-semibold text-slate-500">
                  Giao diện minh họa
                </span>
              </div>
              <ShowcaseMockup tabKey="dashboard" />
              <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3">
                <div className="flex items-center justify-between text-[11px] font-bold text-[#12263F]">
                  <span>Hồ sơ cần xử lý</span>
                  <span className="text-[#1A73A8]">ATS Kanban</span>
                </div>
                <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  <div className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-700 border border-slate-100">
                    <span className="font-bold text-[#12263F]">Nguyễn Minh Anh</span> · Sàng lọc
                  </div>
                  <div className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-700 border border-slate-100">
                    <span className="font-bold text-[#12263F]">Phạm Gia Huy</span> · Phỏng vấn
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* B. PRODUCT SHOWCASE */}
      <section id="giai-phap" className="scroll-mt-20 mx-auto max-w-[1200px] px-4 py-12 sm:px-6 md:py-16">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-wider text-[#1A73A8]">Trải nghiệm sản phẩm</p>
          <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#12263F] sm:text-3xl">
            Bộ công cụ đầy đủ cho đội ngũ nhân sự
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Chọn từng phân hệ bên dưới để xem cách Tìm Việc Nhanh tổ chức quy trình tuyển dụng thực tế.
          </p>
        </div>

        {/* Interactive Tab Bar */}
        <div
          role="tablist"
          aria-label="Phân hệ Recruiter Portal"
          className="mt-6 flex flex-wrap gap-2"
        >
          {SHOWCASE_TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(t.key)}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-full border px-4 text-xs font-bold transition-colors cursor-pointer sm:text-sm ${
                  active
                    ? "border-[#12263F] bg-[#12263F] text-white"
                    : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <Icon size={15} aria-hidden="true" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Active Showcase Panel */}
        <div className="mt-5 grid grid-cols-1 items-center gap-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h3 className="text-lg font-extrabold text-[#12263F] sm:text-xl">{currentTab.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{currentTab.desc}</p>
            <ul className="mt-4 space-y-2.5">
              {currentTab.bullets.map((b) => (
                <li key={b} className="flex items-start gap-2 text-sm text-slate-700">
                  <Check size={16} className="mt-0.5 shrink-0 text-[#329DD2]" aria-hidden="true" />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-xl border border-slate-200/90 bg-[#F7F9FC] p-4 lg:col-span-7">
            <div className="mb-3 flex items-center justify-between text-[11px] font-semibold text-slate-500">
              <span>Mô phỏng {currentTab.label}</span>
              <span>Dữ liệu minh họa</span>
            </div>
            <ShowcaseMockup tabKey={currentTab.key} />
          </div>
        </div>
      </section>

      {/* C. RECRUITMENT JOURNEY */}
      <section className="border-y border-slate-200/80 bg-white">
        <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 md:py-16">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-[#1A73A8]">Quy trình khép kín</p>
            <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#12263F] sm:text-3xl">
              6 bước tuyển dụng liền mạch trên một nền tảng
            </h2>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {JOURNEY_STEPS.map((item, idx) => {
              const active = idx === activeStep;
              return (
                <button
                  key={item.step}
                  type="button"
                  onClick={() => setActiveStep(idx)}
                  aria-pressed={active}
                  className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                    active
                      ? "border-[#329DD2] bg-sky-50/70"
                      : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                  }`}
                >
                  <span className={`font-mono text-xs font-bold ${active ? "text-[#1A73A8]" : "text-slate-400"}`}>
                    {item.step}
                  </span>
                  <span className="mt-1 text-sm font-extrabold text-[#12263F]">{item.label}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-4 rounded-2xl border border-slate-200 bg-[#F7F9FC] p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#12263F] px-2.5 py-0.5 font-mono text-xs font-bold text-white">
                Bước {currentJourney.step}
              </span>
              <h3 className="text-base font-extrabold text-[#12263F] sm:text-lg">{currentJourney.title}</h3>
            </div>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-600">{currentJourney.detail}</p>
          </div>
        </div>
      </section>

      {/* D. FEATURE SECTIONS */}
      <section className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 md:py-16">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-wider text-[#1A73A8]">Tính năng thực tế</p>
          <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#12263F] sm:text-3xl">
            Thiết kế cho nhu cầu vận hành hàng ngày
          </h2>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CORE_FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <article key={f.title} className="rounded-2xl border border-slate-200 bg-white p-5">
                <span className="inline-flex size-10 items-center justify-center rounded-xl bg-sky-50 text-[#1A73A8]">
                  <Icon size={20} aria-hidden="true" />
                </span>
                <h3 className="mt-3.5 text-base font-extrabold text-[#12263F]">{f.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{f.desc}</p>
              </article>
            );
          })}
        </div>
      </section>

      {/* E. PRICING (Live GET /api/plans — zero hardcoded prices) */}
      <section id="bang-gia" className="border-y border-slate-200/80 bg-white">
        <div className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 md:py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[#1A73A8]">Gói dịch vụ doanh nghiệp</p>
              <h2 className="mt-1.5 text-2xl font-extrabold tracking-tight text-[#12263F] sm:text-3xl">
                Minh bạch quyền lợi và hạn mức sử dụng
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Thông tin gói và giá áp dụng được đồng bộ trực tiếp từ hệ thống.
              </p>
            </div>
            <Link href="/pricing" className="text-sm font-bold text-[#1A73A8] hover:underline">
              Xem tất cả gói dịch vụ →
            </Link>
          </div>

          <div className="mt-7">
            {plansLoading ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="h-52 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />
                <div className="h-52 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />
              </div>
            ) : plansError || recruiterPlans.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-[#F7F9FC] p-6 text-sm text-slate-600">
                <p>Hiện chưa tải được danh sách gói doanh nghiệp. Bạn có thể đăng nhập hoặc xem trực tiếp tại trang Gói dịch vụ.</p>
                <Link href="/pricing" className="mt-3 inline-flex font-bold text-[#1A73A8] hover:underline">
                  Mở trang Gói dịch vụ →
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {recruiterPlans.map((plan) => (
                  <article
                    key={plan.id || plan.code}
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-[#F7F9FC] p-6"
                  >
                    <div>
                      <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#1A73A8]">
                        <ClipboardCheck size={12} aria-hidden="true" />
                        Nhà tuyển dụng
                      </span>
                      <h3 className="mt-3 text-lg font-extrabold text-[#12263F]">{plan.name}</h3>
                      <p className="mt-2 flex items-baseline gap-1.5">
                        <span className="text-2xl font-extrabold tabular-nums text-[#12263F]">
                          {formatVnd(plan.priceVnd)}
                        </span>
                        {plan.durationDays > 0 && (
                          <span className="text-xs font-medium text-slate-500">/ {plan.durationDays} ngày</span>
                        )}
                      </p>
                      <ul className="mt-4 space-y-2 border-t border-slate-200 pt-4 text-sm text-slate-700">
                        <li className="flex items-center gap-2">
                          <Check size={15} className="text-emerald-600 shrink-0" aria-hidden="true" />
                          Tối đa <strong className="font-bold">{plan.maxActiveJobs ?? 0}</strong> tin tuyển dụng đang hoạt động
                        </li>
                        <li className="flex items-center gap-2">
                          <Check size={15} className="text-emerald-600 shrink-0" aria-hidden="true" />
                          <strong className="font-bold">{plan.maxCandidateDiscoveryViews ?? 0}</strong> lượt khám phá hồ sơ ứng viên
                        </li>
                        <li className="flex items-center gap-2">
                          <Check size={15} className="text-emerald-600 shrink-0" aria-hidden="true" />
                          Đầy đủ ATS Kanban, Lịch phỏng vấn &amp; Quản lý Offer
                        </li>
                      </ul>
                    </div>
                    <Link
                      href="/register?next=/recruiter/subscription"
                      className="mt-6 inline-flex min-h-[42px] w-full items-center justify-center rounded-xl bg-[#12263F] px-4 text-sm font-bold text-white transition-colors hover:bg-[#1E3A5F]"
                    >
                      Bắt đầu với gói này
                    </Link>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* F. FAQ + FINAL CTA */}
      <section className="mx-auto max-w-[1200px] px-4 py-12 sm:px-6 md:py-16">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <h2 className="text-2xl font-extrabold tracking-tight text-[#12263F]">Câu hỏi thường gặp</h2>
            <div className="mt-5 space-y-3">
              {EMPLOYER_FAQS.map((item) => (
                <details
                  key={item.q}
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
                </details>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-[#12263F] p-6 text-white sm:p-7">
              <h2 className="text-xl font-extrabold leading-snug">
                Sẵn sàng chuẩn hóa quy trình tuyển dụng của doanh nghiệp bạn?
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-200">
                Tạo tài khoản Nhà tuyển dụng để đăng tin, quản lý hồ sơ trên ATS và theo dõi toàn bộ tiến trình tuyển dụng tập trung.
              </p>
              <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
                <Link
                  href="/register?next=/recruiter"
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full bg-[#329DD2] px-5 text-sm font-bold text-white transition-colors hover:bg-[#2388BC]"
                >
                  Tạo tài khoản tuyển dụng
                </Link>
                <Link
                  href="/login?next=/recruiter"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-white/30 px-5 text-sm font-bold text-white transition-colors hover:bg-white/10"
                >
                  Đăng nhập
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
