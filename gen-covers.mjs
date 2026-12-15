#!/usr/bin/env node
// gen-covers.mjs — يولّد صورة عنوان عربية لكل مقال (1200x630) في content/images/<slug>.png
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

const ROOT = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname));
const site = JSON.parse(fs.readFileSync(path.join(ROOT, "content", "site.json"), "utf8"));
const dir = path.join(ROOT, "content", "articles");
const out = path.join(ROOT, "content", "images");
fs.mkdirSync(out, { recursive: true });
const tmp = "/tmp/covers";
fs.mkdirSync(tmp, { recursive: true });

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function html({ title, section, big = false }) {
  const n = title.length;
  const size = n > 110 ? 42 : n > 85 ? 48 : n > 55 ? 54 : 62;
  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=1200"><style>
  *{margin:0;padding:0;box-sizing:border-box}
  html{overflow:hidden;width:1200px;height:630px}
  html,body{width:1200px;height:630px}
  body{overflow:hidden;font-family:"Noto Kufi Arabic","Noto Sans Arabic",sans-serif;
    background:radial-gradient(circle at 85% 12%, #17796a 0%, #0f6b5c 38%, #0a3f37 100%);color:#fff;position:relative}
  .ring{position:absolute;border:2px solid rgba(255,255,255,.10);border-radius:50%}
  .r1{width:520px;height:520px;top:-190px;left:-140px}
  .r2{width:300px;height:300px;bottom:-120px;right:-70px}
  .wrap{position:relative;z-index:2;width:1200px;height:100%;display:flex;flex-direction:column;justify-content:space-between;padding:56px 64px}
  .top{display:flex;align-items:center;justify-content:space-between;width:100%}
  .foot{width:100%}
  .pill{font-size:22px;font-weight:600;background:rgba(255,255,255,.14);padding:10px 22px;border-radius:999px}
  .brand{font-size:22px;font-weight:500;color:rgba(255,255,255,.72)}
  h1{font-size:${size}px;font-weight:700;line-height:1.55;letter-spacing:0;width:100%;max-width:1072px;overflow-wrap:break-word;word-break:normal}
  .rule{width:120px;height:6px;background:#c99a4b;border-radius:4px;margin-top:26px}
  .foot{display:flex;align-items:center;justify-content:space-between;font-size:20px;color:rgba(255,255,255,.6)}
  </style></head><body><div class="ring r1"></div><div class="ring r2"></div><div class="wrap">
  <div class="top"><span class="pill">${esc(section)}</span><span class="brand">${esc(site.name)}</span></div>
  <div><h1>${esc(title)}</h1><div class="rule"></div></div>
  <div class="foot"><span>${esc(site.tagline)}</span><span>altaghdiya.github.io</span></div>
  </div></body></html>`;
}

const files = fs.readdirSync(dir).filter((f) => f.endsWith(".md") && !f.startsWith("_"));
let made = 0;
for (const f of files) {
  const txt = fs.readFileSync(path.join(dir, f), "utf8");
  const fm = txt.match(/^---\n([\s\S]*?)\n---/)[1];
  const get = (k) => (fm.match(new RegExp("^" + k + ": (.*)$", "m")) || [, ""])[1];
  const slug = get("slug") || f.replace(/\.md$/, "");
  const h = path.join(tmp, slug + ".html");
  fs.writeFileSync(h, html({ title: get("title"), section: get("section") }));
  const jpg = path.join(out, slug + ".jpg");
  if (fs.existsSync(jpg) && !process.argv.includes("--force")) { console.log("skip:", slug); continue; }
  const png = path.join(out, slug + ".png");
  execFileSync("google-chrome", ["--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars",
    "--force-device-scale-factor=1", "--window-size=1200,630", "--virtual-time-budget=2000",
    "--screenshot=" + png, "file://" + h], { stdio: "ignore" });
  made++;
  console.log("cover:", slug + ".png", fs.statSync(png).size + "b");
}
console.log("done", made);
