"use client";

import { useEffect, useState } from "react";
import { Ban, Eye, RotateCcw, Users } from "lucide-react";
import {
  Avatar, Badge, Button, Card, PageHeader, PortalConfirmModal, PortalDrawer,
  PortalEmptyState, PortalErrorState, PortalPagination, PortalRefreshingBadge, PortalSearchInput,
  PortalSkeleton, Select, StatusBadge, Table, Tabs, Td, Th,
} from "@/components/portal-ui";
import { setUserStatus } from "@/lib/store";
import { useAdminPage } from "@/lib/useAdminPage";
import { sanitizeAdminKeyword, clampAdminPageSize, ADMIN_USERS_MAX_PAGE_SIZE } from "@/lib/admin-metrics";
import { ROLE_LABEL, USER_STATUS, formatDate } from "@/lib/format";

const PAGE_SIZE = 15;

export default function AdminUsers() {
  const [tab, setTab] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchInput, setSearchInput] = useState("");
  const [keyword, setKeyword] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [detail, setDetail] = useState(null);
  const [confirmState, setConfirmState] = useState(null);
  const [busyUserId, setBusyUserId] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => {
      const next = sanitizeAdminKeyword(searchInput);
      if (next !== keyword) {
        setKeyword(next);
        setPage(0);
      }
    }, 280);
    return () => clearTimeout(t);
  }, [searchInput, keyword]);

  const { rows: shown, totalElements, totalPages, loading, error, reload } = useAdminPage(
    "/api/admin/users",
    {
      keyword: keyword || undefined,
      role: tab !== "ALL" ? tab : undefined,
      status: statusFilter !== "ALL" ? statusFilter : undefined,
      page,
      size: clampAdminPageSize(pageSize, ADMIN_USERS_MAX_PAGE_SIZE),
    }
  );

  const executeStatusChange = async () => {
    if (!confirmState || busyUserId !== null) return;
    const { user, nextStatus } = confirmState;
    setBusyUserId(user.id);
    const res = await setUserStatus(user.id, nextStatus);
    setBusyUserId(null);
    if (res?.ok) {
      setConfirmState(null);
      if (detail?.id === user.id) setDetail(res.user);
      reload();
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="Quản trị tài khoản"
        title="Người dùng hệ thống"
        description="Quản lý trạng thái hoạt động của tài khoản. Tài khoản bị khóa sẽ bị thu hồi phiên và không thể đăng nhập."
      />
      {error && <PortalErrorState message={error} onRetry={reload} />}
      {!error && (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <Tabs
              value={tab}
              onChange={(v) => { setTab(v); setPage(0); }}
              tabs={[
                { key: "ALL", label: "Tất cả" },
                ...Object.entries(ROLE_LABEL).map(([k, v]) => ({ key: k, label: v })),
              ]}
            />
            <div className="flex flex-wrap items-center gap-2">
              <Select
                wrapperClassName="w-40"
                aria-label="Lọc theo trạng thái tài khoản"
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }}
              >
                <option value="ALL">Mọi trạng thái</option>
                <option value="ACTIVE">Đang hoạt động</option>
                <option value="BANNED">Đã khóa</option>
              </Select>
              <PortalSearchInput
                className="w-60 max-w-full"
                ariaLabel="Tìm người dùng"
                value={searchInput}
                onChange={setSearchInput}
                placeholder="Tìm tên, email…"
              />
            </div>
          </div>

          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500" role="status">
            <span>
              Hiển thị <strong>{shown.length}</strong> / <strong>{totalElements}</strong> tài khoản (Trang {page + 1}/{Math.max(1, totalPages)})
            </span>
            <div className="flex items-center gap-2">
              <PortalRefreshingBadge active={loading && shown.length > 0} />
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                <span>Số dòng:</span>
                <select
                  aria-label="Số dòng mỗi trang"
                  value={pageSize}
                  onChange={(e) => { setPageSize(Number(e.target.value)); setPage(0); }}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700"
                >
                  {[10, 15, 20, 50, 100].map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
            </div>
          </div>

          {loading && shown.length === 0 ? (
            <Card className="p-5"><PortalSkeleton lines={6} /></Card>
          ) : shown.length === 0 ? (
            <PortalEmptyState
              icon={Users}
              title="Không có tài khoản phù hợp"
              description="Thử đổi vai trò, trạng thái hoặc từ khóa tìm kiếm."
            />
          ) : (
            <>
              <Card>
                <Table stickyHeader className="min-w-[740px]">
                  <thead>
                    <tr>
                      <Th>Người dùng</Th>
                      <Th>Vai trò</Th>
                      <Th>Trạng thái</Th>
                      <Th>Ngày tạo</Th>
                      <Th className="sticky right-0 bg-slate-50 text-right shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.1)]">Thao tác</Th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/60">
                        <Td>
                          <div className="flex items-center gap-3">
                            <Avatar name={u.fullName} size="sm" tone={u.role === "ADMIN" ? "danger" : "primary"} />
                            <div>
                              <p className="font-medium text-slate-900">{u.fullName}</p>
                              <p className="text-xs text-slate-500">{u.email}</p>
                            </div>
                          </div>
                        </Td>
                        <Td><Badge tone={u.role === "ADMIN" ? "danger" : "neutral"}>{ROLE_LABEL[u.role] || u.role}</Badge></Td>
                        <Td><StatusBadge map={USER_STATUS} value={u.status} /></Td>
                        <Td className="whitespace-nowrap text-xs text-slate-500">{formatDate(u.createdAt)}</Td>
                        <Td className="sticky right-0 bg-white text-right shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.08)]">
                          <div className="flex justify-end gap-1.5">
                            <Button size="sm" variant="ghost" icon={Eye} onClick={() => setDetail(u)} aria-label={`Xem chi tiết ${u.fullName}`} />
                            {u.role !== "ADMIN" && (
                              u.status === "BANNED" ? (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  icon={RotateCcw}
                                  disabled={busyUserId !== null}
                                  onClick={() => setConfirmState({ user: u, nextStatus: "ACTIVE" })}
                                >
                                  Mở khóa
                                </Button>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="dangerSoft"
                                  icon={Ban}
                                  disabled={busyUserId !== null}
                                  onClick={() => setConfirmState({ user: u, nextStatus: "BANNED" })}
                                >
                                  Khóa
                                </Button>
                              )
                            )}
                          </div>
                        </Td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </Card>
              <PortalPagination className="mt-5" page={page} totalPages={totalPages} onPageChange={setPage} />
            </>
          )}
        </>
      )}

      <PortalDrawer
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail?.fullName || "Chi tiết tài khoản"}
        description={detail ? `ID #${detail.id}` : ""}
        footer={
          detail && detail.role !== "ADMIN" ? (
            detail.status === "BANNED" ? (
              <Button size="sm" icon={RotateCcw} onClick={() => setConfirmState({ user: detail, nextStatus: "ACTIVE" })}>
                Mở khóa tài khoản
              </Button>
            ) : (
              <Button size="sm" variant="danger" icon={Ban} onClick={() => setConfirmState({ user: detail, nextStatus: "BANNED" })}>
                Khóa tài khoản
              </Button>
            )
          ) : (
            <Button size="sm" variant="secondary" onClick={() => setDetail(null)}>Đóng</Button>
          )
        }
      >
        {detail && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center gap-3 rounded-xl bg-slate-50 p-3.5">
              <Avatar name={detail.fullName} size="lg" tone={detail.role === "ADMIN" ? "danger" : "primary"} />
              <div>
                <p className="font-semibold text-slate-900">{detail.fullName}</p>
                <p className="text-xs text-slate-500">{detail.email}</p>
              </div>
            </div>
            <dl className="space-y-2.5">
              <div className="flex justify-between"><dt className="text-slate-500">Vai trò</dt><dd><Badge tone={detail.role === "ADMIN" ? "danger" : "neutral"}>{ROLE_LABEL[detail.role] || detail.role}</Badge></dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Trạng thái</dt><dd><StatusBadge map={USER_STATUS} value={detail.status} /></dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Ngày tạo</dt><dd className="text-slate-800">{formatDate(detail.createdAt)}</dd></div>
            </dl>
          </div>
        )}
      </PortalDrawer>

      <PortalConfirmModal
        open={!!confirmState}
        onClose={() => setConfirmState(null)}
        onConfirm={executeStatusChange}
        busy={busyUserId !== null}
        tone={confirmState?.nextStatus === "BANNED" ? "danger" : "primary"}
        title={confirmState?.nextStatus === "BANNED" ? "Khóa tài khoản người dùng" : "Mở khóa tài khoản"}
        confirmLabel={confirmState?.nextStatus === "BANNED" ? "Xác nhận khóa" : "Xác nhận mở khóa"}
        description={
          confirmState
            ? confirmState.nextStatus === "BANNED"
              ? `Khóa tài khoản "${confirmState.user.fullName}" (${confirmState.user.email})? Người dùng sẽ không thể đăng nhập cho đến khi được mở khóa.`
              : `Mở khóa tài khoản "${confirmState.user.fullName}" (${confirmState.user.email}) để khôi phục quyền truy cập?`
            : ""
        }
      />
    </>
  );
}
