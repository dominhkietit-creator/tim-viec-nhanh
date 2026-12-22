import { JOBS } from "@/lib/mockData";
import { runCopilotLocal } from "@/lib/copilotEngine";

async function tryGeminiReply({ message, history, pathname, localFallback }) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const model = process.env.GEMINI_MODEL || "gemini-2.0-flash";
  const jobContext = JOBS.slice(0, 12)
    .map(
      (j) =>
        `- ${j.title} | ${j.company} (${j.verified ? "Đã xác minh" : "Chưa xác minh"}) | ${j.location} | ${j.salary} | Học vấn tối thiểu: ${j.minEducationLabel} | Các bậc lương: ${j.salaryTiers
          .map((t) => `${t.levelLabel} (${t.educationLabel}): ${t.salaryText}`)
          .join("; ")}`
    )
    .join("\n");

  const systemText =
    "Bạn là AI Copilot của nền tảng tuyển dụng sinh viên JobConnect (Tìm Việc Nhanh). " +
    "Trả lời bằng tiếng Việt tự nhiên, ngắn gọn (tối đa 5 câu), thân thiện và trung thực. " +
    "Chỉ trích dẫn việc làm và khung lương có trong DỮ LIỆU HỆ THỐNG bên dưới, không bịa tin tuyển dụng ảo. " +
    "Nguyên tắc: không viết CV hộ sáo rỗng, luôn khuyến khích minh chứng thực tế.\n\n" +
    `Trang người dùng đang xem: ${pathname}\n` +
    `DỮ LIỆU VIỆC LÀM THẬT:\n${jobContext}`;

  const recentTurns = (Array.isArray(history) ? history.slice(-6) : [])
    .filter((m) => m && typeof m.text === "string" && m.text.trim())
    .map((m) => ({
      role: m.role === "user" ? "user" : "model",
      parts: [{ text: m.text.slice(0, 800) }],
    }));

  const body = {
    systemInstruction: { parts: [{ text: systemText }] },
    contents: [...recentTurns, { role: "user", parts: [{ text: message.slice(0, 1200) }] }],
    generationConfig: { temperature: 0.4, maxOutputTokens: 450 },
  };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
      }
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const json = await res.json();
    const replyText = json?.candidates?.[0]?.content?.parts
      ?.map((p) => p.text || "")
      .join("")
      .trim();
    if (!replyText) return null;

    return {
      ...localFallback,
      text: replyText,
      engine: `GEMINI:${model}`,
    };
  } catch {
    return null;
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const message = typeof body?.message === "string" ? body.message.trim() : "";
    const pathname = typeof body?.pathname === "string" ? body.pathname : "/";
    const history = Array.isArray(body?.history) ? body.history : [];

    const localResult = runCopilotLocal({ message, pathname });
    const geminiResult = await tryGeminiReply({
      message,
      history,
      pathname,
      localFallback: localResult,
    });

    return Response.json(geminiResult || localResult, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json(
      {
        text: "Mình đang gặp trục trặc nhỏ khi xử lý tin nhắn, bạn thử gửi lại giúp mình nhé!",
        jobs: [],
        actions: [],
        engine: "COPILOT-FALLBACK",
      },
      { status: 200 }
    );
  }
}
