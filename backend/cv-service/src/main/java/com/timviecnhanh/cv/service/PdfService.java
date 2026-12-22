package com.timviecnhanh.cv.service;

import com.fasterxml.jackson.databind.JsonNode;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.cos.*;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType0Font;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import java.io.*;
import java.nio.file.*;
import java.util.*;

@Service
public class PdfService implements PdfOperations {
    public static final int MAX_BYTES=10*1024*1024;
    private final String configuredFont;
    public PdfService(@Value("${app.pdf.font-path:}") String configuredFont) { this.configuredFont=configuredFont; }
    public byte[] validate(MultipartFile file) {
        if(file.isEmpty() || file.getSize()>MAX_BYTES) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"PDF phải có dữ liệu và không vượt quá 10 MB");
        try {
            byte[] bytes=file.getBytes();
            if(bytes.length<5 || !new String(bytes,0,5,java.nio.charset.StandardCharsets.US_ASCII).equals("%PDF-"))
                throw new IOException("Not PDF");
            try(PDDocument doc=Loader.loadPDF(bytes)) {
                if(doc.isEncrypted() || doc.getNumberOfPages()<1 || doc.getNumberOfPages()>100)
                    throw new IOException("Unsupported PDF");
                inspect(doc.getDocument().getTrailer(),Collections.newSetFromMap(new IdentityHashMap<>()),0);
            }
            return bytes;
        } catch(IOException | RuntimeException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"PDF không hợp lệ, bị khóa hoặc chứa nội dung chủ động không hỗ trợ");
        }
    }
    private void inspect(COSBase value,Set<COSBase> seen,int depth) throws IOException {
        if(value==null || !seen.add(value)) return;
        if(depth>100 || seen.size()>100_000) throw new IOException("PDF too complex");
        if(value instanceof COSObject object) inspect(object.getObject(),seen,depth+1);
        else if(value instanceof COSArray array) { for(COSBase child:array) inspect(child,seen,depth+1); }
        else if(value instanceof COSDictionary d) {
            String action=d.getNameAsString(COSName.S);
            for(String key:List.of("JS","JavaScript","EmbeddedFiles","XFA","AA","OpenAction"))
                if(d.containsKey(COSName.getPDFName(key))) throw new IOException("Active content");
            if("JavaScript".equals(action) || "Launch".equals(action)) throw new IOException("Active action");
            for(COSName key:d.keySet()) inspect(d.getItem(key),seen,depth+1);
        }
    }
    private Path fontPath() {
        if(!configuredFont.isBlank()) {
            Path path=Path.of(configuredFont);
            if(Files.isRegularFile(path)) return path;
        } else {
            for(String path:List.of("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "C:/Windows/Fonts/arial.ttf", "/Library/Fonts/Arial.ttf"))
                if(Files.isRegularFile(Path.of(path))) return Path.of(path);
        }
        throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Cấu hình CV_PDF_FONT_PATH tới font TTF hỗ trợ tiếng Việt");
    }
    public byte[] render(String title,JsonNode content,List<String> skillNames,String accent) {
        try(PDDocument doc=new PDDocument(); var output=new ByteArrayOutputStream()) {
            PDType0Font font=PDType0Font.load(doc,fontPath().toFile());
            List<String> lines = new ArrayList<>();
            if (content.path("personal").isObject() && content.has("technicalSkills")) {
                developerCvLines(content, lines);
            } else {
                lines.add(title);
                lines.add("");
                flatten(content,"",lines);
            }
            if (!skillNames.isEmpty()) {
                lines.add("");
                lines.add("Kỹ năng: " + String.join(", ", skillNames));
            }
            List<String> wrapped=new ArrayList<>();
            for(String raw:lines) wrap(raw,font,wrapped);
            int color=Integer.parseInt(accent.replace("#",""),16);
            for(int offset=0;offset<wrapped.size();offset+=48) {
                PDPage page=new PDPage(PDRectangle.A4); doc.addPage(page);
                try(var stream=new PDPageContentStream(doc,page)) {
                    stream.setNonStrokingColor(new java.awt.Color(color)); stream.addRect(40,800,515,4); stream.fill();
                    stream.beginText(); stream.setFont(font,11); stream.setNonStrokingColor(java.awt.Color.DARK_GRAY);
                    stream.newLineAtOffset(40,780); stream.setLeading(15);
                    for(int i=offset;i<Math.min(offset+48,wrapped.size());i++) {
                        if (i == 0) stream.setNonStrokingColor(new java.awt.Color(color));
                        stream.showText(wrapped.get(i));
                        if (i == 0) stream.setNonStrokingColor(java.awt.Color.DARK_GRAY);
                        stream.newLine();
                    }
                    stream.endText();
                }
            }
            doc.save(output); return output.toByteArray();
        } catch(IOException e) { throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,"Không thể xuất PDF"); }
    }
    private void developerCvLines(JsonNode content, List<String> lines) {
        appendFields(content.path("personal"), lines, "fullName", "title", "email", "phone", "address");
        String summary = content.path("personal").path("summary").asText("").strip();
        if (!summary.isEmpty()) {
            lines.add("");
            lines.add("GIỚI THIỆU");
            lines.addAll(summary.lines().toList());
        }
        appendSection(content.path("experience"), "KINH NGHIỆM", lines, "role", "company", "period", "detail");
        appendSection(content.path("projects"), "DỰ ÁN", lines, "name", "tech", "detail");
        appendSection(content.path("education"), "HỌC VẤN", lines, "school", "major", "period", "detail");
        if (!content.path("technicalSkills").asText("").isBlank()) {
            lines.add("");
            lines.add("KỸ NĂNG KỸ THUẬT");
            appendFields(content, lines, "technicalSkills");
        }
    }

    private void appendSection(JsonNode rows, String heading, List<String> lines, String... fields) {
        if (!rows.isArray() || rows.isEmpty()) return;
        lines.add("");
        lines.add(heading);
        for (JsonNode row : rows) {
            appendFields(row, lines, fields);
            lines.add("");
        }
    }

    private void appendFields(JsonNode node, List<String> lines, String... fields) {
        for (String field : fields) {
            String value = node.path(field).asText("").strip();
            if (!value.isEmpty()) lines.addAll(value.lines().toList());
        }
    }

    private void wrap(String raw,PDType0Font font,List<String> result) throws IOException {
        StringBuilder line=new StringBuilder();
        for(int cp:raw.codePoints().toArray()) {
            String glyph=Character.isISOControl(cp)?" ":new String(Character.toChars(cp));
            try { font.encode(glyph); } catch(IllegalArgumentException e) { glyph="?"; }
            if(font.getStringWidth(line.toString()+glyph)*11/1000>510 && !line.isEmpty()) {
                result.add(line.toString()); line.setLength(0);
            }
            line.append(glyph);
        }
        result.add(line.toString());
    }
    private void flatten(JsonNode node,String prefix,List<String> lines) {
        if(node.isObject()) node.properties().forEach(e -> flatten(e.getValue(),e.getKey(),lines));
        else if(node.isArray()) { for(JsonNode item:node) flatten(item,prefix,lines); }
        else if(!node.isNull()) lines.add((prefix.isEmpty()?"":prefix+": ")+node.asText());
    }
}
