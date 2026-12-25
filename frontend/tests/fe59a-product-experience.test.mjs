import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(process.cwd());

test("FE5.9A P2-02: AI Studio consolidates Shared Context Bar with quota pill and removes duplicate match step cards", () => {
  const src = fs.readFileSync(path.join(ROOT, "components", "BackendAiStudio.jsx"), "utf8");
  assert.match(src, /data-testid="ai-studio-shared-context-bar"/);
  assert.match(src, /data-testid="ai-context-quota-pill"/);
  assert.match(src, /tùy chọn khi phân tích CV/);
  assert.doesNotMatch(src, /Bước 1 · Chọn CV/);
  assert.doesNotMatch(src, /Bước 2 · Chọn công việc/);
});

test("FE5.9A P1-10: Admin Companies clarifies verification queue vs UNVERIFIED dynamically without hardcoding 18 or 17", () => {
  const src = fs.readFileSync(path.join(ROOT, "app", "admin", "companies", "page-client.jsx"), "utf8");
  assert.match(src, /data-testid="admin-companies-scope-note"/);
  assert.match(src, /hàng đợi xác minh/);
  assert.match(src, /setTab\("UNVERIFIED"\)/);
  assert.doesNotMatch(src, /\b18\b.*doanh nghiệp|\b17\b.*doanh nghiệp/);
});

test("FE5.9A P2-10 & P2-11: JobDetail sticky desktop sidebar includes JobApplyCta and JobsExplorer submit uses brand Ocean Blue", () => {
  const detailSrc = fs.readFileSync(path.join(ROOT, "app", "jobs", "[slug]", "page.jsx"), "utf8");
  assert.match(detailSrc, /lg:sticky lg:top-20[\s\S]*?<JobApplyCta job=\{job\} fullWidth \/>/);

  const explorerSrc = fs.readFileSync(path.join(ROOT, "components", "JobsExplorer.jsx"), "utf8");
  assert.match(explorerSrc, /type="submit"[\s\S]{0,200}bg-\[#0284C7\]/);
});

test("FE5.9A P2-01, P3-01 & P3-03: PortalShell auto-collapses at 1024-1280px, Hero preserves screen-reader space, and admin/recruiter pages have zero nested <main>", () => {
  const shellSrc = fs.readFileSync(path.join(ROOT, "components", "portal-shell.jsx"), "utf8");
  assert.match(shellSrc, /window\.innerWidth >= 1024 && window\.innerWidth <= 1280/);

  const homeSrc = fs.readFileSync(path.join(ROOT, "components", "HomeClient.jsx"), "utf8");
  assert.match(homeSrc, /Tìm đúng việc\.<\/span>\{" "\}/);

  const checkDir = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) checkDir(full);
      else if (/\.(js|jsx)$/.test(entry.name)) {
        const content = fs.readFileSync(full, "utf8");
        assert.doesNotMatch(content, /<main\b/, `Nested <main> found inside portal route: ${full}`);
      }
    }
  };
  checkDir(path.join(ROOT, "app", "admin"));
  checkDir(path.join(ROOT, "app", "recruiter"));
});

test("FE5.9A.1: JobsExplorer uses drawer on tablet (<lg), single-line filter pills on desktop, no false default selected card, and unified HomeClient salary pill", () => {
  const explorer = fs.readFileSync(path.join(ROOT, "components", "JobsExplorer.jsx"), "utf8");
  assert.match(explorer, /className="flex items-center gap-2 lg:hidden"/);
  assert.match(explorer, /whitespace-nowrap rounded-full/);
  assert.match(explorer, /const active = selectedId != null && selectedId === job\.id;/);

  const home = fs.readFileSync(path.join(ROOT, "components", "HomeClient.jsx"), "utf8");
  assert.match(home, /bg-sky-50\/90 px-2\.5 py-1 text-xs font-extrabold tabular-nums text-\[#0284C7\]/);
});

test("FE5.9B P1-04: JobApplication PDF preview modal binds window Escape listener, isolates iframe layer, and auto-focuses close button", () => {
  const src = fs.readFileSync(path.join(ROOT, "components", "JobApplication.jsx"), "utf8");
  assert.match(src, /window\.addEventListener\("keydown", onKeyDown, true\)/);
  assert.match(src, /overflow-hidden isolate bg-slate-100/);
  assert.match(src, /autoFocus[\s\S]{0,80}aria-label="Đóng xem trước CV"/);
});
