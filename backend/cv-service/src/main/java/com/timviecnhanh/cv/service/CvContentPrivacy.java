package com.timviecnhanh.cv.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;

import java.util.*;

final class CvContentPrivacy {
    private CvContentPrivacy() {}

    static ObjectNode filter(JsonNode source) {
        if(source == null || !source.isObject()) return null;
        ObjectNode copy=canonicalize(source);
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

    static ObjectNode canonicalize(JsonNode source) {
        if(source == null || !source.isObject()) return null;
        ObjectNode copy=source.deepCopy();
        alias(copy,"personal","contact","personal_info","personal-information");
        if(!copy.has("skills") && copy.has("technicalSkills"))
            copy.set("skills",copy.get("technicalSkills"));
        alias(copy,"certifications","certificates");
        alias(copy,"custom","customSections");
        JsonNode sections=copy.get("sections");
        if(sections!=null && sections.isArray()) {
            Set<String> hidden=hiddenTypes(source);
            for(JsonNode node:sections) {
                if(!node.isObject()) continue;
                ObjectNode section=(ObjectNode) node;
                boolean visible=sectionVisibility(section);
                if(hidden.contains(normalize(section.path("type").asText()))) visible=false;
                section.put("visible",visible);
                section.remove("enabled");
            }
        }
        return copy;
    }

    static Set<String> hiddenTypes(JsonNode source) {
        Set<String> hidden=new HashSet<>();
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

    static List<String> orderedTypes(JsonNode source) {
        LinkedHashSet<String> result=new LinkedHashSet<>();
        if(source!=null && source.has("personal")) result.add("personal");
        JsonNode design=design(source);
        if(design!=null && design.has("sectionOrder") && design.get("sectionOrder").isArray()) {
            for(JsonNode item:design.get("sectionOrder")) {
                if(item.isTextual()) result.add(normalize(item.asText()));
            }
        }
        JsonNode sections=source.get("sections");
        if(sections!=null && sections.isArray()) {
            List<JsonNode> sorted=new ArrayList<>();
            sections.forEach(sorted::add);
            sorted.sort(Comparator.comparingInt(n -> n.path("order").asInt(Integer.MAX_VALUE)));
            for(JsonNode section:sorted) result.add(normalize(section.path("type").asText()));
        }
        result.addAll(List.of("personal","summary","experience","education","skills","projects",
                "certifications","languages","awards","activities","references","custom"));
        return new ArrayList<>(result);
    }

    static boolean isVisible(JsonNode source,String type) {
        return !hiddenTypes(source).contains(normalize(type));
    }

    private static JsonNode design(JsonNode source) {
        if(source==null || !source.isObject()) return null;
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
