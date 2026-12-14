package com.timviecnhanh.job.job.service;

import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.job.dto.request.AdminModerateJobRequest;
import com.timviecnhanh.job.job.dto.request.UpsertJobRequest;
import com.timviecnhanh.job.job.dto.response.JobResponse;
import com.timviecnhanh.job.job.enums.JobStatus;

/**
 * Giao diện nghiệp vụ quản lý vòng đời tin tuyển dụng (CRUD, gửi duyệt, đóng tin, kiểm duyệt Admin).
 */
public interface JobService {

    /**
     * Nhà tuyển dụng tạo tin tuyển dụng mới (khởi tạo ở trạng thái {@code DRAFT}, kèm danh sách {@code job_skills}).
     */
    JobResponse createJob(Long recruiterUserId, UpsertJobRequest request);

    /**
     * Nhà tuyển dụng cập nhật tin của chính mình; tự động tăng {@code version} khi sửa nội dung ảnh hưởng AI Matching.
     */
    JobResponse updateJob(Long recruiterUserId, Long jobId, UpsertJobRequest request);

    /**
     * Nhà tuyển dụng gửi tin nháp sang hàng đợi kiểm duyệt ({@code DRAFT -> PENDING_REVIEW}).
     */
    JobResponse submitJobForReview(Long recruiterUserId, Long jobId);

    /**
     * Nhà tuyển dụng đóng tin đang công khai ({@code PUBLISHED -> CLOSED}).
     */
    JobResponse closeJob(Long recruiterUserId, Long jobId);

    /**
     * Lấy danh sách tin tuyển dụng của chính nhà tuyển dụng (phân trang).
     */
    PageResponse<JobResponse> listMyJobs(Long recruiterUserId, int page, int size);

    /**
     * Quản trị viên xem danh sách tin tuyển dụng (lọc theo trạng thái, phân trang).
     */
    PageResponse<JobResponse> listJobsForAdmin(JobStatus status, int page, int size);

    /**
     * Quản trị viên duyệt đăng ({@code PUBLISHED}) hoặc ẩn ({@code HIDDEN}) tin tuyển dụng.
     */
    JobResponse moderateJob(Long jobId, AdminModerateJobRequest request);
}
