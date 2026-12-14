#!/usr/bin/env node
// publish.mjs — يبني الموقع ثم ينسخه إلى docs/ وهي المجلد الذي ينشر منه GitHub Pages.
// التشغيل: node publish.mjs
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname));
execFileSync(process.execPath, [path.join(ROOT, "build.mjs")], { stdio: "inherit" });

const DIST = path.join(ROOT, "dist");
const DOCS = path.join(ROOT, "docs");
fs.rmSync(DOCS, { recursive: true, force: true });
fs.cpSync(DIST, DOCS, { recursive: true });
fs.writeFileSync(path.join(DOCS, ".nojekyll"), "");

const site = JSON.parse(fs.readFileSync(path.join(ROOT, "content", "site.json"), "utf8"));
const pages = fs.readdirSync(path.join(DOCS, "articles")).length;
console.log("docs/ جاهزة: " + pages + " صفحة مقال، الحالة=" + site.status + "، العنوان=" + site.base_url);
if (site.status !== "live") console.log("تنبيه: الموقع ما زال مسودة — robots.txt يمنع الفهرسة ويظهر شريط «نسخة عمل». للنشر النهائي: غيّر status إلى live في content/site.json ثم أعد publish.");
