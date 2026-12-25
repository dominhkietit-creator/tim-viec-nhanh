"use client";

import { useState } from "react";
import { Button, PageHeader, PortalEmptyState } from "@/components/portal-ui";
import { RecruiterJobForm } from "@/components/recruiter-job-form";
import { useStore } from "@/lib/store";
import { useSession } from "@/lib/hooks";

export default function EditJobClient() {
  const session = useSession();
  const jobs = useStore((s) => s.jobs);
  const [jobId] = useState(() => {
    if (typeof window === "undefined") return 0;
    try {
      return Number(new URLSearchParams(window.location.search).get("id")) || 0;
    } catch {
      return 0;
    }
  });

  const job = jobs.find((j) => j.id === jobId && j.companyId === session?.companyId);

  if (!job) {
    return (
      <>
        <PageHeader eyebrow="Quản lý tin tuyển dụng" title="Chỉnh sửa tin tuyển dụng" />
        <PortalEmptyState
          title="Không tìm thấy tin tuyển dụng"
          description="Tin không tồn tại hoặc không thuộc doanh nghiệp của bạn."
          action={<Button href="/recruiter/jobs">Quay lại danh sách tin</Button>}
        />
      </>
    );
  }

  return <RecruiterJobForm key={`${job.id}-${job.version}`} mode="edit" initialJob={job} />;
}
