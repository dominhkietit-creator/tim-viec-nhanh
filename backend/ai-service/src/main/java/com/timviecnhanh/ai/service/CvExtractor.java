package com.timviecnhanh.ai.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.timviecnhanh.ai.api.Contracts.*;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.text.PDFTextStripper;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import java.text.Normalizer;
import java.util.*;
import java.util.regex.Pattern;

@Component
public class CvExtractor {
    public Extraction extract(CvData cv,byte[] pdf,List<Skill> dictionary) {
        String text=text(cv,pdf);
        String evidence=normalize(text).replaceAll("(?U)\\s+", " ");
        Set<Long> declared=new HashSet<>();
        if(cv.skills()!=null) cv.skills().forEach(s -> declared.add(s.skillId()));
        List<Skill> detected=dictionary.stream().filter(s -> declared.contains(s.id()) || matches(evidence,s)).toList();
        List<String> sections=new ArrayList<>(); String normalized=evidence;
        Map<String,List<String>> markers=new LinkedHashMap<>();
        markers.put("education",List.of("education","hoc van","school","university"));
        markers.put("experience",List.of("experience","kinh nghiem"));
        markers.put("projects",List.of("projects","du an"));
        markers.put("certificates",List.of("certificates","chung chi"));
        markers.forEach((section,words) -> {
            if("UPLOAD".equals(cv.sourceType())) {
                if(words.stream().anyMatch(normalized::contains)) sections.add(section);
            } else if(cv.structuredContent()!=null && cv.structuredContent().path(section).isArray() && !cv.structuredContent().path(section).isEmpty()) sections.add(section);
        });
        JsonNode personal=cv.structuredContent()==null?null:cv.structuredContent().path("personal");
        String name=personal==null?null:personal.path("fullName").asText(null);
        if(name==null) name=find(text,"(?im)^(?:họ và tên|họ tên|full name)\\s*[:：]\\s*(.{2,120})$");
        String email=find(text,"[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}");
        String phone=find(text,"(?<!\\d)(?:\\+84|0)[ .-]?(?:\\d[ .-]?){8,10}(?!\\d)");
        return new Extraction(name,email,phone,detected,sections,"UPLOAD".equals(cv.sourceType()));
    }
    private void collectValues(JsonNode node, StringJoiner values) {
        if (node == null) return;
        if (node.isTextual()) values.add(node.textValue());
        else if (node.isContainerNode()) node.forEach(child -> collectValues(child, values));
    }

    String text(CvData cv,byte[] bytes) {
        if(!"UPLOAD".equals(cv.sourceType())) {
            StringJoiner values=new StringJoiner(" | ");
            collectValues(cv.structuredContent(), values);
            return values.toString();
        }
        if(bytes==null || bytes.length>10*1024*1024) throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,"PDF vượt giới hạn");
        try(var document=Loader.loadPDF(bytes)) {
            if(document.isEncrypted() || !document.getCurrentAccessPermission().canExtractContent())
                throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,"Không thể đọc PDF bị khóa hoặc không cho phép trích xuất");
            if(document.getNumberOfPages()>50) throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,"Phân tích AI hỗ trợ tối đa 50 trang PDF");
            var stripper=new PDFTextStripper(); stripper.setSortByPosition(true);
            String text=stripper.getText(document);
            if(text.length()>60000) throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,"Nội dung PDF vượt 60.000 ký tự");
            if(text.strip().length()<20) throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,"OCR_REQUIRED: PDF ảnh cần OCR hoặc chuyển sang CV Builder");
            return text;
        } catch(java.io.IOException e) { throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,"Không đọc được nội dung PDF"); }
    }
    boolean matches(String text,Skill skill) {
        List<String> aliases=new ArrayList<>(); aliases.add(skill.name()); if(skill.aliases()!=null) aliases.addAll(skill.aliases());
        return aliases.stream().filter(s -> s!=null && !s.isBlank()).anyMatch(s -> Pattern.compile("(?<![\\p{L}\\p{N}_])"+Pattern.quote(normalize(s).strip().replaceAll("(?U)\\s+", " "))+"(?![\\p{L}\\p{N}_+#])",Pattern.CASE_INSENSITIVE|Pattern.UNICODE_CASE).matcher(text).find());
    }
    private String find(String text,String regex) { var matcher=Pattern.compile(regex).matcher(text); return matcher.find()?matcher.group(matcher.groupCount()>0?1:0).strip():null; }
    public static String normalize(String text) { return Normalizer.normalize(text,Normalizer.Form.NFD).replaceAll("\\p{M}","").replace('đ','d').replace('Đ','D').toLowerCase(Locale.ROOT); }
}
