package com.timviecnhanh.job.application;

import com.timviecnhanh.job.application.dto.response.ApplicationInterviewResponse;
import com.timviecnhanh.job.application.dto.response.CandidateInterviewResponse;
import com.timviecnhanh.job.application.entity.Application;
import com.timviecnhanh.job.application.entity.ApplicationInterview;
import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.job.entity.Job;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import com.timviecnhanh.job.application.enums.ApplicationStatus;

import static org.assertj.core.api.Assertions.assertThat;

class ApplicationInterviewResponseTest {

    @Test
    void responseExposesUpdatedAtForOptimisticRescheduling() {
        Instant updatedAt = Instant.parse("2026-12-23T09:00:00Z");
        Application application = Application.builder()
                .id(10L)
                .candidateId(20L)
                .job(Job.builder()
                        .id(30L)
                        .title("QA Engineer")
                        .company(Company.builder().id(40L).name("QA Company").build())
                        .build())
                .build();
        ApplicationInterview interview = new ApplicationInterview();
        interview.setApplication(application);
        interview.setUpdatedAt(updatedAt);

        assertThat(ApplicationInterviewResponse.from(interview).updatedAt()).isEqualTo(updatedAt);
    }

    @Test
    void candidateResponseIncludesApplicationStatus() {
        Application application=Application.builder()
                .id(10L).candidateId(20L).status(ApplicationStatus.WITHDRAWN)
                .job(Job.builder().id(30L).title("QA Engineer")
                        .company(Company.builder().id(40L).name("QA Company").build()).build())
                .build();
        ApplicationInterview interview=new ApplicationInterview();
        interview.setId(50L);
        interview.setApplication(application);
        interview.setScheduledAt(Instant.parse("2030-06-15T02:00:00Z"));
        interview.setDurationMinutes(60);

        CandidateInterviewResponse response=CandidateInterviewResponse.from(interview);

        assertThat(response.applicationStatus()).isEqualTo(ApplicationStatus.WITHDRAWN);
        assertThat(response.scheduledEnd()).isEqualTo(Instant.parse("2030-06-15T03:00:00Z"));
    }
}
