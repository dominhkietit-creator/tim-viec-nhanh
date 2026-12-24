package com.timviecnhanh.job.job.controller;

import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.job.dto.request.JobSearchCriteria;
import com.timviecnhanh.job.job.dto.response.PublicJobResponse;
import com.timviecnhanh.job.job.enums.JobLevel;
import com.timviecnhanh.job.job.enums.RiskLevel;
import com.timviecnhanh.job.job.enums.WorkType;
import com.timviecnhanh.job.job.service.JobQueryService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

/**
 * Bộ điều khiển công khai tìm kiếm, lọc và xem chi tiết tin tuyển dụng (Tài liệu 6.1 — STT 8).
 */
@RestController
@RequestMapping("/api/jobs")
@RequiredArgsConstructor
public class PublicJobController {

    private final JobQueryService jobQueryService;

    @GetMapping
    public ApiResponse<PageResponse<PublicJobResponse>> searchJobs(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) JobLevel level,
            @RequestParam(required = false) WorkType workType,
            @RequestParam(required = false) String location,
            @RequestParam(required = false) RiskLevel riskLevel,
            @RequestParam(required = false) Integer salaryMin,
            @RequestParam(required = false) Integer salaryMax,
            @RequestParam(required = false) Integer experienceMinMonths,
            @RequestParam(required = false) Integer experienceMaxMonths,
            @RequestParam(required = false) Integer postedWithinDays,
            @RequestParam(required = false) String industry,
            @RequestParam(required = false) Long skillId,
            @RequestParam(defaultValue = "latest") String sortBy,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {

        JobSearchCriteria criteria = JobSearchCriteria.builder()
                .keyword(keyword)
                .level(level)
                .workType(workType)
                .location(location)
                .riskLevel(riskLevel)
                .salaryMin(salaryMin)
                .salaryMax(salaryMax)
                .experienceMinMonths(experienceMinMonths)
                .experienceMaxMonths(experienceMaxMonths)
                .postedWithinDays(postedWithinDays)
                .industry(industry)
                .skillId(skillId)
                .sortBy(sortBy)
                .page(page)
                .size(size)
                .build();
        return ApiResponse.ok(PublicJobResponse.pageFrom(jobQueryService.searchPublishedJobs(criteria)));
    }

    @GetMapping("/{slug}")
    public ApiResponse<PublicJobResponse> getBySlug(@PathVariable String slug) {
        return ApiResponse.ok(PublicJobResponse.from(jobQueryService.getPublishedJobBySlug(slug)));
    }
}
