"use client";

import { useMemo } from "react";
import { Mail, Phone, Send } from "lucide-react";
import { Button, Card, EmptyState, PageHeader, StatusBadge, Table, Td, Th } from "@/components/ui";
import { useStore } from "@/lib/store";
import { useSession } from "@/lib/hooks";
import { INVITE_STATUS, formatDateTime } from "@/lib/format";

export default function RecruiterInvitations() {
  const session = useSession();
  const all = useStore((s) => s.invitations);
  const jobs = useStore((s) => s.jobs);
  const cands = useStore((s) => s.candidates);
  const mine = useMemo(() => all.filter((i) => i.recruiterId === session.id), [all, session.id]);
  return (
    <>
      <PageHeader eyebrow="Kết nối" title="Lời mời đã gửi" description="Trạng thái: Đã gửi → Đã chấp nhận / Đã từ chối / Hết hạn. Chỉ lời mời được chấp nhận mới mở thông tin liên hệ." actions={<Button href="/recruiter/discovery" icon={Send}>Khám phá ứng viên</Button>} />
      {mine.length === 0 ? <EmptyState title="Chưa gửi lời mời nào" action={<Button href="/recruiter/discovery">Khám phá ứng viên</Button>} /> : (
        <Card>
          <Table>
            <thead><tr><Th>Ứng viên</Th><Th>Vị trí</Th><Th>Trạng thái</Th><Th>Liên hệ</Th><Th>Gửi lúc</Th></tr></thead>
            <tbody>{mine.map((i) => {
              const c = cands.find((x) => x.id === i.candidateId); const j = jobs.find((x) => x.id === i.jobId);
              return (
                <tr key={i.id}>
                  <Td className="font-medium text-slate-900">{i.status === "ACCEPTED" && c ? c.fullName : `Ứng viên UV-${i.candidateId}`}</Td>
                  <Td className="max-w-64 truncate">{j?.title}</Td>
                  <Td><StatusBadge map={INVITE_STATUS} value={i.status} /></Td>
                  <Td className="text-xs">{i.status === "ACCEPTED" && c ? <span className="space-y-0.5"><span className="flex items-center gap-1.5"><Mail className="size-3.5 text-slate-400" />{c.email}</span><span className="flex items-center gap-1.5"><Phone className="size-3.5 text-slate-400" />{c.phone}</span></span> : <span className="text-slate-400">Đang được bảo mật</span>}</Td>
                  <Td className="whitespace-nowrap text-xs text-slate-500">{formatDateTime(i.createdAt)}</Td>
                </tr>);
            })}</tbody>
          </Table>
        </Card>
      )}
    </>
  );
}
