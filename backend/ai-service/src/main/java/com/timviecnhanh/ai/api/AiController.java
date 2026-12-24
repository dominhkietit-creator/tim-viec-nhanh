package com.timviecnhanh.ai.api;
import com.timviecnhanh.ai.api.Contracts.*;
import com.timviecnhanh.ai.service.AiService;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.MediaType;
import org.springframework.security.core.Authentication;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;
import org.springframework.web.server.ResponseStatusException;
import java.io.IOException;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.util.List;
import java.util.Map;

@RestController @RequestMapping("/api/ai") @RequiredArgsConstructor @Validated
public class AiController {
    private final AiService service;
    private final ObjectMapper json;
    private Long user(Authentication a) { return (Long)a.getPrincipal(); }
    @PostMapping("/chat")
    public ApiResponse<ChatReply> chat(Authentication authentication, @Valid @RequestBody ChatInput input) {
        return ApiResponse.ok(service.chat(user(authentication), input));
    }
    @PostMapping("/recruiter/jd/analyze")
    @org.springframework.security.access.prepost.PreAuthorize("hasRole('RECRUITER')")
    public ApiResponse<RecruiterJobAnalysis> recruiterJobAnalyze(
            Authentication authentication, @Valid @RequestBody RecruiterJobAnalysisInput input) {
        return ApiResponse.ok(service.recruiterJobAnalyze(user(authentication), input));
    }
    @PostMapping("/recruiter/interview/questions")
    @org.springframework.security.access.prepost.PreAuthorize("hasRole('RECRUITER')")
    public ApiResponse<RecruiterInterviewQuestions> recruiterInterviewQuestions(
            Authentication authentication, @Valid @RequestBody RecruiterInterviewInput input) {
        return ApiResponse.ok(service.recruiterInterviewQuestions(user(authentication), input));
    }
    @PostMapping("/cvs/{cvId}/analyze") public ApiResponse<AnalysisView> analyze(Authentication a,@PathVariable Long cvId,
            @RequestHeader("Idempotency-Key") @Pattern(regexp="[A-Za-z0-9._:-]{8,80}") String key) { return ApiResponse.ok(service.analyze(user(a),cvId,key)); }
    @GetMapping("/analyses/{id}") public ApiResponse<AnalysisView> analysis(Authentication a,@PathVariable Long id) { return ApiResponse.ok(service.analysis(user(a),id)); }
    @GetMapping("/analyses") public ApiResponse<PageView<AnalysisView>> analyses(Authentication a,@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="20") int size) { return ApiResponse.ok(service.analysisHistory(user(a),page,size)); }
    @GetMapping("/capabilities")
    public ResponseEntity<ApiResponse<Map<String, Object>>> capabilities(Authentication a) {
        return ResponseEntity.ok().header("Cache-Control", "no-store").body(ApiResponse.ok(Map.of(
                "matchingV2Enabled", service.isMatchingV2Enabled(),
                "matchingV2Version", com.timviecnhanh.ai.service.MatchingEngineV2.VERSION,
                "taxonomyVersion", com.timviecnhanh.ai.service.SkillNormalizer.TAXONOMY_VERSION
        )));
    }
    @PostMapping("/cvs/{cvId}/matches/{jobId}") public ApiResponse<MatchView> match(Authentication a,@PathVariable Long cvId,@PathVariable Long jobId) { return ApiResponse.ok(service.match(user(a),cvId,jobId)); }
    @PostMapping("/v2/cvs/{cvId}/matches/{jobId}")
    public ResponseEntity<ApiResponse<com.timviecnhanh.ai.service.MatchingV2ResponseAdapter.MatchV2Response>> matchV2(
            Authentication a, @PathVariable Long cvId, @PathVariable Long jobId) {
        return ResponseEntity.ok().header("Cache-Control", "no-store")
                .body(ApiResponse.ok(service.matchV2(user(a), cvId, jobId)));
    }
    @PostMapping("/cvs/{cvId}/recommendations") public ApiResponse<List<MatchView>> recommend(Authentication a,@PathVariable Long cvId) { return ApiResponse.ok(service.recommend(user(a),cvId)); }
    @GetMapping("/matches/{id}") public ApiResponse<MatchView> matchDetail(Authentication a,@PathVariable Long id) { return ApiResponse.ok(service.matchDetail(user(a),id)); }
    @GetMapping("/matches/{id}/smart-score")
    public ApiResponse<SmartMatch> smartScore(Authentication a, @PathVariable Long id) {
        return ApiResponse.ok(service.smartMatch(user(a),id));
    }
    @GetMapping("/matches/{id}/skill-gap")
    public ApiResponse<SkillGapView> skillGap(Authentication a, @PathVariable Long id) {
        return ApiResponse.ok(service.skillGap(user(a), id));
    }
    @PutMapping("/matches/{id}/feedback") public ApiResponse<Void> feedback(Authentication a,@PathVariable Long id,@Valid @RequestBody MatchFeedback input) { service.matchFeedback(user(a),id,input); return ApiResponse.ok(null); }
    @PostMapping("/interviews") @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<SessionView> start(Authentication a,@Valid @RequestBody StartInterview input,
            @RequestHeader("Idempotency-Key") @Pattern(regexp="[A-Za-z0-9._:-]{8,80}") String key) { return ApiResponse.ok(service.start(user(a),input,key)); }
    @GetMapping("/interviews") public ApiResponse<PageView<SessionView>> history(Authentication a,@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="20") int size) { return ApiResponse.ok(service.history(user(a),page,size)); }
    @GetMapping("/cvs/{cvId}/live-interview-context")
    public ResponseEntity<ApiResponse<String>> liveInterviewCv(Authentication a, @PathVariable Long cvId) {
        return ResponseEntity.ok().header("Cache-Control", "no-store")
            .body(ApiResponse.ok(service.liveInterviewCv(user(a), cvId)));
    }
    @GetMapping("/interviews/{id}") public ApiResponse<SessionView> session(Authentication a,@PathVariable Long id) { return ApiResponse.ok(service.session(user(a),id)); }
    @PostMapping("/interviews/{id}/answers") public ApiResponse<SessionView> answer(Authentication a,@PathVariable Long id,@Valid @RequestBody Answer input) { return ApiResponse.ok(service.answer(user(a),id,input)); }
    @PostMapping(value="/interviews/{id}/answers/stream",produces="application/x-ndjson")
    public ResponseEntity<StreamingResponseBody> streamAnswer(Authentication a,@PathVariable Long id,@Valid @RequestBody Answer input) {
        Long userId=user(a);
        StreamingResponseBody stream=output -> {
            try {
                SessionView result=service.answer(userId,id,input,text -> {
                    try { writeEvent(output,Map.of("type","feedback","text",text)); }
                    catch (IOException disconnected) { throw new UncheckedIOException(disconnected); }
                });
                writeEvent(output,Map.of("type","result","data",result));
            } catch (ResponseStatusException error) {
                writeEvent(output,Map.of("type","error","message",error.getReason()==null ? "Không xử lý được câu trả lời." : error.getReason()));
            } catch (UncheckedIOException disconnected) {
                throw disconnected.getCause();
            }
        };
        return ResponseEntity.ok().contentType(MediaType.parseMediaType("application/x-ndjson"))
            .header("Cache-Control","no-store, no-transform").header("X-Accel-Buffering","no").body(stream);
    }
    private void writeEvent(OutputStream output,Map<String,?> event) throws IOException {
        output.write(json.writeValueAsBytes(event));
        output.write('\n');
        output.flush();
    }
    @PostMapping("/interviews/{id}/finish") public ApiResponse<SessionView> finish(Authentication a,@PathVariable Long id) { return ApiResponse.ok(service.finish(user(a),id,false)); }
    @PostMapping("/interviews/{id}/abandon") public ApiResponse<SessionView> abandon(Authentication a,@PathVariable Long id) { return ApiResponse.ok(service.finish(user(a),id,true)); }
    @GetMapping("/usage/me") public ApiResponse<PageView<UsageView>> usage(Authentication a,@RequestParam(defaultValue="0") int page,@RequestParam(defaultValue="20") int size) { return ApiResponse.ok(service.myUsage(user(a),page,size)); }
    @GetMapping("/usage/allowance")
    public ResponseEntity<ApiResponse<MyAiAllowance>> allowance(Authentication a) {
        return ResponseEntity.ok().header("Cache-Control", "no-store")
            .body(ApiResponse.ok(service.myAllowance(user(a))));
    }
    @PostMapping("/interviews/live-token")
    public ResponseEntity<ApiResponse<LiveToken>> liveToken(Authentication a) {
        return ResponseEntity.ok().header("Cache-Control", "no-store")
            .body(ApiResponse.ok(service.startLiveInterview(user(a))));
    }
    @DeleteMapping("/history") @ResponseStatus(HttpStatus.NO_CONTENT) public void purge(Authentication a) { service.purge(user(a)); }
}
