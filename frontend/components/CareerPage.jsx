export function CareerPageHeading({ icon: Icon, title, children }) {
  return <header className="career-page-heading">
    <span className="career-icon"><Icon size={28} aria-hidden="true" /></span>
    <div>
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </div>
  </header>;
}

export default function CareerPage({ icon, title, description, children }) {
  return <main id="main" className="career-public">
    <div className="career-wrap career-page">
      <CareerPageHeading icon={icon} title={title}>{description}</CareerPageHeading>
      {children}
    </div>
  </main>;
}
