"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BriefcaseBusiness,
  Check,
  CheckCircle2,
  FileSearch,
  Info,
  MessagesSquare,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import {
  ATS_SOURCE_TYPES,
  applySafeSuggestionToDoc,
  detectUnreplacedPlaceholders,
  evaluateCvQuality,
} from "@/lib/cv-quality-engine";

export default function CvQualityReviewPanel({
  doc,
  cvId,
  onApplyDoc,
  onJumpToSection,
}) {
  const [rejectedIds, setRejectedIds] = useState({});
  const [acceptedIds, setAcceptedIds] = useState({});
  const [draftEdits, setDraftEdits] = useState({});

  // Deterministic local evaluation (0 external API calls, 0 quota, ~0.03ms)
  const report = useMemo(
    () =>
      evaluateCvQuality(
        {
          personal: {
            fullName: doc?.personal?.fullName,
            title: doc?.personal?.jobTitle || doc?.personal?.title,
            email: doc?.personal?.email,
            phone: doc?.personal?.phone,
            website: doc?.personal?.website || doc?.personal?.linkedin || doc?.personal?.github,
          },
          summary: doc?.summary,
          experience: doc?.experience,
          education: doc?.education,
          skills: doc?.skills,
          projects: doc?.projects,
          certifications: doc?.certifications,
          languages: doc?.languages,
          design: doc?.design,
        },
        { sourceType: ATS_SOURCE_TYPES.STRUCTURED_BUILDER }
      ),
    [doc]
  );

  const { quality, atsReadability, safeSuggestions } = report;
  const unreplacedPlaceholders = useMemo(() => detectUnreplacedPlaceholders(doc), [doc]);
  const scoreLabel =
    quality.overallScore !== null ? `${quality.overallScore}/100` : "Chưa đủ dữ liệu";

  function handleAccept(sug) {
    const text = draftEdits[sug.id] ?? sug.suggestedContent;
    const nextDoc = applySafeSuggestionToDoc(doc, sug, text);
    onApplyDoc?.(nextDoc, sug.sectionLabel);
    setAcceptedIds((cur) => ({ ...cur, [sug.id]: true }));
  }

  function handleReject(sugId) {
    setRejectedIds((cur) => ({ ...cur, [sugId]: true }));
  }

  return (
    <div data-testid="cv-quality-review-panel" className="space-y-4 text-xs">
      {/* 1. Quality Summary */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Sparkles className="size-4 text-[#329DD2]" aria-hidden="true" />
            <h3 className="text-sm font-extrabold text-[#12263F]">Đánh giá chất lượng CV</h3>
          </div>
          <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
            Quy tắc giải thích · {report.evaluatorVersion}
          </span>
        </div>

        <div className="flex items-baseline justify-between rounded-xl border border-sky-100 bg-sky-50/50 px-3.5 py-2.5">
          <div>
            <p className="text-[11px] font-bold text-slate-600">Điểm trình bày CV (không phải xác suất trúng tuyển)</p>
            <p className="text-[11px] text-slate-500">
              Công thức: {quality.numerator}/{quality.denominator} điểm tiêu chí áp dụng · Nhóm: {report.candidateLevel}
            </p>
          </div>
          <strong data-testid="cv-quality-score" className="text-lg font-extrabold tabular-nums text-[#0369A1]">
            {scoreLabel}
          </strong>
        </div>

        {quality.dataStatus === "INSUFFICIENT" && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 p-2.5 text-amber-950">
            <Info className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
            <span>
              CV hiện chưa có đủ nội dung ở các mục cốt lõi để tính điểm tổng. Thiếu dữ liệu không đồng nghĩa với điểm 0%.
            </span>
          </div>
        )}

        {unreplacedPlaceholders.length > 0 && (
          <div
            role="alert"
            data-testid="cv-placeholder-warning"
            className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-2.5 text-amber-950"
          >
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" aria-hidden="true" />
            <div className="space-y-1">
              <p className="font-extrabold">Cảnh báo nội dung giữ chỗ chưa thay thế trước khi xuất PDF hoặc ứng tuyển</p>
              <p className="text-[11px]">
                Bạn vẫn có thể lưu bản nháp, nhưng hãy thay thế các cụm hướng dẫn tại:{" "}
                <strong>{unreplacedPlaceholders.map((p) => p.label).join(", ")}</strong> bằng số liệu thực tế của bạn.
              </p>
            </div>
          </div>
        )}

        <p className="text-[11px] leading-relaxed text-slate-500">{quality.disclaimer}</p>
      </section>

      {/* 2. Strengths & Findings */}
      <section data-testid="cv-review-findings" className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        {quality.strengths.length > 0 && (
          <div className="space-y-1.5">
            <h4 className="font-extrabold text-emerald-900">Điểm mạnh ({quality.strengths.length})</h4>
            <ul className="space-y-1 text-slate-700">
              {quality.strengths.map((s, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="space-y-2 border-t border-slate-100 pt-2.5">
          <h4 className="font-extrabold text-[#12263F]">Nội dung cần cải thiện ({quality.findings.length})</h4>
          {quality.findings.length === 0 ? (
            <p className="text-emerald-700 font-semibold">Không phát hiện vấn đề cấu trúc hay mốc thời gian nào.</p>
          ) : (
            <ul className="space-y-2">
              {quality.findings.map((f, idx) => (
                <li
                  key={`${f.ruleCode}-${idx}`}
                  className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-3 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 font-extrabold text-amber-950">
                      <AlertTriangle className="size-3.5 text-amber-600" aria-hidden="true" />
                      {f.ruleCode}
                    </span>
                    <button
                      type="button"
                      onClick={() => onJumpToSection?.(f.section)}
                      className="text-[11px] font-bold text-[#0284C7] hover:underline cursor-pointer"
                    >
                      Sửa mục này →
                    </button>
                  </div>
                  <p className="text-slate-800">{f.explanation}</p>
                  <p className="text-[11px] text-slate-600">Gợi ý: {f.recommendedAction}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* 3. Separate ATS Readability Assessment */}
      <section data-testid="cv-ats-readability" className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h4 className="inline-flex items-center gap-1.5 font-extrabold text-[#12263F]">
            <FileSearch className="size-4 text-indigo-600" aria-hidden="true" />
            Khả năng đọc ATS (Readability)
          </h4>
          <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold text-indigo-800">
            {atsReadability.level === "GOOD" ? "Tốt" : "Cần chú ý"}
          </span>
        </div>
        <p className="text-[11px] text-slate-600">{atsReadability.guidance}</p>
        <ul className="space-y-1.5">
          {atsReadability.checks.map((c) => (
            <li key={c.code} className="flex items-start gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5">
              <span
                className={`mt-0.5 rounded px-1.5 py-0.5 text-[10px] font-extrabold ${
                  c.status === "PASS"
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {c.status}
              </span>
              <div className="min-w-0">
                <p className="font-bold text-slate-800">{c.label}</p>
                <p className="text-[11px] text-slate-600">{c.detail}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* 4. Safe Section-Level Suggestions (Before/After + Edit + Accept/Reject) */}
      <section data-testid="cv-safe-suggestions" className="rounded-2xl border border-slate-200 bg-white p-4 space-y-3">
        <div>
          <h4 className="font-extrabold text-[#12263F]">Gợi ý chỉnh sửa an toàn ({safeSuggestions.length})</h4>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Không tự bịa số liệu/kỹ năng và không tự ghi đè CV. Bạn có thể sửa nội dung trước khi áp dụng hoặc hoàn tác (Undo) bất kỳ lúc nào.
          </p>
        </div>

        {safeSuggestions.length === 0 ? (
          <p className="text-slate-600">Chưa có đề xuất chỉnh sửa tự động nào cho các mục hiện tại.</p>
        ) : (
          <div className="space-y-3">
            {safeSuggestions.map((sug) => {
              const isAccepted = Boolean(acceptedIds[sug.id]);
              const isRejected = Boolean(rejectedIds[sug.id]);
              const editVal = draftEdits[sug.id] ?? sug.suggestedContent;

              return (
                <article
                  key={sug.id}
                  data-testid={`suggestion-card-${sug.id}`}
                  className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-[#12263F]">{sug.sectionLabel}</span>
                    {sug.requiresUserVerification && (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900">
                        Cần bạn xác nhận số liệu thật
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600">{sug.reason}</p>
                  <div className="rounded-lg border border-slate-200 bg-white p-2 text-[11px] text-slate-500">
                    <strong className="text-slate-700">Trước:</strong> {sug.originalContent}
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Đề xuất (có thể chỉnh sửa trước khi áp dụng):
                    </label>
                    <textarea
                      rows={3}
                      value={editVal}
                      disabled={isAccepted || isRejected}
                      onChange={(e) =>
                        setDraftEdits((cur) => ({ ...cur, [sug.id]: e.target.value }))
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white p-2 text-xs text-slate-900 outline-none focus:border-[#329DD2] disabled:opacity-60"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {isAccepted ? (
                      <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                        <Check className="size-3.5" aria-hidden="true" />
                        Đã áp dụng (bạn có thể bấm Hoàn tác ở thanh trên)
                      </span>
                    ) : isRejected ? (
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-500">
                        <X className="size-3.5" aria-hidden="true" />
                        Đã bỏ qua gợi ý này
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          data-testid={`accept-${sug.id}`}
                          onClick={() => handleAccept(sug)}
                          className="inline-flex items-center gap-1 rounded-full bg-[#329DD2] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#2388BC] cursor-pointer"
                        >
                          <Check className="size-3.5" aria-hidden="true" />
                          Chấp nhận &amp; Áp dụng
                        </button>
                        <button
                          type="button"
                          data-testid={`reject-${sug.id}`}
                          onClick={() => handleReject(sug.id)}
                          className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          <X className="size-3.5" aria-hidden="true" />
                          Bỏ qua
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* 5. Connected Career Workflow (Safe cvId-only routing, 0 PII in URL, 0 auto-quota) */}
      <section data-testid="cv-career-workflow" className="rounded-2xl border border-slate-200 bg-white p-4 space-y-2">
        <h4 className="font-extrabold text-[#12263F]">Bước tiếp theo trong hành trình nghề nghiệp</h4>
        <div className="grid gap-2">
          <Link
            href={cvId ? `/ai-studio?tool=match&cvId=${encodeURIComponent(String(cvId))}` : "/ai-studio?tool=match"}
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 font-bold text-[#12263F] hover:border-sky-300 hover:bg-sky-50"
          >
            <span className="inline-flex items-center gap-2">
              <Target className="size-4 text-[#329DD2]" aria-hidden="true" />
              So khớp CV với tin tuyển dụng (Matching V2)
            </span>
            <ArrowRight className="size-3.5 text-slate-400" aria-hidden="true" />
          </Link>
          <Link
            href={cvId ? `/ai-studio?tool=interview&cvId=${encodeURIComponent(String(cvId))}` : "/ai-studio?tool=interview"}
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 font-bold text-[#12263F] hover:border-sky-300 hover:bg-sky-50"
          >
            <span className="inline-flex items-center gap-2">
              <MessagesSquare className="size-4 text-emerald-600" aria-hidden="true" />
              Luyện phỏng vấn AI từ CV này
            </span>
            <ArrowRight className="size-3.5 text-slate-400" aria-hidden="true" />
          </Link>
          <Link
            href="/jobs"
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 font-bold text-[#12263F] hover:border-sky-300 hover:bg-sky-50"
          >
            <span className="inline-flex items-center gap-2">
              <BriefcaseBusiness className="size-4 text-indigo-600" aria-hidden="true" />
              Khám phá việc làm phù hợp
            </span>
            <ArrowRight className="size-3.5 text-slate-400" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </div>
  );
}
