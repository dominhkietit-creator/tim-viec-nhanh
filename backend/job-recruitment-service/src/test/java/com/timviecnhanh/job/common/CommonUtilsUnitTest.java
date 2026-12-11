package com.timviecnhanh.job.common;

import com.timviecnhanh.job.common.dto.PageResponse;
import com.timviecnhanh.job.common.security.UserRole;
import com.timviecnhanh.job.common.util.SlugUtil;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Kiểm thử đơn vị cho các tiện ích chuẩn hóa tiếng Việt (SlugUtil), phân trang và vai trò người dùng.
 */
class CommonUtilsUnitTest {

    @Test
    @DisplayName("SlugUtil chuyển chính xác tiếng Việt có dấu, chữ đ/Đ và ký tự đặc biệt sang slug")
    void slugUtilShouldNormalizeVietnameseCorrectly() {
        assertThat(SlugUtil.toSlug("Thực tập sinh Backend Java Spring Boot"))
                .isEqualTo("thuc-tap-sinh-backend-java-spring-boot");
        assertThat(SlugUtil.toSlug("Lập trình viên Đa nền tảng — C++ / Next.js!"))
                .isEqualTo("lap-trinh-vien-da-nen-tang-c-next-js");
        assertThat(SlugUtil.toSlug("  Giao tiếp  ")).isEqualTo("giao-tiep");
        assertThat(SlugUtil.toSlug("   ")).isEmpty();
        assertThat(SlugUtil.toSlug(null)).isEmpty();
    }

    @Test
    @DisplayName("PageResponse giới hạn kích thước trang tối đa 50 và không cho số trang âm")
    void pageResponseShouldSanitizeInputs() {
        assertThat(PageResponse.sanitizeSize(0)).isEqualTo(PageResponse.DEFAULT_PAGE_SIZE);
        assertThat(PageResponse.sanitizeSize(200)).isEqualTo(PageResponse.MAX_PAGE_SIZE);
        assertThat(PageResponse.sanitizePage(-3)).isZero();
    }

    @Test
    @DisplayName("UserRole.fromHeader phân tích đúng vai trò có hoặc không có tiền tố ROLE_")
    void userRoleFromHeaderShouldParseCorrectly() {
        assertThat(UserRole.fromHeader("RECRUITER")).isEqualTo(UserRole.RECRUITER);
        assertThat(UserRole.fromHeader("ROLE_ADMIN")).isEqualTo(UserRole.ADMIN);
        assertThat(UserRole.fromHeader("candidate")).isEqualTo(UserRole.CANDIDATE);
        assertThat(UserRole.fromHeader("INVALID")).isNull();
    }
}
