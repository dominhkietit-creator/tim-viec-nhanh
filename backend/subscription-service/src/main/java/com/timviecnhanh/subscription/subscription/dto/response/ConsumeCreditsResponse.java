package com.timviecnhanh.subscription.subscription.dto.response;

import lombok.Builder;

/**
 * Kết quả trả về sau khi trừ AI Credits nguyên tử thành công.
 */
@Builder
public record ConsumeCreditsResponse(
        Long userId,
        Integer consumedAmount,
        Integer remainingCredits
) {
}
