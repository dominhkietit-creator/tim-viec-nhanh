import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { TimViecNhanhLogo } from "./Icons";
import styles from "./CareerAuthLayout.module.css";

export default function CareerAuthLayout({ title, description, children }) {
  return (
    <main id="main" className={`career-auth ${styles.layout}`}>
      <header className={styles.header}>
        <Link href="/" className={styles.brand}>
          <TimViecNhanhLogo className="h-9 w-9 shrink-0" />
          <span className="text-[20px] font-extrabold tracking-tight leading-none whitespace-nowrap">
            <span className="text-[#12263F]">Tìm Việc</span>{" "}
            <span className="text-brand-red">Nhanh</span>
          </span>
        </Link>
        <Link href="/jobs" className={styles.backLink}>
          <ArrowLeft size={16} aria-hidden="true" />
          <span className="hidden sm:inline">Khám phá việc làm</span>
          <span className="sm:hidden">Việc làm</span>
        </Link>
      </header>

      <div className={styles.center}>
        <section className={styles.card} aria-label={title}>
          <div className={styles.accentBar} aria-hidden="true" />
          <div className={styles.cardBody}>
            <h1 className={styles.title}>{title}</h1>
            {description && <p className={styles.description}>{description}</p>}
            {children}
          </div>
        </section>

        <p className={styles.trustNote}>
          <ShieldCheck size={15} className="text-brand-blue shrink-0" aria-hidden="true" />
          <span>Nền tảng tuyển dụng xác thực · Bảo mật phiên đăng nhập an toàn</span>
        </p>
      </div>
    </main>
  );
}
