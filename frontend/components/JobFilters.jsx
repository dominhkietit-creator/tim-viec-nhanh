"use client";
import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";

export default function JobFilters({ children }) {
  const [open, setOpen] = useState(false);
  return <>
    <button className="st-outline st-filter-trigger" type="button" aria-expanded={open} aria-controls="job-filters"
      onClick={() => setOpen(!open)}><SlidersHorizontal size={17} /> Bộ lọc</button>
    <aside id="job-filters" className="st-card st-filters" data-open={open}
      aria-label="Bộ lọc việc làm">
      <h2><SlidersHorizontal size={18} aria-hidden="true" /> Bộ lọc</h2>
      {children}
    </aside>
  </>;
}
