package com.timviecnhanh.cv.service;

import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.timviecnhanh.cv.api.Contracts.*;
import com.timviecnhanh.cv.domain.*;
import com.timviecnhanh.cv.repository.*;
import com.timviecnhanh.storage.ImageProcessingException;
import com.timviecnhanh.storage.ImageProcessor;
import com.timviecnhanh.storage.ImageStore;
import com.timviecnhanh.storage.StoredImage;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
import java.io.IOException;
import java.util.*;

@Service @RequiredArgsConstructor
@Transactional(readOnly=true)
public class CvService {
    private final CvRepository cvs;
    private final OwnerRepository owners;
    private final SkillRepository skills;
    private final RevisionRepository revisions;
    private final TemplateService templates;
    private final ExternalServices external;
    private final PdfOperations pdf;
    private final ImageProcessor imageProcessor;
    private final ImageStore imageStore;
    private final ObjectMapper json;

    private CvOwner lock(Long userId) {
        Optional<CvOwner> owner=owners.lockOwner(userId);
        if(owner.isPresent()) return owner.get();
        owners.ensureOwner(userId);
        return owners.lockOwner(userId).orElseThrow();
    }
    private Cv owned(Long userId,Long id) {
        return cvs.findByIdAndCandidateId(id,userId).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,"Không tìm thấy CV"));
    }
    private void expected(Cv cv,Integer version) {
        if(version==null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Cần expectedVersion để tránh ghi đè CV");
        if(cv.getVersion()!=version) throw new ResponseStatusException(HttpStatus.CONFLICT,"CV đã thay đổi; hãy tải lại phiên bản mới nhất");
    }
    private Long primary(Long userId) { return owners.findById(userId).map(CvOwner::getPrimaryCvId).orElse(null); }
    public PageView<CvView> list(Long userId,int page,int size) {
        var result=cvs.findByCandidateIdOrderByUpdatedAtDesc(userId,PageRequest.of(Math.max(page,0),Math.min(Math.max(size,1),50)));
        Long primary=primary(userId);
        return new PageView<>(result.getContent().stream().map(c -> view(c,primary)).toList(),result.getNumber(),result.getSize(),result.getTotalElements(),result.getTotalPages());
    }
    public boolean belongsTo(Long id, Long userId) {
        return cvs.existsByIdAndCandidateId(id, userId);
    }
    public CvCheck check(Long userId, Long id) {
        CvView cv = detail(userId,id);
        if ("UPLOAD".equals(cv.sourceType())) {
            return new CvCheck(id,cv.version(),cv.sourceType(),List.of(
                    "Chưa kiểm tra nội dung PDF. Hãy thử chọn và sao chép văn bản trong tệp trước khi phân tích AI."));
        }
        List<String> tips = new ArrayList<>();
        JsonNode content = cv.structuredContent();
        JsonNode personal = content.path("personal");
        if (personal.path("title").asText("").isBlank())
            tips.add("Ghi rõ vị trí ứng tuyển để người đọc hiểu mục tiêu của bạn.");
        if (personal.path("email").asText("").isBlank() && personal.path("phone").asText("").isBlank())
            tips.add("Bổ sung email hoặc số điện thoại để nhà tuyển dụng có thể liên hệ.");
        if (cv.skills().isEmpty())
            tips.add("Chọn kỹ năng đã sử dụng từ danh mục để hệ thống đối chiếu với tin tuyển dụng.");
        int projects = 0;
        boolean evidence = false;
        for (JsonNode project : content.path("projects")) {
            if (!project.path("name").asText("").isBlank()) projects++;
            if (!project.path("detail").asText("").isBlank()) evidence = true;
        }
        for (JsonNode entry : content.path("experience")) {
            if (!entry.path("detail").asText("").isBlank()) evidence = true;
        }
        if (!evidence) tips.add("Mô tả công việc cụ thể bạn đã làm và kết quả trong một dự án hoặc kỳ thực tập.");
        if (projects != cv.projectCount())
            tips.add("Kiểm tra số dự án đã khai báo và số dự án có tên trong CV. Hai số đang khác nhau.");
        return new CvCheck(id,cv.version(),cv.sourceType(),List.copyOf(tips));
    }

    public CvView detail(Long userId,Long id) { return view(owned(userId,id),primary(userId)); }
    public ApplicationSnapshotView applicationSnapshot(Long candidateId,Long id) {
        return applicationSnapshot(candidateId,id,null);
    }
    @Transactional
    public ApplicationSnapshotView applicationSnapshot(Long candidateId,Long id,Integer expectedVersion) {
        lock(candidateId);
        Cv cv=owned(candidateId,id);
        if(expectedVersion!=null && cv.getVersion()!=expectedVersion)
            throw new ResponseStatusException(HttpStatus.CONFLICT,"CV đã thay đổi; hãy xem lại phiên bản mới nhất");
        CvView view=view(cv,primary(candidateId));
        String templateVersion="1";
        if(view.templateId()!=null) {
            try {
                CvTemplate template=templates.requireAllowed(view.templateId(),candidateId);
                if(template!=null) templateVersion=template.getLayoutConfig()==null?"1":"1";
            } catch(ResponseStatusException ignored) {
                templateVersion="1";
            }
        }
        return new ApplicationSnapshotView(
                cv.getId(), cv.getCandidateId(), cv.getVersion(), cv.getSourceType(),
                cv.getTemplateId(), templateVersion, cv.getTitle(),
                CvContentPrivacy.filter(readTree(cv.getStructuredContent())),
                view.skills(),
                cv.getTotalExperienceMonths(), cv.getProjectCount(),
                cv.getCreatedAt(), cv.getUpdatedAt(), bytes(cv,true));
    }
    @Transactional
    public CvView updateSkills(Long userId,Long id,SkillUpdate input) {
        CvOwner owner=lock(userId); Cv cv=owned(userId,id); expected(cv,input.expectedVersion());
        replaceSkills(cv,input.skills());
        ObjectNode content=(ObjectNode) readTree(cv.getStructuredContent());
        cv.setStructuredContent(content.toString()); cv.setVersion(cv.getVersion()+1);
        cvs.flush(); snapshot(cv); return view(cv,owner.getPrimaryCvId());
    }
    @Transactional
    public CvView create(Long userId,CvInput input) {
        CvOwner owner=lock(userId); templates.requireAllowed(input.templateId(),userId);
        Cv cv=new Cv(); cv.setCandidateId(userId); fill(cv,input);
        validatePortraitReference(null,null,readTree(cv.getStructuredContent()));
        cvs.saveAndFlush(cv); replaceSkills(cv,input.skills());
        if(owner.getPrimaryCvId()==null) owner.setPrimaryCvId(cv.getId());
        snapshot(cv); return view(cv,owner.getPrimaryCvId());
    }
    @Transactional
    public CvView update(Long userId,Long id,CvInput input) {
        CvOwner owner=lock(userId); Cv cv=owned(userId,id); expected(cv,input.expectedVersion());
        String currentPortrait = portraitUrl(readTree(cv.getStructuredContent()));
        templates.requireAllowed(input.templateId(),userId); fill(cv,input);
        validatePortraitReference(cv.getId(),currentPortrait,readTree(cv.getStructuredContent()));
        cv.setSourceType("BUILDER"); cv.setPdf(null); cv.setVersion(cv.getVersion()+1);
        replaceSkills(cv,input.skills()); cvs.flush(); snapshot(cv); return view(cv,owner.getPrimaryCvId());
    }

    @Transactional
    public CvView uploadPortrait(Long userId,Long id,Integer expectedVersion,MultipartFile file) {
        CvOwner owner=lock(userId); Cv cv=owned(userId,id); expected(cv,expectedVersion);
        requireBuilderCv(cv);
        StoredImage image=processPortrait(file);
        String key=putPortrait(userId,image);
        ObjectNode content=(ObjectNode)readTree(cv.getStructuredContent());
        String current=portraitKey(cv.getId(),portraitUrl(content));
        if(key.equals(current)) return view(cv,owner.getPrimaryCvId());
        personal(content).put("avatarUrl",portraitUrl(cv.getId(),key));
        cv.setStructuredContent(content.toString()); cv.setVersion(cv.getVersion()+1);
        cvs.flush(); snapshot(cv);
        return view(cv,owner.getPrimaryCvId());
    }

    @Transactional
    public CvView deletePortrait(Long userId,Long id,Integer expectedVersion) {
        CvOwner owner=lock(userId); Cv cv=owned(userId,id); expected(cv,expectedVersion);
        requireBuilderCv(cv);
        ObjectNode content=(ObjectNode)readTree(cv.getStructuredContent());
        ObjectNode personal=personal(content);
        if(portraitKey(cv.getId(),personal.path("avatarUrl").asText())==null)
            return view(cv,owner.getPrimaryCvId());
        personal.remove("avatarUrl");
        cv.setStructuredContent(content.toString()); cv.setVersion(cv.getVersion()+1);
        cvs.flush(); snapshot(cv);
        return view(cv,owner.getPrimaryCvId());
    }

    public StoredImage portrait(Long userId,Long id,String key) {
        Cv cv=owned(userId,id);
        String url=portraitUrl(id,key);
        boolean referenced=url.equals(portraitUrl(readTree(cv.getStructuredContent())))
                || revisions.existsByCvIdAndSnapshotContaining(id,url);
        if(!referenced) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Không tìm thấy ảnh CV");
        try {
            return imageStore.get("cv-portraits",userId,key)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,"Không tìm thấy ảnh CV"));
        } catch(IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,"Không thể đọc ảnh CV");
        }
    }
    @Transactional
    public CvView duplicate(Long userId,Long id,String title) {
        CvOwner owner=lock(userId);
        Cv source=owned(userId,id);
        templates.requireAllowed(source.getTemplateId(),userId);
        Cv cv=new Cv();
        cv.setCandidateId(userId);
        cv.setTemplateId(source.getTemplateId());
        cv.setTitle(title.trim());
        cv.setSourceType(source.getSourceType());
        cv.setStructuredContent(source.getStructuredContent());
        cv.setPdf(source.getPdf());
        cv.setVersion(1);
        cv.setTotalExperienceMonths(source.getTotalExperienceMonths());
        cv.setProjectCount(source.getProjectCount());
        Cv saved=cvs.saveAndFlush(cv);
        ObjectNode duplicateContent=(ObjectNode)readTree(source.getStructuredContent());
        String sourceKey=portraitKey(source.getId(),portraitUrl(duplicateContent));
        if(sourceKey!=null) {
            personal(duplicateContent).put("avatarUrl",portraitUrl(saved.getId(),sourceKey));
            saved.setStructuredContent(duplicateContent.toString());
            cvs.flush();
        }
        List<CvSkill> sourceSkills=skills.findByCvIdOrderById(source.getId());
        List<CvSkill> copies=sourceSkills.stream().map(s -> {
            CvSkill copy=new CvSkill();
            copy.setCvId(saved.getId());
            copy.setSkillId(s.getSkillId());
            copy.setSkillName(s.getSkillName());
            copy.setProficiency(s.getProficiency());
            copy.setYears(s.getYears());
            return copy;
        }).toList();
        if(!copies.isEmpty()) skills.saveAllAndFlush(copies);
        snapshot(saved);
        return view(saved,owner.getPrimaryCvId());
    }
    private void fill(Cv cv,CvInput input) {
        if(!input.structuredContent().isObject() || input.structuredContent().toString().length()>100_000)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"structuredContent phải là object JSON tối đa 100.000 ký tự");
        validateDepth(input.structuredContent(),0,new int[]{0});
        validatePresentation(input.structuredContent());
        validateUnsafeUserContent(input.structuredContent());
        ObjectNode content=CvContentPrivacy.canonicalize(input.structuredContent());
        cv.setTitle(input.title().trim()); cv.setTemplateId(input.templateId()); cv.setStructuredContent(content.toString());
        cv.setTotalExperienceMonths(input.totalExperienceMonths()); cv.setProjectCount(input.projectCount());
    }
    private void validatePresentation(JsonNode content) {
        for(String key : List.of("presentation","themeConfig","design")) {
            if(!content.has(key)) continue;
            JsonNode config=content.get(key);
            if(!config.isObject()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,key+" phải là object");
            if(config.toString().length()>20_000)
                throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,key+" vượt giới hạn");
            validatePresentationKeys(config);
        }
        if(content.has("schemaVersion")) {
            JsonNode schema=content.get("schemaVersion");
            if(!schema.isIntegralNumber() || schema.intValue()<1 || schema.intValue()>2)
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"schemaVersion không hợp lệ");
        }
        if(content.has("sections")) {
            JsonNode sections=content.get("sections");
            if(!sections.isArray() || sections.size()>50)
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"sections phải là danh sách tối đa 50");
            Set<String> ids=new HashSet<>();
            for(JsonNode section:sections) {
                if(!section.isObject()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Section không hợp lệ");
                String id=section.path("id").asText("").trim();
                String type=section.path("type").asText("").trim();
                if(id.isBlank() || id.length()>100 || type.isBlank() || type.length()>100)
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Section id/type không hợp lệ");
                if(!ids.add(id)) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Section id bị lặp");
                if(section.has("title") && section.path("title").asText().length()>150)
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Tiêu đề section tối đa 150 ký tự");
                if(section.has("order") && (!section.path("order").isIntegralNumber()
                        || section.path("order").intValue()<0 || section.path("order").intValue()>1000))
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Thứ tự section không hợp lệ");
                if(section.has("visible") && !section.path("visible").isBoolean())
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"visible của section phải là boolean");
                if(section.has("enabled") && !section.path("enabled").isBoolean())
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"enabled của section phải là boolean");
            }
        }
    }
    private void validatePresentationKeys(JsonNode config) {
        Set<String> allowed=Set.of("templateVersion","primaryColor","fontFamily","fontSize","lineHeight",
                "sectionSpacing","pageMargins","sectionOrder","hiddenSections","layoutOptions","pageSize",
                "color","spacing");
        for(var field:config.properties()) {
            if(!allowed.contains(field.getKey()))
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Cấu hình không được hỗ trợ: "+field.getKey());
        }
        if(config.has("primaryColor") || config.has("color")) {
            String color=(config.has("primaryColor")?config.get("primaryColor"):config.get("color")).asText("");
            if(!color.matches("^#[0-9A-Fa-f]{6}$"))
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Màu chủ đạo phải là mã hex 6 ký tự");
        }
        if(config.has("fontFamily")) {
            String font=config.path("fontFamily").asText("");
            if(!Set.of("Inter","Noto Sans","Noto Serif","Roboto","Arial","Times New Roman").contains(font))
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Font chữ không được hỗ trợ");
        }
        if(config.has("fontSize")) {
            JsonNode fontNode=config.get("fontSize");
            if(!fontNode.isIntegralNumber())
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Cỡ chữ không hợp lệ");
            int font=fontNode.intValue();
            if(font<10 || font>24) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Cỡ chữ phải từ 10 đến 24");
        }
        if(config.has("lineHeight")) {
            double height=config.path("lineHeight").asDouble(-1);
            if(height<1 || height>2.5) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Độ giãn dòng không hợp lệ");
        }
        if(config.has("sectionSpacing") || config.has("spacing")) {
            JsonNode spacing=config.has("sectionSpacing")?config.get("sectionSpacing"):config.get("spacing");
            int value=spacing.isIntegralNumber()?spacing.intValue():-1;
            if(value<0 || value>64) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Khoảng cách section không hợp lệ");
        }
        if(config.has("pageSize") && !"A4".equals(config.path("pageSize").asText("")))
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Chỉ hỗ trợ khổ A4");
        if(config.has("sectionOrder")) {
            JsonNode order=config.get("sectionOrder");
            if(!order.isArray() || order.size()>50)
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"sectionOrder không hợp lệ");
        }
        if(config.has("hiddenSections")) {
            JsonNode hidden=config.get("hiddenSections");
            if(!hidden.isArray() || hidden.size()>50)
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"hiddenSections không hợp lệ");
        }
        if(config.has("pageMargins")) {
            JsonNode margins=config.get("pageMargins");
            if(!margins.isObject()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"pageMargins không hợp lệ");
            for(String side:List.of("top","right","bottom","left")) {
                if(margins.has(side)) {
                    JsonNode value=margins.get(side);
                    if(!value.isIntegralNumber() || value.intValue()<0 || value.intValue()>40)
                        throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Căn lề không hợp lệ");
                }
            }
        }
    }
    private void validateUnsafeUserContent(JsonNode content) {
        for(JsonNode node:content) {
            if(node.isTextual()) {
                String text=node.asText("");
                String lower=text.toLowerCase(Locale.ROOT);
                if(lower.contains("<") || lower.contains("javascript:") || lower.contains("data:text/html"))
                    throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Nội dung không được chứa HTML hoặc script");
            } else if(node.isContainerNode()) validateUnsafeUserContent(node);
        }
    }
    private void validateDepth(JsonNode node,int depth,int[] count) {
        if(depth>10 || ++count[0]>2000) throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Nội dung CV quá phức tạp");
        if(node.isContainerNode()) for(JsonNode child:node) validateDepth(child,depth+1,count);
    }
    private void replaceSkills(Cv cv,List<SkillInput> incoming) {
        if(incoming.stream().map(SkillInput::skillId).distinct().count()!=incoming.size())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Không được lặp kỹ năng trong một CV");
        var names=external.skillNames(incoming.stream().map(SkillInput::skillId).toList());
        var replacements=incoming.stream().map(s -> {
            CvSkill row=new CvSkill(); row.setCvId(cv.getId()); row.setSkillId(s.skillId());
            row.setSkillName(names.get(s.skillId())); row.setProficiency(s.proficiency()); row.setYears(s.years()); return row;
        }).toList();
        skills.deleteByCvId(cv.getId()); skills.flush(); skills.saveAllAndFlush(replacements);
    }
    @Transactional
    public CvView upload(Long userId,String title,MultipartFile file) {
        byte[] bytes=pdf.validate(file); CvOwner owner=lock(userId);
        Cv cv=new Cv(); cv.setCandidateId(userId); cv.setTitle(title.trim());
        cv.setSourceType("UPLOAD"); cv.setPdf(bytes); cv.setStructuredContent("{}"); cvs.saveAndFlush(cv);
        if(owner.getPrimaryCvId()==null) owner.setPrimaryCvId(cv.getId());
        snapshot(cv); return view(cv,owner.getPrimaryCvId());
    }
    @Transactional
    public CvView makePrimary(Long userId,Long id) {
        CvOwner owner=lock(userId); Cv cv=owned(userId,id); owner.setPrimaryCvId(id);
        return view(cv,id);
    }
    @Transactional
    public void delete(Long userId,Long id) {
        CvOwner owner=lock(userId); Cv cv=owned(userId,id);
        if(Objects.equals(owner.getPrimaryCvId(),id)) { owner.setPrimaryCvId(null); owners.flush(); }
        revisions.deleteByCvId(id); skills.deleteByCvId(id); cvs.delete(cv);
    }
    public PageView<RevisionView> versions(Long userId,Long id,int page,int size) {
        owned(userId,id);
        var result=revisions.findByCvIdOrderByVersionDesc(id,PageRequest.of(Math.max(page,0),Math.min(Math.max(size,1),50)));
        return new PageView<>(result.map(r -> new RevisionView(r.getVersion(),r.getTitle(),r.getCreatedAt())).getContent(),result.getNumber(),result.getSize(),result.getTotalElements(),result.getTotalPages());
    }
    public CvView revision(Long userId,Long id,int version) {
        owned(userId,id);
        CvRevision row=revisions.findByCvIdAndVersion(id,version).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,"Không tìm thấy phiên bản CV"));
        CvView old=read(row.getSnapshot(),CvView.class);
        return new CvView(old.id(),old.candidateId(),old.templateId(),old.title(),old.sourceType(),old.isPrimary(),old.version(),old.structuredContent(),old.skills(),old.totalExperienceMonths(),old.projectCount(),"/api/cvs/"+id+"/versions/"+version+"/pdf",old.createdAt(),old.updatedAt());
    }
    public byte[] revisionFile(Long userId,Long id,int version) {
        CvView old=revision(userId,id,version);
        CvRevision row=revisions.findByCvIdAndVersion(id,version).orElseThrow();
        if(row.getPdf()!=null) return row.getPdf();
        CvTemplate template=templates.requireAllowed(old.templateId(),userId);
        String accent=template==null?"#329DD2":readTree(template.getLayoutConfig()).path("accent").asText("#329DD2");
        JsonNode safe=CvContentPrivacy.filter(old.structuredContent());
        return renderPdf(old.title(),safe,
                old.skills().stream().map(SkillView::skillName).toList(),accent,
                portraitForPdf(userId,id,old.structuredContent()));
    }
    public Map<Long,Long> primaryCvIds(List<Long> userIds) {
        if (userIds == null || userIds.isEmpty() || userIds.size() > 50
                || userIds.stream().anyMatch(id -> id == null || id <= 0)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cần từ 1 đến 50 mã ứng viên hợp lệ");
        }
        Map<Long,Long> result = new HashMap<>();
        for (CvOwner owner : owners.findPrimaryOwners(new HashSet<>(userIds))) {
            result.put(owner.getCandidateId(), owner.getPrimaryCvId());
        }
        return result;
    }

    public Summary primarySummary(Long candidateId) {
        Long id=primary(candidateId);
        if(id==null) throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Ứng viên chưa chọn CV chính");
        return summary(id);
    }
    @Transactional
    public CvView restore(Long userId,Long id,int target,int expectedVersion) {
        CvOwner owner=lock(userId); Cv cv=owned(userId,id); expected(cv,expectedVersion);
        CvRevision revision=revisions.findByCvIdAndVersion(id,target).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,"Không tìm thấy phiên bản CV"));
        CvView old=read(revision.getSnapshot(),CvView.class); templates.requireAllowed(old.templateId(),userId);
        cv.setTitle(old.title()); cv.setTemplateId(old.templateId()); cv.setSourceType(old.sourceType());
        cv.setStructuredContent(old.structuredContent().toString()); cv.setPdf(revision.getPdf());
        cv.setTotalExperienceMonths(old.totalExperienceMonths()); cv.setProjectCount(old.projectCount()); cv.setVersion(cv.getVersion()+1);
        skills.deleteByCvId(id); skills.flush();
        skills.saveAllAndFlush(old.skills().stream().map(s -> {
            CvSkill row=new CvSkill(); row.setCvId(id); row.setSkillId(s.skillId()); row.setSkillName(s.skillName());
            row.setProficiency(s.proficiency()); row.setYears(s.years()); return row;
        }).toList());
        cvs.flush(); snapshot(cv); return view(cv,owner.getPrimaryCvId());
    }
    public byte[] file(Long userId,Long id) { return bytes(owned(userId,id),true); }
    private byte[] bytes(Cv cv,boolean includePortrait) {
        if(cv.getPdf()!=null) return cv.getPdf();
        CvTemplate template=templates.requireAllowed(cv.getTemplateId(),cv.getCandidateId());
        String accent=template==null?"#329DD2":readTree(template.getLayoutConfig()).path("accent").asText("#329DD2");
        JsonNode raw=readTree(cv.getStructuredContent());
        JsonNode safe=CvContentPrivacy.filter(raw);
        byte[] portrait=includePortrait?portraitForPdf(cv.getCandidateId(),cv.getId(),raw):null;
        return renderPdf(cv.getTitle(),safe,
                skills.findByCvIdOrderById(cv.getId()).stream().map(CvSkill::getSkillName).toList(),accent,portrait);
    }
    public Summary summary(Long id) {
        Cv cv=cvs.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,"Không tìm thấy CV"));
        if(!Objects.equals(primary(cv.getCandidateId()),id))
            throw new ResponseStatusException(HttpStatus.NOT_FOUND,"Chỉ chia sẻ CV chính với nhà tuyển dụng");
        external.requireConsent(cv.getCandidateId(),false);
        List<String> names=skills.findByCvIdOrderById(id).stream().map(CvSkill::getSkillName).toList();
        // User-supplied title and personal summary may contain PII, so discovery uses generated text.
        return new Summary(id,cv.getCandidateId(),"CV ứng viên #"+cv.getCandidateId(),names,
            cv.getTotalExperienceMonths()+" tháng kinh nghiệm; "+cv.getProjectCount()+" dự án.",Objects.equals(primary(cv.getCandidateId()),id));
    }
    private Cv authorizedAiCv(Long id) {
        Cv cv=cvs.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,"Không tìm thấy CV"));
        external.requireConsent(cv.getCandidateId(),true);
        return cv;
    }
    public CvView aiData(Long id) {
        Cv cv=authorizedAiCv(id);
        return view(cv,primary(cv.getCandidateId()));
    }
    public byte[] aiFile(Long id) {
        return bytes(authorizedAiCv(id),false);
    }
    public byte[] applicationPdf(Long candidateId,Long id) {
        return bytes(owned(candidateId,id),true);
    }
    private void snapshot(Cv cv) {
        CvRevision row=new CvRevision(); row.setCvId(cv.getId()); row.setVersion(cv.getVersion()); row.setTitle(cv.getTitle());
        try { row.setSnapshot(json.writeValueAsString(view(cv,primary(cv.getCandidateId())))); }
        catch(java.io.IOException e) { throw new IllegalStateException(e); }
        row.setPdf(cv.getPdf()); revisions.save(row);
    }
    private CvView view(Cv cv,Long primary) {
        var list=skills.findByCvIdOrderById(cv.getId()).stream().map(s -> new SkillView(s.getSkillId(),s.getSkillName(),s.getProficiency(),s.getYears())).toList();
        return new CvView(cv.getId(),cv.getCandidateId(),cv.getTemplateId(),cv.getTitle(),cv.getSourceType(),Objects.equals(primary,cv.getId()),cv.getVersion(),
            readTree(cv.getStructuredContent()),list,cv.getTotalExperienceMonths(),cv.getProjectCount(),"/api/cvs/"+cv.getId()+"/pdf",cv.getCreatedAt(),cv.getUpdatedAt());
    }
    private void requireBuilderCv(Cv cv) {
        if(!"BUILDER".equals(cv.getSourceType()) || cv.getPdf()!=null)
            throw new ResponseStatusException(HttpStatus.CONFLICT,"Ảnh chân dung chỉ hỗ trợ CV tạo bằng trình dựng");
    }
    private StoredImage processPortrait(MultipartFile file) {
        if(file==null || file.isEmpty())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Cần chọn ảnh");
        if(file.getSize()>ImageProcessor.MAX_BYTES)
            throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE,"Ảnh không được vượt quá 2 MB");
        try {
            return imageProcessor.process(file.getBytes());
        } catch(ImageProcessingException e) {
            HttpStatus status=e.isTooLarge()?HttpStatus.PAYLOAD_TOO_LARGE:HttpStatus.BAD_REQUEST;
            throw new ResponseStatusException(status,"Ảnh phải là JPEG hoặc PNG hợp lệ và không vượt giới hạn");
        } catch(IOException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Không thể đọc ảnh tải lên");
        }
    }
    private String putPortrait(Long userId,StoredImage image) {
        try {
            return imageStore.put("cv-portraits",userId,image);
        } catch(IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,"Không thể lưu ảnh CV");
        }
    }
    private byte[] portraitForPdf(Long userId,Long cvId,JsonNode rawContent) {
        JsonNode safe=CvContentPrivacy.filter(rawContent);
        if(safe==null || !safe.has("personal")) return null;
        JsonNode design=safe.has("design")?safe.get("design"):
                safe.has("presentation")?safe.get("presentation"):safe.get("themeConfig");
        JsonNode layout=design==null?null:design.get("layoutOptions");
        if(layout!=null && layout.has("showAvatar") && !layout.path("showAvatar").asBoolean()) return null;
        String key=portraitKey(cvId,portraitUrl(safe));
        if(key==null) return null;
        try {
            return imageStore.get("cv-portraits",userId,key)
                    .map(StoredImage::bytes)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,"Ảnh CV được tham chiếu không còn trong kho lưu trữ"));
        } catch(IOException e) {
            throw new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR,"Không thể đọc ảnh CV");
        }
    }
    private void validatePortraitReference(Long cvId,String currentPortrait,JsonNode content) {
        String value=portraitUrl(content);
        if(value.startsWith("/api/cvs/")
                && (cvId==null || portraitKey(cvId,value)==null || !value.equals(currentPortrait))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"Ảnh CV phải được tải lên qua API chân dung");
        }
    }
    private String portraitUrl(JsonNode content) {
        return content==null?"":content.path("personal").path("avatarUrl").asText("");
    }
    private ObjectNode personal(ObjectNode content) {
        JsonNode value=content.get("personal");
        if(value instanceof ObjectNode object) return object;
        ObjectNode object=json.createObjectNode();
        content.set("personal",object);
        return object;
    }
    private String portraitUrl(Long cvId,String key) {
        return "/api/cvs/"+cvId+"/portrait/"+key;
    }
    private String portraitKey(Long cvId,String url) {
        String prefix="/api/cvs/"+cvId+"/portrait/";
        if(url==null || !url.startsWith(prefix)) return null;
        String key=url.substring(prefix.length());
        return key.matches("[a-f0-9]{64}\\.(?:jpg|png)")?key:null;
    }
    private byte[] renderPdf(String title,JsonNode content,List<String> names,String accent,byte[] portrait) {
        return portrait==null?pdf.render(title,content,names,accent):
                pdf.renderWithPortrait(title,content,names,accent,portrait);
    }
    private JsonNode readTree(String content) { return read(content,JsonNode.class); }
    private <T> T read(String content,Class<T> type) {
        try { return json.readValue(content,type); } catch(java.io.IOException e) { throw new IllegalStateException("Invalid stored CV",e); }
    }
}
