package com.timviecnhanh.job.application.service;

import com.timviecnhanh.job.application.dto.response.CandidateRecruitmentSummaryResponse;
import com.timviecnhanh.job.notification.repository.InAppNotificationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Instant;

@Service
@RequiredArgsConstructor
public class CandidateRecruitmentSummaryService {
    private final JdbcTemplate jdbc;
    private final InAppNotificationRepository notificationRepository;

    @Transactional(readOnly=true)
    public CandidateRecruitmentSummaryResponse summary(Long candidateId) {
        Instant now=Instant.now();
        Timestamp timestamp=Timestamp.from(now);
        long applications=scalar("""
                select count(*) from applications where candidate_id=?""",candidateId);
        long inProgress=scalar("""
                select count(*) from applications
                where candidate_id=? and status in ('PENDING','REVIEWED','INTERVIEWING','OFFERED')""",candidateId);
        long interviewsUpcoming=scalar("""
                select count(*) from application_interviews i
                join applications a on a.id=i.application_id
                where a.candidate_id=? and a.status<> 'WITHDRAWN'
                  and i.status='SCHEDULED' and i.scheduled_at>?""",
                candidateId,timestamp);
        long interviewsAwaiting=scalar("""
                select count(*) from application_interviews i
                join applications a on a.id=i.application_id
                where a.candidate_id=? and a.status<> 'WITHDRAWN'
                  and i.status='SCHEDULED'
                  and (i.candidate_response is null or i.candidate_response='PENDING')
                  and i.scheduled_at>?""",candidateId,timestamp);
        long offersAwaiting=scalar("""
                select count(*) from application_offers o
                join applications a on a.id=o.application_id
                where a.candidate_id=? and o.status='SENT'
                  and (o.expires_at is null or o.expires_at>?)""",candidateId,timestamp);
        long invitationsAwaiting=scalar("""
                select count(*) from job_invitations
                where candidate_id=? and status='SENT'""",candidateId);
        long savedJobs=scalar("""
                select count(*) from saved_jobs s join jobs j on j.id=s.job_id
                where s.user_id=? and j.status='PUBLISHED'
                  and (j.expires_at is null or j.expires_at>?)""",candidateId,timestamp);
        long unread=notificationRepository.countByRecipientUserIdAndReadAtIsNull(candidateId);
        return new CandidateRecruitmentSummaryResponse(
                applications,inProgress,interviewsUpcoming,interviewsAwaiting,
                offersAwaiting,invitationsAwaiting,savedJobs,unread);
    }

    private long scalar(String sql,Object... args) {
        Long value=jdbc.queryForObject(sql,Long.class,args);
        return value==null?0:value;
    }
}
