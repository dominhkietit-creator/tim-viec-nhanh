import { apiRequest, getAuthRefreshHandler } from "@/lib/apiClient";

export function loadMyCompanyAssets(session) {
  return apiRequest("/api/companies/me/assets", { session });
}

export function uploadMyCompanyAsset(session, kind, file) {
  const body = new FormData();
  body.set("file", file);
  return apiRequest(`/api/companies/me/assets?kind=${encodeURIComponent(kind)}`, {
    method: "POST",
    session,
    body,
  });
}

export function loadAdminCompanyAssets(session, companyId) {
  return apiRequest(`/api/admin/companies/${companyId}/assets`, { session });
}

export async function downloadCompanyAsset(session, path, fileName) {
  const fetchAsset = (token) =>
    fetch(path, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      cache: "no-store",
    });
  const usedToken = session?.accessToken || null;
  let response = await fetchAsset(usedToken);
  if (response.status === 401 && usedToken) {
    const refresh = getAuthRefreshHandler();
    const renewed = refresh ? await refresh(usedToken) : null;
    if (renewed) {
      response = await fetchAsset(renewed);
    }
  }
  if (!response.ok) throw new Error("Không thể tải tệp doanh nghiệp.");
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName || "tai-lieu-doanh-nghiep";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
