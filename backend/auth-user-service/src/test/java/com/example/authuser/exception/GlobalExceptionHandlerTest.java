package com.example.authuser.exception;

import org.junit.jupiter.api.Test;
import org.springframework.web.multipart.MaxUploadSizeExceededException;

import static org.assertj.core.api.Assertions.assertThat;

class GlobalExceptionHandlerTest {

    @Test
    void mapsMultipartSizeLimitToPayloadTooLarge() {
        var response = new GlobalExceptionHandler()
                .handleUploadTooLarge(new MaxUploadSizeExceededException(2L * 1024 * 1024));

        assertThat(response.getStatusCode().value()).isEqualTo(413);
        assertThat(response.getBody())
                .containsEntry("status", 413)
                .containsEntry("error", "Payload Too Large")
                .containsEntry("message", "Ảnh không được vượt quá 2 MB");
    }
}
