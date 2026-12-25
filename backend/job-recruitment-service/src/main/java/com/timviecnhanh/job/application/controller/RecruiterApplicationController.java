package com.timviecnhanh.job.application.controller;

import com.timviecnhanh.job.application.dto.request.BulkUpdateApplicationsRequest;
import com.timviecnhanh.job.application.dto.request.ConfirmApplicationHireRequest;
import com.timviecnhanh.job.application.dto.request.CreateApplicationEvaluationRequest;
import com.timviecnhanh.job.application.dto.request.CreateApplicationNoteRequest;
import com.timviecnhanh.job.application.dto.request.CreateApplicationOfferRequest;
import com.timviecnhanh.job.application.dto.request.CreateInterviewFeedbackRequest;
import com.timviecnhanh.job.application.dto.request.InterviewStatusRequest;
import com.timviecnhanh.job.application.dto.request.RecordOfferResponseRequest;
import com.timviecnhanh.job.application.dto.request.RescheduleApplicationInterviewRequest;
import com.timviecnhanh.job.application.dto.request.ScheduleApplicationInterviewRequest;
import com.timviecnhanh.job.application.dto.request.UpdateApplicationAtsRequest;
import com.timviecnhanh.job.application.dto.request.UpdateRecruitmentStageRequest;
import com.timviecnhanh.job.application.dto.request.UpdateApplicationStatusRequest;
import com.timviecnhanh.job.application.dto.request.WithdrawApplicationOfferRequest;
import com.timviecnhanh.job.application.dto.response.ApplicationEvaluationResponse;
import com.timviecnhanh.job.application.dto.response.ApplicationHistoryResponse;
import com.timviecnhanh.job.application.dto.response.ApplicationInternalNoteResponse;
import com.timviecnhanh.job.application.dto.response.ApplicationInterviewFeedbackResponse;
import com.timviecnhanh.job.application.dto.response.ApplicationInterviewResponse;
import com.timviecnhanh.job.application.dto.response.ApplicationOfferResponse;
import com.timviecnhanh.job.application.dto.response.RecruiterOfferListItem;
import com.timviecnhanh.job.application.dto.response.RecruiterOfferSummaryResponse;
import com.timviecnhanh.job.application.dto.response.ApplicationDetailResponse;
import com.timviecnhanh.job.application.dto.response.ApplicationCvSnapshotResponse;
import com.timviecnhanh.job.application.dto.response.ApplicationResponse;
import com.timviecnhanh.job.application.dto.response.BulkUpdateApplicationsResponse;
import com.timviecnhanh.job.application.service.RecruiterApplicationOfferService;
import com.timviecnhanh.job.application.service.RecruiterApplicationWorkflowService;
import com.timviecnhanh.job.application.service.ApplicationService;
import com.timviecnhanh.job.application.enums.InterviewStatus;
import com.timviecnhanh.job.application.enums.ApplicationStatus;
import com.timviecnhanh.job.application.enums.OfferStatus;
import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.security.CurrentUser;
import com.timviecnhanh.job.common.security.SecurityUtils;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import java.util.List;
import java.time.Instant;

/**
 * Bộ điều khiển ATS dành cho Nhà tuyển dụng xem, đánh giá, ghi chú, tải CV và cập nhật trạng thái hồ sơ ứng tuyển (FR-06).
 */
@RestController
@PreAuthorize("hasRole('RECRUITER')")
@RequiredArgsConstructor
public class RecruiterApplicationController {

    @GetMapping("/api/recruiter/applications")
    public ApiResponse<PageResponse<ApplicationResponse>> listApplications(
            @RequestParam(required=false) Long jobId,
            @RequestParam(required=false) ApplicationStatus status,
            @RequestParam(required=false) String keyword,
            @RequestParam(defaultValue="0") int page,
            @RequestParam(defaultValue="20") int size) {
        CurrentUser user=SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(applicationService.listApplicationsForRecruiter(
                user.userId(),jobId,status,keyword,page,size));
    }

    private final ApplicationService applicationService;
    private final RecruiterApplicationWorkflowService workflowService;
    private final RecruiterApplicationOfferService offerService;

    @GetMapping("/api/recruiter/jobs/{id}/applications")
    public ApiResponse<PageResponse<ApplicationResponse>> listJobApplications(
            @PathVariable Long id,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(applicationService.listJobApplicationsForRecruiter(id, user.userId(), page, size));
    }

    @GetMapping("/api/recruiter/applications/{id}/detail")
    public ApiResponse<ApplicationDetailResponse> getApplicationDetail(@PathVariable Long id) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(applicationService.getApplicationDetailForRecruiter(id, user.userId()));
    }

    @GetMapping("/api/recruiter/applications/{id}/cv/download")
    public ResponseEntity<byte[]> downloadApplicationCv(@PathVariable Long id) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        byte[] pdf = applicationService.downloadApplicationCvForRecruiter(id, user.userId());
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename("cv-application-" + id + ".pdf").build().toString())
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(pdf);
    }

    @GetMapping("/api/recruiter/applications/{id}/cv/snapshot")
    public ApiResponse<ApplicationCvSnapshotResponse> getApplicationCvSnapshot(@PathVariable Long id) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(applicationService.getApplicationCvSnapshotForRecruiter(id, user.userId()));
    }

    @PatchMapping("/api/applications/{id}/status")
    public ApiResponse<ApplicationResponse> updateApplicationStatus(
            @PathVariable Long id,
            @Valid @RequestBody UpdateApplicationStatusRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Cập nhật trạng thái đơn ứng tuyển thành công",
                applicationService.updateApplicationStatusByRecruiter(id, user.userId(), request));
    }

    @PatchMapping("/api/applications/{id}/ats")
    public ApiResponse<ApplicationResponse> updateApplicationAts(
            @PathVariable Long id,
            @Valid @RequestBody UpdateApplicationAtsRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Cập nhật thông tin đánh giá hồ sơ thành công",
                applicationService.updateApplicationAtsByRecruiter(id, user.userId(), request));
    }

    @PatchMapping("/api/recruiter/applications/bulk-status")
    public ApiResponse<BulkUpdateApplicationsResponse> bulkUpdateApplications(
            @Valid @RequestBody BulkUpdateApplicationsRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã xử lý cập nhật hàng loạt hồ sơ",
                applicationService.bulkUpdateApplicationsByRecruiter(user.userId(), request));
    }

    @GetMapping("/api/recruiter/applications/{id}/history")
    public ApiResponse<PageResponse<ApplicationHistoryResponse>> applicationHistory(
            @PathVariable Long id,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(workflowService.history(id, user.userId(), page, size));
    }

    @PatchMapping("/api/recruiter/applications/{id}/stage")
    public ApiResponse<ApplicationResponse> updateRecruitmentStage(
            @PathVariable Long id,
            @Valid @RequestBody UpdateRecruitmentStageRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Cập nhật giai đoạn tuyển dụng thành công",
                workflowService.updateStage(id, user.userId(), request));
    }

    @GetMapping("/api/recruiter/applications/{id}/notes")
    public ApiResponse<PageResponse<ApplicationInternalNoteResponse>> applicationNotes(
            @PathVariable Long id,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(workflowService.notes(id, user.userId(), page, size));
    }

    @PostMapping("/api/recruiter/applications/{id}/notes")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ApplicationInternalNoteResponse> addApplicationNote(
            @PathVariable Long id,
            @Valid @RequestBody CreateApplicationNoteRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã thêm ghi chú nội bộ",
                workflowService.addNote(id, user.userId(), request));
    }

    @GetMapping("/api/recruiter/applications/{id}/evaluations")
    public ApiResponse<PageResponse<ApplicationEvaluationResponse>> applicationEvaluations(
            @PathVariable Long id,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(workflowService.evaluations(id, user.userId(), page, size));
    }

    @PostMapping("/api/recruiter/applications/{id}/evaluations")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ApplicationEvaluationResponse> createApplicationEvaluation(
            @PathVariable Long id,
            @Valid @RequestBody CreateApplicationEvaluationRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã lưu đánh giá hồ sơ",
                workflowService.evaluate(id, user.userId(), request));
    }

    @GetMapping("/api/recruiter/applications/{id}/interviews")
    public ApiResponse<PageResponse<ApplicationInterviewResponse>> applicationInterviews(
            @PathVariable Long id,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(workflowService.interviews(id, user.userId(), page, size));
    }

    @PostMapping("/api/recruiter/applications/{id}/interviews")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ApplicationInterviewResponse> scheduleInterview(
            @PathVariable Long id,
            @Valid @RequestBody ScheduleApplicationInterviewRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã lên lịch phỏng vấn",
                workflowService.scheduleInterview(id, user.userId(), request));
    }

    @GetMapping("/api/recruiter/interviews")
    public ApiResponse<PageResponse<ApplicationInterviewResponse>> interviewCalendar(
            @RequestParam(required = false) Instant from,
            @RequestParam(required = false) Instant to,
            @RequestParam(required = false) Long jobId,
            @RequestParam(required = false) InterviewStatus status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(workflowService.calendar(
                user.userId(), from, to, jobId, status, page, size));
    }

    @PatchMapping("/api/recruiter/interviews/{interviewId}/reschedule")
    public ApiResponse<ApplicationInterviewResponse> rescheduleInterview(
            @PathVariable Long interviewId,
            @Valid @RequestBody RescheduleApplicationInterviewRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã đổi lịch phỏng vấn",
                workflowService.rescheduleInterview(interviewId, user.userId(), request));
    }

    @PatchMapping("/api/recruiter/interviews/{interviewId}/complete")
    public ApiResponse<ApplicationInterviewResponse> completeInterview(
            @PathVariable Long interviewId,
            @Valid @RequestBody InterviewStatusRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã ghi nhận buổi phỏng vấn hoàn tất",
                workflowService.updateInterviewStatus(
                        interviewId, user.userId(), com.timviecnhanh.job.application.enums.InterviewStatus.COMPLETED,
                        request.reason()));
    }

    @PatchMapping("/api/recruiter/interviews/{interviewId}/cancel")
    public ApiResponse<ApplicationInterviewResponse> cancelInterview(
            @PathVariable Long interviewId,
            @Valid @RequestBody InterviewStatusRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã hủy lịch phỏng vấn",
                workflowService.updateInterviewStatus(
                        interviewId, user.userId(), com.timviecnhanh.job.application.enums.InterviewStatus.CANCELLED,
                        request.reason()));
    }

    @GetMapping("/api/recruiter/interviews/{interviewId}/feedback")
    public ApiResponse<List<ApplicationInterviewFeedbackResponse>> interviewFeedback(
            @PathVariable Long interviewId) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(workflowService.interviewFeedback(interviewId, user.userId()));
    }

    @PostMapping("/api/recruiter/interviews/{interviewId}/feedback")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ApplicationInterviewFeedbackResponse> addInterviewFeedback(
            @PathVariable Long interviewId,
            @Valid @RequestBody CreateInterviewFeedbackRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã lưu đánh giá phỏng vấn",
                workflowService.addInterviewFeedback(interviewId, user.userId(), request));
    }

    @GetMapping("/api/recruiter/applications/{id}/offers")
    public ApiResponse<PageResponse<ApplicationOfferResponse>> applicationOffers(
            @PathVariable Long id,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(offerService.list(id, user.userId(), page, size));
    }

    @GetMapping("/api/recruiter/offers")
    public ApiResponse<PageResponse<RecruiterOfferListItem>> recruiterOffers(
            @RequestParam(required = false) OfferStatus status,
            @RequestParam(required = false) Long jobId,
            @RequestParam(required = false) Instant from,
            @RequestParam(required = false) Instant to,
            @RequestParam(required = false) String keyword,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "DESC") String direction,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(offerService.listForRecruiter(
                user.userId(), status, jobId, from, to, keyword, sortBy, direction, page, size));
    }

    @GetMapping("/api/recruiter/offers/summary")
    public ApiResponse<RecruiterOfferSummaryResponse> recruiterOfferSummary(
            @RequestParam(required = false) Long jobId,
            @RequestParam(required = false) Instant from,
            @RequestParam(required = false) Instant to) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok(offerService.summaryForRecruiter(user.userId(), jobId, from, to));
    }

    @PostMapping("/api/recruiter/applications/{id}/offers")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ApplicationOfferResponse> createApplicationOffer(
            @PathVariable Long id,
            @Valid @RequestBody CreateApplicationOfferRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã tạo Offer nháp",
                offerService.create(id, user.userId(), request));
    }

    @PutMapping("/api/recruiter/applications/{id}/offers/{offerId}")
    public ApiResponse<ApplicationOfferResponse> updateApplicationOffer(
            @PathVariable Long id,
            @PathVariable Long offerId,
            @Valid @RequestBody CreateApplicationOfferRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã cập nhật Offer nháp",
                offerService.updateDraft(id, offerId, user.userId(), request));
    }

    @PostMapping("/api/recruiter/applications/{id}/offers/{offerId}/send")
    public ApiResponse<ApplicationOfferResponse> sendApplicationOffer(
            @PathVariable Long id, @PathVariable Long offerId) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Offer đã được gửi qua Mailpit",
                offerService.send(id, offerId, user.userId()));
    }

    @PatchMapping("/api/recruiter/applications/{id}/offers/{offerId}/withdraw")
    public ApiResponse<ApplicationOfferResponse> withdrawApplicationOffer(
            @PathVariable Long id,
            @PathVariable Long offerId,
            @Valid @RequestBody WithdrawApplicationOfferRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã thu hồi Offer đã gửi",
                offerService.withdraw(id, offerId, user.userId(), request));
    }

    @PostMapping("/api/recruiter/applications/{id}/offers/{offerId}/response")
    public ApiResponse<ApplicationOfferResponse> recordOfferResponse(
            @PathVariable Long id,
            @PathVariable Long offerId,
            @Valid @RequestBody RecordOfferResponseRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã ghi nhận phản hồi Offer do nhà tuyển dụng xác minh",
                offerService.recordResponse(id, offerId, user.userId(), request));
    }

    @PostMapping("/api/recruiter/applications/{id}/offers/{offerId}/confirm-hire")
    public ApiResponse<ApplicationOfferResponse> confirmHire(
            @PathVariable Long id,
            @PathVariable Long offerId,
            @Valid @RequestBody ConfirmApplicationHireRequest request) {
        CurrentUser user = SecurityUtils.requireCurrentUser();
        return ApiResponse.ok("Đã ghi nhận xác nhận tuyển dụng của nhà tuyển dụng",
                offerService.confirmHire(id, offerId, user.userId(), request));
    }
}
