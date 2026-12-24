package com.timviecnhanh.job.application.service;

import com.timviecnhanh.job.application.dto.request.CreateApplicationEvaluationRequest;
import com.timviecnhanh.job.application.dto.request.CreateApplicationNoteRequest;
import com.timviecnhanh.job.application.dto.request.CreateInterviewFeedbackRequest;
import com.timviecnhanh.job.application.dto.request.RespondCandidateInterviewRequest;
import com.timviecnhanh.job.application.dto.request.RescheduleApplicationInterviewRequest;
import com.timviecnhanh.job.application.dto.request.ScheduleApplicationInterviewRequest;
import com.timviecnhanh.job.application.dto.request.UpdateRecruitmentStageRequest;
import com.timviecnhanh.job.application.dto.response.ApplicationEvaluationResponse;
import com.timviecnhanh.job.application.dto.response.ApplicationHistoryResponse;
import com.timviecnhanh.job.application.dto.response.ApplicationInternalNoteResponse;
import com.timviecnhanh.job.application.dto.response.ApplicationInterviewFeedbackResponse;
import com.timviecnhanh.job.application.dto.response.ApplicationInterviewResponse;
import com.timviecnhanh.job.application.dto.response.CandidateInterviewResponse;
import com.timviecnhanh.job.application.dto.response.ApplicationResponse;
import com.timviecnhanh.job.application.entity.Application;
import com.timviecnhanh.job.application.entity.ApplicationEvaluation;
import com.timviecnhanh.job.application.entity.ApplicationInternalNote;
import com.timviecnhanh.job.application.entity.ApplicationInterview;
import com.timviecnhanh.job.application.entity.ApplicationInterviewFeedback;
import com.timviecnhanh.job.application.enums.ApplicationRecruitmentStage;
import com.timviecnhanh.job.application.enums.ApplicationStatus;
import com.timviecnhanh.job.application.enums.InterviewStatus;
import com.timviecnhanh.job.application.repository.ApplicationEvaluationRepository;
import com.timviecnhanh.job.application.repository.ApplicationHistoryRepository;
import com.timviecnhanh.job.application.repository.ApplicationInternalNoteRepository;
import com.timviecnhanh.job.application.repository.ApplicationInterviewFeedbackRepository;
import com.timviecnhanh.job.application.repository.ApplicationInterviewRepository;
import com.timviecnhanh.job.application.repository.ApplicationRepository;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.client.ExternalServiceGateway;
import com.timviecnhanh.job.notification.service.NotificationService;
import com.timviecnhanh.job.notification.enums.NotificationType;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.dao.DataIntegrityViolationException;

import java.time.Instant;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Objects;
import java.util.Map;
import java.util.ArrayList;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class RecruiterApplicationWorkflowService {
    private final ApplicationRepository applicationRepository;
    private final ApplicationHistoryRepository historyRepository;
    private final ApplicationInternalNoteRepository noteRepository;
    private final ApplicationEvaluationRepository evaluationRepository;
    private final ApplicationInterviewRepository interviewRepository;
    private final ApplicationInterviewFeedbackRepository feedbackRepository;
    private final ApplicationHistoryWriter historyWriter;
    private final ExternalServiceGateway external;
    private final NotificationService notificationService;

    @Transactional(readOnly = true)
    public PageResponse<ApplicationHistoryResponse> history(Long applicationId, Long recruiterUserId, int page, int size) {
        requireOwnedApplication(applicationId, recruiterUserId);
        return PageResponse.from(historyRepository.findForRecruiter(
                applicationId, recruiterUserId,
                PageRequest.of(PageResponse.sanitizePage(page), PageResponse.sanitizeSize(size)))
                .map(ApplicationHistoryResponse::from));
    }

    @Transactional
    public ApplicationResponse updateStage(
            Long applicationId, Long recruiterUserId, UpdateRecruitmentStageRequest request) {
        Application application = lockOwnedApplication(applicationId, recruiterUserId);
        ensureNotWithdrawn(application);

        ApplicationRecruitmentStage previousStage = stageOf(application);
        ApplicationStatus previousStatus = application.getStatus();
        ApplicationRecruitmentStage target = request.stage();
        if (target == ApplicationRecruitmentStage.OFFERED
                || target == ApplicationRecruitmentStage.OFFER_ACCEPTED
                || target == ApplicationRecruitmentStage.OFFER_DECLINED
                || target == ApplicationRecruitmentStage.OFFER_EXPIRED
                || target == ApplicationRecruitmentStage.HIRED) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Offer, phản hồi Offer và tuyển thành công phải được ghi nhận qua API Offer riêng");
        }
        application.transitionRecruitmentStageTo(target);

        if (target == ApplicationRecruitmentStage.SCREENING) {
            application.setShortlisted(Boolean.FALSE);
            if (application.getStatus() == ApplicationStatus.PENDING) {
                application.transitionTo(ApplicationStatus.REVIEWED);
            }
        } else if (target == ApplicationRecruitmentStage.SHORTLISTED) {
            application.setShortlisted(Boolean.TRUE);
            if (application.getStatus() == ApplicationStatus.PENDING) {
                application.transitionTo(ApplicationStatus.REVIEWED);
            }
        } else if (target == ApplicationRecruitmentStage.INTERVIEWING) {
            if (application.getStatus() == ApplicationStatus.REVIEWED) {
                application.transitionTo(ApplicationStatus.INTERVIEWING);
            }
        } else if (target == ApplicationRecruitmentStage.REJECTED) {
            application.transitionTo(ApplicationStatus.REJECTED);
        }

        historyWriter.append(application, "STAGE_CHANGED",
                previousStatus, application.getStatus(), previousStage, target,
                normalize(request.reason()), recruiterUserId, "RECRUITER", null, null);
        return ApplicationResponse.forRecruiter(applicationRepository.save(application));
    }

    @Transactional(readOnly = true)
    public PageResponse<ApplicationInternalNoteResponse> notes(
            Long applicationId, Long recruiterUserId, int page, int size) {
        requireOwnedApplication(applicationId, recruiterUserId);
        return PageResponse.from(noteRepository.findAllByApplicationIdOrderByCreatedAtDesc(
                applicationId,
                PageRequest.of(PageResponse.sanitizePage(page), PageResponse.sanitizeSize(size)))
                .map(ApplicationInternalNoteResponse::from));
    }

    @Transactional
    public ApplicationInternalNoteResponse addNote(
            Long applicationId, Long recruiterUserId, CreateApplicationNoteRequest request) {
        Application application = lockOwnedApplication(applicationId, recruiterUserId);
        ensureNotWithdrawn(application);
        ApplicationInternalNote note = new ApplicationInternalNote();
        note.setApplication(application);
        note.setAuthorUserId(recruiterUserId);
        note.setBody(request.body().trim());
        ApplicationInternalNote saved = noteRepository.save(note);
        historyWriter.append(application, "INTERNAL_NOTE_ADDED",
                application.getStatus(), application.getStatus(),
                stageOf(application), stageOf(application),
                "Đã thêm ghi chú nội bộ", recruiterUserId, "RECRUITER", "NOTE", saved.getId());
        return ApplicationInternalNoteResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<ApplicationEvaluationResponse> evaluations(
            Long applicationId, Long recruiterUserId, int page, int size) {
        requireOwnedApplication(applicationId, recruiterUserId);
        return PageResponse.from(evaluationRepository.findAllByApplicationIdOrderByCreatedAtDesc(
                applicationId,
                PageRequest.of(PageResponse.sanitizePage(page), PageResponse.sanitizeSize(size)))
                .map(ApplicationEvaluationResponse::from));
    }

    @Transactional
    public ApplicationEvaluationResponse evaluate(
            Long applicationId, Long recruiterUserId, CreateApplicationEvaluationRequest request) {
        Application application = lockOwnedApplication(applicationId, recruiterUserId);
        ensureNotWithdrawn(application);
        ApplicationEvaluation evaluation = new ApplicationEvaluation();
        evaluation.setApplication(application);
        evaluation.setReviewerUserId(recruiterUserId);
        evaluation.setRating(request.rating());
        evaluation.setRecommendation(request.recommendation());
        evaluation.setStrengths(normalize(request.strengths()));
        evaluation.setConcerns(normalize(request.concerns()));
        evaluation.setNotes(normalize(request.notes()));
        ApplicationEvaluation saved = evaluationRepository.save(evaluation);
        historyWriter.append(application, "EVALUATION_ADDED",
                application.getStatus(), application.getStatus(),
                stageOf(application), stageOf(application),
                "Đã lưu đánh giá nhà tuyển dụng", recruiterUserId, "RECRUITER", "EVALUATION", saved.getId());
        return ApplicationEvaluationResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public PageResponse<ApplicationInterviewResponse> interviews(
            Long applicationId, Long recruiterUserId, int page, int size) {
        requireOwnedApplication(applicationId, recruiterUserId);
        org.springframework.data.domain.Page<ApplicationInterviewResponse> result =
                interviewRepository.findAllByApplicationIdOrderByScheduledAtDesc(
                applicationId,
                PageRequest.of(PageResponse.sanitizePage(page), PageResponse.sanitizeSize(size)))
                .map(this::interviewWithCandidateName);
        return PageResponse.from(result);
    }

    @Transactional(readOnly = true)
    public PageResponse<ApplicationInterviewResponse> calendar(
            Long recruiterUserId, Instant from, Instant to, Long jobId,
            InterviewStatus status, int page, int size) {
        Instant now = Instant.now();
        Instant safeFrom = from == null ? now.minus(7, ChronoUnit.DAYS) : from;
        Instant safeTo = to == null ? safeFrom.plus(37, ChronoUnit.DAYS) : to;
        if (!safeFrom.isBefore(safeTo) || safeTo.isAfter(safeFrom.plus(366, ChronoUnit.DAYS))) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Khoảng thời gian lịch phỏng vấn phải tăng dần và không vượt quá 366 ngày");
        }
        org.springframework.data.domain.Page<ApplicationInterview> result=interviewRepository.findForRecruiterCalendar(
                recruiterUserId, safeFrom, safeTo, status, jobId,
                PageRequest.of(PageResponse.sanitizePage(page), PageResponse.sanitizeSize(size)));
        Map<Long,String> names=batchCandidateNames(result.getContent().stream()
                .map(i->i.getApplication().getCandidateId()).distinct().toList());
        return PageResponse.from(result.map(i->ApplicationInterviewResponse.from(i,
                names.get(i.getApplication().getCandidateId()))));
    }

    @Transactional
    public ApplicationInterviewResponse scheduleInterview(
            Long applicationId, Long recruiterUserId, ScheduleApplicationInterviewRequest request) {
        Application application = lockOwnedApplication(applicationId, recruiterUserId);
        ensureNotWithdrawn(application);
        ApplicationRecruitmentStage previousStage = stageOf(application);
        ApplicationStatus previousStatus = application.getStatus();
        if (previousStage != ApplicationRecruitmentStage.SCREENING
                && previousStage != ApplicationRecruitmentStage.SHORTLISTED
                && previousStage != ApplicationRecruitmentStage.INTERVIEWING) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Chỉ có thể lên lịch phỏng vấn cho hồ sơ đang sàng lọc hoặc phỏng vấn");
        }
        if (!request.scheduledAt().isAfter(Instant.now())) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Thời điểm phỏng vấn phải ở tương lai");
        }
        try {
            ZoneId.of(request.timeZone());
        } catch (RuntimeException exception) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Múi giờ phỏng vấn không hợp lệ");
        }
        String meetingUrl = normalize(request.meetingUrl());
        String location = normalize(request.location());
        if (meetingUrl == null && location == null) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Cần cung cấp liên kết họp hoặc địa điểm phỏng vấn");
        }
        if (meetingUrl != null && !meetingUrl.matches("^https://\\S+$")) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Liên kết họp phải là HTTPS hợp lệ");
        }

        if (previousStage != ApplicationRecruitmentStage.INTERVIEWING) {
            application.transitionRecruitmentStageTo(ApplicationRecruitmentStage.INTERVIEWING);
            application.transitionTo(ApplicationStatus.INTERVIEWING);
        }
        ApplicationInterview interview = new ApplicationInterview();
        interview.setApplication(application);
        interview.setRoundName(request.roundName().trim());
        interview.setScheduledAt(request.scheduledAt());
        interview.setTimeZone(request.timeZone().trim());
        interview.setDurationMinutes(request.durationMinutes());
        interview.setMeetingUrl(meetingUrl);
        interview.setLocation(location);
        interview.setCandidateResponse(
                com.timviecnhanh.job.application.enums.CandidateInterviewResponse.PENDING);
        interview.setCandidateResponseReason(null);
        interview.setCandidateResponseAt(null);
        interview.setInternalNotes(normalize(request.internalNotes()));
        interview.setCreatedByUserId(recruiterUserId);
        ApplicationInterview saved = interviewRepository.save(interview);
        historyWriter.append(application, "INTERVIEW_SCHEDULED",
                previousStatus, application.getStatus(), previousStage,
                ApplicationRecruitmentStage.INTERVIEWING,
                "Lên lịch vòng phỏng vấn " + saved.getRoundName(),
                recruiterUserId, "RECRUITER", "INTERVIEW", saved.getId());
        applicationRepository.save(application);
        notificationService.create(application.getCandidateId(),NotificationType.INTERVIEW_SCHEDULED,
                "Bạn có lịch phỏng vấn mới",
                "Lịch phỏng vấn "+saved.getRoundName()+" đã được tạo.",
                "INTERVIEW",saved.getId(),"interview:"+saved.getId()+":scheduled");
        return ApplicationInterviewResponse.from(saved);
    }

    @Transactional
    public ApplicationInterviewResponse updateInterviewStatus(
            Long interviewId, Long recruiterUserId, InterviewStatus target, String reason) {
        ApplicationInterview interview = interviewRepository.findForUpdateById(interviewId)
                .orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "Không tìm thấy lịch phỏng vấn"));
        Application application = interview.getApplication();
        ensureRecruiterOwns(application, recruiterUserId);
        if (interview.getStatus() != InterviewStatus.SCHEDULED) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Chỉ lịch phỏng vấn đang lên lịch mới được hoàn tất hoặc hủy");
        }
        if (target == InterviewStatus.COMPLETED
                && interview.getScheduledAt().plusSeconds(interview.getDurationMinutes() * 60L).isAfter(Instant.now())) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Không thể hoàn tất một buổi phỏng vấn chưa diễn ra");
        }
        interview.setStatus(target);
        ApplicationInterview saved = interviewRepository.save(interview);
        historyWriter.append(application,
                target == InterviewStatus.COMPLETED ? "INTERVIEW_COMPLETED" : "INTERVIEW_CANCELLED",
                application.getStatus(), application.getStatus(),
                stageOf(application), stageOf(application),
                normalize(reason), recruiterUserId, "RECRUITER", "INTERVIEW", saved.getId());
        notificationService.create(application.getCandidateId(),
                target==InterviewStatus.COMPLETED?NotificationType.INTERVIEW_COMPLETED:NotificationType.INTERVIEW_CANCELLED,
                target==InterviewStatus.COMPLETED?"Buổi phỏng vấn đã hoàn tất":"Lịch phỏng vấn đã bị hủy",
                target==InterviewStatus.COMPLETED?"Buổi phỏng vấn của bạn đã được ghi nhận hoàn tất."
                        :"Lịch phỏng vấn của bạn đã bị hủy.",
                "INTERVIEW",saved.getId(),
                "interview:"+saved.getId()+":"+target.name().toLowerCase(java.util.Locale.ROOT));
        return ApplicationInterviewResponse.from(saved);
    }

    @Transactional
    public ApplicationInterviewResponse rescheduleInterview(
            Long interviewId, Long recruiterUserId, RescheduleApplicationInterviewRequest request) {
        ApplicationInterview interview = interviewRepository.findForUpdateById(interviewId)
                .orElseThrow(() -> new BusinessException(
                        ErrorCode.RESOURCE_NOT_FOUND, "Không tìm thấy lịch phỏng vấn"));
        Application application = interview.getApplication();
        ensureRecruiterOwns(application, recruiterUserId);
        if (interview.getStatus() != InterviewStatus.SCHEDULED) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Chỉ có thể đổi lịch phỏng vấn đang ở trạng thái SCHEDULED");
        }
        if (!interview.getUpdatedAt().equals(request.expectedUpdatedAt())) {
            throw new BusinessException(ErrorCode.CONFLICT,
                    "Lịch phỏng vấn đã được cập nhật; hãy tải lại trước khi thử lại");
        }
        if (!request.scheduledAt().isAfter(Instant.now())) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Thời điểm phỏng vấn mới phải ở tương lai");
        }
        try {
            ZoneId.of(request.timeZone());
        } catch (RuntimeException exception) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Múi giờ phỏng vấn không hợp lệ");
        }
        String meetingUrl = normalize(request.meetingUrl());
        String location = normalize(request.location());
        if (meetingUrl == null && location == null) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Cần cung cấp liên kết họp hoặc địa điểm phỏng vấn");
        }
        if (meetingUrl != null && !meetingUrl.matches("^https://\\S+$")) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Liên kết họp phải là HTTPS hợp lệ");
        }

        interview.setScheduledAt(request.scheduledAt());
        interview.setTimeZone(request.timeZone().trim());
        interview.setDurationMinutes(request.durationMinutes());
        interview.setMeetingUrl(meetingUrl);
        interview.setLocation(location);
        interview.setCandidateResponse(
                com.timviecnhanh.job.application.enums.CandidateInterviewResponse.PENDING);
        interview.setCandidateResponseReason(null);
        interview.setCandidateResponseAt(null);
        ApplicationInterview saved = interviewRepository.saveAndFlush(interview);
        historyWriter.append(application, "INTERVIEW_RESCHEDULED",
                application.getStatus(), application.getStatus(),
                stageOf(application), stageOf(application), request.reason().trim(),
                recruiterUserId, "RECRUITER", "INTERVIEW", saved.getId());
        notificationService.create(application.getCandidateId(),NotificationType.INTERVIEW_RESCHEDULED,
                "Lịch phỏng vấn đã được thay đổi",
                "Lịch phỏng vấn "+saved.getRoundName()+" đã được đổi.",
                "INTERVIEW",saved.getId(),"interview:"+saved.getId()+":rescheduled:"+saved.getUpdatedAt());
        return ApplicationInterviewResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public List<ApplicationInterviewFeedbackResponse> interviewFeedback(
            Long interviewId, Long recruiterUserId) {
        ApplicationInterview interview = interviewRepository.findById(interviewId)
                .orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "Không tìm thấy lịch phỏng vấn"));
        ensureRecruiterOwns(interview.getApplication(), recruiterUserId);
        return feedbackRepository.findAllByInterviewIdOrderByCreatedAtDesc(interviewId).stream()
                .map(ApplicationInterviewFeedbackResponse::from).toList();
    }

    @Transactional
    public ApplicationInterviewFeedbackResponse addInterviewFeedback(
            Long interviewId, Long recruiterUserId, CreateInterviewFeedbackRequest request) {
        ApplicationInterview interview = interviewRepository.findForUpdateById(interviewId)
                .orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "Không tìm thấy lịch phỏng vấn"));
        Application application = interview.getApplication();
        ensureRecruiterOwns(application, recruiterUserId);
        if (interview.getStatus() != InterviewStatus.COMPLETED) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Chỉ bổ sung đánh giá sau khi đã ghi nhận phỏng vấn hoàn tất");
        }
        if (feedbackRepository.existsByInterviewIdAndReviewerUserId(interviewId, recruiterUserId)) {
            throw new BusinessException(ErrorCode.CONFLICT, "Bạn đã gửi đánh giá cho vòng phỏng vấn này");
        }
        ApplicationInterviewFeedback feedback = new ApplicationInterviewFeedback();
        feedback.setInterview(interview);
        feedback.setReviewerUserId(recruiterUserId);
        feedback.setRating(request.rating());
        feedback.setRecommendation(request.recommendation());
        feedback.setStrengths(normalize(request.strengths()));
        feedback.setConcerns(normalize(request.concerns()));
        feedback.setNotes(normalize(request.notes()));
        ApplicationInterviewFeedback saved;
        try {
            saved = feedbackRepository.saveAndFlush(feedback);
        } catch (DataIntegrityViolationException exception) {
            throw new BusinessException(ErrorCode.CONFLICT,
                    "Bạn đã gửi đánh giá cho vòng phỏng vấn này");
        }
        historyWriter.append(application, "INTERVIEW_FEEDBACK_ADDED",
                application.getStatus(), application.getStatus(),
                stageOf(application), stageOf(application),
                "Đã lưu đánh giá phỏng vấn", recruiterUserId, "RECRUITER",
                "INTERVIEW_FEEDBACK", saved.getId());
        return ApplicationInterviewFeedbackResponse.from(saved);
    }

    private Application requireOwnedApplication(Long applicationId, Long recruiterUserId) {
        Application application = applicationRepository.findById(applicationId)
                .orElseThrow(() -> new BusinessException(ErrorCode.APPLICATION_NOT_FOUND));
        ensureRecruiterOwns(application, recruiterUserId);
        return application;
    }

    private Application lockOwnedApplication(Long applicationId, Long recruiterUserId) {
        Application application = applicationRepository.findForUpdateById(applicationId)
                .orElseThrow(() -> new BusinessException(ErrorCode.APPLICATION_NOT_FOUND));
        ensureRecruiterOwns(application, recruiterUserId);
        return application;
    }

    private void ensureRecruiterOwns(Application application, Long recruiterUserId) {
        if (!Objects.equals(application.getJob().getPostedBy(), recruiterUserId)) {
            throw new BusinessException(ErrorCode.FORBIDDEN,
                    "Bạn không có quyền truy cập hồ sơ ứng tuyển này");
        }
    }

    private void ensureNotWithdrawn(Application application) {
        if (application.getStatus() == ApplicationStatus.WITHDRAWN) {
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,
                    "Không thể thao tác ATS trên hồ sơ ứng viên đã rút");
        }
    }

    private ApplicationRecruitmentStage stageOf(Application application) {
        return application.getRecruitmentStage() == null
                ? ApplicationRecruitmentStage.fromLegacy(
                        application.getStatus(), Boolean.TRUE.equals(application.getShortlisted()))
                : application.getRecruitmentStage();
    }

    @Transactional(readOnly=true)
    public PageResponse<CandidateInterviewResponse> candidateInterviews(
            Long candidateId,Long applicationId,InterviewStatus status,
            Instant from,Instant to,int page,int size) {
        if(from!=null && to!=null && !from.isBefore(to))
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,"Khoảng thời gian phỏng vấn không hợp lệ");
        var result=interviewRepository.findCandidateInterviews(candidateId,applicationId,status,from,to,
                org.springframework.data.domain.PageRequest.of(
                        PageResponse.sanitizePage(page),PageResponse.sanitizeSize(size),
                        Sort.by(Sort.Direction.DESC,"scheduledAt").and(Sort.by(Sort.Direction.DESC,"id"))));
        return PageResponse.from(result.map(CandidateInterviewResponse::from));
    }

    @Transactional(readOnly=true)
    public CandidateInterviewResponse candidateInterview(Long interviewId,Long candidateId) {
        ApplicationInterview interview=interviewRepository.findById(interviewId)
                .orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND,"Không tìm thấy lịch phỏng vấn"));
        if(!Objects.equals(interview.getApplication().getCandidateId(),candidateId))
            throw new BusinessException(ErrorCode.FORBIDDEN,"Bạn không có quyền truy cập lịch phỏng vấn này");
        return CandidateInterviewResponse.from(interview);
    }

    @Transactional
    public CandidateInterviewResponse respondCandidateInterview(
            Long interviewId,Long candidateId,
            com.timviecnhanh.job.application.enums.CandidateInterviewResponse response,
            RespondCandidateInterviewRequest request) {
        ApplicationInterview interview=interviewRepository.findForUpdateById(interviewId)
                .orElseThrow(() -> new BusinessException(ErrorCode.RESOURCE_NOT_FOUND,"Không tìm thấy lịch phỏng vấn"));
        if(!Objects.equals(interview.getApplication().getCandidateId(),candidateId))
            throw new BusinessException(ErrorCode.FORBIDDEN,"Bạn không có quyền phản hồi lịch phỏng vấn này");
        if(interview.getStatus()!=InterviewStatus.SCHEDULED)
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,"Chỉ phản hồi lịch đang lên lịch");
        if(interview.getCandidateResponse()==response)
            return CandidateInterviewResponse.from(interview);
        if(interview.getCandidateResponse()!=null
                && interview.getCandidateResponse()!=com.timviecnhanh.job.application.enums.CandidateInterviewResponse.PENDING)
            throw new BusinessException(ErrorCode.CONFLICT,"Bạn đã phản hồi lịch phỏng vấn này");
        Instant now=Instant.now();
        Instant end=interview.getScheduledAt().plusSeconds(interview.getDurationMinutes()*60L);
        if(now.isAfter(end))
            throw new BusinessException(ErrorCode.INVALID_STATE_TRANSITION,"Cuộc phỏng vấn đã kết thúc");
        if(interview.getApplication().getStatus()==ApplicationStatus.WITHDRAWN)
            throw new BusinessException(ErrorCode.FORBIDDEN,"Không thể phản hồi lịch của đơn đã rút");
        interview.setCandidateResponse(response);
        interview.setCandidateResponseReason(normalize(request.reason()));
        interview.setCandidateResponseAt(now);
        ApplicationInterview saved=interviewRepository.save(interview);
        notificationService.create(
                interview.getApplication().getJob().getPostedBy(),
                response==com.timviecnhanh.job.application.enums.CandidateInterviewResponse.CONFIRMED
                        ?NotificationType.INTERVIEW_CANDIDATE_CONFIRMED
                        :NotificationType.INTERVIEW_CANDIDATE_DECLINED,
                response==com.timviecnhanh.job.application.enums.CandidateInterviewResponse.CONFIRMED
                        ?"Ứng viên xác nhận phỏng vấn":"Ứng viên từ chối phỏng vấn",
                "Ứng viên đã phản hồi lịch phỏng vấn.",
                "INTERVIEW",saved.getId(),
                "interview:"+saved.getId()+":candidate:"+response.name());
        return CandidateInterviewResponse.from(saved);
    }

    private ApplicationInterviewResponse interviewWithCandidateName(ApplicationInterview interview) {
        Map<Long,String> names=batchCandidateNames(List.of(interview.getApplication().getCandidateId()));
        return ApplicationInterviewResponse.from(interview,
                names.get(interview.getApplication().getCandidateId()));
    }

    private Map<Long,String> batchCandidateNames(List<Long> candidateIds) {
        if(candidateIds==null || candidateIds.isEmpty()) return Map.of();
        try {
            Map<Long,String> names=external.getCandidateNames(candidateIds.stream()
                    .filter(Objects::nonNull).distinct().limit(50).toList());
            return names==null?Map.of():names;
        } catch(BusinessException ex) {
            return Map.of();
        }
    }

    private String normalize(String value) {
        if (value == null || value.isBlank()) return null;
        return value.trim();
    }
}
