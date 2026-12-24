package com.timviecnhanh.job.application;

import com.timviecnhanh.job.application.dto.request.ScheduleApplicationInterviewRequest;
import com.timviecnhanh.job.application.dto.request.RescheduleApplicationInterviewRequest;
import com.timviecnhanh.job.application.dto.request.CreateInterviewFeedbackRequest;
import com.timviecnhanh.job.application.dto.request.UpdateRecruitmentStageRequest;
import com.timviecnhanh.job.application.entity.Application;
import com.timviecnhanh.job.application.entity.ApplicationInterview;
import com.timviecnhanh.job.application.enums.ApplicationRecruitmentStage;
import com.timviecnhanh.job.application.enums.ApplicationStatus;
import com.timviecnhanh.job.application.enums.InterviewStatus;
import com.timviecnhanh.job.application.enums.EvaluationRecommendation;
import com.timviecnhanh.job.application.repository.ApplicationEvaluationRepository;
import com.timviecnhanh.job.application.repository.ApplicationHistoryRepository;
import com.timviecnhanh.job.application.repository.ApplicationInternalNoteRepository;
import com.timviecnhanh.job.application.repository.ApplicationInterviewFeedbackRepository;
import com.timviecnhanh.job.application.repository.ApplicationInterviewRepository;
import com.timviecnhanh.job.application.repository.ApplicationRepository;
import com.timviecnhanh.job.application.service.ApplicationHistoryWriter;
import com.timviecnhanh.job.application.service.RecruiterApplicationWorkflowService;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.job.entity.Job;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import com.timviecnhanh.job.client.ExternalServiceGateway;
import com.timviecnhanh.job.notification.service.NotificationService;
import com.timviecnhanh.job.application.dto.request.RespondCandidateInterviewRequest;
import com.timviecnhanh.job.application.enums.CandidateInterviewResponse;

@ExtendWith(MockitoExtension.class)
class RecruiterApplicationWorkflowServiceTest {
    @Mock private ApplicationRepository applicationRepository;
    @Mock private ApplicationHistoryRepository historyRepository;
    @Mock private ApplicationInternalNoteRepository noteRepository;
    @Mock private ApplicationEvaluationRepository evaluationRepository;
    @Mock private ApplicationInterviewRepository interviewRepository;
    @Mock private ApplicationInterviewFeedbackRepository feedbackRepository;
    @Mock private ApplicationHistoryWriter historyWriter;
    @Mock private ExternalServiceGateway external;
    @Mock private NotificationService notificationService;

    private RecruiterApplicationWorkflowService service;

    @BeforeEach
    void setUp() {
        service = new RecruiterApplicationWorkflowService(
                applicationRepository, historyRepository, noteRepository, evaluationRepository,
                interviewRepository, feedbackRepository, historyWriter, external, notificationService);
    }

    @Test
    void screeningTransitionUpdatesLegacyStatusAndRecruiterStage() {
        Application application = application(20L, ApplicationStatus.PENDING,
                ApplicationRecruitmentStage.APPLIED);
        when(applicationRepository.findForUpdateById(10L)).thenReturn(Optional.of(application));
        when(applicationRepository.save(application)).thenReturn(application);

        var result = service.updateStage(
                10L, 20L, new UpdateRecruitmentStageRequest(ApplicationRecruitmentStage.SCREENING, "Reviewed"));

        assertThat(result.getStatus()).isEqualTo(ApplicationStatus.REVIEWED);
        assertThat(result.getRecruitmentStage()).isEqualTo(ApplicationRecruitmentStage.SCREENING);
        assertThat(result.getCompanyName()).isEqualTo("Company");
        verify(historyWriter).append(application, "STAGE_CHANGED",
                ApplicationStatus.PENDING, ApplicationStatus.REVIEWED,
                ApplicationRecruitmentStage.APPLIED, ApplicationRecruitmentStage.SCREENING,
                "Reviewed", 20L, "RECRUITER", null, null);
    }

    @Test
    void foreignRecruiterCannotChangeStageOrWriteHistory() {
        Application application = application(20L, ApplicationStatus.PENDING,
                ApplicationRecruitmentStage.APPLIED);
        when(applicationRepository.findForUpdateById(10L)).thenReturn(Optional.of(application));

        assertThatThrownBy(() -> service.updateStage(
                10L, 99L, new UpdateRecruitmentStageRequest(ApplicationRecruitmentStage.SCREENING, null)))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.FORBIDDEN);
        verify(historyWriter, never()).append(any(), anyString(), any(), any(), any(), any(),
                any(), any(), anyString(), any(), any());
    }

    @Test
    void interviewSchedulingMovesOnlyRecruiterPipelineAndRecordsSchedule() {
        Application application = application(20L, ApplicationStatus.REVIEWED,
                ApplicationRecruitmentStage.SHORTLISTED);
        when(applicationRepository.findForUpdateById(10L)).thenReturn(Optional.of(application));
        when(interviewRepository.save(any(ApplicationInterview.class))).thenAnswer(invocation -> {
            ApplicationInterview interview = invocation.getArgument(0);
            interview.setId(50L);
            return interview;
        });

        var result = service.scheduleInterview(10L, 20L, new ScheduleApplicationInterviewRequest(
                "Vòng kỹ thuật", Instant.now().plusSeconds(3600), "Asia/Ho_Chi_Minh",
                60, "https://meet.example.test/room", null, null));

        assertThat(application.getStatus()).isEqualTo(ApplicationStatus.INTERVIEWING);
        assertThat(application.getRecruitmentStage()).isEqualTo(ApplicationRecruitmentStage.INTERVIEWING);
        assertThat(result.id()).isEqualTo(50L);
        verify(historyWriter).append(application, "INTERVIEW_SCHEDULED",
                ApplicationStatus.REVIEWED, ApplicationStatus.INTERVIEWING,
                ApplicationRecruitmentStage.SHORTLISTED, ApplicationRecruitmentStage.INTERVIEWING,
                "Lên lịch vòng phỏng vấn Vòng kỹ thuật", 20L, "RECRUITER", "INTERVIEW", 50L);
    }

    @Test
    void reschedulingRequiresFreshTimestampAndWritesHistory() {
        Application application = application(20L, ApplicationStatus.INTERVIEWING,
                ApplicationRecruitmentStage.INTERVIEWING);
        ApplicationInterview interview = new ApplicationInterview();
        interview.setId(50L);
        interview.setApplication(application);
        interview.setStatus(com.timviecnhanh.job.application.enums.InterviewStatus.SCHEDULED);
        interview.setUpdatedAt(Instant.parse("2026-12-23T09:00:00Z"));
        when(interviewRepository.findForUpdateById(50L)).thenReturn(Optional.of(interview));
        when(interviewRepository.saveAndFlush(interview)).thenReturn(interview);

        var result = service.rescheduleInterview(50L, 20L,
                new RescheduleApplicationInterviewRequest(
                        Instant.now().plusSeconds(3600), "Asia/Ho_Chi_Minh", 45,
                        "https://meet.example.test/new-room", null,
                        interview.getUpdatedAt(), "Ứng viên đề nghị đổi lịch"));

        assertThat(result.scheduledAt()).isAfter(Instant.now());
        assertThat(interview.getDurationMinutes()).isEqualTo(45);
        verify(historyWriter).append(application, "INTERVIEW_RESCHEDULED",
                ApplicationStatus.INTERVIEWING, ApplicationStatus.INTERVIEWING,
                ApplicationRecruitmentStage.INTERVIEWING, ApplicationRecruitmentStage.INTERVIEWING,
                "Ứng viên đề nghị đổi lịch", 20L, "RECRUITER", "INTERVIEW", 50L);
    }

    @Test
    void candidateCanConfirmScheduledInterviewWithoutChangingRecruiterStatus() {
        Application application=application(20L,ApplicationStatus.INTERVIEWING,
                ApplicationRecruitmentStage.INTERVIEWING);
        application.setCandidateId(30L);
        ApplicationInterview interview=new ApplicationInterview();
        interview.setId(50L);
        interview.setApplication(application);
        interview.setStatus(InterviewStatus.SCHEDULED);
        interview.setScheduledAt(Instant.now().plusSeconds(3600));
        interview.setDurationMinutes(60);
        when(interviewRepository.findForUpdateById(50L)).thenReturn(Optional.of(interview));
        when(interviewRepository.save(interview)).thenReturn(interview);

        var result=service.respondCandidateInterview(
                50L,30L,CandidateInterviewResponse.CONFIRMED,
                new RespondCandidateInterviewRequest("Tôi sẽ tham gia"));

        assertThat(result.candidateResponse()).isEqualTo(CandidateInterviewResponse.CONFIRMED);
        assertThat(interview.getStatus()).isEqualTo(InterviewStatus.SCHEDULED);
    }

    @Test
    void reschedulingRejectsStaleTimestamp() {
        Application application = application(20L, ApplicationStatus.INTERVIEWING,
                ApplicationRecruitmentStage.INTERVIEWING);
        ApplicationInterview interview = new ApplicationInterview();
        interview.setId(50L);
        interview.setApplication(application);
        interview.setStatus(com.timviecnhanh.job.application.enums.InterviewStatus.SCHEDULED);
        interview.setUpdatedAt(Instant.parse("2026-12-23T09:00:00Z"));
        when(interviewRepository.findForUpdateById(50L)).thenReturn(Optional.of(interview));

        assertThatThrownBy(() -> service.rescheduleInterview(50L, 20L,
                new RescheduleApplicationInterviewRequest(
                        Instant.now().plusSeconds(3600), "Asia/Ho_Chi_Minh", 45,
                        "https://meet.example.test/new-room", null,
                        Instant.parse("2026-12-23T08:00:00Z"), "Đổi lịch")))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.CONFLICT);
        verify(interviewRepository, never()).saveAndFlush(any());
    }

    @Test
    void completedInterviewAndFeedbackPreservePrivacyAndHistory() {
        Application application = application(20L, ApplicationStatus.INTERVIEWING,
                ApplicationRecruitmentStage.INTERVIEWING);
        ApplicationInterview interview = new ApplicationInterview();
        interview.setId(50L);
        interview.setApplication(application);
        interview.setStatus(InterviewStatus.SCHEDULED);
        interview.setScheduledAt(Instant.now().minusSeconds(7200));
        interview.setDurationMinutes(60);
        when(interviewRepository.findForUpdateById(50L)).thenReturn(Optional.of(interview));
        when(interviewRepository.save(interview)).thenReturn(interview);
        when(feedbackRepository.existsByInterviewIdAndReviewerUserId(50L, 20L)).thenReturn(false);
        when(feedbackRepository.saveAndFlush(any())).thenAnswer(invocation -> invocation.getArgument(0));

        var completed = service.updateInterviewStatus(
                50L, 20L, InterviewStatus.COMPLETED, "Hoàn tất QA");
        var feedback = service.addInterviewFeedback(50L, 20L,
                new CreateInterviewFeedbackRequest(
                        5, EvaluationRecommendation.YES,
                        "Ứng viên có kiến thức tốt", null, "QA-only private feedback"));

        assertThat(completed.status()).isEqualTo(InterviewStatus.COMPLETED);
        assertThat(feedback.notes()).isEqualTo("QA-only private feedback");
        verify(historyWriter).append(application, "INTERVIEW_COMPLETED",
                ApplicationStatus.INTERVIEWING, ApplicationStatus.INTERVIEWING,
                ApplicationRecruitmentStage.INTERVIEWING, ApplicationRecruitmentStage.INTERVIEWING,
                "Hoàn tất QA", 20L, "RECRUITER", "INTERVIEW", 50L);
        verify(historyWriter).append(eq(application), eq("INTERVIEW_FEEDBACK_ADDED"),
                eq(ApplicationStatus.INTERVIEWING), eq(ApplicationStatus.INTERVIEWING),
                eq(ApplicationRecruitmentStage.INTERVIEWING), eq(ApplicationRecruitmentStage.INTERVIEWING),
                eq("Đã lưu đánh giá phỏng vấn"), eq(20L), eq("RECRUITER"),
                eq("INTERVIEW_FEEDBACK"), isNull());
    }

    private Application application(
            Long recruiterId, ApplicationStatus status, ApplicationRecruitmentStage stage) {
        Job job = Job.builder().id(5L).postedBy(recruiterId)
                .company(Company.builder().id(8L).ownerUserId(recruiterId).name("Company").build())
                .title("Backend Engineer").build();
        return Application.builder().id(10L).job(job).candidateId(30L).cvId(40L)
                .status(status).recruitmentStage(stage).shortlisted(
                        stage == ApplicationRecruitmentStage.SHORTLISTED).build();
    }
}
