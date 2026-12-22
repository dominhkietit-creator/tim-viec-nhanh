package com.timviecnhanh.ai.service;

import com.fasterxml.jackson.databind.*;
import com.timviecnhanh.ai.api.Contracts.*;
import org.springframework.beans.factory.annotation.*;
import org.springframework.http.*;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.*;
import org.springframework.web.server.ResponseStatusException;
import java.time.Duration;
import java.util.*;

@Component
public class ExternalServices {
    private final RestClient client;
    private final ObjectMapper json;
    private final String cvUrl,jobUrl,subUrl,authUrl,token;
    @Autowired
    public ExternalServices(ObjectMapper json,@Value("${app.services.cv-url}") String cv,
          @Value("${app.services.job-url}") String job,@Value("${app.services.subscription-url}") String sub,
          @Value("${app.services.auth-user-url}") String auth,@Value("${app.security.internal-token}") String token) {
        this(json,cv,job,sub,auth,token,createClient());
    }
    ExternalServices(ObjectMapper json,String cv,String job,String sub,String auth,String token,RestClient client) {
        this.json=json; cvUrl=cv; jobUrl=job; subUrl=sub; authUrl=auth; this.token=token; this.client=client;
    }
    private static RestClient createClient() {
        var factory=new SimpleClientHttpRequestFactory(); factory.setConnectTimeout(Duration.ofSeconds(3)); factory.setReadTimeout(Duration.ofSeconds(10));
        return RestClient.builder().requestFactory(factory).build();
    }
    private JsonNode get(String url,boolean internal,Long userId) {
        JsonNode body=request(url,internal,userId);
        if(!body.path("success").asBoolean() || !body.hasNonNull("data")) throw unavailable();
        return body.get("data");
    }
    // CandidateController returns a direct DTO, unlike the internal APIs.
    public Preferences preferences(Long userId) {
        JsonNode profile=request(authUrl+"/api/candidates/me",false,userId);
        if(!profile.path("userId").isIntegralNumber() || !profile.path("userId").canConvertToLong()
                || profile.path("userId").longValue()!=userId.longValue()) throw unavailable();
        if(!profile.path("consentCvAnalysis").isBoolean() || !profile.path("consentCvAnalysis").booleanValue())
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Cần đồng ý phân tích CV");
        return new Preferences(profile.path("educationLevel").asText(null),profile.path("desiredPosition").asText(null),
                profile.path("desiredLocation").asText(null),profile.path("desiredWorkType").asText(null));
    }
    private JsonNode request(String url,boolean internal,Long userId) {
        try {
            var req=client.get().uri(url);
            if(internal) req.header("X-Internal-Token",token);
            if(userId!=null) req.header("X-User-Id",userId.toString()).header("X-User-Role","CANDIDATE");
            JsonNode body=req.retrieve().body(JsonNode.class);
            if(body==null || !body.isObject()) throw unavailable();
            return body;
        } catch(RestClientResponseException e) {
            if(e.getStatusCode().value()==403 || e.getStatusCode().value()==404)
                throw new ResponseStatusException(e.getStatusCode(),"Không có quyền hoặc không tìm thấy dữ liệu liên quan");
            throw unavailable();
        } catch(RestClientException e) { throw unavailable(); }
    }
    public CvData cvForAi(Long userId,Long cvId) {
        // Prove ownership through the owner API before fetching any internal AI payload.
        CvData owned=convert(get(cvUrl+"/api/cvs/"+cvId,false,userId),CvData.class);
        if(!Objects.equals(owned.candidateId(),userId)) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Không tìm thấy CV");
        CvData data=convert(get(cvUrl+"/internal/cvs/"+cvId+"/ai-data",true,null),CvData.class);
        if(!Objects.equals(data.id(),cvId) || !Objects.equals(data.candidateId(),userId) || data.version()<1 || data.totalExperienceMonths()<0) throw unavailable();
        return data;
    }
    public void requireConsent(Long userId) {
        if(!get(authUrl+"/internal/candidates/"+userId+"/consents",true,null).path("consentCvAnalysis").asBoolean())
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,"Chưa có quyền đồng ý phân tích CV bằng AI");
    }
    public byte[] pdfForAi(Long cvId) {
        try {
            byte[] bytes=client.get().uri(cvUrl+"/internal/cvs/"+cvId+"/ai-file").header("X-Internal-Token",token).retrieve().body(byte[].class);
            if(bytes==null || bytes.length>10*1024*1024) throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,"PDF vượt giới hạn 10 MB");
            return bytes;
        } catch(RestClientResponseException e) {
            if(e.getStatusCode().value()==403 || e.getStatusCode().value()==404) throw new ResponseStatusException(e.getStatusCode(),"Không thể đọc PDF cho AI");
            throw unavailable();
        } catch(RestClientException e) { throw unavailable(); }
    }
    public List<JobData> jobs() {
        JsonNode data=get(jobUrl+"/internal/jobs/published-summary",true,null);
        if(!data.isArray() || data.size()>5000) throw unavailable();
        List<JobData> jobs=convertList(data,JobData.class);
        if(jobs.stream().anyMatch(j -> j.jobId()==null || j.jobId()<1 || j.version()==null || j.version()<1 || j.title()==null || j.title().length()>255)) throw unavailable();
        return jobs;
    }
    public List<Skill> skills() {
        JsonNode data=get(jobUrl+"/api/skills",false,null);
        if(!data.isArray() || data.size()>10000) throw unavailable();
        List<Skill> skills=convertList(data,Skill.class);
        if(skills.stream().anyMatch(s -> s.id()==null || s.id()<1 || s.name()==null || s.name().isBlank() || s.name().length()>150)) throw unavailable();
        return skills;
    }
    public Quota quota(Long userId) { return convert(get(subUrl+"/internal/subs/"+userId+"/quota?role=CANDIDATE",true,null),Quota.class); }
    private <T> T convert(JsonNode node,Class<T> type) {
        try { return json.treeToValue(node,type); } catch(java.io.IOException | IllegalArgumentException e) { throw unavailable(); }
    }
    private <T> List<T> convertList(JsonNode node,Class<T> type) {
        List<T> result=new ArrayList<>(); node.forEach(n -> result.add(convert(n,type))); return result;
    }
    private ResponseStatusException unavailable() { return new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Dịch vụ liên quan chưa sẵn sàng hoặc trả dữ liệu không hợp lệ"); }
}
