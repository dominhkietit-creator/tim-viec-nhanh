import Link from "next/link";
import { ArrowUpRight, Building2 } from "lucide-react";

export function CompanyList({ companies }) {
  if (!companies.length) return <p>Chưa có công ty đang tuyển dụng.</p>;
  return <ul className="portal-shortcuts">
    {companies.map(({ id, name, jobs }) => <li key={id}>
      <Link className="portal-shortcut h-full" href={"/companies?company=" + id}>
        <span className="career-icon"><Building2 size={23} aria-hidden="true" /></span>
        <h3>{name}</h3>
        <p className="flex items-center justify-between gap-2">{jobs.length} việc đang tuyển <ArrowUpRight className="size-4 shrink-0" aria-hidden /></p>
      </Link>
    </li>)}
  </ul>;
}
