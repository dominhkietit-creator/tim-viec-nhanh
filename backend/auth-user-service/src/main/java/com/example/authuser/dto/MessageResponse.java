package com.example.authuser.dto;

import com.fasterxml.jackson.annotation.JsonInclude;

/** devToken chỉ xuất hiện khi app.dev.expose-tokens=true (môi trường dev, để test bằng Postman). */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record MessageResponse(String message, String devToken) {

    public static MessageResponse of(String message) {
        return new MessageResponse(message, null);
    }
}
