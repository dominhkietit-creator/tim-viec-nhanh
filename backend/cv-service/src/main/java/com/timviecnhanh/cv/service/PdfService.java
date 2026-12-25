package com.timviecnhanh.cv.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.cos.*;
import org.apache.pdfbox.pdmodel.*;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDType0Font;
import org.apache.pdfbox.pdmodel.graphics.image.JPEGFactory;
import org.apache.pdfbox.pdmodel.graphics.image.LosslessFactory;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import java.io.*;
import java.awt.image.BufferedImage;
import java.nio.file.*;
import java.util.*;
import javax.imageio.ImageIO;

@Service
public class PdfService implements PdfOperations {
    public static final int MAX_BYTES=10*1024*1024;
    private static final float HEADER_RULE_GAP=20f;
    private static final float HEADER_BODY_GAP=12f;
    private record HeaderLine(String text,int fontSize,boolean accent) {}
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
        }
        Path containerFont=Path.of("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf");
        if(Files.isRegularFile(containerFont)) return containerFont;
        throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,"Cấu hình CV_PDF_FONT_PATH tới font TTF hỗ trợ tiếng Việt");
    }
    public byte[] render(String title,JsonNode content,List<String> skillNames,String accent) {
        return renderWithPortrait(title,content,skillNames,accent,null);
    }
    @Override
    public byte[] renderWithPortrait(String title,JsonNode content,List<String> skillNames,String accent,byte[] portraitBytes) {
        try(PDDocument doc=new PDDocument(); var output=new ByteArrayOutputStream()) {
            PDType0Font font=PDType0Font.load(doc,fontPath().toFile());
            JsonNode safe=CvContentPrivacy.filter(content);
            JsonNode design=design(safe);
            JsonNode layout=design==null?null:design.get("layoutOptions");
            boolean showAvatar=layout==null || !layout.has("showAvatar") || layout.path("showAvatar").asBoolean();
            if(safe==null || !CvContentPrivacy.isVisible(safe,"personal") || !showAvatar) portraitBytes=null;
            PDImageXObject portrait=null;
            float portraitWidth=0;
            float portraitHeight=0;
            if(portraitBytes!=null) {
                BufferedImage decoded=ImageIO.read(new ByteArrayInputStream(portraitBytes));
                if(decoded==null) throw new IOException("Stored portrait is not a supported image");
                portrait=portraitBytes.length>2 && (portraitBytes[0]&0xff)==0xff && (portraitBytes[1]&0xff)==0xd8
                        ?JPEGFactory.createFromStream(doc,new ByteArrayInputStream(portraitBytes))
                        :LosslessFactory.createFromImage(doc,decoded);
                float scale=Math.min(72f/decoded.getWidth(),96f/decoded.getHeight());
                portraitWidth=decoded.getWidth()*scale;
                portraitHeight=decoded.getHeight()*scale;
            }
            int fontSize=design==null?11:clamp(design.path("fontSize").asInt(11),10,24);
            double lineHeight=design==null?1.35:clamp(design.path("lineHeight").asDouble(1.35),1.0,2.5);
            int sectionSpacing=design==null?16:clamp(design.path("sectionSpacing").asInt(16),0,64);
            double leading=fontSize*lineHeight;
            JsonNode margins=design==null?null:design.get("pageMargins");
            double left=marginPt(margins,"left",14);
            double right=marginPt(margins,"right",14);
            double top=marginPt(margins,"top",14);
            double bottom=marginPt(margins,"bottom",14);
            float pageWidth=PDRectangle.A4.getWidth();
            float pageHeight=PDRectangle.A4.getHeight();
            float textWidth=(float)(pageWidth-left-right-(portrait==null?0:portraitWidth+16));
            List<HeaderLine> headerLines=buildHeaderLines(safe,font,fontSize,textWidth);
            List<String> lines=new ArrayList<>();
            buildVisibleLines(safe,lines,sectionSpacing);
            if (!skillNames.isEmpty() && CvContentPrivacy.isVisible(safe,"skills")) {
                lines.add("");
                lines.add("Kỹ năng: " + String.join(", ", skillNames));
            }
            List<String> wrapped=new ArrayList<>();
            double maxWidth=pageWidth-left-right;
            for(String raw:lines) wrap(raw,font,fontSize,maxWidth,wrapped);
            while(!wrapped.isEmpty() && wrapped.get(wrapped.size()-1).isBlank()) wrapped.remove(wrapped.size()-1);
            if(wrapped.isEmpty()) wrapped.add("");
            int color=Integer.parseInt(accent.replace("#",""),16);
            java.awt.Color accentColor=new java.awt.Color(color);
            float defaultBodyBaseline=(float)(pageHeight-top-fontSize);
            float firstBodyBaseline=headerBodyBaseline(headerLines,portrait!=null,portraitHeight,
                    pageHeight,top,fontSize);
            int capacity=Math.max(1,(int)Math.floor((defaultBodyBaseline-bottom-fontSize*0.25f)/leading)+1);
            boolean headerOnlyPage=firstBodyBaseline<bottom+fontSize*0.25f;
            int firstCapacity=headerOnlyPage?capacity:
                    Math.max(1,(int)Math.floor((firstBodyBaseline-bottom-fontSize*0.25f)/leading)+1);
            List<Integer> pageEnds=pageEnds(wrapped,firstCapacity,capacity);
            if(headerOnlyPage) {
                PDPage page=new PDPage(PDRectangle.A4);
                doc.addPage(page);
                try(var stream=new PDPageContentStream(doc,page)) {
                    drawHeader(stream,headerLines,portrait,portraitWidth,portraitHeight,
                            pageWidth,pageHeight,left,right,top,accentColor,font,fontSize);
                }
            }
            int offset=0;
            for(int pageIndex=0;pageIndex<pageEnds.size();pageIndex++) {
                int end=pageEnds.get(pageIndex);
                PDPage page=new PDPage(PDRectangle.A4); doc.addPage(page);
                try(var stream=new PDPageContentStream(doc,page)) {
                    float textY=defaultBodyBaseline;
                    if(pageIndex==0 && !headerOnlyPage) {
                        textY=drawHeader(stream,headerLines,portrait,portraitWidth,portraitHeight,
                                pageWidth,pageHeight,left,right,top,accentColor,font,fontSize);
                    }
                    stream.beginText(); stream.setFont(font,fontSize); stream.setNonStrokingColor(java.awt.Color.DARK_GRAY);
                    stream.newLineAtOffset((float)left,textY);
                    stream.setLeading((float)leading);
                    for(int i=offset;i<end;i++) {
                        stream.showText(wrapped.get(i));
                        stream.newLine();
                    }
                    stream.endText();
                }
                offset=end;
            }
            doc.save(output); return output.toByteArray();
        } catch(IOException e) { throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,"Không thể xuất PDF"); }
    }

    private List<HeaderLine> buildHeaderLines(JsonNode content,PDType0Font font,int fontSize,double maxWidth)
            throws IOException {
        List<HeaderLine> lines=new ArrayList<>();
        if(content==null || !CvContentPrivacy.isVisible(content,"personal")) return lines;
        JsonNode personal=section(content,"personal");
        if(personal==null || !personal.isObject()) return lines;
        addHeaderLines(lines,personal.path("fullName").asText("").strip(),
                clamp(fontSize+8,18,30),true,font,maxWidth);
        String role=firstValue(personal,"jobTitle","position","headline");
        if(!role.isBlank()) addHeaderLines(lines,role,clamp(fontSize+1,12,18),false,font,maxWidth);
        List<String> contact=new ArrayList<>();
        for(String field:List.of("email","phone")) {
            String value=personal.path(field).asText("").strip();
            if(!value.isBlank()) contact.add(value);
        }
        String location=firstValue(personal,"location","address");
        if(!location.isBlank()) contact.add(location);
        if(!contact.isEmpty())
            addHeaderLines(lines,String.join("  |  ",contact),clamp(fontSize-1,9,12),false,font,maxWidth);
        return lines;
    }

    private void addHeaderLines(List<HeaderLine> lines,String text,int fontSize,boolean accent,
                                PDType0Font font,double maxWidth) throws IOException {
        if(text.isBlank()) return;
        List<String> wrapped=new ArrayList<>();
        wrap(text,font,fontSize,maxWidth,wrapped);
        for(String line:wrapped) lines.add(new HeaderLine(line,fontSize,accent));
    }

    private String firstValue(JsonNode node,String... fields) {
        for(String field:fields) {
            String value=node.path(field).asText("").strip();
            if(!value.isBlank()) return value;
        }
        return "";
    }

    private float headerBodyBaseline(List<HeaderLine> lines,boolean hasPortrait,float portraitHeight,
                                     float pageHeight,double top,int bodyFontSize) {
        if(lines.isEmpty() && !hasPortrait) return pageHeight-(float)top-bodyFontSize;
        float headerTop=(float)(pageHeight-top);
        float textBottom=headerTop;
        if(!lines.isEmpty()) {
            float baseline=headerTop-lines.get(0).fontSize();
            for(int i=0;i<lines.size();i++) {
                HeaderLine line=lines.get(i);
                if(i>0) {
                    HeaderLine previous=lines.get(i-1);
                    baseline-=Math.max(previous.fontSize(),line.fontSize())*1.2f;
                }
                textBottom=baseline-line.fontSize()*0.25f;
            }
        }
        if(hasPortrait) textBottom=Math.min(textBottom,headerTop-portraitHeight);
        float ruleY=textBottom-HEADER_RULE_GAP;
        return ruleY-HEADER_BODY_GAP-bodyFontSize;
    }

    private float drawHeader(PDPageContentStream stream,List<HeaderLine> lines,PDImageXObject portrait,
                             float portraitWidth,float portraitHeight,float pageWidth,float pageHeight,
                             double left,double right,double top,java.awt.Color accent,
                             PDType0Font font,int bodyFontSize) throws IOException {
        float headerTop=(float)(pageHeight-top);
        float textBottom=headerTop;
        if(!lines.isEmpty()) {
            float baseline=headerTop-lines.get(0).fontSize();
            for(int i=0;i<lines.size();i++) {
                HeaderLine line=lines.get(i);
                if(i>0) {
                    HeaderLine previous=lines.get(i-1);
                    baseline-=Math.max(previous.fontSize(),line.fontSize())*1.2f;
                }
                stream.beginText();
                stream.setFont(font,line.fontSize());
                stream.setNonStrokingColor(line.accent()?accent:java.awt.Color.DARK_GRAY);
                stream.newLineAtOffset((float)left,baseline);
                stream.showText(line.text());
                stream.endText();
                textBottom=baseline-line.fontSize()*0.25f;
            }
        }
        if(portrait!=null) {
            stream.drawImage(portrait,(float)(pageWidth-right-portraitWidth),
                    headerTop-portraitHeight,portraitWidth,portraitHeight);
            textBottom=Math.min(textBottom,headerTop-portraitHeight);
        }
        if(lines.isEmpty() && portrait==null) return headerTop-bodyFontSize;
        float ruleY=textBottom-HEADER_RULE_GAP;
        stream.setNonStrokingColor(accent);
        stream.addRect((float)left,ruleY,(float)(pageWidth-left-right),2.5f);
        stream.fill();
        return ruleY-HEADER_BODY_GAP-bodyFontSize;
    }

    private void buildVisibleLines(JsonNode content,List<String> lines,int sectionSpacing) {
        if(content==null || !content.isObject()) return;
        Set<String> hidden=CvContentPrivacy.hiddenTypes(content);
        List<String> order=CvContentPrivacy.orderedTypes(content);
        int blankLines=Math.max(1,Math.min(8,(sectionSpacing+7)/8));
        for(String type:order) {
            if(hidden.contains(type)) continue;
            JsonNode section=section(content,type);
            if(section==null || section.isNull()) continue;
            if("personal".equals(type)) continue;
            if("summary".equals(type)) {
                String summary=content.path("summary").asText("");
                if(summary.isBlank() && content.path("personal").isObject())
                    summary=content.path("personal").path("summary").asText("");
                if(!summary.isBlank()) {
                    lines.add("");
                    lines.add("GIỚI THIỆU");
                    lines.addAll(summary.lines().toList());
                }
            } else if("skills".equals(type)) {
                if(section.isArray()) {
                    for(JsonNode item:section) {
                        String group=item.path("group").asText("");
                        String values=values(item.get("items"));
                        if(values.isBlank()) values=item.path("name").asText("");
                        if(values.isBlank()) values=item.path("skillName").asText("");
                        if(!group.isBlank()) lines.add(group+": "+values);
                        else if(!values.isBlank()) lines.add(values);
                    }
                } else if(!section.asText("").isBlank()) lines.add(section.asText(""));
            } else {
                appendArraySection(type,section,lines);
            }
            for(int i=0;i<blankLines;i++) lines.add("");
        }
    }

    private void appendArraySection(String type,JsonNode section,List<String> lines) {
        if(!section.isArray() || section.isEmpty()) return;
        lines.add("");
        lines.add(switch(type){
            case "experience" -> "KINH NGHIỆM";
            case "education" -> "HỌC VẤN";
            case "projects" -> "DỰ ÁN";
            case "certifications" -> "CHỨNG CHỈ";
            case "languages" -> "NGOẠI NGỮ";
            case "awards" -> "THÀNH TÍCH";
            case "activities" -> "HOẠT ĐỘNG";
            case "references" -> "NGƯỜI THAM CHIẾU";
            case "custom" -> "MỤC KHÁC";
            default -> type.toUpperCase(Locale.ROOT);
        });
        for(JsonNode item:section) {
            if(item.isTextual()) lines.add(item.asText(""));
            else if(item.isObject()) {
                appendFields(item,lines,"role","position","company","location","period","startDate","endDate",
                        "name","projectName","school","institution","major","degree","detail","description",
                        "achievements","technology","tech","technologies","certificate","language","proficiency",
                        "title","heading","organization","credentialId","credentialUrl","url","link","repositoryUrl");
                appendNestedItems(item,lines);
            }
        }
    }

    private JsonNode section(JsonNode content,String type) {
        JsonNode section=content.get(type);
        if(section!=null) return section;
        return switch(type) {
            case "personal" -> content.get("contact");
            case "skills" -> content.get("technicalSkills");
            case "certifications" -> content.get("certificates");
            case "custom" -> content.get("customSections");
            default -> null;
        };
    }

    private String values(JsonNode node) {
        if(node==null || node.isNull()) return "";
        if(node.isArray()) {
            List<String> values=new ArrayList<>();
            node.forEach(item -> {
                if(item.isTextual()) values.add(item.asText(""));
                else if(item.isObject()) values.add(item.path("name").asText(item.path("skillName").asText("")));
            });
            return String.join(", ",values);
        }
        return node.asText("");
    }

    private void appendNestedItems(JsonNode item,List<String> lines) {
        for(String key:List.of("items","entries","children")) {
            JsonNode nested=item.get(key);
            if(nested==null || !nested.isArray()) continue;
            for(JsonNode child:nested) {
                if(child.isTextual()) lines.add(child.asText(""));
                else if(child.isObject()) {
                    appendFields(child,lines,"name","title","role","detail","description","url","link","value");
                    appendNestedItems(child,lines);
                }
            }
        }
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

    private void wrap(String raw,PDType0Font font,int fontSize,double maxWidth,List<String> result) throws IOException {
        StringBuilder line=new StringBuilder();
        for(String word:raw.split(" ",-1)) {
            if(word.isEmpty()) {
                if(line.isEmpty()) line.append(' ');
                continue;
            }
            String candidate=line.isEmpty()?word:line+" "+word;
            if(width(candidate,font,fontSize)<=maxWidth) {
                line.setLength(0); line.append(candidate);
            } else if(line.length()>0) {
                result.add(line.toString()); line.setLength(0);
                wrapLongWord(word,font,fontSize,maxWidth,result,line);
            } else {
                wrapLongWord(word,font,fontSize,maxWidth,result,line);
            }
        }
        result.add(line.toString());
    }

    private void wrapLongWord(String word,PDType0Font font,int fontSize,double maxWidth,
                              List<String> result,StringBuilder line) throws IOException {
        for(int cp:word.codePoints().toArray()) {
            String glyph=Character.isISOControl(cp)?" ":new String(Character.toChars(cp));
            try { font.encode(glyph); } catch(IllegalArgumentException e) { glyph="?"; }
            if(!line.isEmpty() && width(line.toString()+glyph,font,fontSize)>maxWidth) {
                result.add(line.toString()); line.setLength(0);
            }
            line.append(glyph);
        }
    }

    private double width(String value,PDType0Font font,int fontSize) throws IOException {
        return font.getStringWidth(value)*fontSize/1000;
    }

    private List<Integer> pageEnds(List<String> lines,int firstCapacity,int defaultCapacity) {
        Set<String> headings=Set.of(
                "GIỚI THIỆU","KINH NGHIỆM","HỌC VẤN","KỸ NĂNG","Kỹ năng",
                "DỰ ÁN","CHỨNG CHỈ","NGOẠI NGỮ","THÀNH TÍCH","HOẠT ĐỘNG",
                "NGƯỜI THAM CHIẾU","MỤC KHÁC");
        List<Integer> ends=new ArrayList<>();
        int start=0;
        int capacity=firstCapacity;
        while(start<lines.size()) {
            int end=Math.min(start+capacity,lines.size());
            if(end<lines.size() && headings.contains(lines.get(end-1))) end--;
            if(end==start) end=Math.min(start+capacity,lines.size());
            ends.add(end);
            start=end;
            capacity=defaultCapacity;
        }
        return ends;
    }

    private JsonNode design(JsonNode content) {
        if(content==null || !content.isObject()) return null;
        if(content.has("design")) return content.get("design");
        if(content.has("presentation")) return content.get("presentation");
        if(content.has("themeConfig")) return content.get("themeConfig");
        return null;
    }

    private double marginPt(JsonNode margins,String side,double fallbackMm) {
        if(margins==null || !margins.isObject()) return fallbackMm*72/25.4;
        return margins.path(side).asDouble(fallbackMm)*72/25.4;
    }

    private int clamp(int value,int min,int max) { return Math.max(min,Math.min(max,value)); }
    private double clamp(double value,double min,double max) { return Math.max(min,Math.min(max,value)); }
    private void flatten(JsonNode node,String prefix,List<String> lines) {
        if(node.isObject()) node.properties().forEach(e -> flatten(e.getValue(),e.getKey(),lines));
        else if(node.isArray()) { for(JsonNode item:node) flatten(item,prefix,lines); }
        else if(!node.isNull()) lines.add((prefix.isEmpty()?"":prefix+": ")+node.asText());
    }
}
