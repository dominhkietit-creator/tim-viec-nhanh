package com.timviecnhanh.cv.service;

import com.fasterxml.jackson.databind.JsonNode;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.*;
import org.springframework.web.server.ResponseStatusException;
import java.time.Duration;
import java.util.*;
import java.util.stream.Collectors;

/** Service-to-service calls always fail closed; no production stub grants consent. */
@Component
public class ExternalServices {
    private final RestClient client;
    private final String authUrl, subUrl, jobUrl, token;
    @Autowired
    public ExternalServices(@Value("${app.services.auth-user-url}") String authUrl,
            @Value("${app.services.subscription-url}") String subUrl,
            @Value("${app.services.job-url}") String jobUrl,
            @Value("${app.security.internal-token}") String token) {
        this(authUrl,subUrl,jobUrl,token,createClient());
    }
    ExternalServices(String authUrl,String subUrl,String jobUrl,String token,RestClient client) {
        this.authUrl=authUrl; this.subUrl=subUrl; this.jobUrl=jobUrl; this.token=token; this.client=client;
    }
    private static RestClient createClient() {
        var factory=new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(3)); factory.setReadTimeout(Duration.ofSeconds(5));
        return RestClient.builder().requestFactory(factory).build();
    }
    private JsonNode get(String url,boolean internal) {
        try {
            var request=client.get().uri(url);
            if(internal) request.header("X-Internal-Token",token);
            JsonNode response=request.retrieve().body(JsonNode.class);
            if(response==null || !response.path("success").asBoolean() || !response.hasNonNull("data"))
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Dịch vụ liên quan trả dữ liệu không hợp lệ");
            return response.get("data");
        } catch(RestClientResponseException e) {
            if(e.getStatusCode().value()==404) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Không tìm thấy dữ liệu liên quan");
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Không thể gọi dịch vụ liên quan");
        } catch(RestClientException e) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Dịch vụ liên quan chưa sẵn sàng");
        }
    }
    public void requirePremium(Long userId) {
        if(!get(subUrl+"/internal/subs/"+userId+"/cv-access",true).path("allowPremiumCvTemplates").asBoolean())
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Gói hiện tại không hỗ trợ mẫu CV cao cấp");
    }
    public void requireConsent(Long userId,boolean ai) {
        JsonNode consents=get(authUrl+"/internal/candidates/"+userId+"/consents",true);
        if(!consents.path(ai?"consentCvAnalysis":"consentRecruiterDiscovery").asBoolean())
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Ứng viên chưa đồng ý chia sẻ dữ liệu cho mục đích này");
    }

    public Map<Long,String> skillNames(List<Long> ids) {
        if (ids.isEmpty()) return Map.of();
        String query = ids.stream().map(String::valueOf).collect(Collectors.joining(","));
        JsonNode rows = get(jobUrl + "/internal/skills?ids=" + query, true);
        Set<Long> expected = new HashSet<>(ids);
        Map<Long,String> names = new HashMap<>();
        if (!rows.isArray()) throw invalidDictionary();
        for (JsonNode row : rows) {
            JsonNode id = row.path("id");
            String name = row.path("name").textValue();
            if (!id.isIntegralNumber() || !id.canConvertToLong() || !expected.contains(id.longValue())
                    || name == null || name.isBlank() || name.length() > 150
                    || names.putIfAbsent(id.longValue(), name) != null) throw invalidDictionary();
        }
        if (names.size() != expected.size())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Kỹ năng không còn trong danh mục, vui lòng chọn lại");
        return names;
    }

    private ResponseStatusException invalidDictionary() {
        return new ResponseStatusException(HttpStatus.BAD_GATEWAY,"Danh mục kỹ năng không hợp lệ");
    }
}
