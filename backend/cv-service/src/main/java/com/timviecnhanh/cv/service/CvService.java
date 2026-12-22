package com.timviecnhanh.cv.service;

import com.fasterxml.jackson.databind.*;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.timviecnhanh.cv.api.Contracts.*;
import com.timviecnhanh.cv.domain.*;
import com.timviecnhanh.cv.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;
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
    private final ObjectMapper json;

    private CvOwner lock(Long userId) {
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
    @Transactional
    public CvView updateSkills(Long userId,Long id,SkillUpdate input) {
        CvOwner owner=lock(userId); Cv cv=owned(userId,id); expected(cv,input.expectedVersion());
        replaceSkills(cv,input.skills());
        ObjectNode content=(ObjectNode) readTree(cv.getStructuredContent()); content.set("skills",json.valueToTree(input.skills()));
        cv.setStructuredContent(content.toString()); cv.setVersion(cv.getVersion()+1);
        cvs.flush(); snapshot(cv); return view(cv,owner.getPrimaryCvId());
    }
    @Transactional
    public CvView create(Long userId,CvInput input) {
        CvOwner owner=lock(userId); templates.requireAllowed(input.templateId(),userId);
        Cv cv=new Cv(); cv.setCandidateId(userId); fill(cv,input);
        cvs.saveAndFlush(cv); replaceSkills(cv,input.skills());
        if(owner.getPrimaryCvId()==null) owner.setPrimaryCvId(cv.getId());
        snapshot(cv); return view(cv,owner.getPrimaryCvId());
    }
    @Transactional
    public CvView update(Long userId,Long id,CvInput input) {
        CvOwner owner=lock(userId); Cv cv=owned(userId,id); expected(cv,input.expectedVersion());
        templates.requireAllowed(input.templateId(),userId); fill(cv,input);
        cv.setSourceType("BUILDER"); cv.setPdf(null); cv.setVersion(cv.getVersion()+1);
        replaceSkills(cv,input.skills()); cvs.flush(); snapshot(cv); return view(cv,owner.getPrimaryCvId());
    }
    private void fill(Cv cv,CvInput input) {
        if(!input.structuredContent().isObject() || input.structuredContent().toString().length()>100_000)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,"structuredContent phải là object JSON tối đa 100.000 ký tự");
        validateDepth(input.structuredContent(),0,new int[]{0});
        ObjectNode content=input.structuredContent().deepCopy(); content.set("skills",json.valueToTree(input.skills()));
        cv.setTitle(input.title().trim()); cv.setTemplateId(input.templateId()); cv.setStructuredContent(content.toString());
        cv.setTotalExperienceMonths(input.totalExperienceMonths()); cv.setProjectCount(input.projectCount());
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
        return pdf.render(old.title(),old.structuredContent(),old.skills().stream().map(SkillView::skillName).toList(),accent);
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
    public byte[] file(Long userId,Long id) { return bytes(owned(userId,id)); }
    private byte[] bytes(Cv cv) {
        if(cv.getPdf()!=null) return cv.getPdf();
        CvTemplate template=templates.requireAllowed(cv.getTemplateId(),cv.getCandidateId());
        String accent=template==null?"#329DD2":readTree(template.getLayoutConfig()).path("accent").asText("#329DD2");
        return pdf.render(cv.getTitle(),readTree(cv.getStructuredContent()),skills.findByCvIdOrderById(cv.getId()).stream().map(CvSkill::getSkillName).toList(),accent);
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
        return bytes(authorizedAiCv(id));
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
    private JsonNode readTree(String content) { return read(content,JsonNode.class); }
    private <T> T read(String content,Class<T> type) {
        try { return json.readValue(content,type); } catch(java.io.IOException e) { throw new IllegalStateException("Invalid stored CV",e); }
    }
}
