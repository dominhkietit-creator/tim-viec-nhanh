import CompanyDetailClient from "@/components/CompanyDetailClient";

export const instant = false;

export const metadata = {
  title: "Hồ sơ doanh nghiệp — Tìm Việc Nhanh",
};

export default async function CompanyDetailPage({ params }) {
  const { id } = await params;
  return <CompanyDetailClient companyId={id} />;
}
