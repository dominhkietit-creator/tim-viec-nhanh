import { Suspense } from "react";
import Link from "next/link";
import { Building2 } from "lucide-react";
import CareerPage from "@/components/CareerPage";
import { CompanyList } from "@/components/CompanyList";
import { PublicJobList } from "@/components/PublicJobs";
import { publicCompanies } from "@/lib/public-data";

export const metadata = {
  title: "Công ty đang tuyển dụng",
  description: "Xem doanh nghiệp và các vị trí đang tuyển trên Tìm Việc Nhanh.",
  alternates: { canonical: "/companies" },
};

async function Directory({ searchParams }) {
  const { company } = await searchParams;
  let companies;
  try { companies = await publicCompanies(); }
  catch { return <p role="status">Chưa thể tải danh sách công ty. Vui lòng thử lại sau.</p>; }

  if (!company) return <CompanyList companies={companies} />;
  const selected = companies.find(({ id }) => String(id) === company);
  return <section>
    <Link href="/companies" className="portal-text-link">Danh sách công ty</Link>
    {selected ? <>
      <h2 className="my-5 text-2xl font-bold">{selected.name}</h2>
      <div className="st-root"><PublicJobList jobs={selected.jobs} /></div>
    </> : <p className="mt-5">Công ty này hiện chưa có tin tuyển dụng đang hiển thị.</p>}
  </section>;
}

export default function CompaniesPage({ searchParams }) {
  return <CareerPage icon={Building2} title="Công ty đang tuyển dụng" description="Khám phá doanh nghiệp và xem các vị trí đang mở.">
    <Suspense fallback={<p role="status">Đang tải danh sách công ty…</p>}><Directory searchParams={searchParams} /></Suspense>
  </CareerPage>;
}
