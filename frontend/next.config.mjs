/** @type {import('next').NextConfig} */
const nextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    turbopackPluginRuntimeStrategy: "forceWorkerThreads",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },

  async redirects() {
    return [
      { source: "/admin", destination: "/admin/dashboard", permanent: false },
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
    return [
      // subscription-service (Port 8085)
      { source: "/api/plans/:path*", destination: `${subUrl}/api/plans/:path*` },
      { source: "/api/plans", destination: `${subUrl}/api/plans` },
      { source: "/api/subscriptions/:path*", destination: `${subUrl}/api/subscriptions/:path*` },
      { source: "/api/payments/:path*", destination: `${subUrl}/api/payments/:path*` },
      { source: "/api/admin/plans/:path*", destination: `${subUrl}/api/admin/plans/:path*` },
      { source: "/api/admin/plans", destination: `${subUrl}/api/admin/plans` },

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
      { source: "/api/candidates/me/invitations", destination: `${jobUrl}/api/candidates/me/invitations` },
      { source: "/api/admin/skills/:path*", destination: `${jobUrl}/api/admin/skills/:path*` },
      { source: "/api/admin/skills", destination: `${jobUrl}/api/admin/skills` },
      { source: "/api/admin/companies/:path*", destination: `${jobUrl}/api/admin/companies/:path*` },
      { source: "/api/admin/companies", destination: `${jobUrl}/api/admin/companies` },
      { source: "/api/admin/jobs/:path*", destination: `${jobUrl}/api/admin/jobs/:path*` },
      { source: "/api/admin/jobs", destination: `${jobUrl}/api/admin/jobs` },
      { source: "/api/admin/reports/:path*", destination: `${jobUrl}/api/admin/reports/:path*` },
      { source: "/api/admin/reports", destination: `${jobUrl}/api/admin/reports` },
      { source: "/api/admin/access-logs", destination: `${jobUrl}/api/admin/access-logs` },
    ];
  },
};

export default nextConfig;
