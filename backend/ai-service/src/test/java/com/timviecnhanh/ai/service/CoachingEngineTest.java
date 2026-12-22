package com.timviecnhanh.ai.service;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.timviecnhanh.ai.api.Contracts.*;
import org.junit.jupiter.api.*;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;
import org.springframework.web.server.ResponseStatusException;
import java.util.List;
import java.util.ArrayList;
import java.util.Map;
import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

class CoachingEngineTest {
    ObjectMapper json=new ObjectMapper();
    Coaching fallback=new Coaching("Rules feedback",List.of("A suggestion"),"");
    @Test void defaultRulesModeDoesNotCallNetwork() {
        assertThat(new CoachingEngine(json,"RULES","local","http://invalid",RestClient.create()).coach("task","context",fallback).promptTokens()).isZero();
    }
    @Test void geminiUsesStructuredOutputAndActualTokenCounts() throws Exception {
        var builder=RestClient.builder(); var server=MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/local:generateContent")).andExpect(header("x-goog-api-key", "test-key"))
            .andExpect(jsonPath("$.generationConfig.responseJsonSchema.properties.suggestions.type").value("array"))
            .andExpect(jsonPath("$.generationConfig.responseJsonSchema.required[0]").value("feedback"))
            .andRespond(withSuccess(json.writeValueAsString(reply(json.writeValueAsString(fallback), true, 12, 7)),MediaType.APPLICATION_JSON));
        Generation result=new CoachingEngine(json,"GEMINI","local","test-key",builder.build()).coach("task","context",fallback);
        assertThat(result.promptTokens()).isEqualTo(12); assertThat(result.completionTokens()).isEqualTo(7); server.verify();
    }
    @Test void malformedModelOutputIsRejected() throws Exception {
        var builder=RestClient.builder(); var server=MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/local:generateContent")).andRespond(withSuccess(json.writeValueAsString(reply("not JSON", true, 0, 0)),MediaType.APPLICATION_JSON));
        assertThatThrownBy(() -> new CoachingEngine(json,"GEMINI","local","test-key",builder.build()).coach("task","context",fallback)).isInstanceOf(ResponseStatusException.class); server.verify();
    }
    @Test void interviewReturnsFollowUpAlongsideCoachingInOneModelCall() throws Exception {
        var builder=RestClient.builder(); var server=MockRestServiceServer.bindTo(builder).build();
        String question="Bạn đã kiểm tra kết quả của bộ nhớ đệm bằng cách nào?";
        var content=java.util.Map.of("feedback","Cần thêm bằng chứng.", "suggestions",List.of(),
            "suggestedAnswer","", "followUpQuestion",question);
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/local:generateContent"))
            .andExpect(jsonPath("$.generationConfig.responseJsonSchema.required[1]").value("followUpQuestion"))
            .andExpect(jsonPath("$.generationConfig.responseJsonSchema.properties.feedback.maxLength").value(140))
            .andExpect(jsonPath("$.generationConfig.responseJsonSchema.properties.suggestedAnswer.enum[0]").value(""))
            .andExpect(jsonPath("$.contents[0].parts[0].text").value(org.hamcrest.Matchers.containsString("Em dùng bộ nhớ đệm")))
            .andRespond(withSuccess(json.writeValueAsString(reply(json.writeValueAsString(content), true, 0, 29)),MediaType.APPLICATION_JSON));
        Generation result=new CoachingEngine(json,"GEMINI","local","test-key",builder.build())
            .interviewTurn("Góp ý","Em dùng bộ nhớ đệm",fallback,"Bạn đã kiểm chứng kết quả ra sao?");
        assertThat(result.followUpQuestion()).isEqualTo(question);
        assertThat(result.coaching().feedback()).isEqualTo("Cần thêm bằng chứng.");
        assertThat(result.completionTokens()).isEqualTo(29);
        server.verify();
    }
    @Test void completedFeedbackIsEmittedEvenBeforeTheRestOfTheJsonIsValid() throws Exception {
        var builder=RestClient.builder(); var server=MockRestServiceServer.bindTo(builder).build();
        String text="data: "+json.writeValueAsString(reply("{\"feedback\":\"Bạn dùng ", false, 0, 0))+"\n\n"
            +"data: "+json.writeValueAsString(reply("\\\"Redis\\\" đúng ngữ cảnh. Cần", false, 0, 0))+"\n\n"
            +"data: "+json.writeValueAsString(reply(" thêm số liệu", true, 0, 0))+"\n\n";
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/local:streamGenerateContent?alt=sse"))
            .andRespond(withSuccess(text,MediaType.TEXT_EVENT_STREAM));
        var spoken=new ArrayList<String>();
        assertThatThrownBy(() -> new CoachingEngine(json,"GEMINI","local","test-key",builder.build())
            .interviewTurn("Góp ý","Em dùng Redis",fallback,"Bạn đã kiểm chứng kết quả ra sao?",spoken::add))
            .isInstanceOf(ResponseStatusException.class);
        assertThat(spoken).containsExactly("Bạn dùng \"Redis\" đúng ngữ cảnh.");
        server.verify();
    }
    @Test void upstreamFailureIsNotSilentlyPresentedAsAiSuccess() {
        var builder=RestClient.builder(); var server=MockRestServiceServer.bindTo(builder).build();
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/local:generateContent")).andRespond(withServerError());
        assertThatThrownBy(() -> new CoachingEngine(json,"GEMINI","local","test-key",builder.build()).coach("task","context",fallback)).isInstanceOfSatisfying(ResponseStatusException.class,e -> assertThat(e.getStatusCode().value()).isEqualTo(503)); server.verify();
    }
    @Test void finalTurnReturnsIndividualFeedbackAndSessionSummary() throws Exception {
        var builder=RestClient.builder(); var server=MockRestServiceServer.bindTo(builder).build();
        String summary="Bạn đã nêu rõ cách dùng bộ nhớ đệm. Lần sau hãy bổ sung số liệu đo tốc độ.";
        var content=java.util.Map.of("feedback","Bạn đã giải thích được câu cuối.","suggestions",List.of(),
            "suggestedAnswer","", "closingSummary",summary);
        server.expect(requestTo("https://generativelanguage.googleapis.com/v1beta/models/local:generateContent"))
            .andExpect(jsonPath("$.generationConfig.responseJsonSchema.required[1]").value("closingSummary"))
            .andRespond(withSuccess(json.writeValueAsString(reply(json.writeValueAsString(content), true, 0, 0)),MediaType.APPLICATION_JSON));
        Generation result=new CoachingEngine(json,"GEMINI","local","test-key",builder.build())
            .interviewClosing("Câu cuối và các lượt trước",fallback,"Tổng kết theo quy tắc");
        assertThat(result.closingSummary()).isEqualTo(summary);
        assertThat(result.coaching().feedback()).isEqualTo("Bạn đã giải thích được câu cuối.");
        assertThat(result.followUpQuestion()).isNull();
        server.verify();
    }
    private Map<String,Object> reply(String text, boolean done, int prompt, int completion) {
        var candidate = new java.util.LinkedHashMap<String,Object>();
        candidate.put("content", Map.of("parts", List.of(Map.of("text", text))));
        if (done) candidate.put("finishReason", "STOP");
        return Map.of("candidates", List.of(candidate),
            "usageMetadata", Map.of("promptTokenCount", prompt, "candidatesTokenCount", completion));
    }
}
