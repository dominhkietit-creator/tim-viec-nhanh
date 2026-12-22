import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { CandidateBrand } from "./StitchHeader";

export default function CareerAuthLayout({ title, description, children }) {
  return <main id="main" className="career-auth">
    <div className="career-auth-main">
      <header><CandidateBrand /><Link href="/jobs"><ArrowLeft size={16} aria-hidden="true" /> Việc làm</Link></header>
      <section className="career-auth-form">
        <h1>{title}</h1>
        <p>{description}</p>
        {children}
      </section>
    </div>
    <div className="career-auth-image">
      <Image src="/images/candidate-career-hero.webp" alt="" fill sizes="(max-width: 820px) 1px, 45vw" />
    </div>
  </main>;
}
