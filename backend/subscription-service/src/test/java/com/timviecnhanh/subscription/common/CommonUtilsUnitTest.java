package com.timviecnhanh.subscription.common;

import com.timviecnhanh.subscription.common.dto.PageResponse;
import com.timviecnhanh.subscription.common.security.UserRole;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Kiểm thử đơn vị cho các tiện ích phân trang và phân tích vai trò người dùng.
 */
class CommonUtilsUnitTest {

    @Test
    @DisplayName("PageResponse.sanitizeSize giới hạn tối đa MAX_PAGE_SIZE và xử lý giá trị <= 0")
    void sanitizeSizeShouldBoundValues() {
        assertThat(PageResponse.sanitizeSize(0)).isEqualTo(PageResponse.DEFAULT_PAGE_SIZE);
        assertThat(PageResponse.sanitizeSize(-10)).isEqualTo(PageResponse.DEFAULT_PAGE_SIZE);
        assertThat(PageResponse.sanitizeSize(15)).isEqualTo(15);
        assertThat(PageResponse.sanitizeSize(500)).isEqualTo(PageResponse.MAX_PAGE_SIZE);
    }

    @Test
    @DisplayName("PageResponse.sanitizePage không cho phép số trang âm")
    void sanitizePageShouldPreventNegative() {
        assertThat(PageResponse.sanitizePage(-1)).isZero();
        assertThat(PageResponse.sanitizePage(3)).isEqualTo(3);
    }

    @Test
    @DisplayName("UserRole.fromHeader hỗ trợ cả dạng thường, chữ thường và tiền tố ROLE_")
    void userRoleFromHeaderShouldParseCorrectly() {
        assertThat(UserRole.fromHeader("CANDIDATE")).isEqualTo(UserRole.CANDIDATE);
        assertThat(UserRole.fromHeader("recruiter")).isEqualTo(UserRole.RECRUITER);
        assertThat(UserRole.fromHeader("ROLE_ADMIN")).isEqualTo(UserRole.ADMIN);
        assertThat(UserRole.fromHeader("UNKNOWN")).isNull();
        assertThat(UserRole.fromHeader("  ")).isNull();
        assertThat(UserRole.fromHeader(null)).isNull();
    }
}
