package com.timviecnhanh.job.job.dto.request;

import com.timviecnhanh.job.job.enums.EducationLevel;
import com.timviecnhanh.job.job.enums.JobLevel;
import com.timviecnhanh.job.job.enums.WorkType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

/**
 * Dữ liệu đầu vào khi Nhà tuyển dụng tạo mới hoặc cập nhật tin tuyển dụng ({@code POST/PUT /api/jobs}).
 */
public record UpsertJobRequest(
        @NotBlank(message = "Tiêu đề công việc không được để trống")
        @Size(max = 200, message = "Tiêu đề tối đa 200 ký tự")
        String title,

        @NotBlank(message = "Mô tả công việc không được để trống")
        @Size(max = 10000, message = "Mô tả công việc tối đa 10000 ký tự")
        String description,

        @NotBlank(message = "Yêu cầu chuyên môn không được để trống")
        @Size(max = 10000, message = "Yêu cầu chuyên môn tối đa 10000 ký tự")
        String requirements,

        @Size(max = 5000, message = "Quyền lợi tối đa 5000 ký tự")
        String benefits,

        @NotNull(message = "Cấp bậc vị trí (level) không được để trống")
        JobLevel level,

        @NotNull(message = "Hình thức làm việc (workType) không được để trống")
        WorkType workType,

        @NotBlank(message = "Địa điểm làm việc không được để trống")
        @Size(max = 100, message = "Địa điểm làm việc tối đa 100 ký tự")
        String location,

        @Min(value = 0, message = "Mức lương tối thiểu không được âm")
        Integer salaryMin,

        @Min(value = 0, message = "Mức lương tối đa không được âm")
        Integer salaryMax,

        Boolean salaryNegotiable,

        EducationLevel minEducation,

        @Min(value = 0, message = "Số tháng kinh nghiệm tối thiểu không được âm")
        @Max(value = 600, message = "Số tháng kinh nghiệm tối đa là 600")
        Integer minExperienceMonths,

        @Size(max = 500, message = "Liên kết nguồn kiểm chứng tối đa 500 ký tự")
        @Pattern(regexp = "^$|^https?://.*", message = "sourceUrl phải bắt đầu bằng http:// hoặc https://")
        String sourceUrl,

        Instant expiresAt,

        @Size(max = 30, message = "Mỗi tin tuyển dụng tối đa 30 kỹ năng")
        List<@Valid JobSkillItemRequest> skills,

        @Size(max = 20, message = "Mỗi tin tuyển dụng tối đa 20 bậc lương")
        List<@Valid SalaryTierRequest> salaryTiers,

        @Size(max = 120, message = "Ngành nghề tối đa 120 ký tự")
        String industry,

        @Min(value = 1, message = "Số lượng tuyển tối thiểu là 1")
        @Max(value = 1000, message = "Số lượng tuyển tối đa là 1000")
        Integer headcount,

        Integer expectedVersion
) {
    public UpsertJobRequest(
            String title, String description, String requirements, String benefits,
            JobLevel level, WorkType workType, String location, Integer salaryMin, Integer salaryMax,
            Boolean salaryNegotiable, EducationLevel minEducation, Integer minExperienceMonths,
            String sourceUrl, Instant expiresAt, List<JobSkillItemRequest> skills
    ) {
        this(title, description, requirements, benefits, level, workType, location, salaryMin, salaryMax,
                salaryNegotiable, minEducation, minExperienceMonths, sourceUrl, expiresAt, skills, null, null, 1, null);
    }

    public UpsertJobRequest(
            String title, String description, String requirements, String benefits,
            JobLevel level, WorkType workType, String location, Integer salaryMin, Integer salaryMax,
            Boolean salaryNegotiable, EducationLevel minEducation, Integer minExperienceMonths,
            String sourceUrl, Instant expiresAt, List<JobSkillItemRequest> skills,
            List<SalaryTierRequest> salaryTiers
    ) {
        this(title, description, requirements, benefits, level, workType, location, salaryMin, salaryMax,
                salaryNegotiable, minEducation, minExperienceMonths, sourceUrl, expiresAt, skills, salaryTiers, null, 1, null);
    }

    public UpsertJobRequest(
            String title, String description, String requirements, String benefits,
            JobLevel level, WorkType workType, String location, Integer salaryMin, Integer salaryMax,
            Boolean salaryNegotiable, EducationLevel minEducation, Integer minExperienceMonths,
            String sourceUrl, Instant expiresAt, List<JobSkillItemRequest> skills,
            List<SalaryTierRequest> salaryTiers, String industry, Integer headcount
    ) {
        this(title, description, requirements, benefits, level, workType, location, salaryMin, salaryMax,
                salaryNegotiable, minEducation, minExperienceMonths, sourceUrl, expiresAt, skills, salaryTiers, industry, headcount, null);
    }
}
