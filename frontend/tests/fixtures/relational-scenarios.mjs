/**
 * Unified, relationally-consistent frontend test fixture suite (Scenarios A–M).
 * Strictly test-only — NEVER imported into production application code.
 * Uses relative timestamps from a controlled test clock (no arbitrary year-2030 dates).
 */

export function createRelationalFixtures(clockMs = Date.now()) {
  const rel = (offsetMs) => new Date(clockMs + offsetMs).toISOString();
  const relDate = (offsetDays) => new Date(clockMs + offsetDays * 86_400_000).toISOString().slice(0, 10);

  const ids = {
    candidateId: 54,
    recruiterId: 49,
    adminId: 1,
    companyId: 18,
    jobId: 108,
    applicationId: 41,
    cvId: 39,
    interviewId: 501,
    offerId: 701,
    invitationId: 301,
  };

  const baseCompany = {
    id: ids.companyId,
    name: "Nam Việt Software Studio",
    industry: "Công nghệ thông tin",
    location: "TP. Hồ Chí Minh",
    verificationStatus: "VERIFIED",
  };

  const baseJob = {
    id: ids.jobId,
    slug: "middle-backend-java-gio-bien-studio",
    title: "Middle Backend Java · Gió Biển Studio",
    companyId: ids.companyId,
    companyName: baseCompany.name,
    status: "PUBLISHED",
    salaryMin: 22000000,
    salaryMax: 32000000,
    location: "TP. Hồ Chí Minh",
    workType: "FULL_TIME",
    level: "MIDDLE",
    createdAt: rel(-5 * 86_400_000),
    expiresAt: rel(25 * 86_400_000),
  };

  const baseCvSnapshot = {
    cvId: ids.cvId,
    cvTitle: "CV Backend Java · Nguyễn An Bình",
    cvVersion: 3,
    snapshotAt: rel(-3 * 86_400_000),
    source: "APPLICATION_CV_SNAPSHOT",
  };

  const makeApplication = (overrides = {}) => ({
    id: ids.applicationId,
    jobId: ids.jobId,
    jobTitle: baseJob.title,
    jobSlug: baseJob.slug,
    companyId: ids.companyId,
    companyName: baseCompany.name,
    candidateId: ids.candidateId,
    candidateName: "Nguyễn An Bình",
    appliedAt: rel(-3 * 86_400_000),
    status: "PENDING",
    publicStatus: "APPLIED",
    publicStatusLabel: "Đã nộp hồ sơ",
    publicOfferStatus: null,
    ...baseCvSnapshot,
    ...overrides,
  });

  const makeInterview = (overrides = {}) => ({
    interviewId: ids.interviewId,
    applicationId: ids.applicationId,
    jobId: ids.jobId,
    jobTitle: baseJob.title,
    companyId: ids.companyId,
    companyName: baseCompany.name,
    roundName: "Vòng 1 · Phỏng vấn chuyên môn",
    scheduledStart: rel(2 * 86_400_000 + 2 * 3600_000),
    scheduledEnd: rel(2 * 86_400_000 + 3 * 3600_000),
    timezone: "Asia/Ho_Chi_Minh",
    interviewType: "ONLINE",
    location: null,
    meetingUrl: "https://meet.example.test/tvn-room-501",
    candidateResponse: "PENDING",
    candidateResponseReason: null,
    candidateResponseAt: null,
    interviewStatus: "SCHEDULED",
    instructions: "Vui lòng kiểm tra micro, camera trước 10 phút và chuẩn bị giới thiệu dự án gần nhất.",
    updatedAt: rel(-4 * 3600_000),
    ...overrides,
  });

  const makeOffer = (overrides = {}) => ({
    offerId: ids.offerId,
    applicationId: ids.applicationId,
    jobId: ids.jobId,
    jobTitle: baseJob.title,
    companyId: ids.companyId,
    companyName: baseCompany.name,
    positionTitle: "Middle Backend Java Engineer",
    salary: 28000000,
    currency: "VND",
    employmentType: "FULL_TIME",
    employmentStartDate: relDate(18),
    terms:
      "• Thử việc 02 tháng (hưởng 85% lương chính thức).\n• Đóng BHXH, BHYT, BHTN đầy đủ và gói bảo hiểm sức khỏe.\n• Thưởng tháng lương thứ 13 và xét tăng lương định kỳ.",
    responseDeadline: rel(5 * 86_400_000),
    sentAt: rel(-3 * 3600_000),
    respondedAt: null,
    publicOfferStatus: "SENT",
    updatedAt: rel(-3 * 3600_000),
    ...overrides,
  });

  const makeInvitation = (overrides = {}) => ({
    id: ids.invitationId,
    jobId: ids.jobId,
    jobTitle: baseJob.title,
    companyId: ids.companyId,
    companyName: baseCompany.name,
    candidateId: ids.candidateId,
    status: "SENT",
    message: "Hồ sơ Java của bạn phù hợp với đội ngũ kỹ thuật của chúng tôi. Mời bạn trao đổi thêm.",
    createdAt: rel(-26 * 3600_000),
    ...overrides,
  });

  const makeSummary = (overrides = {}) => ({
    applicationsTotal: 0,
    applicationsInProgress: 0,
    interviewsUpcoming: 0,
    interviewsAwaitingResponse: 0,
    offersAwaitingResponse: 0,
    invitationsAwaitingResponse: 0,
    savedJobs: 0,
    unreadNotifications: 0,
    ...overrides,
  });

  return {
    clockMs,
    ids,
    baseCompany,
    baseJob,
    baseCvSnapshot,
    scenarios: {
      // A. Candidate mới đăng ký
      A_NEW_CANDIDATE: {
        role: "CANDIDATE",
        profileCompletion: { completionPercentage: 25, missingFields: ["bio", "experience_or_projects", "education", "skills"] },
        summary: makeSummary(),
        applications: [],
        interviews: [],
        offers: [],
        invitations: [],
        notifications: [],
      },
      // B. Candidate đang tìm việc
      B_JOB_SEEKING: {
        role: "CANDIDATE",
        profileCompletion: { completionPercentage: 85, missingFields: ["certifications"] },
        summary: makeSummary({ savedJobs: 3, invitationsAwaitingResponse: 1, unreadNotifications: 1 }),
        applications: [],
        interviews: [],
        offers: [],
        invitations: [makeInvitation()],
        notifications: [
          {
            id: 903,
            type: "INVITATION_RECEIVED",
            title: "Bạn nhận được lời mời ứng tuyển",
            message: `${baseCompany.name} mời bạn tìm hiểu vị trí ${baseJob.title}.`,
            resourceType: "INVITATION",
            resourceId: ids.invitationId,
            createdAt: rel(-26 * 3600_000),
            readAt: null,
          },
        ],
      },
      // C. Candidate đã ứng tuyển
      C_APPLIED: {
        role: "CANDIDATE",
        summary: makeSummary({ applicationsTotal: 1, applicationsInProgress: 1, savedJobs: 2 }),
        applications: [makeApplication()],
        interviews: [],
        offers: [],
        notifications: [],
      },
      // D. Candidate chờ xác nhận lịch phỏng vấn
      D_INTERVIEW_PENDING: {
        role: "CANDIDATE",
        profileCompletion: { completionPercentage: 90, missingFields: [] },
        summary: makeSummary({
          applicationsTotal: 1,
          applicationsInProgress: 1,
          interviewsUpcoming: 1,
          interviewsAwaitingResponse: 1,
          invitationsAwaitingResponse: 1,
          savedJobs: 2,
          unreadNotifications: 2,
        }),
        applications: [makeApplication({ status: "REVIEWED", publicStatus: "INTERVIEWING", publicStatusLabel: "Phỏng vấn" })],
        interviews: [makeInterview({ candidateResponse: "PENDING" })],
        offers: [],
        invitations: [makeInvitation()],
        notifications: [
          {
            id: 901,
            type: "INTERVIEW_SCHEDULED",
            title: "Bạn có lịch phỏng vấn mới",
            message: `${baseCompany.name} đã xếp lịch Vòng 1 · Phỏng vấn chuyên môn cho vị trí ${baseJob.title}.`,
            resourceType: "INTERVIEW",
            resourceId: ids.interviewId,
            createdAt: rel(-15 * 60_000),
            readAt: null,
          },
          {
            id: 903,
            type: "INVITATION_RECEIVED",
            title: "Bạn nhận được lời mời ứng tuyển",
            message: `${baseCompany.name} mời bạn tìm hiểu vị trí ${baseJob.title}.`,
            resourceType: "INVITATION",
            resourceId: ids.invitationId,
            createdAt: rel(-26 * 3600_000),
            readAt: null,
          },
        ],
      },
      // E. Candidate đã xác nhận lịch
      E_INTERVIEW_CONFIRMED: {
        role: "CANDIDATE",
        summary: makeSummary({ applicationsTotal: 1, applicationsInProgress: 1, interviewsUpcoming: 1, interviewsAwaitingResponse: 0 }),
        applications: [makeApplication({ status: "REVIEWED", publicStatus: "INTERVIEWING", publicStatusLabel: "Phỏng vấn" })],
        interviews: [
          makeInterview({
            candidateResponse: "CONFIRMED",
            candidateResponseReason: "Tôi xác nhận sẽ tham gia đúng giờ.",
            candidateResponseAt: rel(-10 * 60_000),
          }),
        ],
        offers: [],
      },
      // F. Candidate nhận Offer
      F_OFFER_RECEIVED: {
        role: "CANDIDATE",
        summary: makeSummary({
          applicationsTotal: 1,
          applicationsInProgress: 1,
          offersAwaitingResponse: 1,
          unreadNotifications: 1,
        }),
        applications: [
          makeApplication({
            status: "OFFERED",
            publicStatus: "OFFER_SENT",
            publicStatusLabel: "Đã nhận thư mời nhận việc",
            publicOfferStatus: "SENT",
          }),
        ],
        offers: [makeOffer({ publicOfferStatus: "SENT" })],
        notifications: [
          {
            id: 902,
            type: "OFFER_SENT",
            title: "Bạn nhận được thư mời nhận việc",
            message: `${baseCompany.name} vừa gửi đề nghị tuyển dụng chính thức cho vị trí Middle Backend Java Engineer.`,
            resourceType: "OFFER",
            resourceId: ids.offerId,
            createdAt: rel(-3 * 3600_000),
            readAt: null,
          },
        ],
      },
      // G. Candidate chấp nhận Offer (OFFER_ACCEPTED, NOT HIRED)
      G_OFFER_ACCEPTED: {
        role: "CANDIDATE",
        summary: makeSummary({ applicationsTotal: 1, applicationsInProgress: 1, offersAwaitingResponse: 0 }),
        applications: [
          makeApplication({
            status: "OFFERED",
            publicStatus: "OFFER_ACCEPTED",
            publicStatusLabel: "Đã chấp nhận thư mời",
            publicOfferStatus: "ACCEPTED",
          }),
        ],
        offers: [makeOffer({ publicOfferStatus: "ACCEPTED", respondedAt: rel(-5 * 60_000) })],
      },
      // H. Candidate bị từ chối
      H_REJECTED: {
        role: "CANDIDATE",
        summary: makeSummary({ applicationsTotal: 1, applicationsInProgress: 0 }),
        applications: [makeApplication({ status: "REJECTED", publicStatus: "REJECTED", publicStatusLabel: "Chưa phù hợp" })],
      },
      // I. Candidate rút đơn
      I_WITHDRAWN: {
        role: "CANDIDATE",
        summary: makeSummary({ applicationsTotal: 1, applicationsInProgress: 0 }),
        applications: [makeApplication({ status: "WITHDRAWN", publicStatus: "WITHDRAWN", publicStatusLabel: "Đã rút đơn" })],
      },
      // J. Recruiter thiếu quyền Discovery (company unverified)
      J_RECRUITER_NO_DISCOVERY: {
        role: "RECRUITER",
        company: { ...baseCompany, verificationStatus: "UNVERIFIED" },
        discoveryStatus: 403,
        quota: { activeJobsUsed: 1, maxActiveJobs: 3, discoveryViewsUsed: 0, maxDiscoveryViews: 0 },
      },
      // K. Recruiter có quyền Discovery & còn quota
      K_RECRUITER_DISCOVERY_OK: {
        role: "RECRUITER",
        company: baseCompany,
        discoveryStatus: 200,
        quota: { activeJobsUsed: 2, maxActiveJobs: 10, discoveryViewsUsed: 4, maxDiscoveryViews: 50 },
      },
      // L. Recruiter hết quota
      L_RECRUITER_QUOTA_EXHAUSTED: {
        role: "RECRUITER",
        company: baseCompany,
        discoveryStatus: 403,
        quota: { activeJobsUsed: 3, maxActiveJobs: 3, discoveryViewsUsed: 20, maxDiscoveryViews: 20 },
      },
      // M. Admin có hàng đợi kiểm duyệt
      M_ADMIN_MODERATION_QUEUE: {
        role: "ADMIN",
        summary: {
          status: "PARTIAL",
          pendingCompanies: 2,
          pendingJobs: 3,
          openReports: 1,
          totalApplications: 41,
          unavailableMetrics: ["revenueToday"],
        },
      },
    },
  };
}
