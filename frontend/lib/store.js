// =====================================================================
//  MOCK STORE – thay thế hoàn toàn việc gọi API (Gateway /api/**).
//  Dữ liệu khởi tạo lấy từ src/data/*.json, thao tác chỉ đổi state trong
//  bộ nhớ (reload trang sẽ trở về dữ liệu mẫu). Khi nối Backend thật,
//  chỉ cần thay thân các hàm "actions" bằng lệnh fetch tương ứng.
// =====================================================================
import { useSyncExternalStore } from "react";

import usersData from "@/data/users.json";
import profilesData from "@/data/profiles.json";
import subscriptionsData from "@/data/subscriptions.json";
import companiesData from "@/data/companies.json";
import jobsData from "@/data/jobs.json";
import cvsData from "@/data/cvs.json";
import templatesData from "@/data/cv-templates.json";
import matchesData from "@/data/matches.json";
import skillsData from "@/data/skills.json";
import plansData from "@/data/plans.json";
import applicationsData from "@/data/applications.json";
import invitationsData from "@/data/invitations.json";
import sessionsData from "@/data/interview-sessions.json";
import bank from "@/data/interview-bank.json";
import reportsData from "@/data/reports.json";
import txData from "@/data/transactions.json";
import usageData from "@/data/ai-usage-logs.json";
import logsData from "@/data/access-logs.json";
import candidatesData from "@/data/discoverable-candidates.json";
import { analyzeRisk } from "@/lib/risk";
import {
  isRealApiEnabled,
  apiRequest,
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
  demoAccounts: usersData.demoAccounts,
  users: usersData.users,
  profiles: profilesData,
  subscriptions: subscriptionsData,
  companies: companiesData,
  jobs: jobsData,
  cvs: cvsData,
  templates: templatesData,
  matches: matchesData,
  skills: skillsData,
  plans: plansData,
  applications: applicationsData,
  invitations: invitationsData,
  sessions: sessionsData,
  reports: reportsData,
  transactions: txData,
  usageLogs: usageData,
  accessLogs: logsData,
  candidates: candidatesData,
  viewedCandidates: { "2005": [503, 509, 505] }, // ứng viên đã mở tóm tắt trong chu kỳ này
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

const nowIso = () => new Date("2026-12-08T09:00:00").toISOString().slice(0, 19);
const nextId = (arr, start = 1) => arr.reduce((m, x) => Math.max(m, x.id), start) + 1;
const upsertBy = (arr, id, patch) => arr.map((x) => (x.id === id ? { ...x, ...(typeof patch === "function" ? patch(x) : patch) } : x));

// ------------------------------- Toast -------------------------------
export function toast(message, tone = "success") {
  const id = Math.random().toString(36).slice(2);
  setState((s) => ({ toasts: [...s.toasts, { id, message, tone }] }));
  setTimeout(() => setState((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 3800);
}

// ------------------------------- Phiên đăng nhập (giả lập JWT) -------------------------------
const SESSION_KEY = "tvn_demo_session";
const toSession = (acc) => ({ key: acc.key, id: acc.id, fullName: acc.fullName, email: acc.email, phone: acc.phone, role: acc.role, companyId: acc.companyId });

export function hydrateSession() {
  let key = null;
  try {
    key = window.localStorage.getItem(SESSION_KEY);
  } catch {}
  const acc = state.demoAccounts.find((a) => a.key === key);
  if (acc) {
    const sess = toSession(acc);
    setState({ session: sess, ready: true });
    if (isRealApiEnabled()) syncFromBackend(sess);
  } else {
    try {
      const custom = JSON.parse(window.localStorage.getItem(SESSION_KEY + "_custom") || "null");
      if (custom && key === custom.key) {
        ensureCandidateRecords(custom);
        const sess = toSession(custom);
        setState({ session: sess, ready: true });
        if (isRealApiEnabled()) syncFromBackend(sess);
        return;
      }
    } catch {}
    setState({ ready: true });
    if (isRealApiEnabled()) syncFromBackend(null);
  }
}

export function homeOf(role) {
  return role === "ADMIN" ? "/admin/dashboard" : role === "RECRUITER" ? "/recruiter/dashboard" : "/candidate/dashboard";
}

export function loginAs(key) {
  const acc = state.demoAccounts.find((a) => a.key === key);
  if (!acc) return null;
  try {
    window.localStorage.setItem(SESSION_KEY, key);
  } catch {}
  const sess = toSession(acc);
  setState({ session: sess });
  if (isRealApiEnabled()) syncFromBackend(sess);
  return acc;
}

/**
 * Đồng bộ dữ liệu thật từ subscription-service (8085) và job-recruitment-service (8083).
 * Nếu một trong hai service chưa bật, giữ nguyên dữ liệu mẫu để giao diện không bị gián đoạn.
 */
export async function syncFromBackend(session) {
  if (!isRealApiEnabled()) return;
  const mergeById = (existing, incoming) => {
    const map = new Map(existing.map((x) => [x.id, x]));
    incoming.forEach((x) => map.set(x.id, x));
    return Array.from(map.values());
  };

  // 1. Dữ liệu công khai (plans, skills, published jobs)
  let publicJobsFromApi = null;
  await Promise.allSettled([
    apiRequest("/api/plans").then((data) => {
      if (Array.isArray(data) && data.length > 0) {
        setState((s) => ({ plans: data.map((p) => mapPlanFromBackend(p, s.plans)) }));
      }
    }),
    apiRequest("/api/skills").then((data) => {
      if (Array.isArray(data) && data.length > 0) {
        setState({ skills: data.map(mapSkillFromBackend) });
      }
    }),
    apiRequest("/api/jobs?size=50").then((data) => {
      const items = data?.content;
      if (Array.isArray(items)) {
        publicJobsFromApi = items.map(mapJobFromBackend);
        if (!session?.id || session.role === "CANDIDATE") {
          setState({ jobs: publicJobsFromApi });
        }
      }
    }),
  ]);

  if (!session?.id) return;

  // 2. Dữ liệu gói dịch vụ & lịch sử thanh toán của người dùng hiện tại (8085)
  await Promise.allSettled([
    apiRequest("/api/subscriptions/me", { session }).then((sub) => {
      if (sub) {
        setState((s) => ({
          subscriptions: {
            ...s.subscriptions,
            [session.id]: {
              ...(s.subscriptions[session.id] || { userId: session.id, interviewsUsed: 0, discoveryViewsUsed: 0 }),
              userId: session.id,
              planCode: sub.planCode,
              status: sub.status || "ACTIVE",
              aiCreditsRemaining: sub.aiCreditsRemaining ?? 0,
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
        setState((s) => ({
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
          setState((s) => ({
            applications: items.map((a) => mapApplicationFromBackend(a, s.users)),
          }));
        }
      }),
      apiRequest("/api/candidates/me/invitations?size=50", { session }).then((data) => {
        const items = data?.content;
        if (Array.isArray(items)) {
          setState({ invitations: items.map(mapInvitationFromBackend) });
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
          setState((s) => ({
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
          setState({ jobs: mergeById(baseJobs, loadedJobs) });
        }
      }),
      apiRequest("/api/recruiter/invitations?size=50", { session }).then((data) => {
        const items = data?.content;
        if (Array.isArray(items)) {
          loadedInvites = items.map(mapInvitationFromBackend);
          setState({ invitations: loadedInvites });
        }
      }),
    ]);

    // Tải đơn ứng tuyển thật cho từng tin tuyển dụng của Recruiter
    if (loadedJobs.length > 0) {
      const appResults = await Promise.allSettled(
        loadedJobs.map((j) => apiRequest(`/api/recruiter/jobs/${j.id}/applications?size=50`, { session }))
      );
      const collected = [];
      for (const r of appResults) {
        if (r.status === "fulfilled" && Array.isArray(r.value?.content)) {
          collected.push(...r.value.content);
        }
      }
      setState((s) => ({
        applications: collected.map((a) => mapApplicationFromBackend(a, s.users)),
      }));
    }

    // Mở khóa thông tin liên hệ thật từ auth-user-service cho các lời mời đã ACCEPTED
    const acceptedInvites = loadedInvites.filter((inv) => inv.status === "ACCEPTED");
    if (acceptedInvites.length > 0) {
      await Promise.allSettled(
        acceptedInvites.map((inv) =>
          apiRequest(`/api/invitations/${inv.id}/contact`, { session }).then((contact) => {
            if (contact?.candidateId) {
              setState((s) => {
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
      apiRequest("/api/admin/companies?size=50", { session }).then((data) => {
        const items = data?.content;
        if (Array.isArray(items)) {
          setState({ companies: items.map(mapCompanyFromBackend) });
        }
      }),
      apiRequest("/api/admin/jobs?size=50", { session }).then((data) => {
        const items = data?.content;
        if (Array.isArray(items)) {
          setState({ jobs: items.map(mapJobFromBackend) });
        }
      }),
      apiRequest("/api/admin/reports?size=50", { session }).then((data) => {
        const items = data?.content;
        if (Array.isArray(items)) {
          setState({ reports: items.map(mapReportFromBackend) });
        }
      }),
      apiRequest("/api/admin/access-logs?size=50", { session }).then((data) => {
        const items = data?.content;
        if (Array.isArray(items)) {
          setState({ accessLogs: items });
        }
      }),
    ]);
  }
}

export function loginWithCredentials(email, password) {
  if (!email || !password) return { ok: false, error: "Vui lòng nhập email và mật khẩu." };
  const acc = state.demoAccounts.find((a) => a.email.toLowerCase() === email.trim().toLowerCase());
  if (!acc) return { ok: false, error: "Không tìm thấy tài khoản. Hãy dùng nút tài khoản demo bên dưới." };
  loginAs(acc.key);
  return { ok: true, user: acc };
}

function ensureCandidateRecords(acc) {
  if (state.profiles[acc.id]) return;
  setState((s) => ({
    profiles: {
      ...s.profiles,
      [acc.id]: { userId: acc.id, university: "", major: "", educationLevel: "COLLEGE", graduationYear: 2027, desiredPosition: "", desiredLocation: "TP. Hồ Chí Minh", desiredWorkType: "INTERNSHIP", expectedSalaryMin: null, expectedSalaryMax: null, bio: "", consentCvAnalysis: false, consentRecruiterDiscovery: false, consentUpdatedAt: null },
    },
    subscriptions: {
      ...s.subscriptions,
      [acc.id]: { userId: acc.id, planCode: "FREE_CANDIDATE", status: "ACTIVE", aiCreditsRemaining: 0, interviewsUsed: 0, startDate: "2026-12-08", endDate: null, discoveryViewsUsed: 0 },
    },
  }));
}

export function registerAccount({ fullName, email, password, role }) {
  if (!fullName || !email || !password) return { ok: false, error: "Vui lòng điền đầy đủ thông tin." };
  if (password.length < 6) return { ok: false, error: "Mật khẩu cần tối thiểu 6 ký tự." };
  if (state.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) return { ok: false, error: "Email đã được đăng ký." };
  const id = nextId(state.users, 3000);
  const acc = { key: `custom_${id}`, id, email, fullName, phone: "", role, status: "ACTIVE", planCode: role === "CANDIDATE" ? "FREE_CANDIDATE" : null, companyId: null };
  if (role === "RECRUITER") {
    const cid = nextId(state.companies);
    acc.companyId = cid;
    setState((s) => ({
      companies: [...s.companies, { id: cid, ownerUserId: id, name: "", taxCode: "", website: "", industry: "", companySize: "", address: "", description: "", verificationStatus: "UNVERIFIED", verifiedAt: null }],
    }));
  }
  setState((s) => ({ users: [...s.users, { id, fullName, email, role, status: "ACTIVE", emailVerified: false, createdAt: "2026-12-08" }] }));
  if (role === "CANDIDATE") ensureCandidateRecords(acc);
  try {
    window.localStorage.setItem(SESSION_KEY, acc.key);
    window.localStorage.setItem(SESSION_KEY + "_custom", JSON.stringify(acc));
  } catch {}
  setState({ session: toSession(acc) });
  return { ok: true, user: acc };
}

export function logout() {
  try {
    window.localStorage.removeItem(SESSION_KEY);
    window.localStorage.removeItem(SESSION_KEY + "_custom");
  } catch {}
  setState({ session: null });
}

// ------------------------------- Hồ sơ & quyền riêng tư -------------------------------
export function updateProfile(userId, patch) {
  setState((s) => ({ profiles: { ...s.profiles, [userId]: { ...s.profiles[userId], ...patch } } }));
  toast("Đã lưu hồ sơ.");
}
export function setConsent(userId, field, value) {
  setState((s) => ({ profiles: { ...s.profiles, [userId]: { ...s.profiles[userId], [field]: value, consentUpdatedAt: nowIso() } } }));
  const msg =
    field === "consentCvAnalysis"
      ? value ? "Đã bật: cho phép AI phân tích CV." : "Đã tắt: AI sẽ không phân tích CV của bạn."
      : value ? "Đã bật: nhà tuyển dụng đã xác minh có thể tìm thấy hồ sơ ẩn danh của bạn." : "Đã tắt: hồ sơ của bạn không còn xuất hiện trong Candidate Discovery.";
  toast(msg, value ? "success" : "info");
}

// ------------------------------- Gói dịch vụ & thanh toán (FR-09) -------------------------------
export const planByCode = (code) => state.plans.find((p) => p.code === code);

export async function createCheckout(userId, planCode, paymentMethod = "SANDBOX") {
  if (isRealApiEnabled() && state.session) {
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
  const plan = planByCode(planCode);
  const id = nextId(state.transactions, 7000);
  const orderCode = `TVN-20261208-${String(id).slice(-4)}`;
  const tx = { id, userId, planCode, orderCode, amountVnd: plan.priceVnd, paymentMethod, status: "PENDING", gatewayTransactionId: null, paidAt: null, createdAt: nowIso(), webhookPayload: null };
  setState((s) => ({ transactions: [tx, ...s.transactions] }));
  return tx;
}

/** Mô phỏng Payment Gateway gọi Webhook. Frontend KHÔNG bao giờ tự đổi trạng thái sang PAID. */
export async function simulateWebhook(orderCode, outcome = "PAID", { validSignature = true } = {}) {
  if (isRealApiEnabled() && state.session) {
    const resultCode = outcome === "PAID" ? "SUCCESS" : "FAILED";
    const tx = state.transactions.find((t) => t.orderCode === orderCode);
    if (!validSignature) {
      try {
        await apiRequest("/api/payments/webhook", {
          method: "POST",
          body: {
            orderCode,
            amountVnd: tx?.amountVnd || 39000,
            gatewayTransactionId: "INVALID-SIG-TEST",
            resultCode,
            paymentMethod: tx?.paymentMethod || "SANDBOX",
            signature: "invalid-signature",
          },
        });
      } catch (err) {
        toast(err.message || "Webhook bị từ chối: chữ ký bảo mật không hợp lệ.", "danger");
        return { ok: false, reason: "BAD_SIGNATURE" };
      }
    }
    try {
      const res = await apiRequest("/api/payments/sandbox/simulate", {
        method: "POST",
        session: state.session,
        body: { orderCode, resultCode },
      });
      await syncFromBackend(state.session);
      if (outcome === "PAID") toast("Thanh toán thành công – Backend đã xác minh Webhook và kích hoạt gói.");
      else toast("Thanh toán thất bại – gói chưa được kích hoạt.", "danger");
      return { ok: true, data: res };
    } catch (err) {
      toast(err.message || "Không thể xử lý mô phỏng Webhook.", "danger");
      return { ok: false, reason: err.code || "ERROR" };
    }
  }
  const tx = state.transactions.find((t) => t.orderCode === orderCode);
  if (!tx) return { ok: false, reason: "NOT_FOUND" };
  if (!validSignature) {
    toast("Webhook bị từ chối: chữ ký bảo mật không hợp lệ. Gói chưa được kích hoạt.", "danger");
    return { ok: false, reason: "BAD_SIGNATURE" };
  }
  if (tx.status !== "PENDING") {
    toast("Webhook trùng lặp: giao dịch đã xử lý, hệ thống bỏ qua (idempotent).", "info");
    return { ok: false, reason: "DUPLICATE" };
  }
  const payload = { orderCode, amount: tx.amountVnd, resultCode: outcome === "PAID" ? "00" : "1006", signature: "e4b1…9c7a" };
  setState((s) => ({
    transactions: upsertBy(s.transactions, tx.id, { status: outcome, gatewayTransactionId: `SBX-${Math.floor(Math.random() * 90000 + 10000)}`, paidAt: outcome === "PAID" ? nowIso() : null, webhookPayload: payload }),
  }));
  if (outcome === "PAID") {
    const plan = planByCode(tx.planCode);
    setState((s) => ({
      subscriptions: {
        ...s.subscriptions,
        [tx.userId]: { ...(s.subscriptions[tx.userId] || { userId: tx.userId, interviewsUsed: 0, discoveryViewsUsed: 0 }), planCode: plan.code, status: "ACTIVE", aiCreditsRemaining: plan.bonusAiCredits, startDate: "2026-12-08", endDate: "2027-01-07" },
      },
    }));
    toast(`Thanh toán thành công – đã kích hoạt gói ${plan.name}.`);
  } else {
    toast("Thanh toán thất bại – gói chưa được kích hoạt.", "danger");
  }
  return { ok: true };
}

// ------------------------------- Việc làm, ứng tuyển, báo cáo -------------------------------
export function applyJob(userId, jobId, cvId, coverLetter) {
  if (state.applications.some((a) => a.jobId === jobId && a.candidateId === userId && a.status !== "WITHDRAWN"))
    return { ok: false, error: "Bạn đã ứng tuyển tin này rồi (hệ thống chống nộp trùng)." };
  if (isRealApiEnabled() && state.session) {
    apiRequest(`/api/jobs/${jobId}/apply`, {
      method: "POST",
      session: state.session,
      body: { cvId, coverLetter },
    })
      .then((data) => {
        const mapped = mapApplicationFromBackend(data, state.users);
        setState((s) => ({ applications: [mapped, ...s.applications.filter((x) => x.id !== mapped.id)] }));
        toast("Đã nộp đơn ứng tuyển thành công (đã lưu MySQL).");
      })
      .catch((err) => toast(err.message || "Không thể nộp đơn ứng tuyển.", "danger"));
    return { ok: true };
  }
  const user = state.users.find((u) => u.id === userId);
  const id = nextId(state.applications, 3000);
  setState((s) => ({
    applications: [{ id, jobId, candidateId: userId, candidateName: user?.fullName || "Ứng viên", cvId, coverLetter, status: "PENDING", appliedAt: "2026-12-08", updatedAt: "2026-12-08" }, ...s.applications],
  }));
  toast("Đã nộp đơn ứng tuyển thành công.");
  return { ok: true };
}
export function withdrawApplication(id) {
  if (isRealApiEnabled() && state.session) {
    apiRequest(`/api/applications/${id}/withdraw`, { method: "PATCH", session: state.session })
      .then((data) => {
        setState((s) => ({ applications: upsertBy(s.applications, id, { status: data?.status || "WITHDRAWN", updatedAt: nowIso().slice(0, 10) }) }));
        toast("Đã rút đơn ứng tuyển.", "info");
      })
      .catch((err) => toast(err.message || "Không thể rút đơn ứng tuyển.", "danger"));
    return;
  }
  setState((s) => ({ applications: upsertBy(s.applications, id, { status: "WITHDRAWN", updatedAt: "2026-12-08" }) }));
  toast("Đã rút đơn ứng tuyển.", "info");
}
export function updateApplicationStatus(id, status) {
  if (isRealApiEnabled() && state.session) {
    apiRequest(`/api/applications/${id}/status`, { method: "PATCH", session: state.session, body: { status } })
      .then((data) => {
        setState((s) => ({ applications: upsertBy(s.applications, id, { status: data?.status || status, updatedAt: nowIso().slice(0, 10) }) }));
        toast("Đã cập nhật trạng thái ứng viên.");
      })
      .catch((err) => toast(err.message || "Không thể cập nhật trạng thái đơn.", "danger"));
    return;
  }
  setState((s) => ({ applications: upsertBy(s.applications, id, { status, updatedAt: "2026-12-08" }) }));
  toast("Đã cập nhật trạng thái ứng viên.");
}
export function reportJob(jobId, userId, reasonCode, details) {
  if (isRealApiEnabled() && state.session) {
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
  const id = nextId(state.reports, 5000);
  setState((s) => ({ reports: [{ id, jobId, reporterUserId: userId, reasonCode, details, status: "OPEN", createdAt: nowIso() }, ...s.reports] }));
  toast("Đã gửi báo cáo tin tuyển dụng. Cảm ơn bạn đã giúp cộng đồng an toàn hơn.");
}

// ------------------------------- Lời mời & Candidate Discovery (FR-06) -------------------------------
export function respondInvitation(id, accept) {
  if (isRealApiEnabled() && state.session) {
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
  setState((s) => ({ invitations: upsertBy(s.invitations, id, { status: accept ? "ACCEPTED" : "DECLINED", contactSharedAt: accept ? nowIso() : null }) }));
  toast(accept ? "Đã chấp nhận lời mời và chia sẻ thông tin liên hệ theo phạm vi đã thông báo." : "Đã từ chối lời mời. Thông tin liên hệ của bạn tiếp tục được bảo mật.", accept ? "success" : "info");
}

export function recruiterQuota(userId) {
  const sub = state.subscriptions[userId];
  const plan = sub ? planByCode(sub.planCode) : null;
  return { used: sub?.discoveryViewsUsed || 0, max: plan?.maxCandidateDiscoveryViews || 0, active: !!sub && sub.status === "ACTIVE" };
}

export async function loadRecruiterDiscovery() {
  if (!isRealApiEnabled() || !state.session || state.session.role !== "RECRUITER") return;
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
    }
  }
}

export function viewCandidate(recruiterId, candidateId, action = "VIEW_SUMMARY") {
  const seen = state.viewedCandidates[recruiterId] || [];
  const q = recruiterQuota(recruiterId);
  const first = !seen.includes(candidateId);
  if (first && q.used >= q.max) {
    toast("Đã hết lượt xem hồ sơ trong chu kỳ. Vui lòng nâng cấp gói hoặc chờ chu kỳ tiếp theo.", "danger");
    return { ok: false, error: "QUOTA" };
  }
  if (isRealApiEnabled() && state.session) {
    const cand = state.candidates.find((c) => c.id === candidateId);
    const cvId = cand?.primaryCvId || 5001;
    apiRequest(`/api/recruiter/discovery/candidates/${candidateId}/cv/${cvId}`, { session: state.session })
      .then((cvSummary) => {
        if (cvSummary?.summary) {
          setState((s) => ({
            candidates: s.candidates.map((c) => (c.id === candidateId ? { ...c, summary: cvSummary.summary } : c)),
          }));
        }
      })
      .catch((err) => toast(err.message || "Không thể ghi nhận lượt xem hồ sơ.", "warning"));
  }
  const id = nextId(state.accessLogs, 80000);
  setState((s) => ({
    accessLogs: [{ id, recruiterId, candidateId, actionType: action, ipAddress: "127.0.0.1", accessedAt: nowIso(), flagged: false }, ...s.accessLogs],
    viewedCandidates: first ? { ...s.viewedCandidates, [recruiterId]: [...seen, candidateId] } : s.viewedCandidates,
    subscriptions: first ? { ...s.subscriptions, [recruiterId]: { ...s.subscriptions[recruiterId], discoveryViewsUsed: q.used + 1 } } : s.subscriptions,
  }));
  return { ok: true, first };
}

export function sendInvitation({ jobId, recruiterId, candidateId, message }) {
  if (state.invitations.some((i) => i.jobId === jobId && i.candidateId === candidateId && ["SENT", "ACCEPTED"].includes(i.status)))
    return { ok: false, error: "Bạn đã mời ứng viên này cho vị trí này rồi." };
  if (isRealApiEnabled() && state.session) {
    apiRequest("/api/invitations", {
      method: "POST",
      session: state.session,
      body: { jobId, candidateId, message },
    })
      .then((data) => {
        const mapped = mapInvitationFromBackend(data);
        setState((s) => ({ invitations: [mapped, ...s.invitations.filter((x) => x.id !== mapped.id)] }));
        toast("Đã gửi lời mời thành công (đã lưu MySQL).");
      })
      .catch((err) => toast(err.message || "Không thể gửi lời mời.", "danger"));
    return { ok: true };
  }
  const id = nextId(state.invitations, 4000);
  const logId = nextId(state.accessLogs, 80000);
  setState((s) => ({
    invitations: [{ id, jobId, recruiterId, candidateId, message, status: "SENT", contactSharedAt: null, createdAt: nowIso() }, ...s.invitations],
    accessLogs: [{ id: logId, recruiterId, candidateId, actionType: "SEND_INVITATION", ipAddress: "115.79.210.45", accessedAt: nowIso(), flagged: false }, ...s.accessLogs],
  }));
  toast("Đã gửi lời mời. Liên hệ của ứng viên chỉ mở khi họ chấp nhận.");
  return { ok: true };
}

// ------------------------------- CV (FR-03 / FR-04) -------------------------------
export function createCv(cv) {
  const id = nextId(state.cvs);
  const mine = state.cvs.filter((c) => c.candidateId === cv.candidateId);
  const record = { ...cv, id, version: 1, isPrimary: mine.length === 0, createdAt: "2026-12-08", updatedAt: "2026-12-08", fileUrl: null };
  setState((s) => ({ cvs: [...s.cvs, record] }));
  if (record.isPrimary) recomputeMatches(id, { silent: true });
  toast("Đã tạo CV mới.");
  return id;
}
export function saveCv(id, patch) {
  setState((s) => ({ cvs: upsertBy(s.cvs, id, (c) => ({ ...patch, version: c.version + 1, updatedAt: "2026-12-08" })) }));
  const cv = state.cvs.find((c) => c.id === id);
  const sub = state.subscriptions[cv.candidateId];
  const plan = sub ? planByCode(sub.planCode) : null;
  if (cv.isPrimary && plan?.autoRematchEnabled) {
    recomputeMatches(id, { silent: true });
    toast(`Đã lưu CV – phiên bản ${cv.version}. Gói Pro: hệ thống tự động tính lại gợi ý.`);
  } else {
    toast(`Đã lưu CV – phiên bản ${cv.version}. Cache Matching cũ đã bị vô hiệu hóa${cv.isPrimary ? " – hãy tính lại gợi ý." : "."}`);
  }
}
export function setPrimaryCv(id, candidateId) {
  setState((s) => ({ cvs: s.cvs.map((c) => (c.candidateId === candidateId ? { ...c, isPrimary: c.id === id } : c)) }));
  toast("Đã đặt làm CV chính dùng cho Matching.");
}
export function deleteCv(id) {
  setState((s) => ({ cvs: s.cvs.filter((c) => c.id !== id) }));
  toast("Đã xóa CV (xóa mềm).", "info");
}
export function exportCvPdf(id) {
  setState((s) => ({ cvs: upsertBy(s.cvs, id, { fileUrl: `/files/cv-${id}-export.pdf` }) }));
  toast("Đã xuất PDF (mô phỏng). Đường dẫn tệp được lưu vào hồ sơ.");
}
export function requestCvFeedback(id, userId) {
  const cv = state.cvs.find((c) => c.id === id);
  const sc = cv?.structuredContent;
  const tips = [];
  if (!sc?.personal?.summary || sc.personal.summary.length > 220) tips.push("Rút gọn mục tiêu nghề nghiệp còn 2–3 câu và dùng từ khóa của vị trí mục tiêu.");
  if (!sc?.projects?.length) tips.push("Bổ sung ít nhất 1–2 dự án kèm công nghệ và kết quả định lượng.");
  else tips.push("Định lượng kết quả dự án (số endpoint, số người dùng thử, thời gian phản hồi…).");
  if ((sc?.skills?.length || 0) < 6) tips.push("Bổ sung thêm kỹ năng chuẩn hóa từ danh mục để tăng điểm Matching.");
  tips.push("Thêm liên kết GitHub/Portfolio để nhà tuyển dụng kiểm chứng.");
  const feedback = `Nhận xét từ AI: CV có bố cục dễ đọc. ${tips.join(" ")} (AI chỉ gợi ý – nội dung chỉ thay đổi khi bạn xác nhận chỉnh sửa.)`;
  setState((s) => ({
    cvs: upsertBy(s.cvs, id, { aiOverallFeedback: feedback }),
    usageLogs: [{ id: nextId(s.usageLogs, 60000), userId, featureType: "CV_IMPROVE", modelName: "gpt-5-mini", promptTokens: 1500, completionTokens: 640, estimatedCostUsd: 0.0019, createdAt: nowIso() }, ...s.usageLogs],
  }));
  toast("AI đã gửi góp ý cho CV của bạn.");
  return feedback;
}

// ------------------------------- Matching (FR-07) -------------------------------
const MATCH_W = { skill: 0.4, exp: 0.25, edu: 0.1, pref: 0.15, loc: 0.1 };
const EDU_RANK = { NONE: 0, HIGH_SCHOOL: 1, COLLEGE: 2, BACHELOR: 3, MASTER: 4, OTHER: 2 };

/** Tính lại điểm theo phiên bản CV/JD mới nhất (mô phỏng ai-service + cache theo version snapshot). */
export function recomputeMatches(cvId, { silent = false } = {}) {
  const cv = state.cvs.find((c) => c.id === cvId);
  if (!cv) return;
  const profile = state.profiles[cv.candidateId];
  const have = new Set((cv.structuredContent?.skills || []).map((x) => x.skillId));
  const name = (id) => state.skills.find((k) => k.id === id)?.name || `#${id}`;
  const existing = state.matches.filter((m) => m.cvId === cvId);
  const jobs = state.jobs.filter((j) => j.status === "PUBLISHED" && j.riskLevel !== "HIGH_CAUTION");
  let reused = 0, fresh = 0, nextMid = nextId(state.matches);
  const next = jobs.map((job) => {
    const old = existing.find((m) => m.jobId === job.id);
    if (old && old.cvVersionSnapshot === cv.version && old.jobVersionSnapshot === job.version) { reused++; return old; }
    fresh++;
    const total = job.skills.reduce((a, x) => a + x.weight, 0) || 1;
    const got = job.skills.filter((x) => have.has(x.skillId)).reduce((a, x) => a + x.weight, 0);
    const skillScore = Math.round((1000 * got) / total) / 10;
    const expProjScore = old?.expProjScore ?? Math.min(100, Math.round((cv.totalExperienceMonths / 12) * 50 + cv.projectCount * 20));
    const eduScore = old?.eduScore ?? ((EDU_RANK[profile?.educationLevel] ?? 2) >= (EDU_RANK[job.minEducation] ?? 0) ? 100 : 40);
    const tokens = (profile?.desiredPosition || "").toLowerCase().split(/\s+/).filter((t) => t.length >= 4);
    const prefScore = old?.prefScore ?? (tokens.some((t) => job.title.toLowerCase().includes(t)) ? 80 : 30);
    const locScore = old?.locScore ?? (profile?.desiredLocation && job.location.includes(profile.desiredLocation.replace("TP. Hồ Chí Minh", "Hồ Chí Minh")) ? 100 : job.workType === "REMOTE" ? 60 : 60);
    const overall = Math.round((MATCH_W.skill * skillScore + MATCH_W.exp * expProjScore + MATCH_W.edu * eduScore + MATCH_W.pref * prefScore + MATCH_W.loc * locScore) * 10) / 10;
    const matched = job.skills.filter((x) => have.has(x.skillId)).map((x) => x.skillId);
    const missing = job.skills.filter((x) => !have.has(x.skillId)).map((x) => x.skillId);
    const tips = missing.slice(0, 2).map((i) => `Bổ sung 1 dự án nhỏ thể hiện kỹ năng ${name(i)} và liên kết mã nguồn trong CV.`);
    if (matched[0]) tips.push(`Đưa ${name(matched[0])} lên đầu mục Kỹ năng và gắn với kết quả dự án cụ thể.`);
    tips.push("Điều chỉnh mục tiêu nghề nghiệp để dùng đúng từ khóa trong JD.");
    return {
      id: old?.id ?? nextMid++, cvId, jobId: job.id, overallScore: overall, skillScore, expProjScore, eduScore, prefScore, locScore,
      matchedSkills: matched, missingSkills: missing,
      aiExplanation: `CV đáp ứng ${matched.length}/${job.skills.length} kỹ năng của JD (${matched.map(name).join(", ") || "chưa có kỹ năng trùng khớp"}). Điểm phù hợp tổng thể ${overall}/100. ${missing.length ? "Cần bổ sung: " + missing.map(name).join(", ") + "." : "Không còn kỹ năng quan trọng nào bị thiếu."}`,
      aiImprovementTips: tips, cvVersionSnapshot: cv.version, jobVersionSnapshot: job.version, userFeedback: old?.userFeedback ?? null, computedAt: nowIso(),
    };
  });
  setState((s) => ({
    matches: [...s.matches.filter((m) => m.cvId !== cvId), ...next],
    usageLogs: fresh ? [{ id: nextId(s.usageLogs, 60000), userId: cv.candidateId, featureType: "MATCH_EXPLAIN", modelName: "gpt-5-mini", promptTokens: 900 * Math.min(fresh, 5), completionTokens: 380 * Math.min(fresh, 5), estimatedCostUsd: Math.round(0.001 * Math.min(fresh, 5) * 1e6) / 1e6, createdAt: nowIso() }, ...s.usageLogs] : s.usageLogs,
  }));
  if (!silent) toast(`Đã tính lại: dùng cache ${reused} cặp, phân tích mới ${fresh} cặp (chỉ gọi AI khi version thay đổi).`);
}

export function setMatchFeedback(id, value) {
  setState((s) => ({ matches: upsertBy(s.matches, id, { userFeedback: value }) }));
  toast("Cảm ơn phản hồi của bạn – dùng để cải thiện chất lượng gợi ý.");
}

// ------------------------------- Luyện phỏng vấn AI (FR-08) -------------------------------
export const interviewQuota = (userId) => {
  const sub = state.subscriptions[userId];
  const plan = sub ? planByCode(sub.planCode) : null;
  const left = Math.max(0, (plan?.monthlyAiInterviews || 0) - (sub?.interviewsUsed || 0));
  return { max: plan?.monthlyAiInterviews || 0, used: sub?.interviewsUsed || 0, left, credits: sub?.aiCreditsRemaining || 0 };
};

function pickQuestions(type, count) {
  const T = bank.TECHNICAL, B = bank.BEHAVIORAL, S = bank.SITUATIONAL;
  const mk = (cat, list, i) => ({ category: cat, ...list[i % list.length] });
  if (type === "TECHNICAL") return Array.from({ length: count }, (_, i) => mk("TECHNICAL", T, i));
  if (type === "BEHAVIORAL") return Array.from({ length: count }, (_, i) => mk("BEHAVIORAL", B, i));
  if (type === "SITUATIONAL") return Array.from({ length: count }, (_, i) => mk("SITUATIONAL", S, i));
  const order = ["TECHNICAL", "BEHAVIORAL", "TECHNICAL", "SITUATIONAL", "TECHNICAL", "BEHAVIORAL"];
  const idx = { TECHNICAL: 0, BEHAVIORAL: 0, SITUATIONAL: 0 };
  return Array.from({ length: count }, (_, i) => {
    const c = order[i % order.length];
    const list = c === "TECHNICAL" ? T : c === "BEHAVIORAL" ? B : S;
    return mk(c, list, idx[c]++);
  });
}

export function startInterview({ userId, cvId, jobId, targetRole, interviewType, difficulty, count = 4 }) {
  const q = interviewQuota(userId);
  if (q.left <= 0 && q.credits <= 0) return { ok: false, error: "QUOTA" };
  const queue = pickQuestions(interviewType, count);
  const id = nextId(state.sessions, 9000);
  const session = {
    id, userId, cvId, jobId, targetRole, interviewType, difficulty, status: "IN_PROGRESS", overallScore: null, summaryFeedback: null, skillRecommendations: null,
    startedAt: nowIso(), completedAt: null, queue,
    messages: [{ turnOrder: 1, category: queue[0].category, aiQuestion: queue[0].q, candidateAnswer: null, score: null, aiFeedback: null, suggestedAnswer: null, _keywords: queue[0].keywords }],
  };
  setState((s) => {
    const sub = s.subscriptions[userId];
    const usedFree = q.left > 0;
    return {
      sessions: [session, ...s.sessions],
      subscriptions: { ...s.subscriptions, [userId]: { ...sub, interviewsUsed: usedFree ? sub.interviewsUsed + 1 : sub.interviewsUsed, aiCreditsRemaining: usedFree ? sub.aiCreditsRemaining : sub.aiCreditsRemaining - 1 } },
      usageLogs: [{ id: nextId(s.usageLogs, 60000), userId, featureType: "MOCK_INTERVIEW", modelName: "gpt-5-mini", promptTokens: 1100, completionTokens: 520, estimatedCostUsd: 0.0014, createdAt: nowIso() }, ...s.usageLogs],
    };
  });
  return { ok: true, id };
}

function scoreAnswer(answer, keywords = [], category) {
  const text = answer.toLowerCase();
  const words = answer.trim().split(/\s+/).filter(Boolean).length;
  const hits = keywords.filter((k) => text.includes(k)).length;
  const raw = 2.5 + Math.min(words / 14, 3) + Math.min(hits * 0.9, 3.5) + (category === "BEHAVIORAL" && /(kết quả|nhiệm vụ|hành động|tình huống)/.test(text) ? 0.5 : 0);
  return Math.round(Math.min(10, raw) * 2) / 2;
}
function feedbackFor(score, category, words) {
  if (words < 8) return "Câu trả lời quá ngắn. Hãy bổ sung giải thích và ít nhất một ví dụ thực tế.";
  if (score >= 8) return "Trả lời đúng trọng tâm, mạch lạc và có ví dụ. Rất tốt – hãy giữ phong độ này.";
  if (score >= 6) return category === "BEHAVIORAL" ? "Có ý đúng nhưng chưa theo cấu trúc STAR (Tình huống – Nhiệm vụ – Hành động – Kết quả)." : "Đúng ý chính nhưng còn thiếu ví dụ cụ thể và thuật ngữ chuyên môn.";
  return "Câu trả lời còn chung chung. Hãy xem câu trả lời mẫu bên dưới và luyện lại với ví dụ từ dự án của bạn.";
}

export function answerInterview(sessionId, answer) {
  const sess = state.sessions.find((s) => s.id === sessionId);
  if (!sess || sess.status !== "IN_PROGRESS") return { ok: false };
  const cur = sess.messages[sess.messages.length - 1];
  const qi = sess.queue[sess.messages.length - 1];
  const score = scoreAnswer(answer, cur._keywords, cur.category);
  const words = answer.trim().split(/\s+/).filter(Boolean).length;
  const answered = { ...cur, candidateAnswer: answer, score, aiFeedback: feedbackFor(score, cur.category, words), suggestedAnswer: qi.suggested };
  const msgs = [...sess.messages.slice(0, -1), answered];
  let patch = {};
  if (msgs.length < sess.queue.length) {
    const n = sess.queue[msgs.length];
    msgs.push({ turnOrder: msgs.length + 1, category: n.category, aiQuestion: n.q, candidateAnswer: null, score: null, aiFeedback: null, suggestedAnswer: null, _keywords: n.keywords });
  } else {
    patch = completeSummary(msgs);
  }
  setState((s) => ({ sessions: upsertBy(s.sessions, sessionId, { messages: msgs, ...patch }) }));
  return { ok: true, finished: !!patch.status };
}

function completeSummary(msgs) {
  const scored = msgs.filter((m) => m.score !== null);
  const avg = scored.reduce((a, m) => a + m.score, 0) / (scored.length || 1);
  const overall = Math.round(avg * 10 * 10) / 10;
  const weak = {};
  scored.forEach((m) => { if (m.score < 7) weak[m.category] = true; });
  const recs = [];
  if (weak.TECHNICAL) recs.push("Ôn lại kiến thức chuyên môn cốt lõi theo JD");
  if (weak.BEHAVIORAL) recs.push("Luyện trả lời theo mô hình STAR");
  if (weak.SITUATIONAL) recs.push("Thực hành xử lý tình huống: ưu tiên – báo cáo – giải pháp");
  if (!recs.length) recs.push("Mở rộng sang câu hỏi mức Junior để thử thách bản thân");
  return {
    status: "COMPLETED", completedAt: nowIso(), overallScore: overall, skillRecommendations: recs,
    summaryFeedback: overall >= 75 ? "Buổi phỏng vấn rất tốt: câu trả lời đầy đủ, có cấu trúc. Hãy chuẩn bị thêm số liệu cụ thể để thuyết phục hơn." : overall >= 55 ? "Bạn có nền tảng ổn nhưng cần thêm ví dụ thực tế và cấu trúc câu trả lời rõ ràng hơn." : "Cần luyện tập thêm: hãy xem câu trả lời mẫu, chuẩn bị ví dụ từ dự án và thử lại.",
  };
}

export function finishInterviewEarly(sessionId) {
  const sess = state.sessions.find((x) => x.id === sessionId);
  if (!sess) return;
  const answered = sess.messages.filter((m) => m.score !== null);
  if (!answered.length) {
    setState((s) => ({ sessions: upsertBy(s.sessions, sessionId, { status: "ABANDONED", messages: [] }) }));
    toast("Phiên chưa có câu trả lời nào nên được đánh dấu là bỏ dở.", "info");
    return;
  }
  setState((s) => ({ sessions: upsertBy(s.sessions, sessionId, { messages: answered, ...completeSummary(answered) }) }));
  toast("Đã kết thúc phiên và tổng hợp kết quả.");
}

export function abandonInterview(sessionId) {
  setState((s) => ({ sessions: upsertBy(s.sessions, sessionId, { status: "ABANDONED" }) }));
}

// ------------------------------- Nhà tuyển dụng: doanh nghiệp & JD -------------------------------
export function saveCompany(companyId, patch) {
  if (isRealApiEnabled() && state.session) {
    const existing = state.companies.find((c) => c.id === companyId) || {};
    const body = {
      name: patch.name ?? existing.name,
      taxCode: patch.taxCode ?? existing.taxCode,
      website: patch.website ?? existing.website,
      industry: patch.industry ?? existing.industry,
      companySize: patch.companySize ?? existing.companySize,
      address: patch.address ?? existing.address,
      description: patch.description ?? existing.description,
    };
    apiRequest("/api/companies/me", { method: "PUT", session: state.session, body })
      .catch((err) => (err.status === 404 ? apiRequest("/api/companies", { method: "POST", session: state.session, body }) : Promise.reject(err)))
      .then((data) => {
        const mapped = mapCompanyFromBackend(data);
        setState((s) => ({
          companies: s.companies.some((c) => c.id === mapped.id) ? upsertBy(s.companies, mapped.id, mapped) : [mapped, ...s.companies],
          session: s.session ? { ...s.session, companyId: mapped.id } : s.session,
        }));
        toast("Đã lưu thông tin doanh nghiệp (MySQL).");
      })
      .catch((err) => toast(err.message || "Không thể lưu thông tin doanh nghiệp.", "danger"));
    return;
  }
  setState((s) => ({ companies: upsertBy(s.companies, companyId, patch) }));
  toast("Đã lưu thông tin doanh nghiệp.");
}
export function submitVerification(companyId) {
  if (isRealApiEnabled() && state.session) {
    apiRequest("/api/companies/me/verification", { method: "POST", session: state.session })
      .then((data) => {
        const mapped = mapCompanyFromBackend(data);
        setState((s) => ({ companies: upsertBy(s.companies, mapped.id, mapped) }));
        toast("Đã nộp hồ sơ xác minh. Quản trị viên sẽ xem xét sớm.");
      })
      .catch((err) => toast(err.message || "Không thể nộp hồ sơ xác minh.", "danger"));
    return;
  }
  setState((s) => ({ companies: upsertBy(s.companies, companyId, { verificationStatus: "PENDING" }) }));
  toast("Đã nộp hồ sơ xác minh. Quản trị viên sẽ xem xét sớm.");
}
export function createJob(data, publish) {
  if (isRealApiEnabled() && state.session) {
    const body = {
      title: data.title,
      level: data.level,
      workType: data.workType,
      location: data.location,
      salaryMin: data.salaryMin,
      salaryMax: data.salaryMax,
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
    apiRequest("/api/jobs", { method: "POST", session: state.session, body })
      .then((created) => (publish ? apiRequest(`/api/jobs/${created.id}/submit`, { method: "PATCH", session: state.session }) : created))
      .then((finalJob) => {
        const mapped = mapJobFromBackend(finalJob);
        setState((s) => ({ jobs: [mapped, ...s.jobs.filter((x) => x.id !== mapped.id)] }));
        toast(publish ? "Đã gửi tin tuyển dụng chờ duyệt (MySQL)." : "Đã lưu bản nháp (MySQL).");
      })
      .catch((err) => toast(err.message || "Không thể tạo tin tuyển dụng.", "danger"));
    return null;
  }
  const id = nextId(state.jobs);
  const company = state.companies.find((c) => c.id === data.companyId);
  const risk = analyzeRisk({ ...data, company });
  const job = {
    ...data, id, slug: `tin-${id}`, ...risk, status: publish ? "PENDING_REVIEW" : "DRAFT", version: 1, postedAt: "2026-12-08", expiresAt: data.expiresAt || null,
  };
  setState((s) => ({ jobs: [job, ...s.jobs] }));
  toast(publish ? "Đã gửi tin tuyển dụng chờ duyệt." : "Đã lưu bản nháp.");
  return id;
}
export function setJobStatus(id, status) {
  if (isRealApiEnabled() && state.session) {
    const role = state.session.role;
    let req;
    if (role === "ADMIN" && (status === "PUBLISHED" || status === "HIDDEN")) {
      req = apiRequest(`/api/admin/jobs/${id}/moderation`, { method: "PATCH", session: state.session, body: { status } });
    } else if (role === "RECRUITER" && status === "PENDING_REVIEW") {
      req = apiRequest(`/api/jobs/${id}/submit`, { method: "PATCH", session: state.session });
    } else if (role === "RECRUITER" && status === "CLOSED") {
      req = apiRequest(`/api/jobs/${id}/close`, { method: "PATCH", session: state.session });
    }
    if (req) {
      req
        .then((data) => {
          const mapped = mapJobFromBackend(data);
          setState((s) => ({ jobs: upsertBy(s.jobs, id, mapped) }));
          toast(`Đã chuyển tin sang trạng thái "${mapped.status}".`);
        })
        .catch((err) => toast(err.message || "Không thể chuyển trạng thái tin.", "danger"));
      return;
    }
  }
  setState((s) => ({ jobs: upsertBy(s.jobs, id, (j) => ({ status, version: status === "PUBLISHED" ? j.version : j.version })) }));
  toast(`Đã chuyển tin sang trạng thái "${status}".`);
}

// ------------------------------- Quản trị -------------------------------
export function reviewCompany(id, approve) {
  if (isRealApiEnabled() && state.session) {
    apiRequest(`/api/admin/companies/${id}/verification`, {
      method: "PATCH",
      session: state.session,
      body: { status: approve ? "VERIFIED" : "REJECTED" },
    })
      .then((data) => {
        const mapped = mapCompanyFromBackend(data);
        setState((s) => ({ companies: upsertBy(s.companies, id, mapped) }));
        toast(approve ? "Đã xác minh doanh nghiệp." : "Đã từ chối hồ sơ xác minh.", approve ? "success" : "info");
      })
      .catch((err) => toast(err.message || "Không thể duyệt doanh nghiệp.", "danger"));
    return;
  }
  setState((s) => ({ companies: upsertBy(s.companies, id, { verificationStatus: approve ? "VERIFIED" : "REJECTED", verifiedAt: approve ? "2026-12-08" : null }) }));
  toast(approve ? "Đã xác minh doanh nghiệp." : "Đã từ chối hồ sơ xác minh.", approve ? "success" : "info");
}
export function resolveReport(id, hideJob) {
  if (isRealApiEnabled() && state.session) {
    apiRequest(`/api/admin/reports/${id}`, {
      method: "PATCH",
      session: state.session,
      body: { status: "RESOLVED", hideJob: !!hideJob },
    })
      .then((data) => {
        const mapped = mapReportFromBackend(data);
        setState((s) => ({
          reports: upsertBy(s.reports, id, mapped),
          jobs: hideJob ? upsertBy(s.jobs, mapped.jobId, { status: "HIDDEN" }) : s.jobs,
        }));
        toast(hideJob ? "Đã xử lý báo cáo và ẩn tin tuyển dụng." : "Đã đánh dấu báo cáo là đã xử lý.");
      })
      .catch((err) => toast(err.message || "Không thể xử lý báo cáo.", "danger"));
    return;
  }
  const rp = state.reports.find((r) => r.id === id);
  setState((s) => ({
    reports: upsertBy(s.reports, id, { status: "RESOLVED" }),
    jobs: hideJob ? upsertBy(s.jobs, rp.jobId, { status: "HIDDEN" }) : s.jobs,
  }));
  toast(hideJob ? "Đã xử lý báo cáo và ẩn tin tuyển dụng." : "Đã đánh dấu báo cáo là đã xử lý.");
}
export function reviewReport(id) {
  if (isRealApiEnabled() && state.session) {
    apiRequest(`/api/admin/reports/${id}`, {
      method: "PATCH",
      session: state.session,
      body: { status: "REVIEWED", hideJob: false },
    })
      .then((data) => setState((s) => ({ reports: upsertBy(s.reports, id, mapReportFromBackend(data)) })))
      .catch((err) => toast(err.message || "Không thể cập nhật báo cáo.", "danger"));
    return;
  }
  setState((s) => ({ reports: upsertBy(s.reports, id, { status: "REVIEWING" }) }));
}
export function addSkill({ name, category, aliases }) {
  if (isRealApiEnabled() && state.session) {
    apiRequest("/api/admin/skills", {
      method: "POST",
      session: state.session,
      body: { name, category, aliases: aliases || [] },
    })
      .then((data) => {
        const mapped = mapSkillFromBackend(data);
        setState((s) => ({ skills: [...s.skills, mapped] }));
        toast("Đã thêm kỹ năng vào từ điển chuẩn (MySQL).");
      })
      .catch((err) => toast(err.message || "Không thể thêm kỹ năng.", "danger"));
    return;
  }
  const id = nextId(state.skills);
  setState((s) => ({ skills: [...s.skills, { id, name, normalizedName: name.toLowerCase().replace(/\s+/g, "-"), category, aliases }] }));
  toast("Đã thêm kỹ năng vào từ điển chuẩn.");
}
export function removeSkill(id) {
  if (isRealApiEnabled() && state.session) {
    apiRequest(`/api/admin/skills/${id}`, { method: "DELETE", session: state.session })
      .then(() => {
        setState((s) => ({ skills: s.skills.filter((k) => k.id !== id) }));
        toast("Đã xóa kỹ năng.", "info");
      })
      .catch((err) => toast(err.message || "Không thể xóa kỹ năng.", "danger"));
    return;
  }
  setState((s) => ({ skills: s.skills.filter((k) => k.id !== id) }));
  toast("Đã xóa kỹ năng.", "info");
}
export function updateTemplate(id, patch) {
  setState((s) => ({ templates: upsertBy(s.templates, id, patch) }));
}
export function updatePlan(id, patch) {
  if (isRealApiEnabled() && state.session) {
    if (patch.isActive !== undefined && Object.keys(patch).length === 1) {
      apiRequest(`/api/admin/plans/${id}/status?active=${!!patch.isActive}`, { method: "PATCH", session: state.session })
        .then((data) => {
          setState((s) => ({ plans: upsertBy(s.plans, id, mapPlanFromBackend(data, s.plans)) }));
        })
        .catch((err) => toast(err.message || "Không thể đổi trạng thái gói dịch vụ.", "danger"));
      return;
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
    apiRequest(`/api/admin/plans/${id}`, { method: "PUT", session: state.session, body })
      .then((data) => {
        setState((s) => ({ plans: upsertBy(s.plans, id, mapPlanFromBackend(data, s.plans)) }));
        toast("Đã cập nhật cấu hình gói dịch vụ (MySQL).");
      })
      .catch((err) => toast(err.message || "Không thể cập nhật gói dịch vụ.", "danger"));
    return;
  }
  setState((s) => ({ plans: upsertBy(s.plans, id, patch) }));
}
export function setUserStatus(id, status) {
  setState((s) => ({ users: upsertBy(s.users, id, { status }) }));
  toast(status === "BANNED" ? "Đã khóa tài khoản." : "Đã cập nhật trạng thái tài khoản.", "info");
}
