package com.timviecnhanh.job.dashboard.service;

import com.timviecnhanh.job.dashboard.dto.response.AdminDashboardSummaryResponse;
import com.timviecnhanh.job.company.enums.VerificationStatus;
import com.timviecnhanh.job.company.repository.CompanyRepository;
import com.timviecnhanh.job.application.repository.ApplicationRepository;
import com.timviecnhanh.job.job.repository.JobRepository;
import com.timviecnhanh.job.report.enums.ReportStatus;
import com.timviecnhanh.job.report.repository.JobReportRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

@Service
@RequiredArgsConstructor
public class AdminDashboardSummaryService {
    private final CompanyRepository companyRepository;
    private final JobRepository jobRepository;
    private final ApplicationRepository applicationRepository;
    private final JobReportRepository reportRepository;

    @Transactional(readOnly = true)
    public AdminDashboardSummaryResponse getSummary() {
        Instant asOf = Instant.now();
        long verified = companyRepository.countByVerificationStatus(VerificationStatus.VERIFIED);
        long pending = companyRepository.countByVerificationStatus(VerificationStatus.PENDING);
        long needsDocuments =
                companyRepository.countByVerificationStatus(VerificationStatus.NEEDS_ADDITIONAL_DOCUMENTS);
        long rejected = companyRepository.countByVerificationStatus(VerificationStatus.REJECTED);
        long unverified = companyRepository.countByVerificationStatus(VerificationStatus.UNVERIFIED);

        return new AdminDashboardSummaryResponse(
                "PARTIAL",
                asOf,
                new AdminDashboardSummaryResponse.CompanyCounts(
                        verified + pending + needsDocuments + rejected + unverified,
                        verified, pending, needsDocuments, rejected, unverified),
                jobRepository.getAdminJobSummary(asOf),
                applicationRepository.count(),
                reportRepository.countByStatusIn(List.of(ReportStatus.OPEN, ReportStatus.REVIEWED)),
                List.of("accountsByRole", "aiUsage", "revenue"));
    }
}
