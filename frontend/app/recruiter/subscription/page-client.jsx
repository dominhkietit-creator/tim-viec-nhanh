"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Briefcase, Check, CreditCard, Crown, Receipt, RefreshCw, SearchCheck } from "lucide-react";
import {
  Badge, Button, Card, CardHeader, Modal, PageHeader, PortalEmptyState,
  PortalPagination, ProgressBar, StatusBadge, Table, Td, Th,
} from "@/components/portal-ui";
import { useStore, createCheckout, recruiterQuota } from "@/lib/store";
import { useSession, useMyPlan, useMySub } from "@/lib/hooks";
import { resolveRecruiterQuotaSummary } from "@/lib/recruiter-quota";
import { formatVND, formatDate, formatDateTime, PAY_STATUS, PAYMENT_METHOD, cx } from "@/lib/format";
import { useRouter } from "next/navigation";

const TX_PAGE_SIZE = 8;

export default function RecruiterSubscriptionPage() {
  const session = useSession();
  const router = useRouter();
  const myPlan = useMyPlan();
  const sub = useMySub();
  const plans = useStore((s) => s.plans);
  const jobs = useStore((s) => s.jobs);
  const txAll = useStore((s) => s.transactions);

  const [target, setTarget] = useState(null);
  const [checkoutPending, setCheckoutPending] = useState(false);
  const [txPage, setTxPage] = useState(0);
  const [mountTime] = useState(() => Date.now());

  const txs = useMemo(
    () => txAll.filter((t) => t.userId === session?.id),
    [txAll, session?.id]
  );
  const options = useMemo(
    () => plans.filter((p) => p.isActive && p.targetRole === "RECRUITER"),
    [plans]
  );

  const rq = recruiterQuota(session?.id);
  const activeJobsUsed = useMemo(() => {
    return jobs.filter((j) => {
      if (j.companyId !== session?.companyId) return false;
      if (j.status === "PENDING_REVIEW") return true;
      if (j.status !== "PUBLISHED") return false;
      if (!j.expiresAt) return true;
      return new Date(`${j.expiresAt}T23:59:59Z`).getTime() > mountTime;
    }).length;
  }, [jobs, session?.companyId, mountTime]);

  const quota = resolveRecruiterQuotaSummary({
    sub,
    plan: myPlan,
    activeJobsUsed,
    discoveryViewsUsed: rq.used,
  });
  const hasDynamicJobQuota = quota.maxActiveJobs !== null && quota.maxActiveJobs > 0;
  const activeJobsMax = quota.maxActiveJobs;
  const activeJobsRemaining = quota.activeJobsRemaining;
  const totalTxPages = Math.max(1, Math.ceil(txs.length / TX_PAGE_SIZE));
  const safeTxPage = Math.min(txPage, totalTxPages - 1);
  const shownTxs = txs.slice(safeTxPage * TX_PAGE_SIZE, (safeTxPage + 1) * TX_PAGE_SIZE);

  const closeModal = () => {
    if (!checkoutPending) setTarget(null);
  };

  const pay = async () => {
    if (!target || checkoutPending) return;
    setCheckoutPending(true);
    try {
      const tx = await createCheckout(session.id, target.code);
      if (tx?.orderCode) {
        router.push(`/pricing/result?orderCode=${encodeURIComponent(tx.orderCode)}`);
      }
    } finally {
      setCheckoutPending(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Tài khoản doanh nghiệp"
        title="Gói dịch vụ & thanh toán"
        description="Theo dõi hạn mức tuyển dụng, nâng cấp gói doanh nghiệp và tra cứu lịch sử giao dịch. Quyền lợi được kích hoạt tự động sau khi thanh toán thành công."
      />

      <Card className="mb-6 p-6">
        <div className="grid gap-6 lg:grid-cols-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Gói đang sử dụng</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <p className="text-xl font-bold text-slate-900">{quota.planName}</p>
              {myPlan && myPlan.priceVnd > 0 ? (
                <Badge tone="primary">Đang hoạt động</Badge>
              ) : (
                <Badge>Miễn phí</Badge>
              )}
            </div>
            <p className="mt-1 text-sm text-slate-500">
              {sub?.endDate ? `Hiệu lực đến ${formatDate(sub.endDate)}` : "Không giới hạn thời gian sử dụng gói mặc định"}
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 p-4">
            <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5"><Briefcase className="size-3.5 text-primary-600" aria-hidden="true" /> Tin đang hoạt động / chờ duyệt</span>
              <strong className="tabular-nums text-slate-900">
                {quota.jobsLabel}
              </strong>
            </div>
            {hasDynamicJobQuota ? (
              <ProgressBar value={activeJobsUsed} max={activeJobsMax} tone={activeJobsUsed >= activeJobsMax ? "danger" : "primary"} label="Hạn mức tin hoạt động" />
            ) : (
              <p className="text-xs text-amber-700">Chưa đồng bộ được hạn mức tin tuyển dụng.</p>
            )}
            <p className="mt-2 text-[11px] text-slate-500">
              {hasDynamicJobQuota
                ? `Còn lại ${activeJobsRemaining} tin có thể đăng. Tin nháp, đã đóng và hết hạn không chiếm hạn mức.`
                : "Tin nháp, đã đóng và hết hạn không chiếm hạn mức."}
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 p-4">
            <div className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5"><SearchCheck className="size-3.5 text-primary-600" aria-hidden="true" /> Lượt khám phá ứng viên</span>
              <strong className="tabular-nums text-slate-900">{quota.discoveryLabel}</strong>
            </div>
            {quota.maxDiscoveryViews !== null && quota.maxDiscoveryViews > 0 ? (
              <ProgressBar
                value={quota.discoveryViewsUsed}
                max={quota.maxDiscoveryViews}
                tone={quota.discoveryViewsUsed >= quota.maxDiscoveryViews ? "danger" : "primary"}
                label="Lượt xem hồ sơ ứng viên"
              />
            ) : (
              <p className="text-xs text-slate-600">
                {quota.maxDiscoveryViews === 0
                  ? "Gói hiện tại chưa bao gồm lượt khám phá ứng viên chủ động."
                  : "Chưa đồng bộ hạn mức khám phá ứng viên."}
              </p>
            )}
            <p className="mt-2 text-[11px] text-slate-500">Mỗi ứng viên chỉ tính 1 lượt xem trong chu kỳ.</p>
          </div>
        </div>
      </Card>

      {options.length === 0 ? (
        <PortalEmptyState
          icon={Crown}
          title="Chưa có gói dịch vụ doanh nghiệp đang mở bán"
          description="Danh sách gói sẽ hiển thị tự động khi hệ thống cập nhật bảng giá."
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {options.map((p) => {
            const current = myPlan?.code === p.code;
            return (
              <Card key={p.code} className={cx("flex flex-col p-6", p.priceVnd > 0 && "ring-2 ring-primary-500")}>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">{p.name}</h3>
                  </div>
                  {current && <Badge tone="success">Đang dùng</Badge>}
                </div>
                <p className="mt-3 text-3xl font-extrabold text-slate-900">
                  {p.priceVnd ? formatVND(p.priceVnd) : "0đ"}
                  <span className="text-sm font-medium text-slate-500">
                    {p.durationDays ? ` / ${p.durationDays} ngày` : ""}
                  </span>
                </p>
                <ul className="mt-4 flex-1 space-y-2 text-sm text-slate-600">
                  {Array.from(
                    new Set([
                      `Tối đa ${p.maxActiveJobs ?? (p.priceVnd > 0 ? 20 : 3)} tin tuyển dụng hoạt động đồng thời`,
                      ...(Number(p.maxCandidateDiscoveryViews) > 0
                        ? [`${p.maxCandidateDiscoveryViews} lượt xem hồ sơ ứng viên / chu kỳ`]
                        : []),
                      ...(p.features || [])
                        .map((feat) => String(feat || "").replace(/Candidate Discovery/gi, "khám phá ứng viên").trim())
                        .filter((feat) => feat && !/tin tuyển dụng hoạt động đồng thời/i.test(feat) && !/lượt xem hồ sơ/i.test(feat)),
                    ])
                  ).map((feat) => (
                    <li key={feat} className="flex gap-2">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary-600" aria-hidden="true" />
                      {feat}
                    </li>
                  ))}
                </ul>
                {p.priceVnd > 0 ? (
                  <Button className="mt-5 w-full" icon={current ? RefreshCw : Crown} onClick={() => setTarget(p)}>
                    {current ? "Gia hạn gói" : "Nâng cấp gói"}
                  </Button>
                ) : (
                  <Button className="mt-5 w-full" variant="secondary" disabled>
                    {current ? "Gói mặc định hiện tại" : "Gói miễn phí"}
                  </Button>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Card className="mt-6">
        <CardHeader
          title="Lịch sử giao dịch"
          description={`${txs.length} giao dịch đã ghi nhận`}
          action={<Receipt className="size-4 text-slate-400" aria-hidden="true" />}
        />
        {shownTxs.length === 0 ? (
          <div className="p-6">
            <PortalEmptyState
              icon={Receipt}
              title="Chưa có giao dịch thanh toán"
              description="Các đơn nâng cấp hoặc gia hạn gói dịch vụ sẽ xuất hiện tại đây."
            />
          </div>
        ) : (
          <Table className="min-w-[740px]">
            <thead>
              <tr>
                <Th>Mã đơn</Th>
                <Th>Gói dịch vụ</Th>
                <Th>Số tiền</Th>
                <Th>Phương thức</Th>
                <Th>Trạng thái</Th>
                <Th>Thời gian</Th>
              </tr>
            </thead>
            <tbody>
              {shownTxs.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/60">
                  <Td className="font-mono text-xs">
                    <Link className="text-primary-700 underline hover:text-primary-800" href={`/pricing/result?orderCode=${encodeURIComponent(t.orderCode)}`}>
                      {t.orderCode}
                    </Link>
                  </Td>
                  <Td className="font-medium text-slate-800">{plans.find((p) => p.code === t.planCode)?.name || t.planCode}</Td>
                  <Td className="whitespace-nowrap font-semibold text-slate-900">{formatVND(t.amountVnd)}</Td>
                  <Td><Badge>{PAYMENT_METHOD[t.paymentMethod] || t.paymentMethod}</Badge></Td>
                  <Td><StatusBadge map={PAY_STATUS} value={t.status} /></Td>
                  <Td className="whitespace-nowrap text-xs text-slate-500">{formatDateTime(t.createdAt)}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>
      <PortalPagination className="mt-4" page={safeTxPage} totalPages={totalTxPages} onPageChange={setTxPage} />

      <Modal
        open={!!target}
        onClose={closeModal}
        size="md"
        title="Xác nhận thanh toán Sandbox"
        description={target?.name}
        footer={
          <>
            <Button variant="secondary" onClick={closeModal} disabled={checkoutPending}>Hủy</Button>
            <Button icon={CreditCard} onClick={pay} loading={checkoutPending}>
              {`Tạo đơn ${target ? formatVND(target.priceVnd) : ""}`}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-slate-600">
          Đây là giao dịch thử nghiệm trên cổng Sandbox (không thu tiền thật). Sau khi tạo đơn, bạn sẽ được chuyển sang trang xác nhận kết quả để kích hoạt gói.
        </p>
      </Modal>
    </>
  );
}
