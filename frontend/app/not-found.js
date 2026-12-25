import Link from "next/link";
import { ArrowLeft, Search } from "lucide-react";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 py-20 text-center">
      <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
        404 · Không tìm thấy trang
      </span>
      <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
        Trang bạn tìm kiếm không tồn tại
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        Liên kết có thể đã thay đổi hoặc tin tuyển dụng đã hết hạn. Bạn có thể quay về trang chủ hoặc tìm việc làm mới nhất.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          Về trang chủ
        </Link>
        <Link
          href="/jobs"
          className="inline-flex items-center gap-2 rounded-xl bg-primary-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-700"
        >
          <Search className="size-4" aria-hidden="true" />
          Tìm việc làm
        </Link>
      </div>
    </main>
  );
}
