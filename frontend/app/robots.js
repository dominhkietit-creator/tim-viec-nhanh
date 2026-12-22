import { siteUrl } from "@/lib/public-data";

export default function robots() {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/admin/", "/recruiter/", "/my-jobs", "/notifications", "/saved"] },
    sitemap: new URL("/sitemap.xml", siteUrl).href,
  };
}

