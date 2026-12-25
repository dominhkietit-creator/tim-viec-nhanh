package com.timviecnhanh.job.application.service;

import com.timviecnhanh.job.application.dto.request.ApplyJobRequest;
import com.timviecnhanh.job.application.dto.request.BulkUpdateApplicationsRequest;
import com.timviecnhanh.job.application.dto.request.UpdateApplicationAtsRequest;
import com.timviecnhanh.job.application.dto.request.UpdateApplicationStatusRequest;
import com.timviecnhanh.job.application.dto.response.ApplicationDetailResponse;
import com.timviecnhanh.job.application.dto.response.ApplicationResponse;
import com.timviecnhanh.job.application.enums.ApplicationStatus;
import com.timviecnhanh.job.application.dto.response.ApplicationCvSnapshotResponse;
import com.timviecnhanh.job.application.dto.response.BulkUpdateApplicationsResponse;
import com.timviecnhanh.job.common.dto.PageResponse;

/**
 * Dịch vụ nghiệp vụ quản lý quy trình ứng tuyển và hệ thống ATS cho Nhà tuyển dụng (FR-06).
 */
public interface ApplicationService {

    ApplicationResponse applyToJob(Long jobId, Long candidateUserId, ApplyJobRequest request);

    PageResponse<ApplicationResponse> listMyApplications(Long candidateUserId, int page, int size);
    PageResponse<ApplicationResponse> listMyApplications(
            Long candidateUserId, int page, int size,
            String keyword, ApplicationStatus status, String sort);

    ApplicationResponse withdrawApplication(Long applicationId, Long candidateUserId);

    PageResponse<ApplicationResponse> listJobApplicationsForRecruiter(Long jobId, Long recruiterUserId, int page, int size);

    PageResponse<ApplicationResponse> listApplicationsForRecruiter(
            Long recruiterUserId, Long jobId, com.timviecnhanh.job.application.enums.ApplicationStatus status,
            String keyword, int page, int size);

    ApplicationResponse updateApplicationStatusByRecruiter(Long applicationId, Long recruiterUserId, UpdateApplicationStatusRequest request);

    ApplicationDetailResponse getApplicationDetailForRecruiter(Long applicationId, Long recruiterUserId);

    byte[] downloadApplicationCvForRecruiter(Long applicationId, Long recruiterUserId);
    ApplicationCvSnapshotResponse getApplicationCvSnapshotForRecruiter(
            Long applicationId, Long recruiterUserId);

    ApplicationResponse updateApplicationAtsByRecruiter(Long applicationId, Long recruiterUserId, UpdateApplicationAtsRequest request);

    BulkUpdateApplicationsResponse bulkUpdateApplicationsByRecruiter(Long recruiterUserId, BulkUpdateApplicationsRequest request);
}
