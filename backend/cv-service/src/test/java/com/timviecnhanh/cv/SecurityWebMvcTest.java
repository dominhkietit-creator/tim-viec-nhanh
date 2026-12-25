package com.timviecnhanh.cv;

import com.timviecnhanh.cv.api.*;
import com.timviecnhanh.cv.config.SecurityConfig;
import com.timviecnhanh.cv.service.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import java.util.List;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(controllers={CvController.class,TemplateController.class,InternalCvController.class},properties={
  "app.security.internal-token=test-token",
  "app.security.trust-gateway-headers=true"
})
@Import(SecurityConfig.class)
class SecurityWebMvcTest {
    @Autowired MockMvc mvc;
    @MockitoBean CvService cvs;
    @MockitoBean TemplateService templates;
    @Test void privateCvRequiresLogin() throws Exception { mvc.perform(get("/api/cvs/1")).andExpect(status().isUnauthorized()); verifyNoInteractions(cvs); }
    @Test void recruiterCannotAccessOwnerApi() throws Exception { mvc.perform(get("/api/cvs/1").header("X-User-Id","42").header("X-User-Role","RECRUITER")).andExpect(status().isForbidden()); }
    @Test void candidateIdentityIsTakenFromGateway() throws Exception {
        mvc.perform(get("/api/cvs/1").header("X-User-Id","42").header("X-User-Role","CANDIDATE")).andExpect(status().isOk());
        verify(cvs).detail(42L,1L);
    }
    @Test void forgedInternalRoleIsRejectedWithoutToken() throws Exception {
        mvc.perform(get("/internal/cvs/1/ai-data").header("X-User-Id","42").header("X-User-Role","INTERNAL")).andExpect(status().isUnauthorized()); verifyNoInteractions(cvs);
    }
    @Test void acceptsInternalTokenAndRejectsWrongOne() throws Exception {
        mvc.perform(get("/internal/cvs/1/summary").header("X-Internal-Token","bad")).andExpect(status().isUnauthorized());
        mvc.perform(get("/internal/cvs/1/summary").header("X-Internal-Token","test-token")).andExpect(status().isOk()); verify(cvs).summary(1L);
    }
    @Test void templatesArePublicButAdminActionsAreProtected() throws Exception {
        when(templates.list(false)).thenReturn(List.of());
        mvc.perform(get("/api/cv-templates")).andExpect(status().isOk());
        mvc.perform(post("/api/admin/cv-templates").contentType("application/json").content("{}"))
            .andExpect(status().isUnauthorized());
    }
    @Test void invalidInputIsRejectedBeforeService() throws Exception {
        mvc.perform(post("/api/cvs").header("X-User-Id","42").header("X-User-Role","CANDIDATE").contentType("application/json").content("{}"))
            .andExpect(status().isBadRequest()); verifyNoInteractions(cvs);
    }
}
