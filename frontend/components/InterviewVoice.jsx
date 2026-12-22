import { useEffect, useEffectEvent, useRef, useState } from "react";
import { recordInterviewAnswer } from "@/lib/interview-recording";

function spokenSentence(text, limit = 1000) {
  const sentence = text?.trim().slice(0, limit).trimEnd();
  return sentence && (/[.!?…]$/.test(sentence) ? sentence : `${sentence}.`);
}

function closeMicrophone(ref) {
  const microphone = ref.current;
  ref.current = null;
  microphone?.stream?.getTracks().forEach((track) => track.stop());
  if (microphone && microphone.context.state !== "closed") void microphone.context.close().catch(() => {});
}

export default function InterviewVoice({ question, terms, previousFeedback, closing, accessToken, onTranscript, onAnswer }) {
  const microphoneRef = useRef(null);
  const recordingRef = useRef(null);
  const utteranceRef = useRef(null);
  const playbackRef = useRef(null);
  const acknowledgementRef = useRef(null);
  const earlyFeedbackRef = useRef(null);
  const answerRequestRef = useRef(null);
  const callRef = useRef(false);
  const [inCall, setInCall] = useState(false);
  const [activity, setActivity] = useState("");
  const [error, setError] = useState("");
  const hasClosing = Boolean(closing);

  useEffect(() => () => {
    callRef.current = false;
    stopVoice();
  }, []);

  function stopVoice() {
    answerRequestRef.current = null;
    earlyFeedbackRef.current?.finish(false);
    earlyFeedbackRef.current = null;
    acknowledgementRef.current?.pause();
    acknowledgementRef.current = null;
    const recording = recordingRef.current;
    recordingRef.current = null;
    recording?.controller.abort();
    recording?.capture?.abort();
    closeMicrophone(microphoneRef);
    if (utteranceRef.current) {
      utteranceRef.current = null;
      window.speechSynthesis.cancel();
    }
    playbackRef.current?.stop();
    playbackRef.current = null;
  }

  async function openMicrophone() {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia || !window.MediaRecorder || !window.AudioContext) {
      endCall("Trình duyệt cần cấp quyền thu âm cho trang HTTPS hoặc localhost.");
      return null;
    }
    const microphone = { context: new AudioContext(), stream: null };
    microphoneRef.current = microphone;
    setActivity("permission");
    try {
      const resume = microphone.context.resume().catch(() => {});
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      if (microphoneRef.current !== microphone) {
        stream.getTracks().forEach((track) => track.stop());
        return null;
      }
      microphone.stream = stream;
      stream.getAudioTracks().forEach((track) => { track.enabled = false; });
      await resume;
      return microphoneRef.current === microphone ? microphone : null;
    } catch (error) {
      if (microphoneRef.current !== microphone) return null;
      const message = error.name === "NotAllowedError" ? "Hãy cấp quyền micro cho trang này rồi thử lại."
        : error.name === "NotFoundError" ? "Không tìm thấy micro đang hoạt động."
        : "Không bật được micro. Hãy kiểm tra thiết bị và thử lại.";
      endCall(message);
      return null;
    }
  }

  function endCall(message = "") {
    callRef.current = false;
    stopVoice();
    setInCall(false);
    setActivity("");
    setError(message);
  }

  const readNextTurn = useEffectEvent(() => {
    if (!callRef.current) return;
    const early = earlyFeedbackRef.current;
    const feedback = closing ? closing.feedback : previousFeedback;
    if (!early) {
      if (closing) readClosing();
      else readQuestion(true, feedback);
      return;
    }
    void early.done.then((delivered) => {
      if (!callRef.current || earlyFeedbackRef.current !== early) return;
      earlyFeedbackRef.current = null;
      const fullFeedback = spokenSentence(feedback, 250);
      const alreadySpoken = delivered && fullFeedback?.startsWith(early.text);
      const remaining = alreadySpoken ? fullFeedback.slice(early.text.length).trimStart() : feedback;
      if (closing) readClosing(remaining);
      else readQuestion(true, remaining, alreadySpoken);
    });
  });
  useEffect(() => {
    readNextTurn();
  }, [question?.turnOrder, hasClosing]);

  function readQuestion(automatic = false, feedback = "", afterSpokenFeedback = false) {
    const spokenFeedback = spokenSentence(feedback, 250);
    const text = spokenFeedback
      ? `${spokenFeedback} ${question.aiQuestion}`
      : afterSpokenFeedback ? question.aiQuestion : `Câu ${question.turnOrder}. ${question.aiQuestion}`;
    playSpeech(text, () => {
      setActivity("");
      if (automatic && callRef.current) dictate(true);
    });
  }

  function readClosing(feedback = closing.feedback) {
    closeMicrophone(microphoneRef);
    const text = [
      spokenSentence(feedback, 250),
      spokenSentence(closing.summary),
      "Cảm ơn bạn đã tham gia buổi phỏng vấn hôm nay. Chúc bạn luyện tập tốt. Hẹn gặp lại bạn!",
    ].filter(Boolean).join(" ");
    playSpeech(text, () => endCall());
  }

  function speakEarlyFeedback(feedback) {
    if (!callRef.current || earlyFeedbackRef.current || typeof feedback !== "string") return;
    const text = spokenSentence(feedback, 250);
    if (!text) return;
    acknowledgementRef.current?.pause();
    let finish;
    const done = new Promise((resolve) => { finish = resolve; });
    earlyFeedbackRef.current = { text, done, finish };
    void playServerVoice(text, () => finish(true), () => finish(false));
  }

  function playSpeech(text, finish) {
    setError("");
    acknowledgementRef.current?.pause();
    if (utteranceRef.current || playbackRef.current) {
      endCall();
      return;
    }
    setActivity("speaking");
    void playServerVoice(text, finish, () => playBrowserVoice(text, finish));
  }

  function playBrowserVoice(text, finish) {
    const { speechSynthesis, SpeechSynthesisUtterance } = window;
    const voice = speechSynthesis?.getVoices().find((item) => /^vi(?:[-_]|$)/i.test(item.lang));
    if (!voice || !SpeechSynthesisUtterance) {
      endCall("Không phát được giọng tiếng Việt. Bạn có thể thử nghe lại.");
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "vi-VN";
    utterance.voice = voice;
    utteranceRef.current = utterance;
    utterance.onend = () => {
      if (utteranceRef.current !== utterance) return;
      utteranceRef.current = null;
      finish();
    };
    utterance.onerror = () => {
      if (utteranceRef.current === utterance) {
        endCall("Không phát được giọng tiếng Việt. Bạn có thể thử nghe lại.");
      }
    };
    speechSynthesis.speak(utterance);
  }

  async function playServerVoice(text, finish, fallback) {
    const controller = new AbortController();
    const audio = new Audio();
    let url;
    const playback = {
      stop() {
        controller.abort();
        audio.pause();
        if (url) URL.revokeObjectURL(url);
      },
    };
    playbackRef.current = playback;
    function fail() {
      if (playbackRef.current !== playback) return;
      playbackRef.current = null;
      playback.stop();
      fallback();
    }
    audio.onended = () => {
      if (playbackRef.current !== playback) return;
      playback.stop();
      playbackRef.current = null;
      finish();
    };
    audio.onerror = fail;
    try {
      const response = await fetch("/api/interview-voice", {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error("Không tạo được âm thanh");
      const blob = await response.blob();
      if (playbackRef.current !== playback) return;
      url = URL.createObjectURL(blob);
      audio.src = url;
      await audio.play();
    } catch {
      fail();
    }
  }

  async function dictate(automatic = false) {
    setError("");
    if (recordingRef.current?.capture) {
      setActivity("stopping");
      recordingRef.current.capture.stop();
      return;
    }
    const microphone = microphoneRef.current?.stream ? microphoneRef.current : await openMicrophone();
    if (!microphone || (automatic && !callRef.current)) return;
    const recording = { controller: new AbortController(), capture: null };
    recordingRef.current = recording;
    try {
      recording.capture = recordInterviewAnswer(microphone.stream, microphone.context, {
        automatic,
        onStop: (audio, heardSpeech) => void submitRecording(recording, audio, automatic, heardSpeech),
        onError: () => {
          if (recordingRef.current === recording) endCall("Đã xảy ra lỗi khi thu âm. Bạn có thể thử lại.");
        },
      });
      setActivity("listening");
      void fetch("/api/interview-transcript", {
        method: "PUT",
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: recording.controller.signal,
      }).catch(() => {});
    } catch {
      endCall("Không bắt đầu thu âm được. Hãy kiểm tra micro rồi thử lại.");
    }
  }

  async function submitRecording(recording, audio, automatic, heardSpeech) {
    if (recordingRef.current !== recording) return;
    recording.capture = null;
    setActivity("transcribing");
    if (automatic && heardSpeech && callRef.current && audio.size && acknowledgementRef.current) {
      const acknowledgement = acknowledgementRef.current;
      acknowledgement.currentTime = 0;
      void acknowledgement.play().catch(() => {});
    }
    let answer;
    try {
      const response = await fetch("/api/interview-transcript", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": audio.type,
          "X-Interview-Terms": encodeURIComponent(terms.join(",")),
        },
        body: audio,
        signal: recording.controller.signal,
      });
      if (!response.ok) {
        const message = response.status === 429
          ? "Dịch vụ nhận diện trên máy đang bận. Bạn có thể thử lại."
          : "Không xử lý được bản thu bằng dịch vụ nhận diện trên máy. Bạn có thể thử lại.";
        throw new Error(message);
      }
      answer = (await response.json()).text.trim();
    } catch (error) {
      if (recordingRef.current === recording) endCall(error.message || "Không nhận diện được giọng nói.");
      return;
    }
    if (recordingRef.current !== recording) return;
    recordingRef.current = null;
    if (!answer) {
      endCall("Chưa nghe rõ câu trả lời. Bạn có thể bật lại micro để thử lại.");
      return;
    }
    if (!automatic) {
      closeMicrophone(microphoneRef);
      onTranscript(answer);
      setActivity("");
      return;
    }
    setActivity("sending");
    const request = {};
    answerRequestRef.current = request;
    const sent = await onAnswer(answer, (feedback) => {
      if (answerRequestRef.current === request) speakEarlyFeedback(feedback);
    });
    if (answerRequestRef.current !== request) return;
    answerRequestRef.current = null;
    if (!sent && callRef.current) {
      onTranscript(answer);
      endCall("Câu trả lời đã được giữ trong ô nhập để bạn gửi lại.");
    }
  }

  const listening = activity === "listening";
  const speaking = activity === "speaking";
  const stopping = activity === "stopping";
  const microphoneBusy = ["permission", "stopping", "transcribing"].includes(activity);
  async function startCall() {
    callRef.current = true;
    setInCall(true);
    acknowledgementRef.current = new Audio("/interview-acknowledgement.wav");
    if (await openMicrophone() && callRef.current) readQuestion(true);
  }

  if (closing) {
    return (
      <div className="grid gap-2">
        <div>
          <button type="button" className="st-input" onClick={() => readClosing()}>
            {speaking ? "Dừng đọc tổng kết" : "Nghe tổng kết"}
          </button>
        </div>
        {speaking && <p role="status">Đang đọc tổng kết phỏng vấn…</p>}
        {error && <p role="alert">{error}</p>}
      </div>
    );
  }

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap gap-2">
        {inCall ? (
          <button type="button" className="st-input" onClick={() => endCall()}>Thoát gọi thoại</button>
        ) : <>
        <button type="button" className="st-primary" disabled={Boolean(activity)} onClick={startCall}>Bắt đầu gọi thoại</button>
        <button type="button" className="st-input" disabled={listening || microphoneBusy} onClick={() => readQuestion()}>
          {speaking ? "Dừng đọc" : "Nghe câu hỏi"}
        </button>
        <button type="button" className="st-input" disabled={speaking || microphoneBusy} onClick={() => dictate()}>
          {listening ? "Dừng micro" : "Trả lời bằng giọng nói"}
        </button>
        </>}
      </div>
      <p className="text-sm">Âm thanh được chuyển thành văn bản trên máy chủ của ứng dụng.</p>
      {activity === "permission" && <p role="status">Đang chờ quyền micro…</p>}
      {(listening || stopping) && <p role="status">{listening ? "Micro đang bật…" : "Đang nhận phần cuối câu trả lời…"}</p>}
      {activity === "transcribing" && <p role="status">Đang chuyển giọng nói thành văn bản…</p>}
      {inCall && speaking && <p role="status">Đang đọc câu hỏi…</p>}
      {inCall && activity === "sending" && <p role="status">Đang xử lý câu trả lời…</p>}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
