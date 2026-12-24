package com.timviecnhanh.ai.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.timviecnhanh.ai.api.Contracts.*;
import com.timviecnhanh.ai.domain.*;
import com.timviecnhanh.ai.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.*;
import java.util.*;
import java.util.function.Supplier;
import java.util.function.Consumer;

@Service @RequiredArgsConstructor @Transactional(readOnly=true)
public class AiService {
    private static final String LIVE_INTERVIEW = "LIVE_INTERVIEW";
    private final AccountRepository accounts;
    private final AnalysisRepository analyses;
    private final MatchRepository matches;
    private final SessionRepository sessions;
    private final MessageRepository messages;
    private final RequestRepository requests;
    private final UsageRepository usage;
    private final ExternalServices external;
    private final CvExtractor extractor;
    private final MatchingEngine matching;
    private final InterviewEngine interview;
    private final CoachingEngine engine;
    private final LiveTokenProvider liveTokenProvider;
    private final UsageAudit audit;
    private final ObjectMapper json;
    @Value("${app.ai.daily-request-limit:100}") private int dailyLimit=100;
    @Value("${app.ai.matching-v2-enabled:${AI_MATCHING_V2_ENABLED:false}}") private boolean matchingV2Enabled=false;
    private final MatchingEngineV2 matchingV2=new MatchingEngineV2();
    private final MatchingV2ResponseAdapter matchingV2Adapter=new MatchingV2ResponseAdapter();

    public boolean isMatchingV2Enabled() { return matchingV2Enabled; }
    void setMatchingV2EnabledForTest(boolean enabled) { this.matchingV2Enabled=enabled; }

    private void lock(Long userId) { accounts.ensure(userId); accounts.lock(userId).orElseThrow(); }
    private void limit(Long userId) {
        Instant start=LocalDate.now(ZoneOffset.UTC).atStartOfDay(ZoneOffset.UTC).toInstant();
        if(dailyRequestsUsed(userId,start)>=dailyLimit)
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,"Đã hết hạn mức xử lý AI trong ngày UTC");
    }
    private long dailyRequestsUsed(Long userId, Instant start) {
        return usage.countByUserIdAndFeatureTypeNotAndCreatedAtGreaterThanEqual(userId, LIVE_INTERVIEW, start);
    }
    private UsageAllowance interviewAllowance(Long userId, Quota quota, LocalDate today) {
        LocalDate month = today.withDayOfMonth(1);
        Instant start = month.atStartOfDay(ZoneOffset.UTC).toInstant();
        Instant end = month.plusMonths(1).atStartOfDay(ZoneOffset.UTC).toInstant();
        long used = sessions.countByUserIdAndStartedAtGreaterThanEqualAndStartedAtLessThan(userId, start, end)
            + usage.countByUserIdAndFeatureTypeAndStatusAndCreatedAtGreaterThanEqualAndCreatedAtLessThan(
                userId, LIVE_INTERVIEW, "SUCCESS", start, end);
        int limit = quota.monthlyAiInterviews() == null ? 0 : Math.max(0, quota.monthlyAiInterviews());
        return new UsageAllowance(Math.max(0, limit - used), limit, end);
    }
    public MyAiAllowance myAllowance(Long userId) {
        LocalDate today = LocalDate.now(ZoneOffset.UTC);
        Quota quota = external.quota(userId);
        Instant start = today.atStartOfDay(ZoneOffset.UTC).toInstant();
        Instant reset = today.plusDays(1).atStartOfDay(ZoneOffset.UTC).toInstant();
        int cap = Math.max(0, dailyLimit);
        var requests = new UsageAllowance(Math.max(0, cap - dailyRequestsUsed(userId, start)), cap, reset);
        return new MyAiAllowance(quota.planName(), quota.activePaidPlan(), requests,
            interviewAllowance(userId, quota, today));
    }
    @Transactional
    public LiveToken startLiveInterview(Long userId) {
        lock(userId);
        external.requireConsent(userId);
        UsageAllowance allowance = interviewAllowance(userId, external.quota(userId), LocalDate.now(ZoneOffset.UTC));
        if (allowance.remaining() == 0)
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Đã hết lượt phỏng vấn AI trong tháng của gói hiện tại.");
        String token = liveTokenProvider.issue();
        var entry = new AiUsageLog();
        entry.setUserId(userId);
        entry.setFeatureType(LIVE_INTERVIEW);
        entry.setModelName(LiveTokenProvider.MODEL);
        entry.setStatus("SUCCESS");
        usage.save(entry);
        return new LiveToken(token, LiveTokenProvider.MODEL);
    }
    private Generation generate(Long userId,String feature,String task,String context,Coaching fallback) {
        limit(userId);
        return tracked(userId,feature,() -> engine.coach(task,context,fallback));
    }
    @Transactional
    public ChatReply chat(Long userId, ChatInput input) {
        if (!engine.key().startsWith("GEMINI:")) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Trợ lý chat AI chưa được cấu hình Gemini.");
        }
        lock(userId);
        String task = input.negotiation()
            ? "Đóng vai HR giả lập để luyện thương lượng lương. Phản hồi lập luận mới nhất, chỉ dùng khung lương mẫu đã cho, rồi đặt một câu hỏi tiếp theo. Không đưa ra cam kết tuyển dụng."
            : "Bạn là Copilot Tìm Việc Nhanh. Trả lời tin nhắn cuối. Với câu hỏi việc làm hoặc lương, chỉ dựa vào danh sách mẫu và nói rõ đó là dữ liệu mẫu.";
        Generation result = generate(userId, "COPILOT_CHAT", task, input.context(), null);
        Coaching coaching = result.coaching();
        List<String> reply = new ArrayList<>();
        reply.add(coaching.feedback());
        coaching.suggestions().forEach(suggestion -> reply.add("• " + suggestion));
        if (!coaching.suggestedAnswer().isBlank()) reply.add(coaching.suggestedAnswer());
        return new ChatReply(String.join("\n", reply), result.engine());
    }
    @Transactional
    public RecruiterJobAnalysis recruiterJobAnalyze(Long userId, RecruiterJobAnalysisInput input) {
        lock(userId);
        limit(userId);
        String description = firstNonBlank(input.description(), input.requirements());
        String fullText = String.join("\n",
                firstNonBlank(input.title(), ""),
                firstNonBlank(input.description(), ""),
                firstNonBlank(input.requirements(), ""),
                firstNonBlank(input.benefits(), ""));
        String normalized = fullText.toLowerCase(Locale.ROOT);

        List<Skill> dictionary = external.skills();
        Map<Long, Skill> byId = new HashMap<>();
        dictionary.forEach(skill -> byId.put(skill.id(), skill));
        List<RecruiterSkillLabel> extracted = new ArrayList<>();
        Set<Long> seen = new LinkedHashSet<>();
        Set<Long> selected = input.skillIds() == null ? Set.of() : new HashSet<>(input.skillIds());
        for (Skill skill : dictionary) {
            boolean matched = selected.contains(skill.id())
                    || containsKeyword(normalized, skill.name())
                    || skill.aliases().stream().anyMatch(alias -> containsKeyword(normalized, alias));
            if (matched && seen.add(skill.id())) {
                extracted.add(new RecruiterSkillLabel(skill.id(), skill.name(), selected.contains(skill.id())));
            }
        }

        List<String> suggestions = new ArrayList<>();
        if (input.description() == null || input.description().isBlank())
            suggestions.add("Bổ sung mô tả công việc: mục tiêu vai trò, quy trình làm việc và kết quả kỳ vọng.");
        if (input.requirements() == null || input.requirements().isBlank())
            suggestions.add("Tách yêu cầu bắt buộc và yêu cầu ưu tiên thành các mục rõ ràng.");
        if (input.benefits() == null || input.benefits().isBlank())
            suggestions.add("Bổ sung phúc lợi và điều kiện làm việc có thể xác minh.");
        if (extracted.isEmpty())
            suggestions.add("Chọn kỹ năng chuẩn hóa hoặc bổ sung kỹ năng cụ thể vào mô tả JD.");
        if (input.location() == null || input.location().isBlank())
            suggestions.add("Nêu rõ địa điểm làm việc hoặc chế độ Remote/Hybrid.");
        if (suggestions.isEmpty())
            suggestions.add("JD đã có các nội dung cơ bản; kiểm tra lại tính nhất quán giữa yêu cầu, cấp bậc và mức lương.");

        List<String> riskWarnings = new ArrayList<>();
        if (normalized.contains("đóng phí") || normalized.contains("nộp phí") || normalized.contains("ứng viên thanh toán"))
            riskWarnings.add("Nội dung yêu cầu ứng viên đóng phí hoặc thanh toán; cần xem xét lại trước khi gửi duyệt.");
        if (normalized.contains("tiền cọc") || normalized.contains("đặt cọc"))
            riskWarnings.add("Nội dung đề cập tiền cọc; kiểm tra tính hợp pháp và minh bạch.");
        if (normalized.contains("đa cấp") || normalized.contains("mlm"))
            riskWarnings.add("Nội dung có thể liên quan mô hình đa cấp; cần đối chiếu pháp nhân.");
        if (riskWarnings.isEmpty())
            riskWarnings.add("Không phát hiện tín hiệu rủi ro theo quy tắc nội bộ; kết quả không thay thế kiểm duyệt.");

        boolean aiGenerated = engine.key().startsWith("GEMINI:");
        String summary = "Phân tích theo quy tắc trên mô tả và danh sách kỹ năng chuẩn hóa";
        List<String> finalSuggestions = new ArrayList<>(suggestions);
        if (aiGenerated) {
            try {
                String task = "Cải thiện bản mô tả tuyển dụng bằng tiếng Việt. Chỉ dựa trên dữ liệu JD được cung cấp, không bịa lương, phúc lợi hoặc kinh nghiệm.";
                Coaching fallback = new Coaching(
                        "Bản phân tích rule-based đã được tạo từ dữ liệu JD hiện có.",
                        suggestions, "");
                Generation generation = tracked(userId, "RECRUITER_JD_ANALYZE",
                        () -> engine.coach(task, fullText, fallback));
                if (generation.coaching().suggestions() != null && !generation.coaching().suggestions().isEmpty())
                    finalSuggestions = generation.coaching().suggestions();
                summary = generation.coaching().feedback();
            } catch (RuntimeException ignored) {
                aiGenerated = false;
                summary = "AI Gemini tạm thời không khả dụng; kết quả hiện tại chỉ dựa trên quy tắc nội bộ.";
            }
        }
        if (!aiGenerated)
            summary = "Phân tích rule-based: " + summary + ". Không tự kết luận về năng lực ứng viên.";

        return new RecruiterJobAnalysis(finalSuggestions, riskWarnings, extracted,
                summary, engine.key(), aiGenerated);
    }

    @Transactional
    public RecruiterInterviewQuestions recruiterInterviewQuestions(Long userId, RecruiterInterviewInput input) {
        lock(userId);
        limit(userId);
        int count = input.questionCount() == null ? 6 : Math.max(3, Math.min(10, input.questionCount()));
        List<Skill> dictionary = external.skills();
        Map<Long, String> skillNames = new HashMap<>();
        dictionary.forEach(skill -> skillNames.put(skill.id(), skill.name()));
        List<RecruiterInterviewQuestion> questions = new ArrayList<>();
        for (Long skillId : input.skillIds() == null ? List.<Long>of() : input.skillIds()) {
            if (questions.size() >= count) break;
            String name = skillNames.getOrDefault(skillId, "kỹ năng chuyên môn");
            questions.add(new RecruiterInterviewQuestion(
                    "Hãy mô tả một tình huống thực tế bạn đã sử dụng " + name
                            + " và cho biết vai trò, khó khăn, cách giải quyết và kết quả.",
                    "KỸ_NĂNG",
                    List.of(name)));
        }
        if (questions.size() < count) {
            questions.add(new RecruiterInterviewQuestion(
                    "Hãy giải thích nhiệm vụ chính và thước đo thành công mong đợi đối với vị trí "
                            + input.title() + " trong 30 ngày đầu.",
                    "HIỂU_VAI_TRÒ", List.of(input.title())));
        }
        while (questions.size() < count) {
            int index = questions.size();
            questions.add(new RecruiterInterviewQuestion(
                    "Hãy nêu một ví dụ cụ thể về cách bạn xử lý tình huống "
                            + (index % 2 == 0 ? "có nhiều ưu tiên cạnh tranh" : "đối chiếu yêu cầu với hạn chế nguồn lực")
                            + " tại nơi làm việc hoặc trong dự án.",
                    "HÀNH_VI", List.of("Ví dụ thực tế")));
        }
        return new RecruiterInterviewQuestions(questions, "RULES-v1");
    }

    private boolean containsKeyword(String text, String keyword) {
        if (keyword == null || keyword.isBlank()) return false;
        String normalizedKeyword = keyword.trim().toLowerCase(Locale.ROOT);
        return normalizedKeyword.length() >= 2
                && (" " + text.replaceAll("[^\\p{L}\\p{N}+.#]+", " ") + " ")
                .contains(" " + normalizedKeyword + " ");
    }

    private String firstNonBlank(String a, String b) {
        return a != null && !a.isBlank() ? a : (b == null ? "" : b);
    }
    private Generation tracked(Long userId,String feature,Supplier<Generation> call) {
        try { Generation result=call.get(); audit.record(userId,feature,result.engine(),result,true); return result; }
        catch(RuntimeException e) { audit.record(userId,feature,engine.key(),null,false); throw e; }
    }
    private Extraction extract(CvData cv,List<Skill> dictionary) {
        return extractor.extract(cv,"UPLOAD".equals(cv.sourceType())?external.pdfForAi(cv.id()):null,dictionary);
    }
    private String fingerprint(Object value) {
        try { return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(write(value).getBytes(StandardCharsets.UTF_8))); }
        catch(NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
    }
    private AiRequest previous(Long userId,String key,String operation,String fingerprint) {
        AiRequest found=requests.findByUserIdAndRequestKey(userId,key).orElse(null);
        if(found!=null && (!found.getOperation().equals(operation) || !found.getFingerprint().equals(fingerprint)))
            throw new ResponseStatusException(HttpStatus.CONFLICT,"Idempotency-Key đã dùng cho nội dung hoặc phiên bản khác");
        return found;
    }
    private void remember(Long userId,String key,String operation,String fingerprint,Long id) {
        AiRequest request=new AiRequest(); request.setUserId(userId); request.setRequestKey(key); request.setOperation(operation);
        request.setFingerprint(fingerprint); request.setResourceId(id); requests.save(request);
    }
    @Transactional
    public AnalysisView analyze(Long userId,Long cvId,String key) {
        lock(userId); CvData cv=external.cvForAi(userId,cvId);
        String digest=fingerprint(List.of(cvId,cv.version(),engine.key()));
        AiRequest old=previous(userId,key,"ANALYZE",digest);
        if(old!=null) return analysisView(analyses.findByIdAndUserId(old.getResourceId(),userId).orElseThrow(() -> notFound("Phân tích")));
        String analysisEngine=engine.key()+":cv-v2";
        CvAnalysis cached=analyses.findByUserIdAndCvIdAndCvVersionAndEngine(userId,cvId,cv.version(),analysisEngine).orElse(null);
        if(cached==null) {
            limit(userId);
            final Extraction[] found=new Extraction[1];
            Generation generated=tracked(userId,"CV_PARSE",() -> {
                found[0]=extract(cv,external.skills());
                List<String> tips=new ArrayList<>();
                if(found[0].skills().isEmpty()) tips.add("Bổ sung kỹ năng chuẩn và dẫn chứng dự án sử dụng kỹ năng đó.");
                if(!found[0].sections().contains("projects")) tips.add("Thêm dự án thật: vai trò, công nghệ, kết quả có thể kiểm chứng.");
                if(found[0].email()==null) tips.add("Kiểm tra thông tin liên hệ trong CV trước khi ứng tuyển.");
                if(found[0].needsReview()) tips.add("Thông tin trích xuất PDF cần được bạn kiểm tra lại; chưa có OCR cho PDF ảnh.");
                if(tips.isEmpty()) tips.add("Định lượng kết quả và điều chỉnh mô tả chuyên môn theo JD mục tiêu.");
                Coaching fallback=new Coaching("Đã đọc các mục và đối chiếu từ điển kỹ năng; đây là gợi ý theo quy tắc, không xác nhận thành tích.",tips,"");
                // No contact fields or full PDF text are sent to the language model.
                String context="Kỹ năng: "+found[0].skills().stream().map(Skill::name).toList()+"; các mục: "+found[0].sections()+"; tháng kinh nghiệm khai báo: "+cv.totalExperienceMonths()+"; số dự án: "+cv.projectCount();
                return engine.coach("Góp ý cải thiện cách trình bày CV dựa trên dữ liệu chuyên môn sau.",context,fallback);
            });
            cached=new CvAnalysis(); cached.setUserId(userId); cached.setCvId(cvId); cached.setCvVersion(cv.version()); cached.setEngine(analysisEngine);
            cached.setResultJson(write(new AnalysisView(null,cvId,cv.version(),generated.engine(),found[0],generated.coaching(),null)));
            analyses.saveAndFlush(cached);
        }
        remember(userId,key,"ANALYZE",digest,cached.getId()); return analysisView(cached);
    }
    public AnalysisView analysis(Long userId,Long id) {
        external.requireConsent(userId);
        return analysisView(analyses.findByIdAndUserId(id,userId).orElseThrow(() -> notFound("Phân tích")));
    }
    public PageView<AnalysisView> analysisHistory(Long userId,int page,int size) {
        external.requireConsent(userId); var result=analyses.findByUserIdOrderByCreatedAtDesc(userId,page(page,size));
        return new PageView<>(result.getContent().stream().map(this::analysisView).toList(),result.getNumber(),result.getSize(),result.getTotalElements(),result.getTotalPages());
    }
    private AnalysisView analysisView(CvAnalysis row) {
        AnalysisView saved=read(row.getResultJson(),AnalysisView.class);
        return new AnalysisView(row.getId(),row.getCvId(),row.getCvVersion(),row.getEngine(),saved.extraction(),saved.coaching(),row.getCreatedAt());
    }
    private JobData job(List<JobData> jobs,Long id) { return jobs.stream().filter(j -> j.jobId().equals(id)).findFirst().orElseThrow(() -> notFound("Tin tuyển dụng đang công khai")); }
    private JobMatch cache(Long userId,CvData cv,JobData job) {
        return matches.findByUserIdAndCvIdAndCvVersionAndJobIdAndJobVersionAndAlgorithm(userId,cv.id(),cv.version(),job.jobId(),job.version(),MatchingEngine.VERSION).orElse(null);
    }
    private JobMatch persistMatch(Long userId,CvData cv,JobData job,Extraction data) {
        JobMatch row=new JobMatch(); row.setUserId(userId); row.setCvId(cv.id()); row.setCvVersion(cv.version()); row.setJobId(job.jobId());
        row.setJobVersion(job.version()); row.setAlgorithm(MatchingEngine.VERSION); row.setResultJson(write(matching.compare(cv,data,job)));
        return matches.save(row);
    }
    private int matchingLimit(Long userId) {
        Integer max=external.quota(userId).maxMatchResults();
        if(max==null || max<=0)
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Gói hiện tại không có quyền xem Matching");
        return Math.min(50,max);
    }
    private Map<Long,JobMatch> cachedMatches(Long userId,CvData cv,Map<Long,JobData> jobs) {
        Map<Long,JobMatch> current=new HashMap<>();
        List<Long> ids=new ArrayList<>(jobs.keySet());
        for(int start=0;start<ids.size();start+=500) {
            List<Long> batch=ids.subList(start,Math.min(start+500,ids.size()));
            for(JobMatch row:matches.findByUserIdAndCvIdAndCvVersionAndAlgorithmAndJobIdIn(
                    userId,cv.id(),cv.version(),MatchingEngine.VERSION,batch)) {
                if(row.getJobVersion()==jobs.get(row.getJobId()).version())
                    current.put(row.getJobId(),row);
            }
        }
        return current;
    }
    @Transactional
    public MatchView match(Long userId,Long cvId,Long jobId) {
        matchingLimit(userId);
        lock(userId); CvData cv=external.cvForAi(userId,cvId); JobData job=job(external.jobs(),jobId);
        JobMatch row=cache(userId,cv,job);
        if(row==null) {
            limit(userId); row=persistMatch(userId,cv,job,extract(cv,external.skills()));
            audit.record(userId,"MATCH_EXPLAIN",MatchingEngine.VERSION,null,true);
        }
        return matchView(row);
    }
    @Transactional
    public MatchingV2ResponseAdapter.MatchV2Response matchV2(Long userId,Long cvId,Long jobId) {
        if(!matchingV2Enabled) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Chế độ đối chiếu nâng cao (Matching V2) hiện chưa được bật.");
        }
        matchingLimit(userId);
        lock(userId);
        CvData cv=external.cvForAi(userId,cvId);
        JobData job=job(external.jobs(),jobId);
        JobMatch cached=matches.findByUserIdAndCvIdAndCvVersionAndJobIdAndJobVersionAndAlgorithm(
                userId,cv.id(),cv.version(),job.jobId(),job.version(),MatchingEngineV2.VERSION).orElse(null);
        if(cached!=null) {
            return read(cached.getResultJson(),MatchingV2ResponseAdapter.MatchV2Response.class);
        }
        limit(userId);
        List<Skill> taxonomy=external.skills();
        Extraction extraction=extract(cv,taxonomy);
        MatchingEngineV2.DetailedResult detailed=matchingV2.evaluateDetailed(cv,extraction,job,taxonomy);
        MatchingV2ResponseAdapter.MatchV2Response response=matchingV2Adapter.adapt(
                cv.id(),cv.version(),job.jobId(),job.version(),job.title(),detailed);
        JobMatch row=new JobMatch();
        row.setUserId(userId); row.setCvId(cv.id()); row.setCvVersion(cv.version());
        row.setJobId(job.jobId()); row.setJobVersion(job.version());
        row.setAlgorithm(MatchingEngineV2.VERSION);
        row.setResultJson(write(response));
        matches.save(row);
        audit.record(userId,"MATCH_EXPLAIN_V2",MatchingEngineV2.VERSION,null,true);
        return response;
    }
    @Transactional
    public List<MatchView> recommend(Long userId,Long cvId) {
        int max=matchingLimit(userId);
        lock(userId);
        CvData cv=external.cvForAi(userId,cvId);
        Map<Long,JobData> jobs=new LinkedHashMap<>();
        for(JobData job:external.jobs()) {
            jobs.merge(job.jobId(),job,(a,b) -> a.version()>=b.version()?a:b);
        }
        Map<Long,JobMatch> current=cachedMatches(userId,cv,jobs);
        List<MatchView> result=new ArrayList<>();
        Extraction data=null;
        boolean computed=false;
        for(JobData job:jobs.values()) {
            JobMatch cached=current.get(job.jobId());
            if(cached==null) {
                if(data==null) { limit(userId); data=extract(cv,external.skills()); }
                cached=persistMatch(userId,cv,job,data); computed=true;
            }
            result.add(matchView(cached));
        }
        if(computed) audit.record(userId,"MATCH_EXPLAIN",MatchingEngine.VERSION,null,true);
        return result.stream().sorted(Comparator.comparing(MatchView::overallScore,Comparator.nullsLast(Comparator.reverseOrder())).thenComparing(MatchView::jobId)).limit(max).toList();
    }
    private record CurrentMatch(MatchView view, CvData cv, JobData job) {}

    private CurrentMatch currentMatch(Long userId,Long id) {
        matchingLimit(userId);
        JobMatch row=matches.findByIdAndUserId(id,userId).orElseThrow(() -> notFound("Kết quả Matching"));
        CvData cv=external.cvForAi(userId,row.getCvId()); JobData job=job(external.jobs(),row.getJobId());
        if(!MatchingEngine.VERSION.equals(row.getAlgorithm()))
            throw new ResponseStatusException(HttpStatus.CONFLICT,"Thuật toán đã thay đổi, hãy tính lại Matching");
        if(cv.version()!=row.getCvVersion() || job.version()!=row.getJobVersion()) throw new ResponseStatusException(HttpStatus.CONFLICT,"CV hoặc JD đã đổi phiên bản; hãy tính lại Matching");
        return new CurrentMatch(matchView(row),cv,job);
    }
    public MatchView matchDetail(Long userId,Long id) {
        return currentMatch(userId,id).view();
    }
    public SmartMatch smartMatch(Long userId, Long id) {
        CurrentMatch current=currentMatch(userId,id);
        return SmartScoring.evaluate(current.view(),current.cv(),current.job(),external.preferences(userId));
    }
    public SkillGapView skillGap(Long userId, Long id) {
        CurrentMatch current = currentMatch(userId,id);
        MatchView view = current.view();
        List<Skill> dictionary = view.matchedSkills().isEmpty() && view.missingSkills().isEmpty()
                ? List.of() : external.skills();
        return matching.skillGap(view,current.cv(),current.job(),dictionary);
    }
    @Transactional
    public void matchFeedback(Long userId,Long id,MatchFeedback feedback) {
        lock(userId); external.requireConsent(userId);
        JobMatch row=matches.findByIdAndUserId(id,userId).orElseThrow(() -> notFound("Kết quả Matching")); row.setHelpful(feedback.helpful()); row.setFeedbackNote(feedback.note());
    }
    private MatchView matchView(JobMatch row) {
        MatchView v=read(row.getResultJson(),MatchView.class);
        return new MatchView(row.getId(),row.getCvId(),row.getCvVersion(),row.getJobId(),row.getJobVersion(),v.jobTitle(),v.overallScore(),v.skillScore(),v.experienceScore(),v.matchedSkills(),v.missingSkills(),v.explanation(),row.getAlgorithm(),row.getCreatedAt());
    }
    public String liveInterviewCv(Long userId, Long cvId) {
        external.requireConsent(userId);
        CvData cv = external.cvForAi(userId, cvId);
        String content;
        if ("UPLOAD".equals(cv.sourceType())) {
            content = extractor.text(cv, external.pdfForAi(cv.id()));
        } else {
            var source = cv.structuredContent();
            var professional = json.createObjectNode();
            if (source != null) {
                for (String field : List.of("experience", "projects", "education", "certificates", "technicalSkills")) {
                    if (source.has(field)) professional.set(field, source.get(field));
                }
                professional.put("summary", source.path("personal").path("summary").asText(""));
            }
            content = professional.toString();
        }
        String skills = cv.skills() == null ? "" : cv.skills().stream().map(CvSkill::skillName)
            .filter(Objects::nonNull).collect(java.util.stream.Collectors.joining(", "));
        String context = "Kỹ năng: " + skills + "\n" + content;
        context = context.replaceAll("[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}", "[email]")
            .replaceAll("(?<!\\d)(?:\\+84|0)[ .-]?(?:\\d[ .-]?){8,10}(?!\\d)", "[số điện thoại]");
        return context.substring(0, Math.min(context.length(), 10000));
    }
    @Transactional
    public SessionView start(Long userId,StartInterview input,String key) {
        lock(userId); CvData cv=external.cvForAi(userId,input.cvId());
        String digest=fingerprint(List.of(input,cv.version(),engine.key()));
        AiRequest old=previous(userId,key,"INTERVIEW",digest);
        if(old!=null) return view(ownedSession(userId,old.getResourceId()));
        JobData job=job(external.jobs(),input.jobId()); Quota quota=external.quota(userId);
        if(interviewAllowance(userId, quota, LocalDate.now(ZoneOffset.UTC)).remaining()==0)
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Đã hết lượt phỏng vấn trong tháng UTC của gói hiện tại");
        if(sessions.countByUserIdAndStatusAndDeletedFalse(userId,SessionStatus.IN_PROGRESS)>=3) throw new ResponseStatusException(HttpStatus.CONFLICT,"Hãy hoàn tất hoặc hủy phiên đang mở (tối đa 3 phiên)");
        List<Question> bank=interview.questions(job,external.skills(),input.interviewType(),input.difficulty(),input.questionCount()==null?6:input.questionCount());
        Generation opening=generate(userId,"MOCK_INTERVIEW","Gợi ý ngắn cách chuẩn bị luyện phỏng vấn theo vị trí.","Vị trí: "+job.title()+"; cấp độ: "+input.difficulty(),
            new Coaching("Hãy trả lời dựa trên trải nghiệm thật, giải thích cách làm và kết quả.",List.of("Chuẩn bị ví dụ dự án và kết quả có thể kiểm chứng."),""));
        InterviewSession row=new InterviewSession(); row.setUserId(userId); row.setCvId(cv.id()); row.setCvVersion(cv.version());
        row.setJobId(job.jobId()); row.setJobVersion(job.version()); row.setTargetRole(job.title()); row.setEngine(engine.key()); row.setInterviewType(input.interviewType()); row.setDifficulty(input.difficulty());
        row.setSummaryFeedback(opening.coaching().feedback()); row.setQuestionBankJson(write(bank)); sessions.saveAndFlush(row); addQuestion(row.getId(),bank.get(0));
        remember(userId,key,"INTERVIEW",digest,row.getId()); return view(row);
    }
    private InterviewSession ownedSession(Long userId,Long id) { return sessions.findByIdAndUserIdAndDeletedFalse(id,userId).orElseThrow(() -> notFound("Phiên phỏng vấn")); }
    private List<Question> bank(InterviewSession session) { return Arrays.asList(read(session.getQuestionBankJson(),Question[].class)); }
    private void addQuestion(Long sessionId,Question q) {
        InterviewMessage message=new InterviewMessage(); message.setSessionId(sessionId); message.setTurnOrder(q.turn()); message.setCategory(q.category()); message.setQuestion(q.text()); messages.saveAndFlush(message);
    }
    @Transactional
    public SessionView answer(Long userId,Long id,Answer input) {
        return answer(userId,id,input,null);
    }
    @Transactional
    public SessionView answer(Long userId,Long id,Answer input,Consumer<String> feedback) {
        lock(userId); external.requireConsent(userId); InterviewSession session=ownedSession(userId,id);
        InterviewMessage message=messages.findBySessionIdAndTurnOrder(id,input.turnOrder()).orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT,"Chưa đến lượt câu hỏi này"));
        if(message.getAnswer()!=null) {
            if(!message.getAnswer().equals(input.answer().strip())) throw new ResponseStatusException(HttpStatus.CONFLICT,"Câu hỏi đã được trả lời; không thể ghi đè");
            return view(session);
        }
        if(session.getStatus()!=SessionStatus.IN_PROGRESS) throw new ResponseStatusException(HttpStatus.CONFLICT,"Phiên phỏng vấn đã đóng");
        if(!session.getEngine().equals(engine.key())) throw new ResponseStatusException(HttpStatus.CONFLICT,"Cấu hình mô hình đã thay đổi; hãy tạo phiên mới");
        List<Question> questions = bank(session);
        Question planned = questions.get(input.turnOrder()-1);
        Question asked = new Question(planned.turn(), message.getCategory(), message.getQuestion(),
            planned.text().equals(message.getQuestion()) ? planned.keywords() : List.of(), planned.guidance());
        String answer = input.answer().strip();
        String task = "Góp ý câu trả lời luyện tập. Không suy đoán năng lực hay thành tích chưa có căn cứ.";
        String context = "Câu vừa hỏi: " + asked.text() + "\nCâu trả lời: " + answer;
        Coaching fallback = interview.fallback(asked,answer);
        Question next = input.turnOrder()<questions.size() ? questions.get(input.turnOrder()) : null;
        Generation generated;
        String nextText = null;
        if (next == null) {
            List<InterviewMessage> previous = messages.findBySessionIdOrderByTurnOrder(id).stream()
                .filter(turn -> turn.getAnswer()!=null).toList();
            List<String> answers = new ArrayList<>(previous.stream().map(InterviewMessage::getAnswer).toList());
            answers.add(answer);
            StringBuilder closingContext = new StringBuilder("Vị trí: ").append(session.getTargetRole())
                .append("\nCâu cuối: ").append(excerpt(asked.text(),360))
                .append("\nCâu trả lời cuối: ").append(excerpt(answer,1200));
            for (InterviewMessage turn : previous) {
                closingContext.append("\nCâu ").append(turn.getTurnOrder()).append(": ").append(excerpt(turn.getQuestion(),180))
                    .append("\nTrả lời: ").append(excerpt(turn.getAnswer(),450));
            }
            String summary = interview.closingSummary(answers);
            limit(userId);
            generated = tracked(userId,"INTERVIEW_FEEDBACK",() -> engine.interviewClosing(closingContext.toString(),fallback,summary,feedback));
        } else {
            List<String> previousQuestions = messages.findBySessionIdOrderByTurnOrder(id).stream()
                .map(InterviewMessage::getQuestion).toList();
            String turnContext = "Vị trí: " + session.getTargetRole() + "\nCấp độ: " + session.getDifficulty()
                + "\nHướng đào sâu: " + next.category() + ". " + next.guidance()
                + "\n" + context + "\nCác câu đã hỏi:\n" + String.join("\n",previousQuestions);
            String fallbackQuestion = interview.followUp(answer,previousQuestions,next.text());
            limit(userId);
            generated = tracked(userId,"INTERVIEW_FEEDBACK",() -> engine.interviewTurn(task,turnContext,fallback,fallbackQuestion,feedback));
            nextText = previousQuestions.contains(generated.followUpQuestion()) ? fallbackQuestion : generated.followUpQuestion();
        }
        message.setAnswer(answer); message.setScore(interview.practiceScore(asked,answer)); message.setFeedbackJson(write(generated.coaching())); messages.flush();
        if (next != null) addQuestion(id,new Question(next.turn(),next.category(),nextText,next.keywords(),next.guidance()));
        else complete(session,generated.closingSummary());
        return view(session);
    }
    @Transactional
    public SessionView finish(Long userId,Long id,boolean abandon) {
        lock(userId); external.requireConsent(userId); InterviewSession session=ownedSession(userId,id);
        if(session.getStatus()==SessionStatus.IN_PROGRESS) {
            if(abandon) { session.setStatus(SessionStatus.ABANDONED); session.setCompletedAt(Instant.now()); }
            else complete(session,null);
        }
        return view(session);
    }
    private static String excerpt(String text,int limit) {
        return text.length() <= limit ? text : text.substring(0,limit) + "…";
    }
    private void complete(InterviewSession session,String summary) {
        List<InterviewMessage> answered=messages.findBySessionIdOrderByTurnOrder(session.getId()).stream().filter(m -> m.getAnswer()!=null).toList();
        if(answered.isEmpty()) throw new ResponseStatusException(HttpStatus.CONFLICT,"Cần trả lời ít nhất một câu để hoàn tất");
        session.setStatus(SessionStatus.COMPLETED); session.setCompletedAt(Instant.now());
        session.setOverallScore(MatchingEngine.round(answered.stream().mapToDouble(InterviewMessage::getScore).average().orElse(0)));
        session.setSummaryFeedback(summary != null ? summary :
            "Đã trả lời "+answered.size()+"/"+bank(session).size()+" câu. Điểm luyện tập dựa trên cấu trúc, ví dụ và từ khóa; không xác nhận câu trả lời đúng chuyên môn hoặc khả năng trúng tuyển.");
    }
    public SessionView session(Long userId,Long id) { external.requireConsent(userId); return view(ownedSession(userId,id)); }
    public PageView<SessionView> history(Long userId,int page,int size) {
        external.requireConsent(userId); var result=sessions.findByUserIdAndDeletedFalseOrderByStartedAtDesc(userId,page(page,size));
        return new PageView<>(result.getContent().stream().map(this::view).toList(),result.getNumber(),result.getSize(),result.getTotalElements(),result.getTotalPages());
    }
    private SessionView view(InterviewSession row) {
        List<MessageView> turns=messages.findBySessionIdOrderByTurnOrder(row.getId()).stream().map(m -> new MessageView(m.getTurnOrder(),m.getCategory(),m.getQuestion(),m.getAnswer(),m.getScore(),m.getFeedbackJson()==null?null:read(m.getFeedbackJson(),Coaching.class))).toList();
        return new SessionView(row.getId(),row.getCvId(),row.getCvVersion(),row.getJobId(),row.getJobVersion(),row.getTargetRole(),row.getInterviewType(),row.getDifficulty(),row.getStatus(),row.getEngine(),bank(row).size(),(int)turns.stream().filter(m -> m.candidateAnswer()!=null).count(),row.getOverallScore(),row.getSummaryFeedback(),turns,row.getStartedAt(),row.getCompletedAt());
    }
    @Transactional
    public void purge(Long userId) {
        lock(userId); requests.deleteByUserId(userId); analyses.deleteByUserId(userId); matches.deleteByUserId(userId);
        for(InterviewSession row:sessions.findByUserId(userId)) {
            messages.deleteBySessionId(row.getId()); row.setDeleted(true); row.setQuestionBankJson("[]"); row.setOverallScore(null); row.setSummaryFeedback(null);
            if(row.getStatus()==SessionStatus.IN_PROGRESS) { row.setStatus(SessionStatus.ABANDONED); row.setCompletedAt(Instant.now()); }
        }
        // Minimal session timestamps/owner IDs remain for monthly quota accounting; no answers remain.
    }
    public PageView<UsageView> myUsage(Long userId,int page,int size) {
        var result=usage.findByUserIdOrderByCreatedAtDesc(userId,page(page,size));
        return new PageView<>(result.getContent().stream().map(this::usageView).toList(),result.getNumber(),result.getSize(),result.getTotalElements(),result.getTotalPages());
    }
    public PageView<UsageView> adminUsage(int days,int page,int size) {
        var result=usage.findByCreatedAtGreaterThanEqualOrderByCreatedAtDesc(since(days),page(page,size));
        return new PageView<>(result.getContent().stream().map(this::usageView).toList(),result.getNumber(),result.getSize(),result.getTotalElements(),result.getTotalPages());
    }
    public UsageTotals totals(int days) {
        Object[] values=usage.totals(since(days)).get(0);
        return new UsageTotals(((Number)values[0]).longValue(),((Number)values[1]).longValue(),((Number)values[2]).longValue(),new java.math.BigDecimal(values[3].toString()));
    }
    private Instant since(int days) { return Instant.now().minus(Duration.ofDays(Math.min(90,Math.max(1,days)))); }
    private PageRequest page(int page,int size) { return PageRequest.of(Math.max(0,page),Math.min(50,Math.max(1,size))); }
    private UsageView usageView(AiUsageLog l) { return new UsageView(l.getId(),l.getUserId(),l.getFeatureType(),l.getModelName(),l.getPromptTokens(),l.getCompletionTokens(),l.getEstimatedCostUsd(),l.getStatus(),l.getErrorCode(),l.getCreatedAt()); }
    private ResponseStatusException notFound(String resource) { return new ResponseStatusException(HttpStatus.NOT_FOUND,"Không tìm thấy "+resource); }
    private String write(Object value) { try { return json.writeValueAsString(value); } catch(java.io.IOException e) { throw new IllegalStateException(e); } }
    private <T> T read(String value,Class<T> type) { try { return json.readValue(value,type); } catch(java.io.IOException e) { throw new IllegalStateException("Invalid stored AI data",e); } }
}
