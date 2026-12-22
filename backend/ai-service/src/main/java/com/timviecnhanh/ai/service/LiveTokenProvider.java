package com.timviecnhanh.ai.service;

import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;

@Component
public class LiveTokenProvider {
    public static final String MODEL = "models/gemini-4-live";
    private final String key;
    private final RestClient client;

    public LiveTokenProvider(@Value("${app.ai.gemini-api-key:}") String key) {
        this.key = key.strip();
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(3));
        factory.setReadTimeout(Duration.ofSeconds(8));
        this.client = RestClient.builder().requestFactory(factory).build();
    }

    public String issue() {
        if (key.isEmpty()) throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
            "Gemini Live chưa được cấu hình trên máy chủ.");
        Instant now = Instant.now();
        try {
            JsonNode response = client.post()
                .uri("https://generativelanguage.googleapis.com/v1beta/auth_tokens")
                .header("x-goog-api-key", key).contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("uses", 1, "newSessionExpireTime", now.plusSeconds(60).toString(),
                    "expireTime", now.plusSeconds(360).toString(),
                    "bidiGenerateContentSetup", Map.of("model", MODEL,
                        "generationConfig", Map.of("responseModalities", List.of("AUDIO")))))
                .retrieve().body(JsonNode.class);
            if (response != null && response.path("name").isTextual()
                && !response.path("name").asText().isBlank()) return response.path("name").asText();
        } catch (RestClientResponseException error) {
            if (error.getStatusCode().value() == 429) {
                throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "Gemini Live đã chạm hạn mức của Google. Hãy thử lại sau.");
            }
        } catch (RestClientException ignored) {
            // The provider response and credentials stay on the server.
        }
        throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Không thể cấp phiên Gemini Live.");
    }
}
