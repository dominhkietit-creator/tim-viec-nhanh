export function normalizeVi(text) {
  return String(text || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

export function resolveTabsList(tabs, items) {
  if (Array.isArray(tabs)) return tabs;
  if (Array.isArray(items)) return items;
  return [];
}

export function filterCommands(commands, query) {
  const list = Array.isArray(commands) ? commands : [];
  const q = normalizeVi(query);
  if (!q) return list;
  return list.filter((cmd) => normalizeVi(`${cmd.label || ""} ${cmd.group || ""} ${cmd.keywords || ""}`).includes(q));
}

/**
 * Pure query-string serializer that strictly preserves valid falsy values
 * such as page=0 and boolean false while omitting empty/ALL/nullish values.
 */
export function buildAdminQueryString(queryParams = {}) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(queryParams || {})) {
    if (v !== undefined && v !== null && v !== "" && v !== "ALL") {
      sp.set(k, String(v));
    }
  }
  return sp.toString();
}
