package com.timviecnhanh.subscription.payment;

import com.timviecnhanh.subscription.common.dto.PageResponse;
import com.timviecnhanh.subscription.common.exception.GlobalExceptionHandler;
import com.timviecnhanh.subscription.common.security.SecurityConstants;
import com.timviecnhanh.subscription.config.SecurityConfig;
import com.timviecnhanh.subscription.payment.controller.PaymentController;
import com.timviecnhanh.subscription.payment.controller.SandboxPaymentController;
import com.timviecnhanh.subscription.payment.dto.response.CheckoutResponse;
import com.timviecnhanh.subscription.payment.dto.response.PaymentTransactionResponse;
import com.timviecnhanh.subscription.payment.dto.response.WebhookResultResponse;
import com.timviecnhanh.subscription.payment.enums.PaymentMethod;
import com.timviecnhanh.subscription.payment.enums.PaymentStatus;
import com.timviecnhanh.subscription.payment.service.PaymentService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Kiểm thử WebMvc cho PaymentController (/api/payments/checkout và /api/payments/me).
 */
@WebMvcTest(controllers = {PaymentController.class, SandboxPaymentController.class})
@Import({SecurityConfig.class, GlobalExceptionHandler.class})
@ActiveProfiles("test")
class PaymentControllerWebMvcTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private PaymentService paymentService;

    @Test
    @DisplayName("POST /api/payments/checkout trả về 401 khi chưa đăng nhập")
    void checkoutWithoutAuthShouldReturn401() throws Exception {
        mockMvc.perform(post("/api/payments/checkout")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"planCode\":\"PRO_STUDENT_MONTHLY\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("SUB_401"));
    }

    @Test
    @DisplayName("POST /api/payments/checkout chặn 403 đối với vai trò ADMIN")
    void checkoutAsAdminShouldReturn403() throws Exception {
        mockMvc.perform(post("/api/payments/checkout")
                        .header(SecurityConstants.HEADER_USER_ID, "1")
                        .header(SecurityConstants.HEADER_USER_ROLE, "ADMIN")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"planCode\":\"PRO_STUDENT_MONTHLY\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("SUB_403"));
    }

    @Test
    @DisplayName("POST /api/payments/checkout trả về 400 khi thiếu planCode")
    void checkoutWithBlankPlanCodeShouldReturn400() throws Exception {
        mockMvc.perform(post("/api/payments/checkout")
                        .header(SecurityConstants.HEADER_USER_ID, "1001")
                        .header(SecurityConstants.HEADER_USER_ROLE, "CANDIDATE")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"planCode\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("SUB_400_VALIDATION"))
                .andExpect(jsonPath("$.data.planCode").exists());
    }

    @Test
    @DisplayName("POST /api/payments/checkout thành công trả về 201 kèm orderCode và paymentUrl")
    void checkoutAsCandidateShouldReturn201() throws Exception {
        CheckoutResponse res = CheckoutResponse.builder()
                .transactionId(5001L)
                .orderCode("TVN20261208ABCDEF1234")
                .planCode("PRO_STUDENT_MONTHLY")
                .amountVnd(39000)
                .paymentMethod(PaymentMethod.SANDBOX)
                .status(PaymentStatus.PENDING)
                .paymentUrl("http://localhost:3000/pricing/result?orderCode=TVN20261208ABCDEF1234")
                .build();
        when(paymentService.checkout(any(), any())).thenReturn(res);

        mockMvc.perform(post("/api/payments/checkout")
                        .header(SecurityConstants.HEADER_USER_ID, "1001")
                        .header(SecurityConstants.HEADER_USER_ROLE, "CANDIDATE")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"planCode\":\"PRO_STUDENT_MONTHLY\",\"paymentMethod\":\"SANDBOX\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.orderCode").value("TVN20261208ABCDEF1234"))
                .andExpect(jsonPath("$.data.status").value("PENDING"));
    }

    @Test
    @DisplayName("GET /api/payments/me trả về danh sách giao dịch cá nhân")
    void getMyPaymentsShouldReturn200() throws Exception {
        PageResponse<PaymentTransactionResponse> page = PageResponse.<PaymentTransactionResponse>builder()
                .content(List.of(PaymentTransactionResponse.builder()
                        .id(5001L)
                        .orderCode("TVN20261208001")
                        .planCode("PRO_STUDENT_MONTHLY")
                        .amountVnd(39000)
                        .status(PaymentStatus.PENDING)
                        .build()))
                .page(0)
                .size(20)
                .totalElements(1)
                .totalPages(1)
                .last(true)
                .build();
        when(paymentService.getMyPayments(1001L, 0, 20)).thenReturn(page);

        mockMvc.perform(get("/api/payments/me")
                        .header(SecurityConstants.HEADER_USER_ID, "1001")
                        .header(SecurityConstants.HEADER_USER_ROLE, "CANDIDATE"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.content[0].orderCode").value("TVN20261208001"));
    }

    @Test
    @DisplayName("POST /api/payments/webhook cho phép cổng thanh toán gọi không cần JWT")
    void webhookEndpointShouldBePublicAndReturn200() throws Exception {
        WebhookResultResponse res = WebhookResultResponse.builder()
                .orderCode("TVN20261208001")
                .status(PaymentStatus.PAID)
                .alreadyProcessed(false)
                .detail("Thanh toán thành công")
                .build();
        when(paymentService.handleWebhook(any())).thenReturn(res);

        String payload = """
                {
                  "orderCode": "TVN20261208001",
                  "amountVnd": 39000,
                  "gatewayTransactionId": "SBX-123",
                  "resultCode": "SUCCESS",
                  "paymentMethod": "SANDBOX",
                  "signature": "valid-hmac"
                }
                """;

        mockMvc.perform(post("/api/payments/webhook")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(payload))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PAID"));
    }

    @Test
    @DisplayName("POST /api/payments/sandbox/simulate yêu cầu đăng nhập (401 nếu thiếu header)")
    void sandboxSimulateShouldRequireAuthAndSucceedForCandidate() throws Exception {
        mockMvc.perform(post("/api/payments/sandbox/simulate")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"orderCode\":\"TVN20261208001\",\"resultCode\":\"SUCCESS\"}"))
                .andExpect(status().isUnauthorized());

        WebhookResultResponse res = WebhookResultResponse.builder()
                .orderCode("TVN20261208001")
                .status(PaymentStatus.PAID)
                .alreadyProcessed(false)
                .build();
        when(paymentService.simulateSandboxCallback(any(), any())).thenReturn(res);

        mockMvc.perform(post("/api/payments/sandbox/simulate")
                        .header(SecurityConstants.HEADER_USER_ID, "1001")
                        .header(SecurityConstants.HEADER_USER_ROLE, "CANDIDATE")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"orderCode\":\"TVN20261208001\",\"resultCode\":\"SUCCESS\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("PAID"));
    }
}
