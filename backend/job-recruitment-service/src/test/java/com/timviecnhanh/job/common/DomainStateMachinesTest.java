package com.timviecnhanh.job.common;

import com.timviecnhanh.job.application.entity.Application;
import com.timviecnhanh.job.application.enums.ApplicationStatus;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.invitation.entity.JobInvitation;
import com.timviecnhanh.job.invitation.enums.InvitationStatus;
import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.job.enums.JobStatus;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Kiểm thử đơn vị cho 3 máy trạng thái cốt lõi trong job-recruitment-service (Tài liệu Mục 4.3):
 * JobStatus, ApplicationStatus và InvitationStatus.
 */
class DomainStateMachinesTest {

    @Test
    @DisplayName("JobStatus: chỉ cho phép chuyển DRAFT -> PENDING_REVIEW -> PUBLISHED -> CLOSED/HIDDEN")
    void jobStatusTransitionsShouldFollowSpec() {
        assertThat(JobStatus.DRAFT.canTransitionTo(JobStatus.PENDING_REVIEW)).isTrue();
        assertThat(JobStatus.DRAFT.canTransitionTo(JobStatus.PUBLISHED)).isFalse();
        assertThat(JobStatus.PENDING_REVIEW.canTransitionTo(JobStatus.PUBLISHED)).isTrue();
        assertThat(JobStatus.PENDING_REVIEW.canTransitionTo(JobStatus.HIDDEN)).isTrue();
        assertThat(JobStatus.PUBLISHED.canTransitionTo(JobStatus.CLOSED)).isTrue();
        assertThat(JobStatus.PUBLISHED.canTransitionTo(JobStatus.HIDDEN)).isTrue();
        assertThat(JobStatus.HIDDEN.canTransitionTo(JobStatus.PUBLISHED)).isFalse();

        Job job = Job.builder().status(JobStatus.CLOSED).build();
        assertThatThrownBy(() -> job.transitionTo(JobStatus.PUBLISHED))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.INVALID_STATE_TRANSITION);
    }

    @Test
    @DisplayName("ApplicationStatus: ứng viên chỉ rút đơn khi PENDING hoặc REVIEWED")
    void applicationStatusTransitionsShouldFollowSpec() {
        assertThat(ApplicationStatus.PENDING.isWithdrawableByCandidate()).isTrue();
        assertThat(ApplicationStatus.REVIEWED.isWithdrawableByCandidate()).isTrue();
        assertThat(ApplicationStatus.INTERVIEWING.isWithdrawableByCandidate()).isFalse();
        assertThat(ApplicationStatus.OFFERED.isWithdrawableByCandidate()).isFalse();

        assertThat(ApplicationStatus.PENDING.canTransitionTo(ApplicationStatus.REVIEWED)).isTrue();
        assertThat(ApplicationStatus.REVIEWED.canTransitionTo(ApplicationStatus.INTERVIEWING)).isTrue();
        assertThat(ApplicationStatus.INTERVIEWING.canTransitionTo(ApplicationStatus.OFFERED)).isTrue();
        assertThat(ApplicationStatus.INTERVIEWING.canTransitionTo(ApplicationStatus.WITHDRAWN)).isFalse();

        Application app = Application.builder().status(ApplicationStatus.INTERVIEWING).build();
        assertThatThrownBy(() -> app.transitionTo(ApplicationStatus.WITHDRAWN))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.INVALID_STATE_TRANSITION);
    }

    @Test
    @DisplayName("InvitationStatus: chỉ chuyển từ SENT và tự ghi contactSharedAt khi ACCEPTED")
    void invitationStatusTransitionsShouldFollowSpec() {
        JobInvitation invitation = JobInvitation.builder().status(InvitationStatus.SENT).build();
        assertThat(invitation.getContactSharedAt()).isNull();

        invitation.transitionTo(InvitationStatus.ACCEPTED);
        assertThat(invitation.getStatus()).isEqualTo(InvitationStatus.ACCEPTED);
        assertThat(invitation.getContactSharedAt()).isNotNull();

        assertThatThrownBy(() -> invitation.transitionTo(InvitationStatus.DECLINED))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.INVALID_STATE_TRANSITION);
    }
}
