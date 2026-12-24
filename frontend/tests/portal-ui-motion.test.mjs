import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("Portal Motion CSS defines all required motion/easing tokens, reduced-motion, and avoids transition: all", () => {
  const motionCss = fs.readFileSync(path.join(root, "components/portal-motion.module.css"), "utf8");
  const shellCss = fs.readFileSync(path.join(root, "components/portal-shell.module.css"), "utf8");

  for (const token of [
    "--motion-instant: 80ms",
    "--motion-fast: 120ms",
    "--motion-normal: 180ms",
    "--motion-medium: 240ms",
    "--motion-slow: 320ms",
    "--ease-out: cubic-bezier(0.16, 1, 0.3, 1)",
    "--ease-in-out: cubic-bezier(0.4, 0, 0.2, 1)",
    "--ease-exit: cubic-bezier(0.4, 0, 1, 1)",
    "@media (prefers-reduced-motion: reduce)",
  ]) {
    assert.ok(motionCss.includes(token), `portal-motion.module.css missing ${token}`);
    assert.ok(shellCss.includes(token), `portal-shell.module.css missing ${token}`);
  }

  assert.equal(/transition\s*:\s*all\b/i.test(motionCss), false, "portal-motion.module.css must not use transition: all");
  assert.equal(/transition\s*:\s*all\b/i.test(shellCss), false, "portal-shell.module.css must not use transition: all");
});

test("Portal UI exposes upgraded motion, overlay, chart, and feedback primitives", () => {
  const uiSrc = fs.readFileSync(path.join(root, "components/portal-ui.jsx"), "utf8");
  for (const symbol of [
    "export function Button(",
    "export function Modal(",
    "export function PortalDrawer(",
    "export function PortalDropdown(",
    "export function PortalTooltip(",
    "export function PortalToastHost(",
    "export function PortalBarChart(",
    "export function PortalStatCard(",
    "export function PortalSearchInput(",
    "export function PortalFilterBar(",
    "export function PortalRefreshingBadge(",
    "export function PortalTimeline(",
  ]) {
    assert.ok(uiSrc.includes(symbol), `portal-ui.jsx missing ${symbol}`);
  }
  assert.ok(uiSrc.includes("useDialogFocusTrap"), "Modal/Drawer must trap keyboard focus");
  assert.ok(uiSrc.includes("lockBodyScroll"), "Modal/Drawer must lock body scroll with scrollbar compensation");
});

test("All Admin and Recruiter routes import UI primitives exclusively from portal-ui (zero direct components/ui imports)", () => {
  const walk = (dir) => {
    const out = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...walk(full));
      else if (entry.name.endsWith(".jsx") || entry.name.endsWith(".js")) out.push(full);
    }
    return out;
  };
  const files = [...walk(path.join(root, "app/admin")), ...walk(path.join(root, "app/recruiter"))];
  for (const file of files) {
    const src = fs.readFileSync(file, "utf8");
    assert.equal(
      src.includes('from "@/components/ui"'),
      false,
      `${path.relative(root, file)} should import from "@/components/portal-ui" instead of "@/components/ui"`
    );
  }
});

import { filterCommands, normalizeVi, resolveTabsList } from "../lib/portal-helpers.js";

test("resolveTabsList safely handles tabs prop, legacy items prop, and undefined without crashing .map", () => {
  const sample = [{ key: "ALL", label: "Tất cả" }, { key: "PENDING", label: "Chờ duyệt" }];
  assert.deepEqual(resolveTabsList(sample, undefined), sample);
  assert.deepEqual(resolveTabsList(undefined, sample), sample);
  assert.deepEqual(resolveTabsList(undefined, undefined), []);
  assert.deepEqual(resolveTabsList(null, null), []);
  assert.deepEqual(resolveTabsList(undefined, undefined).map((t) => t.key), []);
});

test("Command Palette search matches Vietnamese with and without diacritics and respects role-scoped command list", () => {
  assert.equal(normalizeVi("Đăng tin tuyển dụng mới"), "dang tin tuyen dung moi");
  const recruiterCmds = [
    { id: "new-job", label: "Đăng tin tuyển dụng mới", group: "Thao tác nhanh", keywords: "/recruiter/jobs/new" },
    { id: "ats", label: "Hồ sơ ứng tuyển (ATS)", group: "Không gian tuyển dụng", keywords: "/recruiter/applications" },
  ];
  assert.equal(filterCommands(recruiterCmds, "dang tin").length, 1);
  assert.equal(filterCommands(recruiterCmds, "ung tuyen")[0].id, "ats");
  assert.equal(filterCommands(recruiterCmds, "quan tri").length, 0);
});
