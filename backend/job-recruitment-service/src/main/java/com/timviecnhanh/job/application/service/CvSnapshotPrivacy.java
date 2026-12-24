package com.timviecnhanh.job.application.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;

import java.util.*;

public final class CvSnapshotPrivacy {
    private CvSnapshotPrivacy() {}

    public static ObjectNode filter(JsonNode source) {
        if(source == null || !source.isObject()) return null;
        ObjectNode copy=source.deepCopy();
        alias(copy,"personal","contact","personal_info","personal-information");
        if(!copy.has("skills") && copy.has("technicalSkills"))
            copy.set("skills",copy.get("technicalSkills"));
        alias(copy,"certifications","certificates");
        alias(copy,"custom","customSections");
        Set<String> hidden=hiddenTypes(source);
        for(String type:hidden) {
            copy.remove(type);
            if("personal".equals(type)) {
                copy.remove("contact");
                for(String field:List.of("fullName","name","jobTitle","position","headline","title",
                        "email","phone","location","address","website","github","linkedin","avatarUrl"))
                    copy.remove(field);
            }
            if("skills".equals(type)) copy.remove("technicalSkills");
            if("certifications".equals(type)) copy.remove("certificates");
            if("custom".equals(type)) copy.remove("customSections");
        }
        filterNestedItems(copy);
        return copy;
    }

    public static boolean visible(JsonNode source,String type) {
        return !hiddenTypes(source).contains(normalize(type));
    }

    public static Set<String> hiddenTypes(JsonNode source) {
        Set<String> hidden=new HashSet<>();
        if(source==null || !source.isObject()) return hidden;
        JsonNode design=design(source);
        if(design!=null && design.has("hiddenSections")) {
            for(JsonNode item:design.get("hiddenSections")) {
                if(item.isTextual()) hidden.add(normalize(item.asText()));
            }
        }
        JsonNode sections=source.get("sections");
        if(sections!=null && sections.isArray()) {
            for(JsonNode section:sections) {
                if(!sectionVisibility(section)) hidden.add(normalize(section.path("type").asText()));
            }
        }
        return hidden;
    }

    private static JsonNode design(JsonNode source) {
        if(source.has("design")) return source.get("design");
        if(source.has("presentation")) return source.get("presentation");
        if(source.has("themeConfig")) return source.get("themeConfig");
        return null;
    }

    private static boolean sectionVisibility(JsonNode section) {
        if(section==null || !section.isObject()) return true;
        boolean visible=true;
        if(section.has("visible") && section.path("visible").isBoolean())
            visible=section.path("visible").asBoolean();
        if(section.has("enabled") && section.path("enabled").isBoolean())
            visible=visible && section.path("enabled").asBoolean();
        return visible;
    }

    private static void alias(ObjectNode copy,String canonical,String... aliases) {
        if(!copy.has(canonical)) {
            for(String alias:aliases) {
                if(copy.has(alias)) {
                    copy.set(canonical,copy.get(alias));
                    break;
                }
            }
        }
        for(String alias:aliases) copy.remove(alias);
    }

    private static void filterNestedItems(ObjectNode node) {
        node.properties().forEach(entry -> {
            JsonNode value=entry.getValue();
            if(value instanceof ArrayNode array && !"sections".equals(entry.getKey())) {
                for(int i=array.size()-1;i>=0;i--) {
                    JsonNode item=array.get(i);
                    if(item.isObject() && !sectionVisibility(item)) array.remove(i);
                    else if(item.isObject()) filterNestedItems((ObjectNode)item);
                }
            } else if(value.isObject()) filterNestedItems((ObjectNode)value);
        });
    }

    private static String normalize(String type) {
        if(type==null) return "";
        return switch(type.trim().toLowerCase(Locale.ROOT)) {
            case "contact","personal_info","personal-information" -> "personal";
            case "certificate","certificates" -> "certifications";
            case "technicalskills","technical_skills" -> "skills";
            case "customsections","custom_sections" -> "custom";
            default -> type.trim().toLowerCase(Locale.ROOT);
        };
    }
}
