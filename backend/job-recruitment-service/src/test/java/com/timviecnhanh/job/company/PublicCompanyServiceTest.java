package com.timviecnhanh.job.company;

import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.enums.VerificationStatus;
import com.timviecnhanh.job.company.repository.CompanyRepository;
import com.timviecnhanh.job.company.service.PublicCompanyService;
import com.timviecnhanh.job.job.dto.response.JobResponse;
import com.timviecnhanh.job.job.enums.JobStatus;
import com.timviecnhanh.job.job.service.JobQueryService;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.*;

class PublicCompanyServiceTest {
    private final CompanyRepository companyRepository = mock(CompanyRepository.class);
    private final JobQueryService jobQueryService = mock(JobQueryService.class);
    private final PublicCompanyService service = new PublicCompanyService(companyRepository, jobQueryService);

    @Test
    void detailReturnsOnlyPublicCompanyDtoAndPagedJobs() {
        Company company = Company.builder()
                .id(22L)
                .name("Public QA Company")
                .taxCode("PRIVATE-TAX-CODE")
                .verificationStatus(VerificationStatus.VERIFIED)
                .build();
        JobResponse job = JobResponse.builder()
                .id(101L)
                .companyId(22L)
                .companyName("Public QA Company")
                .postedBy(700L)
                .title("Engineer")
                .slug("public-engineer")
                .status(JobStatus.PUBLISHED)
                .sourceUrl("https://private.example.test")
                .build();
        when(jobQueryService.searchPublishedJobsByCompany(22L, 0, 20))
                .thenReturn(PageResponse.from(new PageImpl<>(List.of(job))));
        when(companyRepository.findById(22L)).thenReturn(Optional.of(company));

        var result = service.detail(22L, 0, 20);

        assertThat(result.company().id()).isEqualTo(22L);
        assertThat(result.company().verified()).isTrue();
        assertThat(result.company().name()).isEqualTo("Public QA Company");
        assertThat(result.jobs().getContent()).singleElement()
                .satisfies(publicJob -> {
                    assertThat(publicJob.id()).isEqualTo(101L);
                    assertThat(publicJob.slug()).isEqualTo("public-engineer");
                });
        verify(jobQueryService).searchPublishedJobsByCompany(22L, 0, 20);
    }

    @Test
    void detailHidesCompanyWhenNoActivePublicJobsRemain() {
        when(jobQueryService.searchPublishedJobsByCompany(22L, 0, 20))
                .thenReturn(PageResponse.from(new PageImpl<>(List.of())));

        assertThatThrownBy(() -> service.detail(22L, 0, 20))
                .isInstanceOf(BusinessException.class)
                .extracting("errorCode").isEqualTo(ErrorCode.COMPANY_NOT_FOUND);

        verify(companyRepository, never()).findById(anyLong());
    }
}
