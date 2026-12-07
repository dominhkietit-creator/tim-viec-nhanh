"use client";

import { useState } from "react";
import Link from "next/link";
import { CloseIcon, SparklesIcon, ArrowRightIcon } from "./Icons";

const QUICK_PROMPTS = [
  "Phân tích điểm yếu CV sinh viên CNTT",
  "So sánh CV với JD Lập trình viên Web FPT",
  "Cho mình 3 câu hỏi phỏng vấn Shopee Marketing",
];

const BOT_REPLIES = {
  "Phân tích điểm yếu CV sinh viên CNTT":
    "Mình đã rà soát mẫu CV của bạn: điểm mạnh là React, Next.js và Java (khớp 95% JD FPT Software). Điểm cần bổ sung: hãy thêm con số đo lường vào phần dự án và bổ sung Docker cơ bản để tăng thêm +8% điểm phù hợp nhé!",
  "So sánh CV với JD Lập trình viên Web FPT":
    "Kết quả đối sánh: 95% tương thích! Khớp tốt: IT, Web Development, Java, REST API. Thiếu nhẹ: Docker. Bạn có thể bấm vào mục Đối sánh việc làm ở Trợ lý AI để xem giải thích chi tiết từng kỹ năng.",
  "Cho mình 3 câu hỏi phỏng vấn Shopee Marketing":
    "3 câu hỏi trọng tâm cho JD Nhân viên Marketing Shopee: (1) Cách bạn phân bổ ngân sách Digital cho ngày đôi 12.12? (2) Chỉ số nào quan trọng nhất khi đánh giá chiến dịch Social? (3) Kể về một chiến dịch bạn từng tối ưu chuyển đổi.",
};

export default function AiQuickChat({ open, onClose }) {
  const [messages, setMessages] = useState([
    {
      role: "ai",
      text: "Xin chào! Mình là Trợ lý AI của JobConnect. Bạn muốn phân tích CV, đối sánh việc làm hay luyện phỏng vấn theo JD nào hôm nay?",
    },
  ]);
  const [input, setInput] = useState("");

  if (!open) return null;

  const sendMessage = (text) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const reply =
      BOT_REPLIES[trimmed] ||
      `Cảm ơn câu hỏi của bạn về "${trimmed}". Dựa trên hồ sơ hiện tại, mình gợi ý bạn mở Trợ lý AI đầy đủ để tải CV lên và nhận chấm điểm chi tiết theo từng tiêu chí JD!`;
    setMessages((prev) => [...prev, { role: "user", text: trimmed }, { role: "ai", text: reply }]);
    setInput("");
  };

  return (
    <div className="fixed bottom-5 right-5 z-50 w-[calc(100vw-2.5rem)] max-w-md overflow-hidden rounded-3xl border border-brand-blue-border bg-surface shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between bg-brand-blue px-5 py-3.5 text-white">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20">
            <SparklesIcon className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-extrabold leading-tight">Trợ lý AI JobConnect</p>
            <p className="text-[11px] text-white/85">Hỗ trợ sinh viên 24/7</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-full p-1.5 text-white/85 hover:bg-white/15 hover:text-white cursor-pointer"
          aria-label="Đóng khung chat AI"
        >
          <CloseIcon className="h-4 w-4" />
        </button>
      </div>

      {/* Messages */}
      <div className="max-h-72 space-y-3 overflow-y-auto bg-canvas p-4">
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-5 font-medium ${
                msg.role === "user"
                  ? "bg-brand-blue text-white rounded-br-sm"
                  : "border border-line bg-surface text-ink rounded-bl-sm shadow-2xs"
              }`}
            >
              {msg.text}
            </div>
          </div>
        ))}

        {/* Quick suggestion chips */}
        <div className="flex flex-wrap gap-1.5 pt-1">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => sendMessage(q)}
              className="rounded-full border border-brand-blue-border bg-brand-blue-soft px-3 py-1 text-[11px] font-semibold text-brand-blue-dark hover:bg-brand-blue hover:text-white transition-colors cursor-pointer"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {/* Footer input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage(input);
        }}
        className="border-t border-line bg-surface p-3"
      >
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Nhập câu hỏi cho Trợ lý AI..."
            className="flex-1 rounded-full border border-line bg-canvas px-4 py-2 text-xs font-medium text-ink outline-none focus:border-brand-blue focus:bg-surface"
          />
          <button
            type="submit"
            className="rounded-full bg-brand-red px-4 py-2 text-xs font-bold text-white hover:bg-brand-red-hover cursor-pointer"
          >
            Gửi
          </button>
        </div>
        <div className="mt-2 flex items-center justify-between px-1 text-[11px]">
          <span className="text-ink-muted">Muốn phân tích CV & luyện phỏng vấn sâu?</span>
          <Link
            href="/ai-studio"
            onClick={onClose}
            className="inline-flex items-center gap-1 font-bold text-brand-blue hover:underline"
          >
            Mở Trợ lý AI
            <ArrowRightIcon className="h-3 w-3" />
          </Link>
        </div>
      </form>
    </div>
  );
}
