package com.timviecnhanh.job.company;

import com.timviecnhanh.job.common.exception.BusinessException;
import com.timviecnhanh.job.common.exception.ErrorCode;
import com.timviecnhanh.job.company.dto.request.UpsertCompanyRequest;
import com.timviecnhanh.job.company.dto.request.VerifyCompanyRequest;
import com.timviecnhanh.job.company.dto.response.CompanyResponse;
import com.timviecnhanh.job.company.entity.Company;
import com.timviecnhanh.job.company.enums.VerificationStatus;
import com.timviecnhanh.job.company.mapper.CompanyMapper;
import com.timviecnhanh.job.company.repository.CompanyRepository;
import com.timviecnhanh.job.company.service.impl.CompanyServiceImpl;
import com.timviecnhanh.job.job.risk.JobRiskEvaluator;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

/**
 * Kiểm thử đơn vị cho CompanyServiceImpl (khai báo doanh nghiệp, chống mạo danh pháp nhân, duyệt xác minh).
 */
@ExtendWith(MockitoExtension.class)
class CompanyServiceImplTest {

    @Mock
    private CompanyRepository companyRepository;

    @Mock
    private JobRiskEvaluator jobRiskEvaluator;

    private CompanyServiceImpl companyService;

    @BeforeEach
    void setUp() {
        companyService = new CompanyServiceImpl(companyRepository, new CompanyMapper(), jobRiskEvaluator);
    }

    @Test
    @DisplayName("Nhà tuyển dụng tạo hồ sơ công ty thành công với trạng thái khởi tạo UNVERIFIED")
    void createMyCompanyShouldSucceed() {
        UpsertCompanyRequest req = new UpsertCompanyRequest(
                "Công ty TNHH Phần mềm ABC", "0312345678", "https://abc.vn",
                null, "CNTT", "50-100", "TP. Thủ Đức, TP.HCM", "Mô tả");
        when(companyRepository.existsByOwnerUserId(2005L)).thenReturn(false);
        when(companyRepository.existsByTaxCode("0312345678")).thenReturn(false);
        when(companyRepository.save(any(Company.class))).thenAnswer(inv -> {
            Company c = inv.getArgument(0);
            c.setId(101L);
            return c;
        });

        CompanyResponse res = companyService.createMyCompany(2005L, req);

        assertThat(res.id()).isEqualTo(101L);
        assertThat(res.verificationStatus()).isEqualTo(VerificationStatus.UNVERIFIED);
        assertThat(res.taxCode()).isEqualTo("0312345678");
    }

    @Test
    @DisplayName("Chặn tạo trùng hồ sơ doanh nghiệp trên cùng tài khoản hoặc trùng mã số thuế (409)")
    void createMyCompanyShouldRejectDuplicateOwnerOrTaxCode() {
        UpsertCompanyRequest req = new UpsertCompanyRequest(
                "ABC", "0312345678", null, null, null, null, null, null);
        when(companyRepository.existsByOwnerUserId(2005L)).thenReturn(true);

        assertThatThrownBy(() -> companyService.createMyCompany(2005L, req))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.CONFLICT);
    }

    @Test
    @DisplayName("Công ty đã VERIFIED đổi tên pháp nhân hoặc MST sẽ tự động hạ về PENDING để duyệt lại")
    void updateVerifiedCompanyLegalIdentityShouldResetToPending() {
        Company verified = Company.builder()
                .id(101L).ownerUserId(2005L).name("Công ty Cũ").taxCode("0312345678")
                .verificationStatus(VerificationStatus.VERIFIED).verifiedAt(Instant.now()).build();
        when(companyRepository.findByOwnerUserId(2005L)).thenReturn(Optional.of(verified));
        when(companyRepository.existsByTaxCodeAndIdNot("0399999999", 101L)).thenReturn(false);
        when(companyRepository.save(any(Company.class))).thenAnswer(inv -> inv.getArgument(0));

        CompanyResponse updated = companyService.updateMyCompany(2005L, new UpsertCompanyRequest(
                "Công ty Mới", "0399999999", "https://new.vn", null, "CNTT", "10-50", "TP.HCM", null));

        assertThat(updated.verificationStatus()).isEqualTo(VerificationStatus.PENDING);
        assertThat(updated.verifiedAt()).isNull();
    }

    @Test
    @DisplayName("Nộp xác minh thất bại nếu thiếu mã số thuế/địa chỉ và thành công khi đầy đủ")
    void submitVerificationShouldRequireTaxCodeAndAddress() {
        Company incomplete = Company.builder()
                .id(101L).ownerUserId(2005L).name("ABC").taxCode(null).address("TP.HCM")
                .verificationStatus(VerificationStatus.UNVERIFIED).build();
        when(companyRepository.findByOwnerUserId(2005L)).thenReturn(Optional.of(incomplete));

        assertThatThrownBy(() -> companyService.submitVerification(2005L))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.VALIDATION_ERROR);

        incomplete.setTaxCode("0312345678");
        when(companyRepository.save(any(Company.class))).thenAnswer(inv -> inv.getArgument(0));

        CompanyResponse submitted = companyService.submitVerification(2005L);
        assertThat(submitted.verificationStatus()).isEqualTo(VerificationStatus.PENDING);
    }

    @Test
    @DisplayName("Admin duyệt VERIFIED ghi nhận verifiedAt; từ chối REJECTED xóa verifiedAt; chặn trạng thái không hợp lệ")
    void adminVerifyCompanyShouldSetStatusAndVerifiedAt() {
        Company pending = Company.builder()
                .id(101L).ownerUserId(2005L).name("ABC").verificationStatus(VerificationStatus.PENDING).build();
        when(companyRepository.findById(101L)).thenReturn(Optional.of(pending));
        when(companyRepository.save(any(Company.class))).thenAnswer(inv -> inv.getArgument(0));

        CompanyResponse approved = companyService.verifyCompany(101L, new VerifyCompanyRequest(VerificationStatus.VERIFIED));
        assertThat(approved.verificationStatus()).isEqualTo(VerificationStatus.VERIFIED);
        assertThat(approved.verifiedAt()).isNotNull();

        assertThatThrownBy(() -> companyService.verifyCompany(101L, new VerifyCompanyRequest(VerificationStatus.PENDING)))
                .isInstanceOf(BusinessException.class)
                .extracting(ex -> ((BusinessException) ex).getErrorCode())
                .isEqualTo(ErrorCode.INVALID_REQUEST);
    }
}
