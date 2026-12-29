#!/usr/bin/env node
/**
 * TraWeller Map story -> 1080x1920 MP4
 *
 * One-time setup:   npm i playwright && npx playwright install chromium     (and have ffmpeg on your PATH)
 * Usage:            node export-video.mjs traweller-story.json traweller-story.mp4 [options]
 *
 * traweller-story.json comes from the story preview's "Download story data" button (cleaned routes, home already hidden).
 * Options:
 *   --url <page>   TraWeller Map page to render with (default https://arkarjun.github.io/TraWellerMap/; a file:// URL works too)
 *   --fps <n>      frames per second (default 30)
 *   --headed       show the browser window (uses your real GPU - often faster and sharper than headless software GL)
 *   --crf <n>      x264 quality, lower = better (default 18)
 *
 * Frames are rendered deterministically (the page seeks to each timestamp and waits for map tiles to finish
 * loading), so the result doesn't depend on how fast your machine is.
 */
import fs from "node:fs";
import { spawn } from "node:child_process";

const args = process.argv.slice(2);
const pos = args.filter((a, i) => !a.startsWith("--") && !(i > 0 && ["--url", "--fps", "--crf"].includes(args[i - 1])));
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
if (pos.length < 2){ console.error("Usage: node export-video.mjs <story.json> <out.mp4> [--url <page>] [--fps 30] [--headed] [--crf 18]"); process.exit(1); }
const [storyPath, outPath] = pos;
const url = opt("--url", "https://arkarjun.github.io/TraWellerMap/");
const fps = Math.max(1, Math.min(60, parseInt(opt("--fps", "30"), 10) || 30));
const crf = String(parseInt(opt("--crf", "18"), 10) || 18);
const headed = args.includes("--headed");

const story = JSON.parse(fs.readFileSync(storyPath, "utf8"));
if (!story.trips || !story.trips.length){ console.error("No trips in " + storyPath); process.exit(1); }

const { chromium } = await import(process.env.TM_PLAYWRIGHT || "playwright");
const browser = await chromium.launch({ headless: !headed, args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--enable-webgl"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.on("pageerror", e => console.error("page error:", e.message));
await page.goto(url, { waitUntil: "load" });
await page.waitForFunction(() => window.TM && typeof window.TM.prepare === "function", null, { timeout: 60000 });
await page.evaluate(s => window.TM.loadStory(s), story);
const total = await page.evaluate(() => window.TM.prepare());
const frames = Math.ceil(total * fps) + 1;
console.log(`Rendering ${frames} frames (${total.toFixed(1)} s @ ${fps} fps) -> ${outPath}`);

const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "mjpeg", "-i", "-",
  "-c:v", "libx264", "-preset", "medium", "-crf", crf, "-pix_fmt", "yuv420p", "-movflags", "+faststart", outPath], { stdio: ["pipe", "inherit", "inherit"] });
let ffErr = null; ff.on("error", e => { ffErr = e; });
const closed = new Promise(res => ff.on("close", code => res(code)));
try {
  for (let i = 0; i < frames; i++){
    if (ffErr) throw new Error("Could not run ffmpeg: " + ffErr.message + " (is it installed and on your PATH?)");
    const dataUrl = await page.evaluate(t => window.TM.renderFrame(t), Math.min(total, i / fps));
    const buf = Buffer.from(dataUrl.split(",")[1], "base64");
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once("drain", r));
    if (i % fps === 0 || i === frames - 1) process.stdout.write(`\r${i + 1}/${frames} (${Math.round(100 * (i + 1) / frames)}%)`);
  }
} finally {
  ff.stdin.end(); await browser.close();
}
const code = await closed;
console.log(code === 0 ? `\nDone: ${outPath}` : `\nffmpeg exited with code ${code}`);
process.exit(code === 0 ? 0 : 1);
