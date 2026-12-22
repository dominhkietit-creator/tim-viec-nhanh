"use client";

import { useStore } from "@/lib/store";
import SavedJobButton from "./SavedJobButton";

export default function JobBookmark({ job }) {
  const session = useStore((state) => state.session);
  return <SavedJobButton iconOnly jobId={job.id} session={session}
    loginHref={`/login?next=${encodeURIComponent(`/jobs/${job.slug}`)}`} />;
}
