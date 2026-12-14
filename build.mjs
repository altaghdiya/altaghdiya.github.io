#!/usr/bin/env node
// build.mjs — يحوّل ملفات content/ إلى موقع ثابت جاهز للنشر (dist/).
// التشغيل:  node build.mjs
import fs from "node:fs";
import path from "node:path";

const ROOT = path.dirname(decodeURIComponent(new URL(import.meta.url).pathname));
const CONTENT = path.join(ROOT, "content");
const OUT = path.join(ROOT, "dist");

const site = JSON.parse(fs.readFileSync(path.join(CONTENT, "site.json"), "utf8"));
const BASE = site.base_url.replace(/\/+$/, "");
const DRAFT = site.status !== "live";

const AR_MONTHS = ["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];

const rel = (depth, p) => (depth ? "../".repeat(depth) : "") + p;
const plural = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : n <= 10 ? few : many;

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function inline(s) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" rel="noopener">$1</a>');
}

function renderBlocks(md) {
  const out = [];
  let list = null;
  for (const raw of md.split(/\n{2,}/)) {
    const block = raw.trim();
    if (!block) continue;
    if (/^###\s+/.test(block)) { if (list) { out.push(list); list = null; } out.push("<h3>" + inline(block.replace(/^###\s+/, "")) + "</h3>"); continue; }
    if (/^##\s+/.test(block)) { if (list) { out.push(list); list = null; } out.push("<h2>" + inline(block.replace(/^##\s+/, "")) + "</h2>"); continue; }
    if (/^[-*]\s+/.test(block)) {
      const items = block.split("\n").filter((l) => /^[-*]\s+/.test(l.trim())).map((l) => "<li>" + inline(l.trim().replace(/^[-*]\s+/, "")) + "</li>").join("");
      if (list) { list = list.replace("</ul>", items + "</ul>"); } else { list = "<ul>" + items + "</ul>"; }
      continue;
    }
    if (list) { out.push(list); list = null; }
    out.push("<p>" + inline(block.replace(/\n/g, " ")) + "</p>");
  }
  if (list) out.push(list);
  return out.join("\n");
}

function parseFile(file) {
  const txt = fs.readFileSync(file, "utf8");
  const m = txt.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error("frontmatter ناقص في " + file);
  const fm = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i < 0) continue;
    fm[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { fm, body: (m[2] || "").trim() };
}

function isoDate(arDate) {
  const m = String(arDate).match(/(\d{1,2})\s+([^\s]+)\s+(\d{4})/);
  if (!m) return "";
  const mo = AR_MONTHS.indexOf(m[2]);
  if (mo < 0) return "";
  return m[3] + "-" + String(mo + 1).padStart(2, "0") + "-" + String(m[1]).padStart(2, "0");
}

// ---------- load articles
const dir = path.join(CONTENT, "articles");
const articles = fs.readdirSync(dir)
  .filter((f) => f.endsWith(".md") && !f.startsWith("_"))
  .map((f) => {
    const { fm, body } = parseFile(path.join(dir, f));
    const slug = fm.slug || f.replace(/\.md$/, "");
    const override = ["jpg", "jpeg", "png", "webp"].map((e) => path.join(CONTENT, "images", slug + "." + e)).find((p) => fs.existsSync(p));
    const image = override ? "photos/" + path.basename(override) : (fm.image || "");
    const first = body.split(/\n{2,}/).find((b) => !/^#{2,3}\s/.test(b.trim()) && !/^[-*]\s/.test(b.trim())) || "";
    let ex = first.replace(/[*_`#]/g, "").replace(/\s+/g, " ").trim();
    if (ex.length > 150) { ex = ex.slice(0, 150); const sp = ex.lastIndexOf(" "); if (sp > 100) ex = ex.slice(0, sp); ex += "…"; }
    return {
      slug, title: fm.title || slug, date: fm.date || "", dateIso: isoDate(fm.date),
      section: fm.section || "مقالات", source: fm.source || "", image, imageStatus: fm.image_status || "",
      seoTitle: fm.seo_title || fm.title || slug, seoDescription: fm.seo_description || excerpt,
      keywords: fm.keywords || "", html: renderBlocks(body), excerpt: ex, imageOverride: override || null,
    };
  })
  .sort((a, b) => (b.dateIso || "").localeCompare(a.dateIso || ""));

const sections = [];
for (const a of articles) {
  let s = sections.find((x) => x.name === a.section);
  if (!s) { s = { name: a.section, slug: (site.section_slugs || {})[a.section] || "section-" + (sections.length + 1), articles: [] }; sections.push(s); }
  s.articles.push(a);
}

// ---------- output dirs
fs.rmSync(OUT, { recursive: true, force: true });
for (const d of ["", "articles", "sections", "assets", "photos"]) fs.mkdirSync(path.join(OUT, d), { recursive: true });

// ---------- images (only content/images is published: the site's own graphics)
if (fs.existsSync(path.join(CONTENT, "images"))) {
  for (const f of fs.readdirSync(path.join(CONTENT, "images"))) fs.copyFileSync(path.join(CONTENT, "images", f), path.join(OUT, "photos", f));
}
fs.copyFileSync(path.join(ROOT, "assets", "style.css"), path.join(OUT, "assets", "style.css"));

// ---------- shared layout
const nav = [
  { href: "index.html", label: "الرئيسية" },
  ...sections.map((s) => ({ href: "sections/" + s.slug + ".html", label: s.name })),
  { href: "about.html", label: "عن الموقع" },
];

function layout({ title, description, canonical, bodyClass = "", head = "", content, depth = 0 }) {
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:locale" content="ar_EG">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta name="twitter:card" content="summary_large_image">
${head}
<link rel="stylesheet" href="${rel(depth, "assets/style.css")}">
<link rel="alternate" type="application/rss+xml" title="${esc(site.name)}" href="${rel(depth, "feed.xml")}">
</head>
<body class="${bodyClass}">
${DRAFT ? '<div class="draftbar">نسخة عمل غير منشورة — للمراجعة فقط. الصور الحالية رسومات منشورة على الصفحة وستُستبدل بصور الموقع.</div>' : ""}
<header class="site-head">
  <a class="brand" href="${rel(depth, "index.html")}">
    <span class="brand-name">${esc(site.name)}</span>
  </a>
  <nav class="site-nav">
    ${nav.map((n) => `<a href="${rel(depth, n.href)}">${esc(n.label)}</a>`).join("\n    ")}
  </nav>
</header>
<main>
${content}
</main>
<footer class="site-foot">
  <p>${esc(site.name)} — ${esc(site.tagline)}</p>
  <p class="muted">المحتوى للتعريف والتوعية، ولا يُعد تشخيصاً أو وصفة علاجية. القرار العلاجي مع الطبيب المعالج.</p>
  <p class="muted"><a href="${rel(depth, "feed.xml")}">RSS</a> · <a href="${rel(depth, "sitemap.xml")}">خريطة الموقع</a></p>
</footer>
</body>
</html>
`;
}

function card(a, depth = 0) {
  return `<article class="card">
  <a class="card-link" href="${rel(depth, "articles/" + a.slug + ".html")}">
    ${a.image ? `<span class="card-media"><img src="${rel(depth, a.image)}" alt="${esc(a.title)}" loading="lazy"></span>` : ""}
    <span class="card-body">
      <span class="card-title">${esc(a.title)}</span>
      <span class="card-excerpt">${esc(a.excerpt)}</span>
      <span class="card-meta"><time datetime="${a.dateIso}">${esc(a.date)}</time></span>
    </span>
  </a>
</article>`;
}

function seoBlock(a) {
  if (!DRAFT) return "";
  return `<details class="seo-block">
  <summary>بيانات البحث للمقال (تظهر في المسودة فقط)</summary>
  <dl>
    <dt>عنوان الصفحة</dt><dd>${esc(a.seoTitle)}</dd>
    <dt>وصف ميتا</dt><dd>${esc(a.seoDescription)}</dd>
    <dt>الكلمات المفتاحية</dt><dd>${esc(a.keywords)}</dd>
    <dt>الرابط</dt><dd>${esc(BASE + "/articles/" + a.slug + ".html")}</dd>
  </dl>
</details>`;
}

// ---------- home
const home = `<section class="hero">
  <h1>${esc(site.name)}</h1>
  <p class="hero-tag">${esc(site.tagline)}</p>
  <p class="hero-meta">${articles.length} ${plural(articles.length, "مقال", "مقالان", "مقالات", "مقالاً")} في ${sections.length} ${plural(sections.length, "قسم", "قسمين", "أقسام", "قسماً")}</p>
</section>
${sections.map((s) => `<section class="sec" id="${s.slug}">
  <div class="sec-head">
    <h2><a href="${rel(0, "sections/" + s.slug + ".html")}">${esc(s.name)}</a></h2>
    <span class="sec-count">${s.articles.length} ${plural(s.articles.length, "مقال", "مقالان", "مقالات", "مقالاً")}</span>
  </div>
  <div class="cards">
    ${s.articles.map((x) => card(x, 0)).join("\n    ")}
  </div>
</section>`).join("\n")}`;

fs.writeFileSync(path.join(OUT, "index.html"), layout({
  title: site.name + " — " + site.tagline,
  description: site.tagline + " مقالات في " + sections.map((s) => s.name).join("، ") + ".",
  canonical: BASE + "/index.html",
  bodyClass: "home",
  content: home,
}));

// ---------- article pages
for (const a of articles) {
  const idx = articles.indexOf(a);
  const newer = articles[idx - 1];
  const older = articles[idx + 1];
  const related = sections.find((s) => s.name === a.section).articles.filter((x) => x.slug !== a.slug).slice(0, 2);
  const sec = sections.find((s) => s.name === a.section);
  const ld = {
    "@context": "https://schema.org", "@type": "Article",
    headline: a.seoTitle, description: a.seoDescription, inLanguage: "ar",
    datePublished: a.dateIso, dateModified: a.dateIso,
    image: a.image ? [BASE + "/" + a.image] : undefined,
    mainEntityOfPage: { "@type": "WebPage", "@id": BASE + "/articles/" + a.slug + ".html" },
    author: { "@type": "Organization", name: site.name },
    publisher: { "@type": "Organization", name: site.name },
    keywords: a.keywords,
  };
  const content = `<nav class="crumbs"><a href="../index.html">الرئيسية</a> <span>/</span> <a href="../sections/${sec.slug}.html">${esc(sec.name)}</a></nav>
<article class="post">
  <h1>${esc(a.title)}</h1>
  <p class="post-meta"><time datetime="${a.dateIso}">${esc(a.date)}</time>${a.source ? ` · <a href="${esc(a.source)}" rel="noopener nofollow">المنشور الأصلي</a>` : ""}</p>
  ${a.image ? `<figure class="post-figure"><img src="../${a.image}" alt="${esc(a.title)}">${DRAFT && a.imageStatus === "third-party" ? '<figcaption>صورة مؤقتة من المنشور الأصلي — تُستبدل بصورة الموقع.</figcaption>' : ""}</figure>` : ""}
  <div class="post-body">
${a.html}
  </div>
</article>
${seoBlock(a)}
<nav class="pager">
  ${older ? `<a href="${older.slug}.html"><span>الأقدم</span>${esc(older.title)}</a>` : "<span></span>"}
  ${newer ? `<a href="${newer.slug}.html"><span>الأحدث</span>${esc(newer.title)}</a>` : "<span></span>"}
</nav>
${related.length ? `<section class="related"><h2>مقالات ذات صلة</h2><div class="cards">${related.map((x) => card(x, 1)).join("")}</div></section>` : ""}`;

  fs.writeFileSync(path.join(OUT, "articles", a.slug + ".html"), layout({
    title: a.seoTitle, description: a.seoDescription, canonical: BASE + "/articles/" + a.slug + ".html",
    bodyClass: "article", content, depth: 1,
    head: `<meta name="keywords" content="${esc(a.keywords)}">
<meta property="og:type" content="article">
<meta property="article:published_time" content="${a.dateIso}">
${a.image ? `<meta property="og:image" content="${esc(BASE + "/" + a.image)}">` : ""}
<script type="application/ld+json">${JSON.stringify(ld)}</script>`,
  }));
}

// ---------- section pages
for (const s of sections) {
  const desc = "مقالات قسم " + s.name + ": " + s.articles.map((a) => a.seoTitle).slice(0, 3).join("، ") + ".";
  const content = `<nav class="crumbs"><a href="../index.html">الرئيسية</a></nav>
<section class="sec">
  <div class="sec-head"><h1>${esc(s.name)}</h1><span class="sec-count">${s.articles.length} ${plural(s.articles.length, "مقال", "مقالان", "مقالات", "مقالاً")}</span></div>
  <div class="cards">${s.articles.map((x) => card(x, 1)).join("\n")}</div>
</section>`;
  fs.writeFileSync(path.join(OUT, "sections", s.slug + ".html"), layout({
    title: s.name + " — " + site.name, description: desc,
    canonical: BASE + "/sections/" + s.slug + ".html", bodyClass: "section", content, depth: 1,
  }));
}

// ---------- about
const about = parseFile(path.join(CONTENT, "about.md"));
fs.writeFileSync(path.join(OUT, "about.html"), layout({
  title: about.fm.seo_title || about.fm.title, description: about.fm.seo_description || "",
  canonical: BASE + "/about.html", bodyClass: "page",
  content: `<nav class="crumbs"><a href="index.html">الرئيسية</a></nav>
<article class="post"><h1>${esc(about.fm.title || "عن الموقع")}</h1><div class="post-body">
${renderBlocks(about.body)}
</div></article>`,
}));

// ---------- 404
fs.writeFileSync(path.join(OUT, "404.html"), layout({
  title: "الصفحة غير موجودة — " + site.name, description: "الصفحة المطلوبة غير موجودة.",
  canonical: BASE + "/404.html", bodyClass: "page",
  content: `<section class="hero"><h1>الصفحة غير موجودة</h1><p><a href="index.html">العودة إلى الرئيسية</a></p></section>`,
}));

// ---------- sitemap / robots / feed
const urls = [
  { loc: BASE + "/index.html", lastmod: articles[0] ? articles[0].dateIso : "" },
  { loc: BASE + "/about.html", lastmod: "" },
  ...sections.map((s) => ({ loc: BASE + "/sections/" + s.slug + ".html", lastmod: s.articles[0] ? s.articles[0].dateIso : "" })),
  ...articles.map((a) => ({ loc: BASE + "/articles/" + a.slug + ".html", lastmod: a.dateIso })),
];
fs.writeFileSync(path.join(OUT, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${esc(u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ""}</url>`).join("\n")}
</urlset>
`);
fs.writeFileSync(path.join(OUT, "robots.txt"), DRAFT
  ? "User-agent: *\nDisallow: /\n"
  : "User-agent: *\nAllow: /\nSitemap: " + BASE + "/sitemap.xml\n");
fs.writeFileSync(path.join(OUT, "feed.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0"><channel>
<title>${esc(site.name)}</title>
<link>${esc(BASE)}/</link>
<description>${esc(site.tagline)}</description>
<language>ar</language>
${articles.slice(0, 20).map((a) => `<item>
  <title>${esc(a.title)}</title>
  <link>${esc(BASE + "/articles/" + a.slug + ".html")}</link>
  <guid>${esc(BASE + "/articles/" + a.slug + ".html")}</guid>
  <pubDate>${new Date(a.dateIso || "2026-01-01").toUTCString()}</pubDate>
  <description>${esc(a.excerpt)}</description>
</item>`).join("\n")}
</channel></rss>
`);


// ---------- sync the React preview project (src/articles.ts) from the same content
const tsBlocks = (md) => md.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean).map((b) => {
  if (/^#{2,3}\s+/.test(b)) return { type: "h", text: b.replace(/^#{2,3}\s+/, "") };
  if (/^[-*]\s+/.test(b)) return { type: "p", text: b.split("\n").map((l) => l.trim().replace(/^[-*]\s+/, "• ")).join(" ") };
  return { type: "p", text: b.replace(/\n/g, " ").replace(/\*\*(.+?)\*\*/g, "$1") };
});
const tsArticles = articles.map((a, i) => ({
  n: articles.length - i, section: a.section, title: a.title, date: a.date, source: a.source,
  blocks: tsBlocks(fs.readFileSync(path.join(CONTENT, "articles", a.slug + ".md"), "utf8").split(/\n---\n?/).slice(1).join("\n---\n").trim()),
  seo: { title: a.seoTitle, description: a.seoDescription, keywords: a.keywords },
}));
fs.writeFileSync(path.join(ROOT, "src", "articles.ts"),
  "// مولّد آلياً من content/articles بواسطة build.mjs — لا تُعدّله يدوياً.\n" +
  'export type Block = { type: "h" | "p"; text: string };\n' +
  "export type Article = { n: number; section: string; title: string; date: string; source: string; blocks: Block[]; seo: { title: string; description: string; keywords: string } };\n\n" +
  "export const articles: Article[] = " + JSON.stringify(tsArticles, null, 2) + ";\n\n" +
  "export const sections = [...new Set(articles.map((a) => a.section))];\n");

// ---------- GitHub Pages: .nojekyll so every folder is served as-is
fs.writeFileSync(path.join(OUT, ".nojekyll"), "");

// ---------- SEO report for review (not part of the published site)
fs.writeFileSync(path.join(ROOT, "seo-report.md"),
  "# SEO لكل مقال\n\n| # | المقال | القسم | رابط الصفحة | عنوان البحث | وصف ميتا | الكلمات المفتاحية |\n|---|---|---|---|---|---|---|\n" +
  articles.map((a, i) => `| ${i + 1} | ${a.title} | ${a.section} | /articles/${a.slug}.html | ${a.seoTitle} | ${a.seoDescription} | ${a.keywords} |`).join("\n") + "\n");

const noImage = articles.filter((a) => a.imageOverride);
console.log("built: " + articles.length + " articles, " + sections.length + " sections, status=" + (DRAFT ? "draft" : "live"));
if (noImage.length) console.log("image overrides: " + noImage.map((a) => a.slug).join(", "));
