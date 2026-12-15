#!/usr/bin/env node
// scripts/ingest.mjs — يطبّق حمولة JSON من state/inbox/ على المستودع ثم يحذفها.
// كل ملف في الحمولة مكتوب بـ base64 حتى لا تتغير بايتاته.
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const INBOX = path.join(ROOT, "state", "inbox");
const files = fs.existsSync(INBOX) ? fs.readdirSync(INBOX).filter((f) => f.endsWith(".json")).sort() : [];
if (!files.length) {
  fs.writeFileSync("/tmp/ingest-message.txt", "ingest: empty inbox\n");
  console.log("empty inbox");
  process.exit(0);
}

const msgs = [];
for (const name of files) {
  const p = JSON.parse(fs.readFileSync(path.join(INBOX, name), "utf8"));
  if (p.message) msgs.push(p.message);
  for (const [rel, b64] of Object.entries(p.files || {})) {
    const dest = path.join(ROOT, rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    const buf = Buffer.from(b64, "base64");
    fs.writeFileSync(dest, buf);
    console.log("wrote " + rel + " (" + buf.length + "b)");
  }
  for (const rel of p.delete || []) {
    const dest = path.join(ROOT, rel);
    if (fs.existsSync(dest)) { fs.rmSync(dest); console.log("deleted " + rel); }
  }
  fs.rmSync(path.join(INBOX, name));
  console.log("consumed " + name);
}
fs.writeFileSync("/tmp/ingest-message.txt", (msgs.join(" / ") || "ingest") + "\n");
