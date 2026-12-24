package com.timviecnhanh.job.application.repository;

import com.timviecnhanh.job.application.entity.ApplicationInterviewFeedback;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ApplicationInterviewFeedbackRepository extends JpaRepository<ApplicationInterviewFeedback, Long> {
    List<ApplicationInterviewFeedback> findAllByInterviewIdOrderByCreatedAtDesc(Long interviewId);

    boolean existsByInterviewIdAndReviewerUserId(Long interviewId, Long reviewerUserId);
}
