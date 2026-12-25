/**
 * Local Voice Turn-Based State Machine & Browser Audio Adapter (Phase 5.6A).
 * - Strictly turn-based (no full-duplex or barge-in claims).
 * - Never auto-starts microphone on mount.
 * - Never auto-submits unconfirmed transcripts (always enters REVIEW_TRANSCRIPT).
 * - Never stores raw audio in localStorage.
 * - Never falls back silently to Gemini Live; falls back cleanly to Text Interview.
 */

export const LOCAL_VOICE_STATES = Object.freeze({
  IDLE: "IDLE",
  REQUESTING_PERMISSION: "REQUESTING_PERMISSION",
  READY: "READY",
  RECORDING: "RECORDING",
  TRANSCRIBING: "TRANSCRIBING",
  REVIEW_TRANSCRIPT: "REVIEW_TRANSCRIPT",
  SUBMITTING_ANSWER: "SUBMITTING_ANSWER",
  GENERATING_AUDIO: "GENERATING_AUDIO",
  PLAYING_AUDIO: "PLAYING_AUDIO",
  ERROR: "ERROR",
  CANCELLED: "CANCELLED",
  COMPLETED: "COMPLETED",
});

export const PREFERRED_CAPTURE_MIMES = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/ogg;codecs=opus",
  "audio/mp4",
  "audio/wav",
];

export function createInitialVoiceState(sessionId = null, questionIndex = 0) {
  return {
    status: LOCAL_VOICE_STATES.IDLE,
    sessionId,
    questionIndex,
    turnToken: 0,
    transcriptDraft: "",
    lastError: null,
    fallbackToText: false,
    permissionGranted: false,
    privacyNoticeAccepted: false,
  };
}

/**
 * Pure reducer enforcing all 15 Local Voice turn lifecycle invariants.
 */
export function localVoiceReducer(state, action) {
  if (!action || typeof action.type !== "object" && typeof action.type !== "string") {
    return state;
  }

  switch (action.type) {
    case "REQUEST_PERMISSION": {
      if (
        state.status === LOCAL_VOICE_STATES.PLAYING_AUDIO ||
        state.status === LOCAL_VOICE_STATES.GENERATING_AUDIO ||
        state.status === LOCAL_VOICE_STATES.SUBMITTING_ANSWER
      ) {
        return state;
      }
      return {
        ...state,
        status: LOCAL_VOICE_STATES.REQUESTING_PERMISSION,
        lastError: null,
      };
    }

    case "PERMISSION_GRANTED": {
      return {
        ...state,
        status: LOCAL_VOICE_STATES.READY,
        permissionGranted: true,
        lastError: null,
      };
    }

    case "PERMISSION_DENIED": {
      return {
        ...state,
        status: LOCAL_VOICE_STATES.ERROR,
        permissionGranted: false,
        fallbackToText: true,
        lastError: {
          code: "PERMISSION_DENIED",
          message:
            action.message ||
            "Trình duyệt chưa được cấp quyền micro. Bạn có thể chuyển sang nhập văn bản mà không mất phiên phỏng vấn.",
        },
      };
    }

    case "START_RECORDING": {
      // Turn-based guard: never record while AI audio is generating/playing or answer is submitting
      if (
        state.status === LOCAL_VOICE_STATES.PLAYING_AUDIO ||
        state.status === LOCAL_VOICE_STATES.GENERATING_AUDIO ||
        state.status === LOCAL_VOICE_STATES.SUBMITTING_ANSWER ||
        state.status === LOCAL_VOICE_STATES.TRANSCRIBING ||
        state.status === LOCAL_VOICE_STATES.RECORDING
      ) {
        return state;
      }
      return {
        ...state,
        status: LOCAL_VOICE_STATES.RECORDING,
        turnToken: state.turnToken + 1,
        lastError: null,
        fallbackToText: false,
      };
    }

    case "STOP_RECORDING_AND_TRANSCRIBE": {
      if (state.status !== LOCAL_VOICE_STATES.RECORDING) return state;
      return {
        ...state,
        status: LOCAL_VOICE_STATES.TRANSCRIBING,
        lastError: null,
      };
    }

    case "TRANSCRIPT_RECEIVED": {
      // Stale response guard
      if (action.turnToken !== undefined && action.turnToken !== state.turnToken) {
        return state;
      }
      if (state.status !== LOCAL_VOICE_STATES.TRANSCRIBING) return state;
      return {
        ...state,
        status: LOCAL_VOICE_STATES.REVIEW_TRANSCRIPT,
        transcriptDraft: String(action.text ?? "").trim(),
        lastError: null,
      };
    }

    case "EDIT_TRANSCRIPT": {
      return {
        ...state,
        transcriptDraft: String(action.text ?? ""),
      };
    }

    case "BEGIN_SUBMIT_ANSWER": {
      // Duplicate submission guard
      if (state.status === LOCAL_VOICE_STATES.SUBMITTING_ANSWER) return state;
      if (!state.transcriptDraft.trim()) return state;
      return {
        ...state,
        status: LOCAL_VOICE_STATES.SUBMITTING_ANSWER,
        turnToken: state.turnToken + 1,
        lastError: null,
      };
    }

    case "ANSWER_SUBMITTED": {
      if (action.turnToken !== undefined && action.turnToken !== state.turnToken) {
        return state;
      }
      if (state.status !== LOCAL_VOICE_STATES.SUBMITTING_ANSWER) return state;
      if (action.completed) {
        return {
          ...state,
          status: LOCAL_VOICE_STATES.COMPLETED,
          transcriptDraft: "",
          lastError: null,
        };
      }
      return {
        ...state,
        status: LOCAL_VOICE_STATES.READY,
        questionIndex: typeof action.nextQuestionIndex === "number" ? action.nextQuestionIndex : state.questionIndex + 1,
        transcriptDraft: "",
        lastError: null,
      };
    }

    case "BEGIN_TTS": {
      if (state.status === LOCAL_VOICE_STATES.RECORDING) return state;
      return {
        ...state,
        status: LOCAL_VOICE_STATES.GENERATING_AUDIO,
        turnToken: state.turnToken + 1,
        lastError: null,
      };
    }

    case "TTS_PLAYING": {
      if (action.turnToken !== undefined && action.turnToken !== state.turnToken) {
        return state;
      }
      if (state.status !== LOCAL_VOICE_STATES.GENERATING_AUDIO) return state;
      return {
        ...state,
        status: LOCAL_VOICE_STATES.PLAYING_AUDIO,
      };
    }

    case "TTS_ENDED": {
      if (action.turnToken !== undefined && action.turnToken !== state.turnToken) {
        return state;
      }
      if (
        state.status !== LOCAL_VOICE_STATES.PLAYING_AUDIO &&
        state.status !== LOCAL_VOICE_STATES.GENERATING_AUDIO
      ) {
        return state;
      }
      return {
        ...state,
        status: LOCAL_VOICE_STATES.READY,
      };
    }

    case "VOICE_ERROR": {
      // Preserve sessionId, questionIndex, and transcriptDraft so candidate never loses work
      return {
        ...state,
        status: LOCAL_VOICE_STATES.ERROR,
        fallbackToText: Boolean(action.suggestTextFallback ?? true),
        lastError: {
          code: action.code || "VOICE_ERROR",
          message: action.message || "Xử lý giọng nói tạm thời gián đoạn. Bạn có thể chuyển sang nhập văn bản.",
        },
      };
    }

    case "SWITCH_TO_TEXT": {
      return {
        ...state,
        status: LOCAL_VOICE_STATES.READY,
        fallbackToText: true,
        lastError: null,
      };
    }

    case "CANCEL": {
      return {
        ...state,
        status: LOCAL_VOICE_STATES.CANCELLED,
        turnToken: state.turnToken + 1,
        lastError: null,
      };
    }

    case "RESET_TO_READY": {
      return {
        ...state,
        status: LOCAL_VOICE_STATES.READY,
        lastError: null,
      };
    }

    default:
      return state;
  }
}

/**
 * Detects browser microphone & MediaRecorder capabilities without forcing unsupported MIME types.
 */
export function detectBrowserAudioSupport(win = typeof window !== "undefined" ? window : null) {
  if (!win) {
    return { supported: false, reason: "NO_WINDOW", mimeType: null };
  }
  if (!win.isSecureContext) {
    return { supported: false, reason: "INSECURE_CONTEXT", mimeType: null };
  }
  if (!win.navigator?.mediaDevices?.getUserMedia) {
    return { supported: false, reason: "NO_GET_USER_MEDIA", mimeType: null };
  }
  if (!win.MediaRecorder) {
    return { supported: false, reason: "NO_MEDIA_RECORDER", mimeType: null };
  }
  const isTypeSupported =
    typeof win.MediaRecorder.isTypeSupported === "function"
      ? (t) => win.MediaRecorder.isTypeSupported(t)
      : () => false;
  const mimeType = PREFERRED_CAPTURE_MIMES.find(isTypeSupported) || "";
  return { supported: true, reason: null, mimeType };
}

/**
 * Maps Local Voice HTTP/Abort/Timeout errors to calm Vietnamese guidance.
 */
export function classifyLocalVoiceError(statusOrErr) {
  if (statusOrErr?.name === "AbortError") {
    return { code: "ABORTED", message: "Yêu cầu xử lý giọng nói đã được hủy." };
  }
  const status = typeof statusOrErr === "number" ? statusOrErr : statusOrErr?.status;
  if (status === 401 || status === 403) {
    return { code: "AUTH", message: "Phiên đăng nhập không hợp lệ hoặc không có quyền dùng chế độ ứng viên." };
  }
  if (status === 413) {
    return { code: "TOO_LARGE", message: "Đoạn ghi âm vượt quá giới hạn 2 MB. Hãy trả lời ngắn gọn hơn hoặc nhập văn bản." };
  }
  if (status === 415 || status === 422) {
    return { code: "INVALID_AUDIO", message: "Định dạng hoặc thời lượng âm thanh không hợp lệ (tối đa 92 giây)." };
  }
  if (status === 429) {
    return { code: "BUSY", message: "Hệ thống nhận dạng giọng nói đang bận hoặc vượt giới hạn lượt/phút. Bạn có thể thử lại hoặc nhập văn bản." };
  }
  if (status === 503) {
    return { code: "UNAVAILABLE", message: "Chế độ giọng nói cục bộ hiện chưa bật hoặc tạm gián đoạn. Hãy dùng Phỏng vấn văn bản." };
  }
  return {
    code: "UNKNOWN",
    message: "Không thể xử lý âm thanh lúc này. Phiên phỏng vấn vẫn được giữ nguyên để bạn nhập văn bản.",
  };
}
