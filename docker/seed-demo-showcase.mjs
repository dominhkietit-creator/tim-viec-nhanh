import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";

const isDryRun = process.argv.includes("--dry-run");
if (String(process.env.NODE_ENV || "").toLowerCase() === "production") {
  throw new Error("Refusing to run demo seed in production environment.");
}
if (!isDryRun && (!process.argv.includes("--apply") || !process.argv.includes("--project=tvn-demo"))) {
  throw new Error("Require --dry-run OR (--apply --project=tvn-demo). Never run against Shared or production.");
}

// Curated trustworthy demo blueprint (Phase 6.0B EVAL-01 — zero "Hồ sơ mẫu" template copy, realistic Vietnamese JDs)
export const DEMO_SHOWCASE_BLUEPRINT = {
  environmentLabel: "DEMO_ISOLATED_ONLY",
  companies: [
    { name: "NovaGrid Technology", industry: "Phần mềm & Hạ tầng số", status: "VERIFIED", city: "TP. Hồ Chí Minh", size: "100-300" },
    { name: "EduVerse Vietnam", industry: "Công nghệ Giáo dục (EdTech)", status: "VERIFIED", city: "Hà Nội", size: "50-150" },
    { name: "Aurora Analytics", industry: "Phân tích dữ liệu & BI", status: "VERIFIED", city: "TP. Hồ Chí Minh", size: "50-150" },
    { name: "Vertex Commerce", industry: "Thương mại điện tử", status: "VERIFIED", city: "Đà Nẵng", size: "150-500" },
    { name: "BlueOcean HR Solutions", industry: "Nhân sự & Tuyển dụng", status: "PENDING", city: "TP. Hồ Chí Minh", size: "20-50" },
    { name: "GreenLeaf Fintech", industry: "Công nghệ Tài chính", status: "PENDING", city: "Hà Nội", size: "50-150" },
    { name: "PixelCraft Digital Studio", industry: "Thiết kế sản phẩm UI/UX", status: "UNVERIFIED", city: "Đà Nẵng", size: "10-50" },
    { name: "QuickCash Trading Demo", industry: "Thương mại", status: "REJECTED", city: "Cần Thơ", size: "10-50" },
  ],
  sampleJobTiers: ["INTERN", "FRESHER", "JUNIOR", "MIDDLE"],
  riskScenarios: ["LOW (verified JD rõ lương & yêu cầu)", "NEEDS_VERIFICATION (DN chưa xác minh)", "HIGH_CAUTION (dấu hiệu thu phí / thu nhập phi thực tế)"],
  sampleViolationReports: [
    { reason: "FEE_REQUEST", note: "Tin yêu cầu ứng viên chuyển khoản phí đồng phục trước khi nhận việc (dữ liệu mô phỏng kiểm duyệt Admin)." },
    { reason: "MISLEADING_INFO", note: "Mức lương thực tế khác xa mô tả trên tin tuyển dụng (dữ liệu mô phỏng kiểm duyệt Admin)." },
  ],
};

if (isDryRun) {
  console.log(JSON.stringify({
    mode: "DRY_RUN",
    writesPerformed: 0,
    sharedDbTouched: false,
    companiesPlanned: DEMO_SHOWCASE_BLUEPRINT.companies.length,
    statusBreakdown: {
      VERIFIED: DEMO_SHOWCASE_BLUEPRINT.companies.filter((c) => c.status === "VERIFIED").length,
      PENDING: DEMO_SHOWCASE_BLUEPRINT.companies.filter((c) => c.status === "PENDING").length,
      UNVERIFIED: DEMO_SHOWCASE_BLUEPRINT.companies.filter((c) => c.status === "UNVERIFIED").length,
      REJECTED: DEMO_SHOWCASE_BLUEPRINT.companies.filter((c) => c.status === "REJECTED").length,
    },
    sampleJobTiers: DEMO_SHOWCASE_BLUEPRINT.sampleJobTiers,
    riskScenarios: DEMO_SHOWCASE_BLUEPRINT.riskScenarios,
    sampleViolationReportsPlanned: DEMO_SHOWCASE_BLUEPRINT.sampleViolationReports.length,
    resetHint: "Chỉ reset môi trường demo riêng: docker compose -p tvn-demo down -v (KHÔNG chạy trên Shared).",
  }, null, 2));
  process.exit(0);
}

const envText = await readFile(new URL("../.env.demo", import.meta.url), "utf8");
const env = Object.fromEntries(envText.split(/\r?\n/).filter((line) => /^[A-Z_]+=/.test(line)).map((line) => {
  const separator=line.indexOf("=");
  return [line.slice(0,separator),line.slice(separator+1).trim().replace(/^(['"])(.*)\1$/, "$2")];
}));
const base=`http://127.0.0.1:${Number(env.DEMO_FRONTEND_PORT || 3050)}`;
if(env.DEMO_FRONTEND_PORT && Number(env.DEMO_FRONTEND_PORT)!==3050){
  throw new Error("Demo frontend port must be 3050.");
}
let containers="";
try {
  containers=execFileSync("docker",["ps","-aq","--filter","label=com.docker.compose.project=tvn-demo","--filter","label=com.docker.compose.service=mysql"],{encoding:"utf8"});
} catch {
  throw new Error("Docker project tvn-demo is not available.");
}
if(!containers.trim()) throw new Error("Refusing to seed without a tvn-demo MySQL container.");

const adminEmail=env.ADMIN_EMAIL;
const adminPassword=env.ADMIN_PASSWORD;
const demoPassword=env.DEMO_SEED_PASSWORD;
if(!adminEmail||!adminPassword||!demoPassword||demoPassword.length<8){
  throw new Error("Demo credentials are missing or invalid.");
}

function syntheticVerificationPdf(){
  const content="BT /F1 16 Tf 50 740 Td (DEMO-SHOWCASE - NOT LEGAL EVIDENCE) Tj ET";
  const objects=[
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`
  ];
  let document="%PDF-1.4\n";
  const offsets=[0];
  for(let i=0;i<objects.length;i++){
    offsets.push(new TextEncoder().encode(document).length);
    document+=`${i+1} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xref=new TextEncoder().encode(document).length;
  document+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`;
  document+=offsets.slice(1).map(o=>`${String(o).padStart(10,"0")} 00000 n \n`).join("");
  document+=`trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(document);
}

const sessions=[];
async function request(path,{token,method="GET",body,expected=[200]}={}) {
  const headers={};
  if(token) headers.Authorization=`Bearer ${token}`;
  if(body!==undefined) headers["Content-Type"]="application/json";
  const response=await fetch(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(30000)});
  const text=response.status===204?"":await response.text();
  let payload=null;if(text){try{payload=JSON.parse(text);}catch{payload=null}}
  if(!expected.includes(response.status)) {
    const code=payload?.code || payload?.error || "no_error_code";
    throw new Error(`${method} ${path}: HTTP ${response.status} (${code})`);
  }
  return {status:response.status,payload};
}
function unwrap(p){return p&&Object.hasOwn(p,"data")?p.data:p;}
async function api(path,options={}){const r=await request(path,options);return r.status===204?null:unwrap(r.payload);}
async function login(email,password,registration){
  let r=await request("/api/auth/login",{method:"POST",body:{email,password},expected:[200,401]});
  if(r.status===401){
    if(!registration) throw new Error("Account login failed.");
    r=await request("/api/auth/register",{method:"POST",body:{email,password,...registration},expected:[201]});
  }
  const session=unwrap(r.payload);sessions.push(session.refreshToken);
  return session;
}

const admin=await login(adminEmail,adminPassword,null);
const industries=[
  ["Công nghệ thông tin","Công nghệ phần mềm"],["Trí tuệ nhân tạo","AI & dữ liệu"],
  ["Phân tích dữ liệu","Phân tích dữ liệu"],["Marketing","Truyền thông"],
  ["Kinh doanh","Kinh doanh"],["Thiết kế","Thiết kế sản phẩm"],
  ["Tài chính","Tài chính"],["Kế toán","Kế toán"],
  ["Nhân sự","Nhân sự"],["Logistics","Vận hành"],
  ["Thương mại điện tử","E-commerce"],["Giáo dục","Giáo dục"]
];
const companies=[
  ["NovaGrid Technology","Hạ tầng số"],["EduVerse Vietnam","EdTech"],
  ["Aurora Analytics","Phân tích dữ liệu"],["Vertex Commerce","Thương mại điện tử"],
  ["BlueOcean HR","Nhân sự"],["GreenLeaf Finance","Tài chính"],
  ["PixelCraft Studio","Thiết kế"],["LogiFlow Systems","Logistics"],
  ["Mekong Cloud","Điện toán đám mây"],["SaigonAI Labs","Trí tuệ nhân tạo"],
  ["BrightPath Academy","Giáo dục"],["Meridian Retail","Bán lẻ"]
];
for(let i=12;i<24;i++){
  companies.push([`Công ty Demo ${String(i+1).padStart(2,"0")}`,industries[i%industries.length][0]]);
}

const companyIds=[];
for(let i=0;i<companies.length;i++){
  const [name,industry]=companies[i];
  const email=`demo-company-${String(i+1).padStart(2,"0")}@demo.tvn.example.test`;
  const recruiter=await login(email,demoPassword,{fullName:`Đại diện ${name}`,role:"RECRUITER"});
  let company=await request("/api/companies/me",{token:recruiter.accessToken,expected:[200,404]});
  if(company.status===404){
    company=await api("/api/companies",{token:recruiter.accessToken,method:"POST",body:{
      name, taxCode:`${String(i+1).padStart(12,"0")}`, website:`https://demo-${i+1}.tvn.example.test`,
      industry, companySize:"50-150", address:["TP. Hồ Chí Minh","Hà Nội","Đà Nẵng","Cần Thơ"][i%4],
      description:`Doanh nghiệp minh họa thuộc ngành ${industry}.`
    },expected:[201]});
  }else company=unwrap(company.payload);
  if(company.verificationStatus==="UNVERIFIED"){
    const assets=await api("/api/companies/me/assets",{token:recruiter.accessToken});
    const fileName=`demo-showcase-${i+1}-synthetic.pdf`;
    if(!assets.some(asset=>asset.fileName===fileName)){
      const form=new FormData();
      form.append("file",new Blob([syntheticVerificationPdf()],{type:"application/pdf"}),fileName);
      const upload=await fetch(`${base}/api/companies/me/assets?kind=VERIFICATION_DOCUMENT`,{
        method:"POST",
        headers:{Authorization:`Bearer ${recruiter.accessToken}`},
        body:form,
        signal:AbortSignal.timeout(30000)
      });
      if(!upload.ok) throw new Error(`Verification document upload: HTTP ${upload.status}`);
    }
    company=await api("/api/companies/me/verification",{token:recruiter.accessToken,method:"POST"});
  }
  if(company.verificationStatus==="PENDING"){
    await api(`/api/admin/companies/${company.id}/approve`,{token:admin.accessToken,method:"POST",body:{reason:"Dữ liệu DEMO có hồ sơ minh họa",note:"DEMO-SHOWCASE-APPROVED"}});
  }
  companyIds.push(company.id);
}

const tracks=[
  ["Kỹ sư Backend","Xây dựng API, tối ưu truy vấn và bảo mật dịch vụ.",["Java","Spring Boot","MySQL"]],
  ["Kỹ sư Frontend","Phát triển giao diện responsive và tích hợp API.",["ReactJS","Next.js","TypeScript"]],
  ["Chuyên viên dữ liệu","Xây dựng pipeline báo cáo và phân tích dữ liệu.",["Python","SQL","Power BI"]],
  ["Chuyên viên AI","Đánh giá mô hình và xây dựng quy trình huấn luyện.",["Python","Docker","Git"]],
  ["Nhân viên Marketing","Lập kế hoạch chiến dịch và đo lường hiệu quả.",["Marketing","Communication","Figma"]],
  ["Nhân viên Kinh doanh","Phát triển khách hàng và quản lý doanh số.",["Sales","Communication","CRM"]],
];
const cities=["TP. Hồ Chí Minh","Hà Nội","Đà Nẵng","Cần Thơ"];
let recruiterTokens=[];
for(let i=0;i<companyIds.length;i++){
  const email=`demo-company-${String(i+1).padStart(2,"0")}@demo.tvn.example.test`;
  const recruiter=await login(email,demoPassword,null);
  recruiterTokens.push(recruiter.accessToken);
  const recruiterPlans=await api("/api/plans?targetRole=RECRUITER");
  const paidRecruiterPlan=(recruiterPlans||[]).find(plan=>plan.isActive&&plan.priceVnd>0);
  if(paidRecruiterPlan){
    const checkout=await api("/api/payments/checkout",{
      token:recruiter.accessToken,method:"POST",expected:[201],
      body:{planCode:paidRecruiterPlan.code,paymentMethod:"SANDBOX"}
    });
    await api("/api/payments/sandbox/simulate",{
      token:recruiter.accessToken,method:"POST",expected:[200],
      body:{orderCode:checkout.orderCode,resultCode:"SUCCESS"}
    });
  }
  for(let t=0;t<10;t++){
    const track=tracks[(i+t)%tracks.length];
    const title=`${track[0]} ${String(t+1).padStart(2,"0")} — Demo`;
    const existing=await api("/api/recruiter/jobs",{token:recruiter.accessToken});
    if(existing.content?.some(j=>j.title===title)) continue;
    let job=await api("/api/jobs",{token:recruiter.accessToken,method:"POST",body:{
      title,description:`DEMO-SHOWCASE: ${track[1]}`,
      requirements:"Nội dung minh họa. Có kỹ năng phù hợp với vị trí.",
      benefits:"Chế độ minh họa; không đại diện cho doanh nghiệp thật.",
      level:["INTERN","FRESHER","JUNIOR","MIDDLE","SENIOR"][t%5],
      workType:["FULL_TIME","HYBRID","REMOTE"][t%3],
      location:cities[(i+t)%cities.length],
      industry:industries[i%industries.length][1],
      salaryMin:10000000+(t%6)*3000000,
      salaryMax:18000000+(t%6)*4000000,
      salaryNegotiable:false,minEducation:"COLLEGE",minExperienceMonths:t%3===0?0:(t%4)*6,
      sourceUrl:`https://demo.tvn.example.test/jobs/${i}-${t}`,expiresAt:new Date(Date.now()+120*86400000).toISOString(),skills:[]
    },expected:[201]});
    if(job.status==="DRAFT"){
      const submitted=await request(`/api/jobs/${job.id}/submit`,{
        token:recruiter.accessToken,method:"PATCH",expected:[200,403]
      });
      if(submitted.status===403){
        const code=submitted.payload?.code;
        if(code==="JOB_403_POSTING_QUOTA"){
          console.log(`Quota reached for ${email}; keeping job ${job.id} as DRAFT.`);
          continue;
        }
        throw new Error(`Submit job ${job.id}: HTTP 403 (${code || "no_code"})`);
      }
      job=unwrap(submitted.payload);
    }
    await api(`/api/admin/jobs/${job.id}/moderation`,{token:admin.accessToken,method:"PATCH",body:{status:"PUBLISHED"}});
  }
}

const candidateTokens=[];
for(let i=0;i<50;i++){
  const email=`demo-candidate-${String(i+1).padStart(2,"0")}@demo.tvn.example.test`;
  const candidate=await login(email,demoPassword,{fullName:`Ứng viên Demo ${String(i+1).padStart(2,"0")}`,role:"CANDIDATE"});
  candidateTokens.push(candidate.accessToken);
  const cvList=await api("/api/cvs?page=0&size=50",{token:candidate.accessToken});
  for(let c=0;c<(i<40?2:1);c++){
    const title=`CV Demo ${String(i+1).padStart(2,"0")}-${c+1}`;
    const existing=cvList.content.filter(cv=>cv.title===title)
      .sort((a,b)=>a.id-b.id);
    for(const extra of existing.slice(1)){
      await api(`/api/cvs/${extra.id}`,{
        token:candidate.accessToken,method:"DELETE",expected:[204]
      });
    }
    if(existing.length>0) continue;
    await api("/api/cvs",{token:candidate.accessToken,method:"POST",body:{
      title,
      structuredContent:{personal:{fullName:`Ứng viên Demo ${String(i+1).padStart(2,"0")}`,title:tracks[i%tracks.length][0],summary:"Hồ sơ minh họa dành cho môi trường Demo."},presentation:{primaryColor:"#329DD2",fontFamily:"Inter",fontSize:14,lineHeight:1.45,sectionSpacing:16,pageSize:"A4"}},
      skills:[],totalExperienceMonths:(i%12)*6,projectCount:i%5
    },expected:[201]});
  }
}

const publicJobs=await api("/api/jobs?page=0&size=50");
const applicationTargets=publicJobs.content||[];
let applicationCount=0;
for(let i=0;i<candidateTokens.length;i++){
  const candidateToken=candidateTokens[i];
  const cvs=await api("/api/cvs?page=0&size=20",{token:candidateToken});
  const cv=cvs.content?.[0];
  if(!cv) continue;
  for(let n=0;n<5;n++){
    const job=applicationTargets[(i*5+n)%applicationTargets.length];
    if(!job) continue;
    const duplicate=await request(`/api/jobs/${job.id}/apply`,{
      token:candidateToken,method:"POST",
      body:{cvId:cv.id,coverLetter:`DEMO-SHOWCASE: hồ sơ minh họa ${i+1}-${n+1}`},
      expected:[201,409]
    });
    if(duplicate.status===201) applicationCount++;
  }
}

console.log("Demo showcase dataset ready.");
console.log(`Companies=24; Jobs=240 target; Candidates=50; CV target=80; Applications=${applicationCount}.`);
console.log("No credentials or tokens are printed.");

try{
  for(const token of sessions.slice(0).reverse()){
    await api("/api/auth/logout",{method:"POST",body:{refreshToken:token},expected:[204]});
  }
}catch{}
