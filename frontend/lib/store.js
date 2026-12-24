import { useSyncExternalStore } from "react";

import {
  apiRequest,
  configureApiAuth,
  listPublishedJobs,
  listApiPages,
  mapPlanFromBackend,
  mapJobFromBackend,
  mapCompanyFromBackend,
  mapSkillFromBackend,
  mapApplicationFromBackend,
  mapInvitationFromBackend,
  mapReportFromBackend,
  mapTransactionFromBackend,
  mapDiscoverableCandidateFromBackend,
} from "@/lib/apiClient";

const initialState = {
  ready: false,
  session: null,
  users: [],
  profiles: {},
  subscriptions: {},
  companies: [],
  jobs: [],
  cvs: [],
  templates: [],
  matches: [],
  skills: [],
  plans: [],
  applications: [],
  invitations: [],
  sessions: [],
  reports: [],
  transactions: [],
  usageLogs: [],
  accessLogs: [],
  dataStatus: {},
  candidates: [],
  viewedCandidates: {},
  toasts: [],
};

let state = initialState;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());
const subscribe = (l) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const getState = () => state;
export function setState(patch) {
  const p = typeof patch === "function" ? patch(state) : patch;
  state = { ...state, ...p };
  emit();
}

/** Lưu ý: selector chỉ nên trả về tham chiếu có sẵn trong state (không tạo object mới). */
export function useStore(selector) {
  return useSyncExternalStore(
    subscribe,
    () => selector(state),
    () => selector(initialState)
  );
}

const upsertBy = (arr, id, patch) => arr.map((x) => (x.id === id ? { ...x, ...(typeof patch === "function" ? patch(x) : patch) } : x));

// ------------------------------- Toast -------------------------------
export function toast(message, tone = "success") {
  const id = Math.random().toString(36).slice(2);
  setState((s) => ({ toasts: [...s.toasts, { id, message, tone }] }));
  setTimeout(() => setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 3800);
}

// ------------------------------- Phiên đăng nhập (Bearer JWT + Single-flight Refresh) -------------------------------
const REAL_SESSION_KEY = "tvn_session";

let renewalTimer;
let refreshInFlight = null;
let sessionGeneration = 0;

export async function refreshSessionSingleFlight(failedAccessToken = null) {
  const current = state.session;
  if (!current?.refreshToken) return null;
  if (failedAccessToken && current.accessToken && current.accessToken !== failedAccessToken) {
    return current.accessToken;
  }
  if (refreshInFlight) return refreshInFlight;

  const genAtStart = sessionGeneration;
  const refreshTokenAtStart = current.refreshToken;

  refreshInFlight = (async () => {
    try {
      const renewed = await apiRequest("/api/auth/refresh", {
        method: "POST",
        body: { refreshToken: refreshTokenAtStart },
      });
      if (genAtStart !== sessionGeneration || state.session?.refreshToken !== refreshTokenAtStart) {
        return null;
      }
      if (!renewed?.accessToken) return null;
      saveRealSession(renewed, false);
      return renewed.accessToken;
    } catch (error) {
      if (genAtStart !== sessionGeneration || state.session?.refreshToken !== refreshTokenAtStart) {
        return null;
      }
      if (error.status === 401) logout();
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

configureApiAuth({ refreshSession: refreshSessionSingleFlight });

function scheduleRenewal(session, delay) {
  clearTimeout(renewalTimer);
  renewalTimer = setTimeout(async () => {
    if (state.session?.refreshToken !== session.refreshToken) return;
    const token = await refreshSessionSingleFlight(session.accessToken);
    if (!token && state.session?.refreshToken === session.refreshToken) {
      scheduleRenewal(session, 30_000);
    }
  }, delay);
}

function saveRealSession({ user, accessToken, refreshToken }, sync = true) {
  const previous = !sync && state.session?.id === user.id ? state.session : null;
  const session = { ...previous, ...user, accessToken, refreshToken };
  if (sync) sessionGeneration += 1;
  try {
    window.sessionStorage.setItem(REAL_SESSION_KEY, JSON.stringify(session));
  } catch {}
  setState({ session, ready: true });
  try {
    const claims = JSON.parse(atob(accessToken.split(".")[1].replaceAll("-", "+").replaceAll("_", "/")));
    const delay = Math.max(5_000, claims.exp * 1000 - Date.now() - 60_000);
    scheduleRenewal(session, delay);
  } catch {}
  if (sync) void syncFromBackend(session);
  return session;
}

let restoringSession;
async function restoreRealSession() {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(REAL_SESSION_KEY) || "null");
    if (saved?.accessToken) {
      try {
        const user = await apiRequest("/api/auth/session", { session: saved });
        saveRealSession({ user, accessToken: saved.accessToken, refreshToken: saved.refreshToken });
      } catch (error) {
        if (error.status !== 401 || !saved.refreshToken) throw error;
        const renewed = await apiRequest("/api/auth/refresh", {
          method: "POST", body: { refreshToken: saved.refreshToken },
        });
        saveRealSession(renewed);
      }
      return;
    }
  } catch {}
  setState({ ready: true });
  void syncFromBackend(null);
}

export function hydrateSession() {
  restoringSession ??= restoreRealSession();
  return restoringSession;
}

export function homeOf(role) {
  return role === "ADMIN" ? "/admin/dashboard" : role === "RECRUITER" ? "/recruiter/dashboard" : "/my-jobs";
}

/** Cập nhật một phần thông tin user trong session hiện tại (VD: avatarUrl, fullName) mà không reload trang. */
export function patchSessionUser(partial = {}) {
  if (!state.session || !partial || typeof partial !== "object") return state.session;
  const next = { ...state.session, ...partial };
  try {
    window.sessionStorage.setItem(REAL_SESSION_KEY, JSON.stringify(next));
  } catch {}
  setState({ session: next });
  return next;
}



/** Nạp dữ liệu backend theo vai trò của phiên hiện tại. */
export async function syncFromBackend(session) {
  const applyBackendState = (patch) => {
    if (state.session?.id === session?.id) setState(patch);
  };
  const loadAdminData = async (key, load) => {
    applyBackendState((s) => ({ dataStatus: { ...s.dataStatus, [key]: { loading: true, error: "" } } }));
    try {
      const patch = await load();
      applyBackendState((s) => ({ ...patch, dataStatus: { ...s.dataStatus, [key]: { loading: false, error: "" } } }));
    } catch (error) {
      applyBackendState((s) => ({ dataStatus: { ...s.dataStatus, [key]: { loading: false, error: error.message || "Không thể tải dữ liệu." } } }));
    }
  };
  const mergeById = (existing, incoming) => {
    const map = new Map(existing.map((x) => [x.id, x]));
    incoming.forEach((x) => map.set(x.id, x));
    return Array.from(map.values());
  };

  // 1. Dữ liệu công khai (plans, skills, published jobs)
  let publicJobsFromApi = null;
  await Promise.allSettled([
    apiRequest("/api/plans").then((data) => {
      if (Array.isArray(data)) {
        applyBackendState((s) => ({ plans: data.map((p) => mapPlanFromBackend(p, s.plans)) }));
      }
    }),
    apiRequest("/api/skills").then((data) => {
      if (Array.isArray(data)) {
        applyBackendState({ skills: data.map(mapSkillFromBackend) });
      }
    }),
    listPublishedJobs().then((items) => {
      publicJobsFromApi = items.map(mapJobFromBackend);
      if (!session?.id || session.role === "CANDIDATE") {
        applyBackendState({ jobs: publicJobsFromApi });
      }
    }),
  ]);

  if (!session?.id) return;

  // 2. Dữ liệu gói dịch vụ & lịch sử thanh toán của người dùng hiện tại (8085)
  await Promise.allSettled([
    apiRequest("/api/subscriptions/me", { session }).then((sub) => {
      if (sub) {
        applyBackendState((s) => ({
          subscriptions: {
            ...s.subscriptions,
            [session.id]: {
              ...(s.subscriptions[session.id] || { userId: session.id, interviewsUsed: 0, discoveryViewsUsed: 0 }),
              userId: session.id,
              planCode: sub.planCode,
              status: sub.status || "ACTIVE",
              aiCreditsRemaining: sub.aiCreditsRemaining ?? 0,
              maxActiveJobs: typeof sub.maxActiveJobs === "number" ? sub.maxActiveJobs : null,
              maxCandidateDiscoveryViews: typeof sub.maxCandidateDiscoveryViews === "number" ? sub.maxCandidateDiscoveryViews : null,
              startDate: sub.startDate ? String(sub.startDate).slice(0, 10) : null,
              endDate: sub.endDate ? String(sub.endDate).slice(0, 10) : null,
            },
          },
        }));
      }
    }),
    apiRequest("/api/payments/me?size=50", { session }).then((data) => {
      const items = data?.content;
      if (Array.isArray(items)) {
        const mapped = items.map((t) => mapTransactionFromBackend(t, session.id));
        applyBackendState((s) => ({
          transactions: [...mapped, ...s.transactions.filter((x) => x.userId !== session.id)],
        }));
      }
    }),
  ]);

  // 3. Dữ liệu theo vai trò từ job-recruitment-service (8083)
  if (session.role === "CANDIDATE") {
    await Promise.allSettled([
      apiRequest("/api/candidates/me/applications?size=50", { session }).then((data) => {
        const items = data?.content;
        if (Array.isArray(items)) {
          applyBackendState((s) => ({
            applications: items.map((a) => mapApplicationFromBackend(a, s.users)),
          }));
        }
      }),
      apiRequest("/api/candidates/me/invitations?size=50", { session }).then((data) => {
        const items = data?.content;
        if (Array.isArray(items)) {
          applyBackendState({ invitations: items.map(mapInvitationFromBackend) });
        }
      }),
    ]);
  } else if (session.role === "RECRUITER") {
    let loadedCompany = null;
    let loadedJobs = [];
    let loadedInvites = [];
    await Promise.allSettled([
      apiRequest("/api/companies/me", { session }).then((comp) => {
        if (comp?.id) {
          loadedCompany = mapCompanyFromBackend(comp);
          applyBackendState((s) => ({
            companies: mergeById(s.companies, [loadedCompany]),
            session: s.session ? { ...s.session, companyId: loadedCompany.id } : s.session,
          }));
        }
      }),
      apiRequest("/api/recruiter/jobs?size=50", { session }).then((data) => {
        const items = data?.content;
        if (Array.isArray(items)) {
          loadedJobs = items.map(mapJobFromBackend);
          const baseJobs = Array.isArray(publicJobsFromApi) ? publicJobsFromApi : [];
          applyBackendState({ jobs: mergeById(baseJobs, loadedJobs) });
        }
      }),
      apiRequest("/api/recruiter/invitations?size=50", { session }).then((data) => {
        const items = data?.content;
        if (Array.isArray(items)) {
          loadedInvites = items.map(mapInvitationFromBackend);
          applyBackendState({ invitations: loadedInvites });
        }
      }),
    ]);

    // Backend 4.7A: Company-wide ATS aggregate in 1 single request (no N-job fan-out)
    try {
      const agg = await apiRequest("/api/recruiter/applications?size=50", { session });
      const collected = Array.isArray(agg?.content) ? agg.content : [];
      applyBackendState((s) => ({
        applications: collected.map((a) => mapApplicationFromBackend(a, s.users)),
        applicationsTotalElements: Number(agg?.totalElements ?? collected.length),
      }));
    } catch {
      // Non-fatal: ATS page can still retry or query by jobId
    }

    // Mở khóa thông tin liên hệ thật từ auth-user-service cho các lời mời đã ACCEPTED
    const acceptedInvites = loadedInvites.filter((inv) => inv.status === "ACCEPTED");
    if (acceptedInvites.length > 0) {
      await Promise.allSettled(
        acceptedInvites.map((inv) =>
          apiRequest(`/api/invitations/${inv.id}/contact`, { session }).then((contact) => {
            if (contact?.candidateId) {
              applyBackendState((s) => {
                const exists = s.candidates.some((c) => c.id === contact.candidateId);
                const patched = exists
                  ? s.candidates.map((c) =>
                      c.id === contact.candidateId
                        ? { ...c, fullName: contact.fullName, email: contact.email, phone: contact.phone }
                        : c
                    )
                  : [
                      ...s.candidates,
                      {
                        id: contact.candidateId,
                        anonCode: `UV-${contact.candidateId}`,
                        fullName: contact.fullName,
                        email: contact.email,
                        phone: contact.phone,
                        university: contact.university || "",
                        major: contact.major || "",
                        skillIds: [],
                      },
                    ];
                return { candidates: patched };
              });
            }
          })
        )
      );
    }
  } else if (session.role === "ADMIN") {
    await Promise.allSettled([
      loadAdminData("users", async () => ({ users: await listApiPages("/api/admin/users", { session }) })),
      loadAdminData("templates", async () => ({ templates: await apiRequest("/api/admin/cv-templates", { session }) })),
      loadAdminData("plans", async () => ({ plans: (await apiRequest("/api/admin/plans", { session })).map((plan) => mapPlanFromBackend(plan)) })),
      loadAdminData("aiStats", async () => ({ aiStats: await apiRequest("/api/admin/ai/usage/stats", { session }) })),
      loadAdminData("companies", async () => ({ companies: (await listApiPages("/api/admin/companies", { session })).map(mapCompanyFromBackend) })),
      loadAdminData("jobs", async () => ({ jobs: (await listApiPages("/api/admin/jobs", { session })).map(mapJobFromBackend) })),
      loadAdminData("reports", async () => {
        const data = await apiRequest("/api/admin/reports?size=50", { session });
        const items = data?.content;
        if (Array.isArray(items)) {
          return { reports: items.map(mapReportFromBackend) };
        }
        return { reports: [] };
      }),
      loadAdminData("accessLogs", async () => {
        const data = await apiRequest("/api/admin/access-logs?size=50", { session });
        const items = data?.content;
        if (Array.isArray(items)) {
          return { accessLogs: items };
        }
        return { accessLogs: [] };
      }),
    ]);
  }
}

export function refreshAdminData() {
  if (state.session?.role === "ADMIN") return syncFromBackend(state.session);
}

async function authenticate(path, body) {
  try {
    const auth = await apiRequest(path, { method: "POST", body });
    saveRealSession(auth);
    return { ok: true, user: auth.user };
  } catch (error) {
    return { ok: false, error: error.message };
  }
}

export async function loginWithCredentials(email, password) {
  if (!email || !password) return { ok: false, error: "Vui lòng nhập email và mật khẩu." };
  return authenticate("/api/auth/login", { email: email.trim(), password });
}



export async function registerAccount({ fullName, email, password, role }) {
  if (!fullName || !email || !password) return { ok: false, error: "Vui lòng điền đầy đủ thông tin." };
  if (password.length < 8) return { ok: false, error: "Mật khẩu cần tối thiểu 8 ký tự." };
  return authenticate("/api/auth/register", { fullName, email, password, role });
}

export function logout() {
  sessionGeneration += 1;
  refreshInFlight = null;
  clearTimeout(renewalTimer);
  const refreshToken = state.session?.refreshToken;
  try {
    window.sessionStorage.removeItem(REAL_SESSION_KEY);
  } catch {}
  setState({ ...initialState, ready: true });
  void syncFromBackend(null);
  if (refreshToken) {
    void apiRequest("/api/auth/logout", { method: "POST", body: { refreshToken } }).catch(() => {});
  }
}

// ------------------------------- Hồ sơ & quyền riêng tư -------------------------------



// ------------------------------- Gói dịch vụ & thanh toán (FR-09) -------------------------------
export const planByCode = (code) => state.plans.find((p) => p.code === code);

export async function createCheckout(userId, planCode, paymentMethod = "SANDBOX") {
  if (state.session) {
    try {
      const data = await apiRequest("/api/payments/checkout", {
        method: "POST",
        session: state.session,
        body: { planCode, paymentMethod },
      });
      const tx = mapTransactionFromBackend(data, userId);
      setState((s) => ({ transactions: [tx, ...s.transactions.filter((x) => x.orderCode !== tx.orderCode)] }));
      return tx;
    } catch (err) {
      toast(err.message || "Không thể khởi tạo đơn thanh toán.", "danger");
      return null;
    }
  }
  return null;
}

// ------------------------------- Việc làm, ứng tuyển, báo cáo -------------------------------
export async function applyJob(userId, jobId, cvId, coverLetter, options = {}) {
  if (state.applications.some((a) => a.jobId === jobId && a.candidateId === userId && a.status !== "WITHDRAWN"))
    return { ok: false, error: "Bạn đã ứng tuyển tin này rồi (hệ thống chống nộp trùng)." };
  if (state.session) {
    try {
      const payload = { cvId, coverLetter };
      if (options?.expectedVersion != null && Number.isFinite(Number(options.expectedVersion))) {
        payload.expectedVersion = Number(options.expectedVersion);
      }
      const data = await apiRequest(`/api/jobs/${jobId}/apply`, {
        method: "POST",
        session: state.session,
        body: payload,
      });
      const mapped = mapApplicationFromBackend(data, state.users);
      setState((s) => ({ applications: [mapped, ...s.applications.filter((x) => x.id !== mapped.id)] }));
      if (!options?.silentSuccessToast) {
        toast("Đã nộp đơn ứng tuyển thành công.");
      }
      return options?.includeMeta ? { ok: true, data } : { ok: true };
    } catch (err) {
      if (options?.includeMeta) {
        return {
          ok: false,
          status: err?.status ?? null,
          code: err?.code ?? null,
          error: err.message || "Không thể nộp đơn ứng tuyển.",
        };
      }
      return { ok: false, error: err.message || "Không thể nộp đơn ứng tuyển." };
    }
  }
  return { ok: false, error: "Bạn cần đăng nhập để ứng tuyển." };
}
export function withdrawApplication(id) {
  if (state.session) {
    apiRequest(`/api/applications/${id}/withdraw`, { method: "PATCH", session: state.session })
      .then((data) => {
        setState((s) => ({ applications: upsertBy(s.applications, id, { status: data?.status || "WITHDRAWN", updatedAt: data?.updatedAt }) }));
        toast("Đã rút đơn ứng tuyển.", "info");
      })
      .catch((err) => toast(err.message || "Không thể rút đơn ứng tuyển.", "danger"));
    return;
  }
}
export async function updateApplicationStatus(id, status) {
  if (!state.session) return { ok: false, error: "Bạn cần đăng nhập." };
  try {
    const data = await apiRequest(`/api/applications/${id}/status`, { method: "PATCH", session: state.session, body: { status } });
    const mapped = data ? mapApplicationFromBackend(data, state.users) : { status };
    setState((s) => ({
      applications: upsertBy(s.applications, id, (prev) => ({
        ...prev,
        ...mapped,
        candidateName: prev.candidateName || mapped.candidateName,
      })),
    }));
    toast("Đã cập nhật trạng thái ứng viên.");
    return { ok: true, status: mapped.status || status };
  } catch (err) {
    toast(err.message || "Không thể cập nhật trạng thái đơn.", "danger");
    return { ok: false, error: err.message };
  }
}
export async function updateApplicationAts(id, patch) {
  if (!state.session) return { ok: false, error: "Bạn cần đăng nhập." };
  try {
    const data = await apiRequest(`/api/applications/${id}/ats`, {
      method: "PATCH",
      session: state.session,
      body: patch,
    });
    const mapped = mapApplicationFromBackend(data, state.users);
    setState((s) => ({
      applications: upsertBy(s.applications, id, (prev) => ({
        ...prev,
        ...mapped,
        candidateName: prev.candidateName || mapped.candidateName,
      })),
    }));
    toast("Đã lưu thông tin đánh giá hồ sơ.");
    return { ok: true, application: mapped };
  } catch (err) {
    toast(err.message || "Không thể cập nhật thông tin ATS.", "danger");
    return { ok: false, error: err.message };
  }
}
export async function loadApplicationDetail(id) {
  if (!state.session) return { ok: false, error: "Bạn cần đăng nhập." };
  try {
    const data = await apiRequest(`/api/recruiter/applications/${id}/detail`, { session: state.session });
    if (data?.application) {
      const mapped = mapApplicationFromBackend(data.application, state.users);
      if (data.candidate?.fullName) mapped.candidateName = data.candidate.fullName;
      setState((s) => ({
        applications: upsertBy(s.applications, id, (prev) => ({ ...prev, ...mapped })),
      }));
    }
    return { ok: true, detail: data };
  } catch (err) {
    return { ok: false, error: err.message || "Không thể tải chi tiết hồ sơ ứng viên." };
  }
}
export async function bulkUpdateApplications(payload) {
  if (!state.session) return { ok: false, error: "Bạn cần đăng nhập." };
  try {
    const data = await apiRequest("/api/recruiter/applications/bulk-status", {
      method: "PATCH",
      session: state.session,
      body: payload,
    });
    const updatedList = Array.isArray(data?.updated) ? data.updated.map((a) => mapApplicationFromBackend(a, state.users)) : [];
    const skippedList = Array.isArray(data?.skipped) ? data.skipped : [];
    if (updatedList.length > 0) {
      const byId = new Map(updatedList.map((item) => [item.id, item]));
      setState((s) => ({
        applications: s.applications.map((a) =>
          byId.has(a.id) ? { ...a, ...byId.get(a.id), candidateName: a.candidateName } : a
        ),
      }));
    }
    if (updatedList.length > 0 && skippedList.length === 0) {
      toast(`Đã cập nhật ${updatedList.length} hồ sơ ứng tuyển.`);
    } else if (updatedList.length > 0) {
      toast(`Đã cập nhật ${updatedList.length} hồ sơ, bỏ qua ${skippedList.length} hồ sơ không hợp lệ.`, "warning");
    } else {
      toast(`Không có hồ sơ nào được cập nhật (${skippedList.length} hồ sơ bỏ qua).`, "warning");
    }
    return { ok: true, updated: updatedList, skipped: skippedList };
  } catch (err) {
    toast(err.message || "Không thể thực hiện thao tác hàng loạt.", "danger");
    return { ok: false, error: err.message };
  }
}
export async function downloadApplicationCv(id) {
  if (!state.session?.accessToken) return { ok: false, error: "Bạn cần đăng nhập." };
  const fetchCv = (token) =>
    fetch(`/api/recruiter/applications/${id}/cv/download`, {
      headers: { Accept: "application/pdf", Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  try {
    const usedToken = state.session.accessToken;
    let res = await fetchCv(usedToken);
    if (res.status === 401) {
      const renewed = await refreshSessionSingleFlight(usedToken);
      if (renewed) res = await fetchCv(renewed);
    }
    if (!res.ok) {
      let msg = `Không thể tải CV (HTTP ${res.status})`;
      try {
        const errJson = await res.json();
        if (errJson?.message) msg = errJson.message;
      } catch {}
      toast(msg, "danger");
      return { ok: false, error: msg };
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `cv-application-${id}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast("Đang tải xuống CV PDF.");
    return { ok: true };
  } catch (err) {
    const msg = err.message || "Không thể tải tệp CV.";
    toast(msg, "danger");
    return { ok: false, error: msg };
  }
}
export function reportJob(jobId, userId, reasonCode, details) {
  if (state.session) {
    apiRequest(`/api/jobs/${jobId}/reports`, {
      method: "POST",
      session: state.session,
      body: { reasonCode, details },
    })
      .then((data) => {
        const mapped = mapReportFromBackend(data);
        setState((s) => ({ reports: [mapped, ...s.reports.filter((x) => x.id !== mapped.id)] }));
        toast("Đã gửi báo cáo tin tuyển dụng (đã cập nhật chỉ báo rủi ro).");
      })
      .catch((err) => toast(err.message || "Không thể gửi báo cáo.", "danger"));
    return;
  }
}

// ------------------------------- Lời mời & Candidate Discovery (FR-06) -------------------------------
export function respondInvitation(id, accept) {
  if (state.session) {
    apiRequest(`/api/invitations/${id}/respond`, {
      method: "PATCH",
      session: state.session,
      body: { status: accept ? "ACCEPTED" : "DECLINED" },
    })
      .then((data) => {
        const mapped = mapInvitationFromBackend(data);
        setState((s) => ({ invitations: upsertBy(s.invitations, id, mapped) }));
        toast(accept ? "Đã chấp nhận lời mời và mở khóa thông tin liên hệ." : "Đã từ chối lời mời.", accept ? "success" : "info");
      })
      .catch((err) => toast(err.message || "Không thể phản hồi lời mời.", "danger"));
    return;
  }
}

export function recruiterQuota(userId) {
  const sub = state.subscriptions[userId];
  const plan = sub ? planByCode(sub.planCode) : null;
  return { used: sub?.discoveryViewsUsed || 0, max: plan?.maxCandidateDiscoveryViews || 0, active: !!sub && sub.status === "ACTIVE" };
}

export async function loadRecruiterDiscovery() {
  if (!state.session || state.session.role !== "RECRUITER") return;
  try {
    const disc = await apiRequest("/api/recruiter/discovery?size=20", { session: state.session });
    if (disc) {
      setState((s) => {
        const incoming = Array.isArray(disc.candidates)
          ? disc.candidates.map((c) => mapDiscoverableCandidateFromBackend(c, s.skills))
          : [];
        return {
          candidates: incoming,
          subscriptions: {
            ...s.subscriptions,
            [state.session.id]: {
              ...(s.subscriptions[state.session.id] || { userId: state.session.id, interviewsUsed: 0 }),
              planCode: disc.planCode || s.subscriptions[state.session.id]?.planCode,
              discoveryViewsUsed: disc.distinctCandidatesViewedThisMonth ?? 0,
            },
          },
        };
      });
    }
  } catch (err) {
    if (err?.status === 429) {
      toast(err.message || "Phát hiện tần suất xem hồ sơ bất thường, vui lòng thử lại sau.", "warning");
    } else {
      toast(err.message || "Không thể tải danh sách ứng viên khả dụng.", "danger");
    }
  }
}

export async function viewCandidate(recruiterId, candidateId, action = "VIEW_SUMMARY") {
  const seen = state.viewedCandidates[recruiterId] || [];
  const q = recruiterQuota(recruiterId);
  const first = !seen.includes(candidateId);
  if (first && q.used >= q.max) {
    toast("Đã hết lượt xem hồ sơ trong chu kỳ. Vui lòng nâng cấp gói hoặc chờ chu kỳ tiếp theo.", "danger");
    return { ok: false, error: "QUOTA" };
  }
  if (!state.session) return { ok: false, error: "Bạn cần đăng nhập." };
  const cand = state.candidates.find((c) => c.id === candidateId);
  const cvId = cand?.primaryCvId;
  if (!cvId) {
    const error = "Ứng viên chưa có CV chính khả dụng để xem tóm tắt.";
    toast(error, "warning");
    return { ok: false, error };
  }
  try {
    const cvSummary = await apiRequest(`/api/recruiter/discovery/candidates/${candidateId}/cv/${cvId}`, { session: state.session });
    setState((s) => ({
      candidates: s.candidates.map((c) => (c.id === candidateId ? { ...c, summary: cvSummary?.summary || c.summary } : c)),
      viewedCandidates: {
        ...s.viewedCandidates,
        [recruiterId]: [...new Set([...(s.viewedCandidates[recruiterId] || []), candidateId])],
      },
    }));
    return { ok: true, candidate: { ...cand, summary: cvSummary?.summary || cand?.summary } };
  } catch (err) {
    toast(err.message || "Không thể ghi nhận lượt xem hồ sơ.", "warning");
    return { ok: false, error: err.message };
  }
}

export async function sendInvitation({ jobId, recruiterId, candidateId, message }) {
  if (state.invitations.some((i) => i.jobId === jobId && i.candidateId === candidateId && ["SENT", "ACCEPTED"].includes(i.status)))
    return { ok: false, error: "Bạn đã mời ứng viên này cho vị trí này rồi." };
  if (state.session) {
    try {
      const data = await apiRequest("/api/invitations", {
      method: "POST",
      session: state.session,
      body: { jobId, candidateId, message },
      });
      const mapped = mapInvitationFromBackend(data);
      setState((s) => ({ invitations: [mapped, ...s.invitations.filter((x) => x.id !== mapped.id)] }));
      toast("Đã gửi lời mời thành công.");
      return { ok: true };
    } catch (err) {
      toast(err.message || "Không thể gửi lời mời.", "danger");
      return { ok: false, error: err.message };
    }
  }
  return { ok: false, error: "Bạn cần đăng nhập." };
}

export async function cancelInvitation(invitationId) {
  if (!state.session) return { ok: false, error: "Bạn cần đăng nhập." };
  try {
    const data = await apiRequest(`/api/invitations/${invitationId}/cancel`, {
      method: "PATCH",
      session: state.session,
    });
    const mapped = mapInvitationFromBackend(data);
    setState((s) => ({
      invitations: s.invitations.map((x) => (x.id === mapped.id ? mapped : x)),
    }));
    toast("Đã thu hồi lời mời ứng tuyển.");
    return { ok: true, invitation: mapped };
  } catch (err) {
    const msg =
      err?.status === 409
        ? err.message || "Không thể thu hồi vì ứng viên vừa phản hồi lời mời này."
        : err?.message || "Không thể thu hồi lời mời.";
    toast(msg, "danger");
    return { ok: false, status: err?.status, error: msg };
  }
}

export async function fetchRecruiterDiscoveryPage(queryString = "", { signal } = {}) {
  if (!state.session || state.session.role !== "RECRUITER") {
    return { ok: false, status: 401, error: "Bạn cần đăng nhập tài khoản Nhà tuyển dụng." };
  }
  try {
    const url = queryString ? `/api/recruiter/discovery?${queryString}` : "/api/recruiter/discovery?page=0&size=20";
    const disc = await apiRequest(url, { session: state.session, signal });
    const incoming = Array.isArray(disc?.candidates)
      ? disc.candidates.map((c) => mapDiscoverableCandidateFromBackend(c, state.skills))
      : [];
    setState((s) => ({
      candidates: incoming,
      subscriptions: {
        ...s.subscriptions,
        [state.session.id]: {
          ...(s.subscriptions[state.session.id] || { userId: state.session.id, interviewsUsed: 0 }),
          planCode: disc?.planCode || s.subscriptions[state.session.id]?.planCode,
          maxCandidateDiscoveryViews:
            typeof disc?.monthlyQuotaLimit === "number"
              ? disc.monthlyQuotaLimit
              : s.subscriptions[state.session.id]?.maxCandidateDiscoveryViews,
          discoveryViewsUsed: disc?.distinctCandidatesViewedThisMonth ?? s.subscriptions[state.session.id]?.discoveryViewsUsed ?? 0,
        },
      },
    }));
    return {
      ok: true,
      candidates: incoming,
      page: Number(disc?.page ?? 0),
      size: Number(disc?.size ?? 20),
      totalElements: Number(disc?.totalElements ?? incoming.length),
      totalPages: Number(disc?.totalPages ?? (incoming.length > 0 ? 1 : 0)),
      monthlyQuotaLimit: disc?.monthlyQuotaLimit ?? null,
      remainingViewsThisMonth: disc?.remainingViewsThisMonth ?? null,
      subscriptionExpired: Boolean(disc?.subscriptionExpired),
    };
  } catch (err) {
    if (err?.name === "AbortError" || signal?.aborted) return { ok: false, aborted: true };
    return {
      ok: false,
      status: err?.status || 500,
      code: err?.code || null,
      error: err?.message || "Không thể tải danh sách ứng viên khả dụng.",
    };
  }
}

// ------------------------------- CV (FR-03 / FR-04) -------------------------------







// ------------------------------- Matching (FR-07) -------------------------------
const MATCH_W = { skill: 0.4, exp: 0.25, edu: 0.1, pref: 0.15, loc: 0.1 };
const EDU_RANK = { NONE: 0, HIGH_SCHOOL: 1, COLLEGE: 2, BACHELOR: 3, MASTER: 4, OTHER: 2 };

/** Tính lại điểm theo phiên bản CV/JD mới nhất (mô phỏng ai-service + cache theo version snapshot). */




// ------------------------------- Luyện phỏng vấn AI (FR-08) -------------------------------
export const interviewQuota = (userId) => {
  const sub = state.subscriptions[userId];
  const plan = sub ? planByCode(sub.planCode) : null;
  const left = Math.max(0, (plan?.monthlyAiInterviews || 0) - (sub?.interviewsUsed || 0));
  return { max: plan?.monthlyAiInterviews || 0, used: sub?.interviewsUsed || 0, left, credits: sub?.aiCreditsRemaining || 0 };
};
















// ------------------------------- Nhà tuyển dụng: doanh nghiệp & JD -------------------------------
export function saveCompany(companyId, patch) {
  if (state.session) {
    const existing = state.companies.find((c) => c.id === companyId) || {};
    const body = {
      name: patch.name ?? existing.name,
      taxCode: patch.taxCode ?? existing.taxCode,
      website: patch.website ?? existing.website,
      logoUrl: patch.logoUrl ?? existing.logoUrl,
      industry: patch.industry ?? existing.industry,
      companySize: patch.companySize ?? existing.companySize,
      address: patch.address ?? existing.address,
      description: patch.description ?? existing.description,
      coverImageUrl: patch.coverImageUrl ?? existing.coverImageUrl,
      cultureDescription: patch.cultureDescription ?? existing.cultureDescription,
      benefitsDescription: patch.benefitsDescription ?? existing.benefitsDescription,
      representativeName: patch.representativeName ?? existing.representativeName,
      representativeTitle: patch.representativeTitle ?? existing.representativeTitle,
      recruitmentContactName: patch.recruitmentContactName ?? existing.recruitmentContactName,
      recruitmentContactEmail: patch.recruitmentContactEmail ?? existing.recruitmentContactEmail,
      recruitmentContactPhone: patch.recruitmentContactPhone ?? existing.recruitmentContactPhone,
    };
    return apiRequest("/api/companies/me", { method: "PUT", session: state.session, body })
      .catch((err) => (err.status === 404 ? apiRequest("/api/companies", { method: "POST", session: state.session, body }) : Promise.reject(err)))
      .then((data) => {
        const mapped = mapCompanyFromBackend(data);
        setState((s) => ({
          companies: s.companies.some((c) => c.id === mapped.id) ? upsertBy(s.companies, mapped.id, mapped) : [mapped, ...s.companies],
          session: s.session ? { ...s.session, companyId: mapped.id } : s.session,
        }));
        toast("Đã lưu thông tin doanh nghiệp.");
        return true;
      })
      .catch((err) => {
        toast(err.message || "Không thể lưu thông tin doanh nghiệp.", "danger");
        return false;
      });
  }
  return false;
}
export async function submitVerification(companyId) {
  if (!state.session) return false;
  try {
    const data = await apiRequest("/api/companies/me/verification", { method: "POST", session: state.session });
    const mapped = mapCompanyFromBackend(data);
    setState((s) => ({ companies: upsertBy(s.companies, mapped.id, mapped) }));
    toast("Đã nộp hồ sơ xác minh. Quản trị viên sẽ xem xét sớm.");
    return true;
  } catch (err) {
    toast(err.message || "Không thể nộp hồ sơ xác minh.", "danger");
    return false;
  }
}
export async function createJob(data, publish) {
  if (state.session) {
    const body = {
      title: data.title,
      level: data.level,
      workType: data.workType,
      location: data.location,
      industry: data.industry || null,
      headcount: Math.max(1, Number(data.headcount) || 1),
      salaryMin: data.salaryMin,
      salaryMax: data.salaryMax,
      salaryTiers: data.salaryTiers || [],
      salaryNegotiable: !!data.salaryNegotiable,
      minEducation: data.minEducation || "NONE",
      minExperienceMonths: data.minExperienceMonths ?? 0,
      description: data.description,
      requirements: Array.isArray(data.requirements) ? data.requirements.join("\n") : data.requirements || "",
      benefits: Array.isArray(data.benefits) ? data.benefits.join("\n") : data.benefits || "",
      sourceUrl: data.sourceUrl || null,
      expiresAt: data.expiresAt ? `${data.expiresAt}T23:59:59Z` : null,
      skills: (data.skills || []).map((s) => ({ skillId: s.skillId, required: !!s.isRequired, weight: s.weight ?? 3 })),
    };
    try {
      const created = await apiRequest("/api/jobs", { method: "POST", session: state.session, body });
      const finalJob = publish ? await apiRequest(`/api/jobs/${created.id}/submit`, { method: "PATCH", session: state.session }) : created;
      const mapped = mapJobFromBackend(finalJob);
      setState((s) => ({ jobs: [mapped, ...s.jobs.filter((x) => x.id !== mapped.id)] }));
      toast(publish ? "Đã gửi tin tuyển dụng chờ duyệt." : "Đã lưu bản nháp.");
      return { ok: true, job: mapped };
    } catch (err) {
      toast(err.message || "Không thể tạo tin tuyển dụng.", "danger");
      return { ok: false, error: err.message };
    }
  }
  return { ok: false, error: "Bạn cần đăng nhập." };
}
export async function updateJob(id, data) {
  if (!state.session) return { ok: false, error: "Bạn cần đăng nhập." };
  const body = {
    title: data.title,
    level: data.level,
    workType: data.workType,
    location: data.location,
      industry: data.industry || null,
      headcount: Math.max(1, Number(data.headcount) || 1),
    salaryMin: data.salaryMin,
    salaryMax: data.salaryMax,
    salaryTiers: data.salaryTiers || [],
    salaryNegotiable: !!data.salaryNegotiable,
    minEducation: data.minEducation || "NONE",
    minExperienceMonths: data.minExperienceMonths ?? 0,
    description: data.description,
    requirements: Array.isArray(data.requirements) ? data.requirements.join("\n") : data.requirements || "",
    benefits: Array.isArray(data.benefits) ? data.benefits.join("\n") : data.benefits || "",
    sourceUrl: data.sourceUrl || null,
    expiresAt: data.expiresAt ? (String(data.expiresAt).includes("T") ? data.expiresAt : `${data.expiresAt}T23:59:59Z`) : null,
    skills: (data.skills || []).map((s) => ({ skillId: s.skillId, required: !!s.isRequired, weight: s.weight ?? 3 })),
  };
  try {
    const updated = await apiRequest(`/api/jobs/${id}`, { method: "PUT", session: state.session, body });
    const mapped = mapJobFromBackend(updated);
    setState((s) => ({ jobs: upsertBy(s.jobs, id, mapped) }));
    toast("Đã cập nhật tin tuyển dụng.");
    return { ok: true, job: mapped };
  } catch (err) {
    toast(err.message || "Không thể cập nhật tin tuyển dụng.", "danger");
    return { ok: false, error: err.message };
  }
}
export async function loadRecruiterJobsPage({ status = "", expired = null, keyword = "", sort = "newest", page = 0, size = 10 } = {}) {
  if (!state.session) return { ok: false, error: "Bạn cần đăng nhập." };
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (expired !== null && expired !== undefined) params.set("expired", String(expired));
  if (keyword && keyword.trim()) params.set("keyword", keyword.trim());
  if (sort) params.set("sort", sort);
  params.set("page", String(Math.max(0, page)));
  params.set("size", String(size));
  try {
    const data = await apiRequest(`/api/recruiter/jobs?${params}`, { session: state.session });
    const items = Array.isArray(data?.content) ? data.content.map(mapJobFromBackend) : [];
    return {
      ok: true,
      content: items,
      page: data?.page ?? page,
      size: data?.size ?? size,
      totalElements: data?.totalElements ?? items.length,
      totalPages: data?.totalPages ?? 1,
    };
  } catch (err) {
    return { ok: false, error: err.message || "Không thể tải danh sách tin tuyển dụng." };
  }
}
export async function loadRecruiterJobDetail(id) {
  if (!state.session) return { ok: false, error: "Bạn cần đăng nhập." };
  try {
    const data = await apiRequest(`/api/recruiter/jobs/${id}/detail`, { session: state.session });
    const mappedJob = data?.job ? mapJobFromBackend(data.job) : null;
    if (mappedJob) {
      setState((s) => ({
        jobs: s.jobs.some((x) => x.id === mappedJob.id)
          ? upsertBy(s.jobs, mappedJob.id, mappedJob)
          : [mappedJob, ...s.jobs],
      }));
    }
    return {
      ok: true,
      job: mappedJob,
      applicationStats: data?.applicationStats || { total: 0, pending: 0, reviewed: 0, interviewing: 0, offered: 0, rejected: 0 },
      auditLogs: Array.isArray(data?.auditLogs) ? data.auditLogs : [],
      expired: !!data?.expired,
    };
  } catch (err) {
    return { ok: false, error: err.message || "Không thể tải chi tiết tin tuyển dụng." };
  }
}
export async function bulkCloseJobs(jobIds) {
  if (!state.session) return { ok: false, error: "Bạn cần đăng nhập." };
  try {
    const data = await apiRequest("/api/recruiter/jobs/bulk-close", {
      method: "PATCH",
      session: state.session,
      body: { jobIds },
    });
    const updated = Array.isArray(data?.updated) ? data.updated.map(mapJobFromBackend) : [];
    const skipped = Array.isArray(data?.skipped) ? data.skipped : [];
    if (updated.length > 0) {
      const byId = new Map(updated.map((j) => [j.id, j]));
      setState((s) => ({ jobs: s.jobs.map((j) => (byId.has(j.id) ? byId.get(j.id) : j)) }));
    }
    if (updated.length > 0 && skipped.length === 0) {
      toast(`Đã đóng ${updated.length} tin tuyển dụng.`);
    } else if (updated.length > 0) {
      toast(`Đã đóng ${updated.length} tin, bỏ qua ${skipped.length} tin không hợp lệ.`, "warning");
    } else {
      toast(`Không có tin nào được đóng (${skipped.length} tin bỏ qua).`, "warning");
    }
    return { ok: true, updated, skipped };
  } catch (err) {
    toast(err.message || "Không thể đóng tin hàng loạt.", "danger");
    return { ok: false, error: err.message };
  }
}
export async function duplicateJob(id) {
  if (!state.session) return { ok: false, error: "Bạn cần đăng nhập." };
  try {
    const data = await apiRequest(`/api/jobs/${id}/duplicate`, { method: "POST", session: state.session });
    const mapped = mapJobFromBackend(data);
    setState((s) => ({ jobs: [mapped, ...s.jobs.filter((x) => x.id !== mapped.id)] }));
    toast("Đã sao chép tin tuyển dụng thành bản nháp mới.");
    return { ok: true, job: mapped };
  } catch (err) {
    toast(err.message || "Không thể sao chép tin tuyển dụng.", "danger");
    return { ok: false, error: err.message };
  }
}
export async function reopenJob(id, expiresAt = null) {
  if (!state.session) return { ok: false, error: "Bạn cần đăng nhập." };
  const body = expiresAt
    ? { expiresAt: String(expiresAt).includes("T") ? expiresAt : `${expiresAt}T23:59:59Z` }
    : undefined;
  try {
    const data = await apiRequest(`/api/jobs/${id}/reopen`, { method: "PATCH", session: state.session, body });
    const mapped = mapJobFromBackend(data);
    setState((s) => ({ jobs: upsertBy(s.jobs, id, mapped) }));
    toast("Đã gửi lại tin tuyển dụng chờ kiểm duyệt.");
    return { ok: true, job: mapped };
  } catch (err) {
    toast(err.message || "Không thể mở lại hoặc gửi duyệt lại tin.", "danger");
    return { ok: false, error: err.message };
  }
}
export async function extendJob(id, expiresAt) {
  if (!state.session) return { ok: false, error: "Bạn cần đăng nhập." };
  const iso = String(expiresAt).includes("T") ? expiresAt : `${expiresAt}T23:59:59Z`;
  try {
    const data = await apiRequest(`/api/jobs/${id}/extend`, {
      method: "PATCH",
      session: state.session,
      body: { expiresAt: iso },
    });
    const mapped = mapJobFromBackend(data);
    setState((s) => ({ jobs: upsertBy(s.jobs, id, mapped) }));
    toast("Đã gia hạn ngày hết hạn tin tuyển dụng.");
    return { ok: true, job: mapped };
  } catch (err) {
    toast(err.message || "Không thể gia hạn tin tuyển dụng.", "danger");
    return { ok: false, error: err.message };
  }
}
export async function setJobStatus(id, status, rejectionReason = null) {
  if (state.session) {
    const role = state.session.role;
    let req;
    if (role === "ADMIN" && (status === "PUBLISHED" || status === "HIDDEN")) {
      const body = rejectionReason ? { status, rejectionReason } : { status };
      req = apiRequest(`/api/admin/jobs/${id}/moderation`, { method: "PATCH", session: state.session, body });
    } else if (role === "RECRUITER" && status === "PENDING_REVIEW") {
      req = apiRequest(`/api/jobs/${id}/submit`, { method: "PATCH", session: state.session });
    } else if (role === "RECRUITER" && status === "CLOSED") {
      req = apiRequest(`/api/jobs/${id}/close`, { method: "PATCH", session: state.session });
    }
    if (req) {
      try {
        const data = await req;
        const mapped = mapJobFromBackend(data);
        setState((s) => ({ jobs: upsertBy(s.jobs, id, mapped) }));
        toast(`Đã chuyển tin sang trạng thái "${mapped.status}".`);
        return { ok: true, job: mapped };
      } catch (err) {
        toast(err.message || "Không thể chuyển trạng thái tin.", "danger");
        return { ok: false, error: err.message };
      }
    }
  }
  return { ok: false, error: "Không thể chuyển trạng thái tin." };
}

// ------------------------------- Quản trị -------------------------------
export async function reviewCompany(id, approve, rejectionReason = "") {
  if (!state.session) return { ok: false, error: "Bạn cần đăng nhập." };
  try {
    const data = await apiRequest(`/api/admin/companies/${id}/verification`, {
      method: "PATCH",
      session: state.session,
      body: { status: approve ? "VERIFIED" : "REJECTED", rejectionReason: approve ? null : rejectionReason.trim() },
    });
    const mapped = mapCompanyFromBackend(data);
    setState((s) => ({ companies: upsertBy(s.companies, id, mapped) }));
    toast(approve ? "Đã xác minh doanh nghiệp." : "Đã từ chối hồ sơ xác minh.", approve ? "success" : "info");
    return { ok: true, company: mapped };
  } catch (err) {
    toast(err.message || "Không thể duyệt doanh nghiệp.", "danger");
    return { ok: false, error: err.message };
  }
}
export async function resubmitCompanyVerification() {
  if (!state.session) return { ok: false, error: "Bạn cần đăng nhập." };
  try {
    const data = await apiRequest("/api/companies/me/verification/resubmit", {
      method: "POST",
      session: state.session,
    });
    const mapped = mapCompanyFromBackend(data);
    setState((s) => ({ companies: upsertBy(s.companies, mapped.id, mapped) }));
    toast("Đã gửi lại hồ sơ xác minh cho Quản trị viên.");
    return { ok: true, company: mapped };
  } catch (err) {
    toast(err.message || "Không thể gửi lại hồ sơ xác minh.", "danger");
    return { ok: false, error: err.message };
  }
}

export async function requestCompanyDocuments(id, reason, note = "") {
  if (!state.session) return { ok: false, error: "Bạn cần đăng nhập." };
  try {
    const data = await apiRequest(`/api/admin/companies/${id}/request-documents`, {
      method: "POST",
      session: state.session,
      body: { reason: reason.trim(), note: note.trim() || null },
    });
    const mapped = mapCompanyFromBackend(data);
    setState((s) => ({ companies: upsertBy(s.companies, id, mapped) }));
    toast("Đã gửi yêu cầu bổ sung tài liệu xác minh.", "info");
    return { ok: true, company: mapped };
  } catch (err) {
    toast(err.message || "Không thể yêu cầu bổ sung tài liệu.", "danger");
    return { ok: false, error: err.message };
  }
}

export async function revokeCompanyVerification(id, reason, note = "") {
  if (!state.session) return { ok: false, error: "Bạn cần đăng nhập." };
  try {
    const data = await apiRequest(`/api/admin/companies/${id}/revoke`, {
      method: "POST",
      session: state.session,
      body: { reason: reason.trim(), note: note.trim() || null },
    });
    const mapped = mapCompanyFromBackend(data);
    setState((s) => ({ companies: upsertBy(s.companies, id, mapped) }));
    toast("Đã thu hồi trạng thái xác minh doanh nghiệp.", "warning");
    return { ok: true, company: mapped };
  } catch (err) {
    toast(err.message || "Không thể thu hồi xác minh.", "danger");
    return { ok: false, error: err.message };
  }
}
export async function resolveReport(id, hideJob) {
  if (!state.session) return { ok: false, error: "Bạn cần đăng nhập." };
  try {
    const data = await apiRequest(`/api/admin/reports/${id}`, {
      method: "PATCH",
      session: state.session,
      body: { status: "RESOLVED", hideJob: !!hideJob },
    });
    const mapped = mapReportFromBackend(data);
    setState((s) => ({
      reports: upsertBy(s.reports, id, mapped),
      jobs: hideJob ? upsertBy(s.jobs, mapped.jobId, { status: "HIDDEN" }) : s.jobs,
    }));
    toast(hideJob ? "Đã xử lý báo cáo và ẩn tin tuyển dụng." : "Đã đánh dấu báo cáo là đã xử lý.");
    return { ok: true, report: mapped };
  } catch (err) {
    toast(err.message || "Không thể xử lý báo cáo.", "danger");
    return { ok: false, error: err.message };
  }
}
export async function reviewReport(id) {
  if (!state.session) return { ok: false, error: "Bạn cần đăng nhập." };
  try {
    const data = await apiRequest(`/api/admin/reports/${id}`, {
      method: "PATCH",
      session: state.session,
      body: { status: "REVIEWED", hideJob: false },
    });
    const mapped = mapReportFromBackend(data);
    setState((s) => ({ reports: upsertBy(s.reports, id, mapped) }));
    toast("Đã tiếp nhận xử lý báo cáo.", "info");
    return { ok: true, report: mapped };
  } catch (err) {
    toast(err.message || "Không thể cập nhật báo cáo.", "danger");
    return { ok: false, error: err.message };
  }
}
export async function addSkill({ name, category, aliases }) {
  if (!state.session) return { ok: false, error: "Bạn cần đăng nhập." };
  try {
    const data = await apiRequest("/api/admin/skills", {
      method: "POST",
      session: state.session,
      body: { name, category, aliases: aliases || [] },
    });
    const mapped = mapSkillFromBackend(data);
    setState((s) => ({ skills: [...s.skills, mapped] }));
    toast("Đã thêm kỹ năng vào từ điển chuẩn.");
    return { ok: true, skill: mapped };
  } catch (err) {
    toast(err.message || "Không thể thêm kỹ năng.", "danger");
    return { ok: false, error: err.message };
  }
}
export async function removeSkill(id) {
  if (!state.session) return { ok: false, error: "Bạn cần đăng nhập." };
  try {
    await apiRequest(`/api/admin/skills/${id}`, { method: "DELETE", session: state.session });
    setState((s) => ({ skills: s.skills.filter((k) => k.id !== id) }));
    toast("Đã xóa kỹ năng.", "info");
    return { ok: true };
  } catch (err) {
    toast(err.message || "Không thể xóa kỹ năng.", "danger");
    return { ok: false, error: err.message };
  }
}
export async function updateTemplate(id, patch) {
  const existing = state.templates.find((item) => item.id === id);
  if (!existing || !state.session) return { ok: false, error: "Không tìm thấy mẫu CV." };
  const { name, slug, isActive, isPremium, layoutConfig } = { ...existing, ...patch };
  try {
    const data = await apiRequest(`/api/admin/cv-templates/${id}`, {
      method: "PUT", session: state.session, body: { name, slug, isActive, isPremium, layoutConfig },
    });
    setState((s) => ({ templates: upsertBy(s.templates, id, data) }));
    toast("Đã lưu mẫu CV.");
    return { ok: true, template: data };
  } catch (error) {
    toast(error.message, "danger");
    return { ok: false, error: error.message };
  }
}
export async function createPlan(payload) {
  if (!state.session) return { ok: false, error: "Bạn cần đăng nhập." };
  try {
    const data = await apiRequest("/api/admin/plans", {
      method: "POST",
      session: state.session,
      body: payload,
    });
    const mapped = mapPlanFromBackend(data, state.plans);
    setState((s) => ({ plans: [...s.plans, mapped] }));
    toast("Đã tạo gói dịch vụ mới.");
    return { ok: true, plan: mapped };
  } catch (err) {
    toast(err.message || "Không thể tạo gói dịch vụ.", "danger");
    return { ok: false, error: err.message };
  }
}
export async function updatePlan(id, patch) {
  if (!state.session) return { ok: false, error: "Bạn cần đăng nhập." };
  if (patch.isActive !== undefined && Object.keys(patch).length === 1) {
    try {
      const data = await apiRequest(`/api/admin/plans/${id}/status?active=${!!patch.isActive}`, { method: "PATCH", session: state.session });
      const mapped = mapPlanFromBackend(data, state.plans);
      setState((s) => ({ plans: upsertBy(s.plans, id, mapped) }));
      toast(mapped.isActive ? "Đã mở bán gói dịch vụ." : "Đã ngừng bán gói dịch vụ.", "info");
      return { ok: true, plan: mapped };
    } catch (err) {
      toast(err.message || "Không thể đổi trạng thái gói dịch vụ.", "danger");
      return { ok: false, error: err.message };
    }
  }
  const cur = state.plans.find((p) => p.id === id) || {};
  const body = {
    name: patch.name ?? cur.name,
    priceVnd: patch.priceVnd ?? cur.priceVnd,
    durationDays: patch.durationDays ?? cur.durationDays,
    maxMatchResults: patch.maxMatchResults ?? cur.maxMatchResults,
    autoRematchEnabled: patch.autoRematchEnabled ?? cur.autoRematchEnabled,
    allowPremiumCvTemplates: patch.allowPremiumCvTemplates ?? cur.allowPremiumCvTemplates,
    monthlyAiInterviews: patch.monthlyAiInterviews ?? cur.monthlyAiInterviews,
    bonusAiCredits: patch.bonusAiCredits ?? cur.bonusAiCredits,
    maxCandidateDiscoveryViews: patch.maxCandidateDiscoveryViews ?? cur.maxCandidateDiscoveryViews,
  };
  try {
    const data = await apiRequest(`/api/admin/plans/${id}`, { method: "PUT", session: state.session, body });
    const mapped = mapPlanFromBackend(data, state.plans);
    setState((s) => ({ plans: upsertBy(s.plans, id, mapped) }));
    toast("Đã cập nhật cấu hình gói dịch vụ.");
    return { ok: true, plan: mapped };
  } catch (err) {
    toast(err.message || "Không thể cập nhật gói dịch vụ.", "danger");
    return { ok: false, error: err.message };
  }
}
export async function setUserStatus(id, status) {
  if (!state.session) return { ok: false, error: "Bạn cần đăng nhập." };
  try {
    const data = await apiRequest(`/api/admin/users/${id}/status`, { method: "PATCH", session: state.session, body: { status } });
    setState((s) => ({ users: upsertBy(s.users, id, data) }));
    toast("Đã cập nhật trạng thái tài khoản.");
    return { ok: true, user: data };
  } catch (error) {
    toast(error.message, "danger");
    return { ok: false, error: error.message };
  }
}
