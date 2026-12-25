package com.timviecnhanh.job.job;

import com.timviecnhanh.job.job.entity.Job;
import com.timviecnhanh.job.job.risk.JobRiskContext;
import com.timviecnhanh.job.job.risk.rules.CredentialRequestRiskRule;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

import static org.assertj.core.api.Assertions.assertThat;

class CredentialRequestRiskRuleTest {
    private final CredentialRequestRiskRule rule=new CredentialRequestRiskRule();

    @ParameterizedTest
    @ValueSource(strings={
            "Tuyệt đối không cung cấp OTP",
            "Không yêu cầu mật khẩu",
            "Không chia sẻ mã PIN",
            "Không cần cung cấp CVV",
            "Mã xác thực chỉ được nhập trong ứng dụng chính thức"
    })
    void denialsDoNotRaiseSensitiveInformationSignal(String text) {
        assertThat(rule.evaluate(new JobRiskContext(
                Job.builder().description(text).build(),null,0))).isEmpty();
    }

    @ParameterizedTest
    @ValueSource(strings={
            "Ứng viên gửi OTP cho nhà tuyển dụng",
            "Cung cấp mật khẩu tài khoản để xác minh",
            "Chia sẻ mã PIN ngân hàng",
            "Gửi thông tin thẻ và CVV"
    })
    void explicitSensitiveRequestsRaiseSignal(String text) {
        var finding=rule.evaluate(new JobRiskContext(
                Job.builder().description(text).build(),null,0)).orElseThrow();
        assertThat(finding.score()).isEqualTo(4);
        assertThat(finding.signalCode()).isEqualTo("SENSITIVE_INFORMATION_REQUEST");
    }
}
