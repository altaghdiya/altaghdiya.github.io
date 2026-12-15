# A12 — pulling the Facebook page into the site

Everything needed to continue this job without the agent that started it.

- Page: الجديد في التغذية العلاجية — id `100063958006097` — https://www.facebook.com/100063958006097
- Site: https://altaghdiya.github.io (GitHub Pages, `main` / `docs`, HTTPS)
- Repo: `altaghdiya/altaghdiya.github.io` (public)
- Articles live: see `published_total` in `manifest.json`
- Sections: الارتداد المعدي المريئي، جرثومة المعدة، التغذية العلاجية، تغذية الرضع

## Where the walk has reached

`manifest.json` → `album_position`. The album is walked newest to oldest; the last photo reached is recorded there. To resume, open

    https://www.facebook.com/100063958006097/photos/<last_photo>/

in the cloud browser and press "Next photo" to keep going backwards.

## The route (no login, no export, no paid service)

1. **Album walk.** Open a photo page `/100063958006097/photos/<fbid>/`, then click the element with `aria-label="Next photo"`. Each click moves one photo older. The page shows the post date as `Month D, YYYY`. Nothing is signed into; the reads are logged out and read-only.
2. **Post text.** Every photo's `fbid` also opens the post itself:

       https://www.facebook.com/100063958006097/posts/<fbid>/

   which renders the full post text plus the exact timestamp logged out. Take the text after the `·` line and stop at `Like` / `Comments`. Comment threads must not be mixed into the article body.
3. **Duplicates.** One post can carry several photos; they share a date and title. Dedupe by date + title, and skip anything already in `manifest.json`.
4. **Not articles.** Greetings and one-line holiday posts are skipped on purpose; they are listed in `manifest.json` → `skipped`.

Plain HTTP requests to Facebook return 400; only a real browser session renders these pages. Search engines are a dead end for this page (DuckDuckGo indexes a few posts then rate-limits; Bing, Yandex, Startpage, Mojeek, Marginalia return nothing useful). Wayback has no snapshots.

## Adding one article

Create `content/articles/<slug>.md`:

    ---
    slug: <slug>
    n: <next number, see manifest.json>
    title: <first line of the post>
    date: <D شهر YYYY>
    section: <one of the four sections>
    source: https://www.facebook.com/100063958006097/posts/<fbid>/
    image: photos/<slug>.jpg
    image_status: own
    seo_title: <title>
    seo_description: <first ~230 chars of the post, trimmed at a word>
    keywords: <phrases drawn from the post's own words>
    ---

    <post body, one paragraph per blank-line-separated block>

Then:

    node gen-covers.mjs                      # Arabic title graphic per article (needs google-chrome)
    for f in content/images/*.png; do b="${f%.png}"; ffmpeg -y -loglevel error -i "$f" -q:v 3 "$b.jpg" && rm "$f"; done
    node publish.mjs                         # builds dist/ and syncs docs/
    git add -A && git commit -m "نشر ..."

Images: only `content/images/` is published. The page's own photos are third-party graphics and are never republished; every article gets a generated Arabic title graphic instead.

## Publishing (the part that matters)

`git push` is blocked in this sandbox, and the GitHub web UI returns 400 on commits. Publishing goes through the REST API with a device-flow token (repo scope) kept outside the repo, sent as a Bearer header:

1. `GET /repos/altaghdiya/altaghdiya.github.io/git/ref/heads/main` → parent sha
2. one `POST .../git/blobs` per changed file (`git diff --name-only HEAD~1 HEAD`), base64 body
3. `POST .../git/trees` with `base_tree` = parent sha and only the changed paths
4. `POST .../git/commits` with that tree, `parents: [parent]`
5. `PATCH .../git/refs/heads/main` to the new commit sha

Send only changed files: a full-tree push of ~170 files times out. After a timeout, re-read the ref before retrying so a commit is never created twice. Pages rebuilds on its own; the site is live in about 40 seconds.

Verify after every push: the new article URLs return 200 with the right `<title>`, the home page lists the new count, and the section page lists its articles.

## Files here

- `manifest.json` — every published article (slug, date, section, title, post id), the album position, and the skipped posts.
- `crawl.json` — working state: seen tokens, queue, walk position, notes.
- `posts/` — raw captures, git-ignored, safe to delete.
