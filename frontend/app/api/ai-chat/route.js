import { JOBS } from "@/lib/mockData";
import { runCopilotLocal } from "@/lib/copilotEngine";
import { requireCandidateSession } from "@/lib/server-auth";

const jobContext = (jobs) => jobs.map((job) => ({
  title: job.title,
  company: job.company,
  location: job.location,
  salary: job.salary,
  education: job.minEducationLabel,
  salaryTiers: job.salaryTiers.map((tier) => [tier.levelLabel, tier.educationLabel, tier.salaryText]),
}));

export async function POST(request) {
  const auth = await requireCandidateSession(request);
  if (!auth.ok) {
    return Response.json(
      { message: auth.status === 502 ? auth.message : "Hãy đăng nhập bằng tài khoản ứng viên để dùng trợ lý AI." },
      { status: auth.status }
    );
  }

  const body = await request.json().catch(() => null);
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!message || message.length > 1200) {
    return Response.json({ message: "Tin nhắn cần có từ 1 đến 1.200 ký tự." }, { status: 400 });
  }

  const negotiation = body.mode === "negotiate";
  const selectedJob = negotiation && JOBS.slice(0, 5).find((job) => job.id === body.jobId);
  if (negotiation && !selectedJob) {
    return Response.json({ message: "Vui lòng chọn vị trí để luyện thương lượng lương." }, { status: 400 });
  }

  const pathname = typeof body.pathname === "string" ? body.pathname.slice(0, 200) : "/";
  const history = Array.isArray(body.history) ? body.history.slice(-6)
    .filter((turn) => typeof turn?.text === "string")
    .map((turn) => ({ role: turn.role === "user" ? "user" : "assistant", text: turn.text.slice(0, 500) })) : [];
  const local = negotiation ? null : runCopilotLocal({ message, pathname });
  const contextJobs = selectedJob ? [selectedJob] : JOBS;
  const context = JSON.stringify({ pathname, history, message, sampleJobs: jobContext(contextJobs) });
  const service = process.env.AI_SERVICE_URL || "http://localhost:8084";
  try {
    const upstream = await fetch(new URL("/api/ai/chat", service), {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: auth.authorization },
      body: JSON.stringify({ negotiation, context }),
      signal: AbortSignal.timeout(125000),
    });
    const result = await upstream.json();
    if (!upstream.ok) return Response.json({ message: result.message }, { status: upstream.status });
    return Response.json({
      ...result.data,
      jobs: local?.jobs ?? [],
      actions: local?.actions ?? [],
      switchMode: local?.switchMode,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ message: "Chưa kết nối được dịch vụ AI. Vui lòng thử lại." }, { status: 502 });
  }
}
