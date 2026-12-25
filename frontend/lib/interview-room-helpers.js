/**
 * Pure domain & state-presentation helpers for AI Interview Room (FE5.3A).
 * - Zero React/browser globals required; 100% unit-testable.
 * - Never invents scores, communication ratings, confidence levels, or fake audio waveforms.
 */

/**
 * Classifies microphone, browser permission, device, and connection errors into
 * clear, actionable Vietnamese guidance without leaking internal error details.
 */
export function classifyMicError(error) {
  if (!error) {
    return {
      kind: "generic",
      title: "Không thể kết nối phòng phỏng vấn giọng nói",
      message: "Đã xảy ra sự cố khi khởi tạo phiên giọng nói. Vui lòng thử lại sau.",
    };
  }

  const name = String(error.name || "");
  const msg = String(error.message || "").trim();
  const lower = msg.toLowerCase();

  if (
    name === "NotAllowedError" ||
    name === "PermissionDeniedError" ||
    lower.includes("permission denied") ||
    lower.includes("cấp quyền sử dụng micro")
  ) {
    return {
      kind: "permission_denied",
      title: "Chưa được cấp quyền sử dụng Micro",
      message:
        "Bạn đã từ chối quyền truy cập micro. Hãy bấm biểu tượng ổ khóa trên thanh địa chỉ trình duyệt để cho phép Micro rồi thử lại, hoặc chuyển sang chế độ Luyện tập văn bản.",
    };
  }

  if (
    name === "NotFoundError" ||
    name === "DevicesNotFoundError" ||
    lower.includes("requested device not found") ||
    lower.includes("không tìm thấy micro")
  ) {
    return {
      kind: "no_device",
      title: "Không tìm thấy thiết bị Micro",
      message:
        "Thiết bị hiện chưa kết nối micro. Hãy kiểm tra tai nghe/micro hoặc dùng chế độ Luyện tập văn bản.",
    };
  }

  if (
    name === "NotReadableError" ||
    name === "TrackStartError" ||
    lower.includes("could not start audio source") ||
    lower.includes("đang được ứng dụng khác")
  ) {
    return {
      kind: "device_busy",
      title: "Micro đang được ứng dụng khác sử dụng",
      message:
        "Hãy đóng các ứng dụng họp trực tuyến hoặc tab khác đang chiếm quyền micro rồi thử lại.",
    };
  }

  if (
    name === "NotSupportedError" ||
    lower.includes("https hoặc localhost") ||
    lower.includes("audioworklet") ||
    lower.includes("trình duyệt hỗ trợ micro")
  ) {
    return {
      kind: "unsupported",
      title: "Trình duyệt chưa hỗ trợ phỏng vấn giọng nói",
      message:
        "Hãy mở trang qua HTTPS hoặc localhost trên Chrome/Edge phiên bản mới, hoặc sử dụng chế độ Luyện tập văn bản.",
    };
  }

  if (Number(error.status) === 429 || lower.includes("hết lượt") || lower.includes("quota")) {
    return {
      kind: "quota",
      title: "Đã hết lượt phỏng vấn AI trong tháng",
      message:
        "Bạn đã sử dụng hết số lượt phỏng vấn giọng nói trong chu kỳ hiện tại. Vui lòng chờ chu kỳ mới hoặc xem các gói nâng cấp.",
    };
  }

  if (Number(error.status) === 401 || lower.includes("unauthorized")) {
    return {
      kind: "auth",
      title: "Phiên đăng nhập đã hết hạn",
      message: "Vui lòng đăng nhập lại để tiếp tục luyện phỏng vấn.",
    };
  }

  if (
    Number(error.status) === 503 ||
    lower.includes("gemini") ||
    lower.includes("không khả dụng") ||
    lower.includes("chưa cấu hình")
  ) {
    return {
      kind: "unavailable",
      title: "Dịch vụ phỏng vấn giọng nói tạm thời chưa sẵn sàng",
      message:
        "Kết nối Gemini Live hiện chưa khả dụng hoặc đang gián đoạn. Bạn có thể chuyển sang chế độ Luyện tập văn bản ngay lúc này.",
    };
  }

  return {
    kind: "generic",
    title: "Phiên giọng nói đã gián đoạn",
    message: msg || "Không thể kết nối phiên phỏng vấn giọng nói. Bạn có thể thử lại hoặc dùng chế độ văn bản.",
  };
}

/**
 * Maps real LiveInterview state machine values to honest Vietnamese labels & visual tones.
 */
export function getVoiceStateMeta(phase, speaking) {
  if (phase === "connecting") {
    return {
      code: "connecting",
      label: "Đang kết nối phiên giọng nói...",
      sublabel: "Đang xác thực phiên và chuẩn bị kết nối âm thanh an toàn.",
      tone: "sky",
    };
  }
  if (phase === "live" && speaking) {
    return {
      code: "speaking",
      label: "AI đang phản hồi",
      sublabel: "Hãy lắng nghe câu hỏi hoặc nhận xét từ người phỏng vấn AI.",
      tone: "indigo",
    };
  }
  if (phase === "live") {
    return {
      code: "listening",
      label: "AI đang lắng nghe bạn",
      sublabel: "Micro đang mở — hãy trả lời tự nhiên bằng tiếng Việt.",
      tone: "emerald",
    };
  }
  return {
    code: "idle",
    label: "Sẵn sàng bắt đầu",
    sublabel: "Micro chỉ được kích hoạt khi bạn chủ động bấm nút bắt đầu.",
    tone: "slate",
  };
}

export function formatElapsedSeconds(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const mins = String(Math.floor(safe / 60)).padStart(2, "0");
  const secs = String(safe % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

/**
 * Summarizes a completed/abandoned text interview session strictly from backend data.
 * Never fabricates a numeric score (0/100) when backend overallScore is null.
 */
export function summarizeInterviewSession(session, fallbackElapsedSeconds = 0) {
  if (!session || typeof session !== "object") return null;

  const messages = Array.isArray(session.messages) ? session.messages : [];
  const answeredTurns = messages.filter((m) => Boolean(m?.candidateAnswer));
  const hasScore =
    session.overallScore !== null &&
    session.overallScore !== undefined &&
    !Number.isNaN(Number(session.overallScore));

  let durationSeconds = Math.max(0, Math.floor(Number(fallbackElapsedSeconds) || 0));
  if (session.startedAt && session.completedAt) {
    const startMs = new Date(session.startedAt).getTime();
    const endMs = new Date(session.completedAt).getTime();
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= startMs) {
      durationSeconds = Math.round((endMs - startMs) / 1000);
    }
  }

  return {
    status: session.status || "COMPLETED",
    questionCount: Number(session.questionCount ?? messages.length),
    answeredCount: Number(session.answeredCount ?? answeredTurns.length),
    hasScore,
    overallScore: hasScore ? Math.max(0, Math.min(100, Math.round(Number(session.overallScore)))) : null,
    summaryFeedback: session.summaryFeedback || "",
    durationSeconds,
    durationFormatted: formatElapsedSeconds(durationSeconds),
    answeredTurns,
    engine: session.engine || "RULES",
  };
}
