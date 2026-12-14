package com.timviecnhanh.job.internal.controller;

import com.timviecnhanh.job.common.dto.ApiResponse;
import com.timviecnhanh.job.job.dto.response.JobSnapshotDTO;
import com.timviecnhanh.job.job.service.JobQueryService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/**
 * API nội bộ cung cấp danh sách tin tuyển dụng đang {@code PUBLISHED} cho {@code ai-service}
 * phục vụ đối sánh CV–JD và kiểm tra Cache Version Snapshot (Tài liệu Mục 6.2 — STT 3).
 * Bắt buộc kèm header {@code X-Internal-Token}.
 */
@RestController
@RequestMapping("/internal/jobs")
@RequiredArgsConstructor
public class InternalJobController {

    private final JobQueryService jobQueryService;

    @GetMapping("/published-summary")
    public ApiResponse<List<JobSnapshotDTO>> getPublishedSummary() {
        return ApiResponse.ok(jobQueryService.getPublishedSnapshotsForAi());
    }
}
