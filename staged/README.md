# staged/ — posts held back from publishing

Posts pulled from the page that are **not** on the public site, kept here with their source text intact so nothing is lost and nothing goes live unreviewed.

Held back when a post gives a dose, a supplement regimen, a treatment protocol for a named condition, or feeding instructions for infants. Everything else publishes as normal.

Each file is the post body as written, with frontmatter carrying the post id, date, title, the section it would go in, the exact phrase that triggered the hold, and the source URL. A successor or the user can publish any of them later by moving the file into `content/articles/` with an `n:` number and running `node publish.mjs`.

Nothing here is copied into `docs/`, so nothing here is reachable from the live site.
