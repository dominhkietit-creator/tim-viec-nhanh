"use client";

import { useMemo, useState } from "react";
import { Mail, Phone, RotateCcw, Search, Send } from "lucide-react";
import {
  Button, Card, PageHeader, PortalConfirmModal, PortalEmptyState, PortalPagination,
  StatusBadge, Table, Tabs, Td, Th,
} from "@/components/portal-ui";
import { useStore, cancelInvitation } from "@/lib/store";
import { useSession } from "@/lib/hooks";
import { INVITE_STATUS, formatDateTime } from "@/lib/format";

const PAGE_SIZE = 10;

export default function RecruiterInvitations() {
  const session = useSession();
  const all = useStore((s) => s.invitations);
  const jobs = useStore((s) => s.jobs);
  const cands = useStore((s) => s.candidates);
  const [tab, setTab] = useState("ALL");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const handleConfirmCancel = async () => {
    if (!cancelTarget || busyId !== null) return;
    setBusyId(cancelTarget.id);
    const res = await cancelInvitation(cancelTarget.id);
    setBusyId(null);
    if (res?.ok || res?.status === 409) {
      setCancelTarget(null);
    }
  };

  const mine = useMemo(
    () => all.filter((i) => i.recruiterId === session.id),
    [all, session.id]
  );

  const filtered = useMemo(() => {
    const keyword = q.trim().toLowerCase();
    return mine.filter((i) => {
      if (tab !== "ALL" && i.status !== tab) return false;
      if (!keyword) return true;
      const c = cands.find((x) => x.id === i.candidateId);
      const j = jobs.find((x) => x.id === i.jobId);
      return `${c?.fullName || ""} UV-${i.candidateId} ${j?.title || i.jobTitle || ""}`
        .toLowerCase()
        .includes(keyword);
    });
  }, [mine, cands, jobs, tab, q]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages - 1);
  const shown = filtered.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  return (
    <>
      <PageHeader
        eyebrow="Kết nối ứng viên"
        title="Lời mời đã gửi"
        description="Quản lý lời mời ứng tuyển gửi từ mục Khám phá ứng viên (tách biệt với Lịch phỏng vấn và Offer nhận việc). Liên hệ chỉ mở khóa khi ứng viên chấp nhận."
        actions={<Button href="/recruiter/discovery" icon={Send}>Khám phá ứng viên</Button>}
      />

      {mine.length === 0 ? (
        <PortalEmptyState
          icon={Send}
          title="Chưa gửi lời mời nào"
          description="Sử dụng tính năng Khám phá ứng viên để tìm hồ sơ ẩn danh phù hợp và gửi lời mời ứng tuyển."
          action={<Button href="/recruiter/discovery">Khám phá ứng viên</Button>}
        />
      ) : (
        <>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <Tabs
              value={tab}
              onChange={(v) => { setTab(v); setPage(0); }}
              tabs={[
                { key: "ALL", label: "Tất cả", count: mine.length },
                { key: "SENT", label: "Đã gửi", count: mine.filter((i) => i.status === "SENT").length },
                { key: "ACCEPTED", label: "Đã chấp nhận", count: mine.filter((i) => i.status === "ACCEPTED").length },
                { key: "DECLINED", label: "Đã từ chối" },
                { key: "CANCELLED", label: "Đã thu hồi", count: mine.filter((i) => i.status === "CANCELLED").length },
              ]}
            />
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 size-4 text-slate-400" aria-hidden="true" />
              <input
                aria-label="Tìm lời mời"
                value={q}
                onChange={(e) => { setQ(e.target.value); setPage(0); }}
                placeholder="Tìm ứng viên, vị trí…"
                className="w-56 max-w-full rounded-xl border-0 bg-white py-2 pl-9 pr-3 text-sm ring-1 ring-inset ring-slate-300 focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>

          {shown.length === 0 ? (
            <PortalEmptyState title="Không có lời mời phù hợp" description="Thử chuyển trạng thái hoặc xóa từ khóa tìm kiếm." />
          ) : (
            <>
              <Card>
                <Table className="min-w-[740px]">
                  <thead>
                    <tr>
                      <Th>Ứng viên</Th>
                      <Th>Vị trí</Th>
                      <Th>Trạng thái</Th>
                      <Th>Thông tin liên hệ</Th>
                      <Th>Gửi lúc</Th>
                      <Th className="text-right">Thao tác</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((i) => {
                      const c = cands.find((x) => x.id === i.candidateId);
                      const j = jobs.find((x) => x.id === i.jobId);
                      const jobTitle = j?.title || i.jobTitle || `Tin #${i.jobId}`;
                      const candLabel = i.status === "ACCEPTED" && c ? c.fullName : `Ứng viên UV-${i.candidateId}`;
                      return (
                        <tr key={i.id} className="hover:bg-slate-50/60">
                          <Td className="font-medium text-slate-900">{candLabel}</Td>
                          <Td className="max-w-64 truncate">{jobTitle}</Td>
                          <Td><StatusBadge map={INVITE_STATUS} value={i.status} /></Td>
                          <Td className="text-xs">
                            {i.status === "ACCEPTED" && c ? (
                              <span className="space-y-0.5">
                                <span className="flex items-center gap-1.5"><Mail className="size-3.5 text-slate-400" aria-hidden="true" />{c.email || "—"}</span>
                                <span className="flex items-center gap-1.5"><Phone className="size-3.5 text-slate-400" aria-hidden="true" />{c.phone || "—"}</span>
                              </span>
                            ) : (
                              <span className="text-slate-400">Đang được bảo mật</span>
                            )}
                          </Td>
                          <Td className="whitespace-nowrap text-xs text-slate-500">{formatDateTime(i.createdAt)}</Td>
                          <Td className="whitespace-nowrap text-right">
                            {i.status === "SENT" ? (
                              <Button
                                size="sm"
                                variant="dangerSoft"
                                icon={RotateCcw}
                                disabled={busyId !== null}
                                onClick={() => setCancelTarget({ id: i.id, candLabel, jobTitle })}
                              >
                                Thu hồi
                              </Button>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </Td>
                        </tr>
                      );
                    })}
                  </tbody>
                </Table>
              </Card>
              <PortalPagination className="mt-5" page={safePage} totalPages={totalPages} onPageChange={setPage} />
            </>
          )}
        </>
      )}

      <PortalConfirmModal
        open={Boolean(cancelTarget)}
        onClose={() => busyId === null && setCancelTarget(null)}
        onConfirm={handleConfirmCancel}
        busy={busyId !== null}
        tone="danger"
        title="Thu hồi lời mời ứng tuyển"
        confirmLabel="Xác nhận thu hồi"
        description={
          cancelTarget
            ? `Thu hồi lời mời gửi tới ${cancelTarget.candLabel} cho vị trí "${cancelTarget.jobTitle}"? Ứng viên sẽ thấy trạng thái Đã thu hồi và không thể phản hồi lời mời này nữa.`
            : ""
        }
      />
    </>
  );
}
