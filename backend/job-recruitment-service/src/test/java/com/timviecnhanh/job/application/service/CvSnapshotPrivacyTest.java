package com.timviecnhanh.job.application.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class CvSnapshotPrivacyTest {
    private final ObjectMapper mapper=new ObjectMapper();

    @Test void removesLegacyTopLevelPersonalFieldsWhenPersonalSectionIsHidden() throws Exception {
        var source=mapper.readTree("""
                {
                  "personal":{"fullName":"NESTED-NAME","email":"nested@example.test"},
                  "fullName":"LEGACY-NAME","name":"LEGACY-ALIAS","jobTitle":"LEGACY-ROLE",
                  "title":"LEGACY-TITLE","email":"legacy@example.test","phone":"0900000000",
                  "location":"LEGACY-LOCATION","address":"LEGACY-ADDRESS","website":"LEGACY-WEBSITE",
                  "github":"LEGACY-GITHUB","linkedin":"LEGACY-LINKEDIN","avatarUrl":"LEGACY-AVATAR",
                  "summary":"VISIBLE-SUMMARY",
                  "design":{"hiddenSections":["personal"]},
                  "experience":[{"role":"VISIBLE-EXPERIENCE"}]
                }
                """);

        var filtered=CvSnapshotPrivacy.filter(source);

        assertThat(filtered.has("personal")).isFalse();
        assertThat(filtered.path("summary").asText()).isEqualTo("VISIBLE-SUMMARY");
        assertThat(filtered.path("experience").get(0).path("role").asText())
                .isEqualTo("VISIBLE-EXPERIENCE");
        assertThat(List.of("fullName","name","jobTitle","position","headline","title","email","phone",
                "location","address","website","github","linkedin","avatarUrl","contact")
                .stream().anyMatch(filtered::has)).isFalse();
    }
}
