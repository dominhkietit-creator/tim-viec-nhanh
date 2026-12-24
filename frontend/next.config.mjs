import { fileURLToPath } from "node:url";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Docker builds run on Linux; local Windows builds keep their existing output.
  output: process.env.DOCKER_BUILD === "1" ? "standalone" : undefined,
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    ...(process.env.DOCKER_BUILD === "1" ? { cpus: 2 } : {}),
    // Give the AI service time to return its own result or inference timeout.
    proxyTimeout: 150_000,
  },
  turbopack: {
    root: fileURLToPath(new URL(".", import.meta.url)),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },

  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), geolocation=(), payment=(), usb=(), microphone=(self)" },
        ],
      },
    ];
  },

  async redirects() {
    return [
      { source: "/admin", destination: "/admin/dashboard", permanent: false },
      { source: "/plans", destination: "/pricing", permanent: false },
    ];
  },

  /**
   * Proxy các đường dẫn /api/** sang 2 microservice đã hoàn thiện
   * (subscription-service: 8085, job-recruitment-service: 8083)
   * để trình duyệt gọi cùng origin localhost:3000 mà không gặp lỗi CORS.
   * Khi nhóm triển khai API Gateway (8080), chỉ cần trỏ 2 biến môi trường về http://localhost:8080.
   */
  async rewrites() {
    const subUrl = process.env.SUBSCRIPTION_SERVICE_URL || "http://localhost:8085";
    const jobUrl = process.env.JOB_SERVICE_URL || "http://localhost:8083";
    const authUrl = process.env.AUTH_USER_SERVICE_URL || "http://localhost:8081";
    const cvUrl = process.env.CV_SERVICE_URL || "http://localhost:8082";
    const aiUrl = process.env.AI_SERVICE_URL || "http://localhost:8084";
    return [
      // Explicit public API prefixes only: /internal/** is never proxied.
      { source: "/api/auth/:path*", destination: `${authUrl}/api/auth/:path*` },
      { source: "/api/users/:path*", destination: `${authUrl}/api/users/:path*` },
      { source: "/api/admin/users/:path*", destination: `${authUrl}/api/admin/users/:path*` },
      { source: "/api/candidates/me", destination: `${authUrl}/api/candidates/me` },
      { source: "/api/candidates/me/consents", destination: `${authUrl}/api/candidates/me/consents` },
      { source: "/api/candidates/me/profile-v2", destination: `${authUrl}/api/candidates/me/profile-v2` },
      { source: "/api/candidates/me/profile-v2/:path*", destination: `${authUrl}/api/candidates/me/profile-v2/:path*` },
      { source: "/api/cvs/:path*", destination: `${cvUrl}/api/cvs/:path*` },
      { source: "/api/cv-templates/:path*", destination: `${cvUrl}/api/cv-templates/:path*` },
      { source: "/api/admin/cv-templates/:path*", destination: `${cvUrl}/api/admin/cv-templates/:path*` },
      { source: "/api/ai/:path*", destination: `${aiUrl}/api/ai/:path*` },
      { source: "/api/admin/ai/:path*", destination: `${aiUrl}/api/admin/ai/:path*` },
      // subscription-service (Port 8085)
      { source: "/api/plans/:path*", destination: `${subUrl}/api/plans/:path*` },
      { source: "/api/plans", destination: `${subUrl}/api/plans` },
      { source: "/api/subscriptions/:path*", destination: `${subUrl}/api/subscriptions/:path*` },
      { source: "/api/payments/:path*", destination: `${subUrl}/api/payments/:path*` },
      { source: "/api/admin/plans/:path*", destination: `${subUrl}/api/admin/plans/:path*` },
      { source: "/api/admin/plans", destination: `${subUrl}/api/admin/plans` },
      { source: "/api/admin/payments", destination: `${subUrl}/api/admin/payments` },
      { source: "/api/saved-jobs/:path*", destination: `${jobUrl}/api/saved-jobs/:path*` },

      // job-recruitment-service (Port 8083)
      { source: "/api/skills/:path*", destination: `${jobUrl}/api/skills/:path*` },
      { source: "/api/skills", destination: `${jobUrl}/api/skills` },
      { source: "/api/companies/:path*", destination: `${jobUrl}/api/companies/:path*` },
      { source: "/api/companies", destination: `${jobUrl}/api/companies` },
      { source: "/api/jobs/:path*", destination: `${jobUrl}/api/jobs/:path*` },
      { source: "/api/jobs", destination: `${jobUrl}/api/jobs` },
      { source: "/api/applications/:path*", destination: `${jobUrl}/api/applications/:path*` },
      { source: "/api/invitations/:path*", destination: `${jobUrl}/api/invitations/:path*` },
      { source: "/api/invitations", destination: `${jobUrl}/api/invitations` },
      { source: "/api/recruiter/:path*", destination: `${jobUrl}/api/recruiter/:path*` },
      { source: "/api/candidates/me/applications", destination: `${jobUrl}/api/candidates/me/applications` },
      { source: "/api/candidates/me/applications/:path*", destination: `${jobUrl}/api/candidates/me/applications/:path*` },
      { source: "/api/candidates/me/invitations", destination: `${jobUrl}/api/candidates/me/invitations` },
      { source: "/api/candidates/me/interviews", destination: `${jobUrl}/api/candidates/me/interviews` },
      { source: "/api/candidates/me/interviews/:path*", destination: `${jobUrl}/api/candidates/me/interviews/:path*` },
      { source: "/api/candidates/me/offers", destination: `${jobUrl}/api/candidates/me/offers` },
      { source: "/api/candidates/me/offers/:path*", destination: `${jobUrl}/api/candidates/me/offers/:path*` },
      { source: "/api/candidates/me/recruitment-summary", destination: `${jobUrl}/api/candidates/me/recruitment-summary` },
      { source: "/api/notifications/:path*", destination: `${jobUrl}/api/notifications/:path*` },
      { source: "/api/admin/skills/:path*", destination: `${jobUrl}/api/admin/skills/:path*` },
      { source: "/api/admin/skills", destination: `${jobUrl}/api/admin/skills` },
      { source: "/api/admin/companies/:path*", destination: `${jobUrl}/api/admin/companies/:path*` },
      { source: "/api/admin/companies", destination: `${jobUrl}/api/admin/companies` },
      { source: "/api/admin/dashboard/:path*", destination: `${jobUrl}/api/admin/dashboard/:path*` },
      { source: "/api/admin/jobs/:path*", destination: `${jobUrl}/api/admin/jobs/:path*` },
      { source: "/api/admin/jobs", destination: `${jobUrl}/api/admin/jobs` },
      { source: "/api/admin/reports/:path*", destination: `${jobUrl}/api/admin/reports/:path*` },
      { source: "/api/admin/reports", destination: `${jobUrl}/api/admin/reports` },
      { source: "/api/admin/access-logs", destination: `${jobUrl}/api/admin/access-logs` },
    ];
  },
};

export default nextConfig;
