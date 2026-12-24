package com.timviecnhanh.job.application.controller;

import com.timviecnhanh.job.application.dto.request.ApplyJobRequest;
import com.timviecnhanh.job.application.dto.response.ApplicationResponse;
import com.timviecnhanh.job.application.service.ApplicationService;
import com.timviecnhanh.job.application.service.CandidateApplicationHistoryService;
import com.timviecnhanh.job.application.dto.response.CandidateApplicationHistoryResponse;
import com.timviecnhanh.job.application.dto.response.CandidateInterviewResponse;
import com.timviecnhanh.job.application.dto.request.RespondCandidateInterviewRequest;
import com.timviecnhanh.job.application.dto.request.RespondCandidateOfferRequest;
import com.timviecnhanh.job.application.dto.response.CandidateOfferResponse;
import com.timviecnhanh.job.application.enums.ApplicationStatus;
import com.timviecnhanh.job.application.enums.InterviewStatus;
import com.timviecnhanh.job.application.enums.OfferStatus;
import com.timviecnhanh.job.application.service.RecruiterApplicationWorkflowService;
import com.timviecnhanh.job.application.service.RecruiterApplicationOfferService;
import com.timviecnhanh.job.application.service.CandidateRecruitmentSummaryService;
import com.timviecnhanh.job.application.dto.response.CandidateRecruitmentSummaryResponse;
import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.security.CurrentUser;
import com.timviecnhanh.job.common.security.SecurityUtils;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

/**
 * Bộ điều khiển dành cho Ứng viên nộp hồ sơ, xem lịch sử ứng tuyển và rút đơn (FR-06).
 */
@RestController
@PreAuthorize("hasRole('CANDIDATE')")
@RequiredArgsConstructor
public class CandidateApplicationController {

    private final ApplicationService applicationService;
    private final CandidateApplicationHistoryService historyService;
    private final RecruiterApplicationWorkflowService workflowService;
    private final RecruiterApplicationOfferService offerService;
    private final CandidateRecruitmentSummaryService recruitmentSummaryService;

    @PostMapping("/api/jobs/{id}/apply")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ApplicationResponse> applyToJob(
            @PathVariable Long id,
            @Valid @RequestBody ApplyJobRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Nộp hồ sơ ứng tuyển thành công",
                applicationService.applyToJob(id, user.userId(), request));
    }

    @GetMapping("/api/candidates/me/applications")
    public ApiResponse<PageResponse<ApplicationResponse>> listMyApplications(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) ApplicationStatus status,
            @RequestParam(defaultValue = "newest") String sort) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(applicationService.listMyApplications(
                user.userId(), page, size, keyword, status, sort));
    }

    @GetMapping("/api/candidates/me/applications/{id}/history")
    public ApiResponse<PageResponse<CandidateApplicationHistoryResponse>> applicationHistory(
            @PathVariable Long id,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(historyService.list(id, user.userId(), page, size));
    }

    @GetMapping("/api/candidates/me/recruitment-summary")
    public ApiResponse<CandidateRecruitmentSummaryResponse> recruitmentSummary() {
        CurrentUser user=SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(recruitmentSummaryService.summary(user.userId()));
    }

    @GetMapping("/api/candidates/me/interviews")
    public ApiResponse<PageResponse<CandidateInterviewResponse>> interviews(
            @RequestParam(required=false) InterviewStatus status,
            @RequestParam(required=false) Long applicationId,
            @RequestParam(required=false) java.time.Instant from,
            @RequestParam(required=false) java.time.Instant to,
            @RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="20") int size) {
        CurrentUser user=SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(workflowService.candidateInterviews(
                user.userId(),applicationId,status,from,to,page,size));
    }

    @GetMapping("/api/candidates/me/interviews/{id}")
    public ApiResponse<CandidateInterviewResponse> interview(@PathVariable Long id) {
        CurrentUser user=SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(workflowService.candidateInterview(id,user.userId()));
    }

    @PatchMapping("/api/candidates/me/interviews/{id}/confirm")
    public ApiResponse<CandidateInterviewResponse> confirmInterview(
            @PathVariable Long id,@RequestBody(required=false) RespondCandidateInterviewRequest request) {
        CurrentUser user=SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(workflowService.respondCandidateInterview(
                id,user.userId(),
                com.timviecnhanh.job.application.enums.CandidateInterviewResponse.CONFIRMED,
                request==null?new RespondCandidateInterviewRequest(null):request));
    }

    @PatchMapping("/api/candidates/me/interviews/{id}/decline")
    public ApiResponse<CandidateInterviewResponse> declineInterview(
            @PathVariable Long id,@RequestBody(required=false) RespondCandidateInterviewRequest request) {
        CurrentUser user=SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(workflowService.respondCandidateInterview(
                id,user.userId(),
                com.timviecnhanh.job.application.enums.CandidateInterviewResponse.DECLINED,
                request==null?new RespondCandidateInterviewRequest(null):request));
    }

    @GetMapping("/api/candidates/me/offers")
    public ApiResponse<PageResponse<CandidateOfferResponse>> offers(
            @RequestParam(required=false) OfferStatus status,
            @RequestParam(required=false) Long applicationId,
            @RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="20") int size) {
        CurrentUser user=SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(offerService.listForCandidate(
                user.userId(),applicationId,status,page,size));
    }

    @GetMapping("/api/candidates/me/offers/{id}")
    public ApiResponse<CandidateOfferResponse> offer(@PathVariable Long id) {
        CurrentUser user=SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(offerService.detailForCandidate(id,user.userId()));
    }

    @PatchMapping("/api/candidates/me/offers/{id}/accept")
    public ApiResponse<CandidateOfferResponse> acceptOffer(
            @PathVariable Long id,@RequestBody(required=false) RespondCandidateOfferRequest request) {
        CurrentUser user=SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(offerService.respondForCandidate(
                id,user.userId(),OfferStatus.ACCEPTED,
                request==null?new RespondCandidateOfferRequest(null):request));
    }

    @PatchMapping("/api/candidates/me/offers/{id}/decline")
    public ApiResponse<CandidateOfferResponse> declineOffer(
            @PathVariable Long id,@RequestBody(required=false) RespondCandidateOfferRequest request) {
        CurrentUser user=SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(offerService.respondForCandidate(
                id,user.userId(),OfferStatus.DECLINED,
                request==null?new RespondCandidateOfferRequest(null):request));
    }

    @PatchMapping("/api/applications/{id}/withdraw")
    public ApiResponse<ApplicationResponse> withdrawApplication(@PathVariable Long id) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Rút đơn ứng tuyển thành công",
                applicationService.withdrawApplication(id, user.userId()));
    }
}
