package com.timviecnhanh.job.job;

import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.job.risk.JobRiskContext;
import com.timviecnhanh.job.job.risk.rules.FeeRequestKeywordRiskRule;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import static org.assertj.core.api.Assertions.assertThat;

class FeeRequestKeywordRiskRuleTest {
    private final FeeRequestKeywordRiskRule rule = new FeeRequestKeywordRiskRule();

    @ParameterizedTest
    @ValueSource(strings={"Không thu phí", "Không yêu cầu ứng viên đặt cọc",
            "KHONG CAN DONG PHI", "Miễn phí hồ sơ", "Không phải nộp tiền",
            "Không yêu cầu chuyển khoản tiền giữ chỗ", "Nhân viên ngân hàng xử lý chuyển khoản nội bộ"})
    void explicitDenialsDoNotRaiseFeeSignal(String text) {
        var job = Job.builder().description(text).build();
        assertThat(rule.evaluate(new JobRiskContext(job,null,0))).isEmpty();
    }

    @ParameterizedTest
    @ValueSource(strings={"DAT   COC 500k", "Chuyển\ntiền trước", "Không thu phí nhưng phải nộp tiền",
            "Không đặt cọc. Yêu cầu đóng phí", "Phí hồ sơ 100k", "Phải chuyển khoản tiền giữ chỗ trước phỏng vấn"})
    void detectsRequestsEvenAfterAnUnrelatedDenial(String text) {
        var job = Job.builder().title(text).build();
        var signal = rule.evaluate(new JobRiskContext(job,null,0)).orElseThrow();
        assertThat(signal.score()).isEqualTo(4);
        assertThat(signal.signalMessage()).contains("Tiêu đề");
    }
}
