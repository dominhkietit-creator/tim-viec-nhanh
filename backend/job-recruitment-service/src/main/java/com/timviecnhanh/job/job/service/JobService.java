package com.timviecnhanh.job.job.service;

import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.job.dto.request.AdminModerateJobRequest;
import com.timviecnhanh.job.job.dto.request.BulkCloseJobsRequest;
import com.timviecnhanh.job.job.dto.request.ExtendJobRequest;
import com.timviecnhanh.job.job.dto.request.UpsertJobRequest;
import com.timviecnhanh.job.job.dto.response.BulkCloseJobsResponse;
import com.timviecnhanh.job.job.dto.response.AdminJobSummaryResponse;
import com.timviecnhanh.job.job.dto.response.JobDetailWorkspaceResponse;
import com.timviecnhanh.job.job.dto.response.JobResponse;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.enums.RiskLevel;

/**
 * Giao diện nghiệp vụ quản lý vòng đời tin tuyển dụng V2 (CRUD, sao chép, gửi duyệt, mở lại, gia hạn, đóng tin, chi tiết & kiểm duyệt).
 */
public interface JobService {

    JobResponse createJob(Long recruiterUserId, UpsertJobRequest request);

    JobResponse updateJob(Long recruiterUserId, Long jobId, UpsertJobRequest request);

    JobResponse duplicateJob(Long recruiterUserId, Long jobId);

    JobResponse submitJobForReview(Long recruiterUserId, Long jobId);

    JobResponse reopenJob(Long recruiterUserId, Long jobId, ExtendJobRequest request);

    JobResponse extendJob(Long recruiterUserId, Long jobId, ExtendJobRequest request);

    JobResponse closeJob(Long recruiterUserId, Long jobId);

    BulkCloseJobsResponse bulkCloseJobs(Long recruiterUserId, BulkCloseJobsRequest request);

    JobDetailWorkspaceResponse getJobDetailForRecruiter(Long recruiterUserId, Long jobId);

    PageResponse<JobResponse> listMyJobs(Long recruiterUserId, int page, int size);

    default PageResponse<JobResponse> listMyJobs(
            Long recruiterUserId, JobStatus status, String keyword, String sort, int page, int size) {
        return listMyJobs(recruiterUserId, status, null, keyword, sort, page, size);
    }

    default PageResponse<JobResponse> listMyJobs(
            Long recruiterUserId, JobStatus status, Boolean expired, String keyword, String sort, int page, int size) {
        return listMyJobs(recruiterUserId, page, size);
    }

    PageResponse<JobResponse> listJobsForAdmin(JobStatus status, int page, int size);

    default PageResponse<JobResponse> listJobsForAdmin(
            JobStatus status, String keyword, int page, int size) {
        return listJobsForAdmin(status, page, size);
    }

    default PageResponse<JobResponse> listJobsForAdmin(
            JobStatus status, String keyword, RiskLevel riskLevel, int page, int size) {
        return listJobsForAdmin(status, keyword, page, size);
    }

    AdminJobSummaryResponse getAdminJobSummary();

    JobResponse moderateJob(Long jobId, AdminModerateJobRequest request);

    default JobResponse moderateJob(Long jobId, AdminModerateJobRequest request, Long adminUserId) {
        return moderateJob(jobId, request);
    }
}
