package com.timviecnhanh.subscription.payment.gateway;

import com.timviecnhanh.subscription.common.exception.BusinessException;
import com.timviecnhanh.subscription.common.exception.ErrorCode;
import com.timviecnhanh.subscription.payment.enums.PaymentMethod;
import org.springframework.stereotype.Component;

import java.util.EnumMap;
import java.util.List;
import java.util.Map;

/**
 * Factory chọn đúng triển khai {@link PaymentGateway} theo {@link PaymentMethod}.
 */
@Component
public class PaymentGatewayFactory {

    private final Map<PaymentMethod, PaymentGateway> gateways = new EnumMap<>(PaymentMethod.class);

    public PaymentGatewayFactory(List<PaymentGateway> gatewayBeans) {
        for (PaymentGateway gateway : gatewayBeans) {
            gateways.put(gateway.supportedMethod(), gateway);
        }
    }

    /**
     * Trả về cổng thanh toán tương ứng hoặc ném lỗi rõ ràng nếu kênh chưa được cấu hình ở MVP.
     */
    public PaymentGateway getGateway(PaymentMethod method) {
        PaymentMethod effectiveMethod = method != null ? method : PaymentMethod.SANDBOX;
        PaymentGateway gateway = gateways.get(effectiveMethod);
        if (gateway == null) {
            throw new BusinessException(
                    ErrorCode.INVALID_REQUEST,
                    "Kênh thanh toán " + effectiveMethod + " hiện chưa được kích hoạt trong phiên bản MVP");
        }
        return gateway;
    }
}
