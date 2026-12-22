"use client";

import { useState } from "react";
import Link from "next/link";
import { JOBS } from "@/lib/mockData";
import { useSavedJobs } from "@/lib/useSavedJobs";
import JobCard from "@/components/JobCard";
import ApplyModal from "@/components/ApplyModal";
import { HeartIcon, ArrowRightIcon } from "@/components/Icons";

export default function SavedJobsPage() {
  const { savedIds, toggleSave } = useSavedJobs();
  const [applyingJob, setApplyingJob] = useState(null);

  const savedJobs = JOBS.filter((j) => savedIds.includes(j.id));

  return (
    <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-line bg-surface p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-red-soft text-brand-red">
            <HeartIcon filled className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-[#12263F]">
              Việc làm đã lưu ({savedJobs.length})
            </h1>
            <p className="text-sm text-ink-secondary">
              Danh sách công việc bạn đánh dấu yêu thích để theo dõi và ứng tuyển sau.
            </p>
          </div>
        </div>
        <Link
          href="/jobs"
          className="inline-flex items-center gap-1.5 rounded-full bg-brand-blue px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-blue-hover"
        >
          Tìm thêm việc làm
          <ArrowRightIcon className="h-3.5 w-3.5" />
        </Link>
      </div>

      {savedJobs.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-line bg-surface p-12 text-center">
          <p className="text-base font-extrabold text-ink">Bạn chưa lưu việc làm nào</p>
          <p className="mt-1 text-sm text-ink-secondary">
            Nhấn biểu tượng trái tim trên bất kỳ tin tuyển dụng nào để lưu tại đây.
          </p>
          <Link
            href="/"
            className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-brand-red px-5 py-2.5 text-xs font-bold text-white hover:bg-brand-red-hover"
          >
            Quay về Trang chủ
          </Link>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {savedJobs.map((job) => (
            <JobCard
              key={job.id}
              job={job}
              saved
              onToggleSave={toggleSave}
              onApply={setApplyingJob}
            />
          ))}
        </div>
      )}

      <ApplyModal job={applyingJob} onClose={() => setApplyingJob(null)} />
    </main>
  );
}
