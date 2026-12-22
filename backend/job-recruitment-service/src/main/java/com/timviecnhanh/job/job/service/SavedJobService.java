package com.timviecnhanh.job.job.service;

import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.Instant;

@Service
@RequiredArgsConstructor
public class SavedJobService {
    private static final String PUBLIC_JOB = "j.status = 'PUBLISHED' AND (j.expires_at IS NULL OR j.expires_at > ?)";
    private static final String SAVED_PUBLIC_JOBS = """
            FROM saved_jobs s
            JOIN jobs j ON j.id = s.job_id
            JOIN companies c ON c.id = j.company_id
            WHERE s.user_id = ? AND
            """ + " " + PUBLIC_JOB;

    private final JdbcTemplate jdbc;

    public record SavedJob(long id, String slug, String title, String companyName, String location, Instant savedAt) {}

    @Transactional(readOnly = true)
    public PageResponse<SavedJob> list(long userId, int page, int size) {
        var pageable = PageRequest.of(PageResponse.sanitizePage(page), PageResponse.sanitizeSize(size));
        var now = Timestamp.from(Instant.now());
        long total = jdbc.queryForObject("SELECT COUNT(*) " + SAVED_PUBLIC_JOBS, Long.class, userId, now);
        var rows = jdbc.query("""
                SELECT j.id, j.slug, j.title, c.name, j.location, s.saved_at
                """ + SAVED_PUBLIC_JOBS + " ORDER BY s.saved_at DESC, s.job_id DESC LIMIT ? OFFSET ?",
                (rs, rowNum) -> new SavedJob(rs.getLong("id"), rs.getString("slug"), rs.getString("title"),
                    rs.getString("name"), rs.getString("location"), rs.getTimestamp("saved_at").toInstant()),
                userId, now, pageable.getPageSize(), pageable.getOffset());
        return PageResponse.from(new PageImpl<>(rows, pageable, total));
    }

    @Transactional(readOnly = true)
    public boolean isSaved(long userId, long jobId) {
        return jdbc.queryForObject("SELECT COUNT(*) " + SAVED_PUBLIC_JOBS + " AND s.job_id = ?",
                Long.class, userId, Timestamp.from(Instant.now()), jobId) > 0;
    }

    @Transactional
    public void save(long userId, long jobId) {
        var now = Timestamp.from(Instant.now());
        int changed = jdbc.update("""
                INSERT INTO saved_jobs (user_id, job_id)
                SELECT ?, j.id FROM jobs j WHERE j.id = ? AND
                """ + " " + PUBLIC_JOB + " ON DUPLICATE KEY UPDATE saved_at = saved_jobs.saved_at",
                userId, jobId, now);
        // An unchanged row on a repeated PUT can report zero affected rows.
        if (changed == 0 && !isSaved(userId, jobId)) {
            throw new BusinessException(ErrorCode.JOB_NOT_FOUND);
        }
    }

    @Transactional
    public void remove(long userId, long jobId) {
        jdbc.update("DELETE FROM saved_jobs WHERE user_id = ? AND job_id = ?", userId, jobId);
    }
}
