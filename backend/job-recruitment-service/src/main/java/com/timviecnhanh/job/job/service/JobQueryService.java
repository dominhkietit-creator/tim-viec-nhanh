package com.timviecnhanh.job.job.service;

import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.job.dto.request.JobSearchCriteria;
import com.timviecnhanh.job.job.dto.response.JobResponse;
import com.timviecnhanh.job.job.dto.response.JobSnapshotDTO;

import java.util.List;

/**
 * Giao diện nghiệp vụ truy vấn công khai kho tin tuyển dụng và cung cấp snapshot cho {@code ai-service}.
 */
public interface JobQueryService {

    /**
     * Tìm kiếm toàn văn & lọc đa tiêu chí các tin tuyển dụng đang {@code PUBLISHED} và còn hạn.
     */
    PageResponse<JobResponse> searchPublishedJobs(JobSearchCriteria criteria);

    PageResponse<JobResponse> searchPublishedJobsByCompany(Long companyId, int page, int size);

    /**
     * Xem chi tiết một tin tuyển dụng công khai theo đường dẫn SEO {@code slug}.
     */
    JobResponse getPublishedJobBySlug(String slug);

    /**
     * Lấy danh sách tóm tắt các tin đang {@code PUBLISHED} còn hạn cho {@code ai-service} (Mục 6.2 STT 3).
     */
    List<JobSnapshotDTO> getPublishedSnapshotsForAi();
}
