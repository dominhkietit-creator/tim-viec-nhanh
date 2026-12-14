package com.timviecnhanh.job.job.dto.response;

import com.timviecnhanh.job.job.enums.EducationLevel;
import com.timviecnhanh.job.job.enums.JobLevel;
import com.timviecnhanh.job.job.enums.RiskLevel;
import com.timviecnhanh.job.job.enums.WorkType;
import lombok.Builder;

import java.util.List;

/**
 * Hợp đồng DTO nội bộ cho {@code GET /internal/jobs/published-summary} (Tài liệu Mục 6.2 — STT 3).
 * Cung cấp đầy đủ thông tin chuẩn hóa (kèm {@code version}, kỹ năng bắt buộc & ưu tiên)
 * để {@code ai-service} đối sánh CV–JD và kiểm tra Cache Snapshot.
 */
@Builder
public record JobSnapshotDTO(
        Long jobId,
        Integer version,
        String title,
        Long companyId,
        String companyName,
        JobLevel level,
        WorkType workType,
        String location,
        Integer salaryMin,
        Integer salaryMax,
        EducationLevel minEducation,
        Integer minExperienceMonths,
        RiskLevel riskLevel,
        List<Long> requiredSkillIds,
        List<Long> preferredSkillIds
) {
}
