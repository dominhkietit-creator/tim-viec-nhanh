import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const FRONTEND_ROOT = path.resolve(import.meta.dirname, "..");

function readRel(relPath) {
  return fs.readFileSync(path.join(FRONTEND_ROOT, relPath), "utf8");
}

test("AiQuickChat launcher stays lean and lazy-loads AiQuickChatPanel", () => {
  const launcher = readRel("components/AiQuickChat.jsx");
  assert.doesNotMatch(launcher, /from ["']@\/lib\/mockData["']/);
  assert.doesNotMatch(launcher, /from ["']@\/lib\/copilotEngine["']/);
  assert.doesNotMatch(launcher, /from ["']@\/lib\/cvReviewerEngine["']/);
  assert.match(launcher, /dynamic\(\(\) => import\(["']\.\/AiQuickChatPanel["']\)/);
  assert.match(launcher, /tim-viec-nhanh:open-chat/);
});

test("AiQuickChatPanel cleans up SpeechRecognition and AbortController", () => {
  const panel = readRel("components/AiQuickChatPanel.jsx");
  assert.match(panel, /recognitionRef\.current\.stop/);
  assert.match(panel, /new AbortController\(\)/);
  assert.match(panel, /abortRef\.current\.abort\(\)/);
});

test("BackendAiStudio lazy-loads LiveInterview and aborts workspace fetch on unmount", () => {
  const studio = readRel("components/BackendAiStudio.jsx");
  assert.doesNotMatch(studio, /import LiveInterview from ["']\.\/LiveInterview["']/);
  assert.match(studio, /dynamic\(\(\) => import\(["']\.\/LiveInterview["']\)/);
  assert.match(studio, /new AbortController\(\)/);
  assert.match(studio, /ALLOWANCE_RESET_FORMATTER/);
});

test("ai-studio page avoids duplicate global stylesheet imports", () => {
  const page = readRel("app/ai-studio/page.js");
  assert.doesNotMatch(page, /stitch\.css/);
  assert.doesNotMatch(page, /candidate-workspace\.css/);
  assert.doesNotMatch(page, /candidate-design\.css/);
});
