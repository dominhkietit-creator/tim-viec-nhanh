import { publicJobs, siteUrl } from "@/lib/public-data";

export default async function sitemap() {
  const urlFor = (path) => new URL(path, siteUrl).href;
  const entries = ["/", "/jobs", "/companies", "/cv-templates", "/tools", "/employers", "/career", "/help", "/pricing"].map((path) => ({ url: urlFor(path) }));
  try {
    for (let page = 0; ; page++) {
      const result = await publicJobs({ size: "50", page: String(page) });
      entries.push(...result.content.map((job) => ({ url: urlFor(`/jobs/${job.slug}`), lastModified: job.updatedAt || job.createdAt })));
      if (page + 1 >= result.totalPages || !result.content.length) break;
    }
  } catch {
    // Keep public entry points discoverable during a service outage.
  }
  return entries;
}

