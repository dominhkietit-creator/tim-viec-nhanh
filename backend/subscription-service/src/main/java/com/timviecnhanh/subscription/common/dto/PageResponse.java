package com.timviecnhanh.subscription.common.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import org.springframework.data.domain.Page;

import java.util.List;

/**
 * Định dạng phản hồi phân trang chuẩn cho các API danh sách.
 * Luôn giới hạn kích thước trang tối đa ({@link #MAX_PAGE_SIZE}) để tránh truy vấn nặng.
 *
 * @param <T> Kiểu phần tử trong trang.
 */
@Getter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PageResponse<T> {

    /** Số lượng bản ghi tối đa cho phép trên mỗi trang để bảo vệ hiệu năng CSDL. */
    public static final int MAX_PAGE_SIZE = 50;
    public static final int DEFAULT_PAGE_SIZE = 20;

    private List<T> content;
    private int page;
    private int size;
    private long totalElements;
    private int totalPages;
    private boolean last;

    /**
     * Chuyển đổi từ {@link Page} của Spring Data sang {@link PageResponse}.
     */
    public static <T> PageResponse<T> from(Page<T> springPage) {
        return PageResponse.<T>builder()
                .content(springPage.getContent())
                .page(springPage.getNumber())
                .size(springPage.getSize())
                .totalElements(springPage.getTotalElements())
                .totalPages(springPage.getTotalPages())
                .last(springPage.isLast())
                .build();
    }

    /**
     * Chuẩn hóa tham số {@code size} nằm trong khoảng an toàn [1, MAX_PAGE_SIZE].
     */
    public static int sanitizeSize(int requestedSize) {
        if (requestedSize <= 0) {
            return DEFAULT_PAGE_SIZE;
        }
        return Math.min(requestedSize, MAX_PAGE_SIZE);
    }

    /**
     * Chuẩn hóa tham số {@code page} không âm.
     */
    public static int sanitizePage(int requestedPage) {
        return Math.max(requestedPage, 0);
    }
}
