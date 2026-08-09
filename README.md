# gpu-profiler-access

Where does `ncu` actually work? A tested, evidence-tiered matrix of GPU
rental providers, classified by whether NVIDIA Nsight Compute / hardware
performance-counter profiling is actually accessible. Every row has a
receipt — a verbatim error, a vendor statement, or a dated first-hand test
log. Never hearsay presented as fact.

Built per `PRODUCT_SPEC.md` (spec v2.2). Plain static HTML/CSS/JS, no
build step, no framework — the whole product is one table.

## Structure

- `index.html` / `style.css` / `app.js` — the matrix.
- `methodology.html` — the quick-check runbook, ERR_NVGPUCTRPERM
  explainer, and evidence-tier definitions.
- `changelog.html` — dated row additions/changes.
- `data.json` — every row's data. This is the actual content to edit when
  adding or updating a provider; the HTML/JS render it, don't hand-edit
  the table markup.
- `DECISION_MODEL.md` — the isolation/root → ncu inference model (Mermaid
  flowchart + inference table). Read this before classifying a new row's
  `ncu` verdict from architecture research alone — it documents which
  inferences are actually deterministic (blocks) vs. which are capped at
  "expected, unverified" no matter how confident the architecture claim
  looks (anything short of a real T1 test).

## Local dev

```bash
python3 -m http.server 8931
open http://localhost:8931/index.html
```

## Deterministic columns

`ncu`, `isolation`, and `evidenceTier` are closed sets per spec Section
4.2 (exactly 4/4/4 allowed values each). `app.js` validates every row
against explicit allow-lists (`VALID_NCU`, `VALID_ISOLATION`,
`VALID_EVIDENCE_TIER`) at load time — an out-of-taxonomy value (typo,
copy-paste error, a new state someone invents without updating the spec)
fails loudly: logged to the console and surfaced as a visible red banner
above the table, rather than silently rendering as "Unknown." `price` is
validated as numeric-or-null the same way. This is plain runtime
validation, not compile-time typing — there's no build step in this
project, and introducing TypeScript/a bundler for three enums would be
disproportionate. If the data model grows enough that this stops being
enough, that's the point to revisit.

`chip` is deliberately **not** enforced as a closed set. Unlike
ncu/isolation/evidence-tier, chip values aren't a small fixed vocabulary
today — several rows carry compound/qualifier text (`"A100 / H100"`,
`"Various (multi-tenant)"`, `"T4 (NC4as_T4_v3)"`) rather than a single
GPU model name. Only `chip` presence/type (must be a non-empty string) is
validated. Making chip fully deterministic would mean splitting it into a
strict `chip` enum plus a separate free-text qualifier field across all
36 rows — real data-model work, not a code change, and hasn't been
decided yet.

## Known gaps (fast follows, not blocking launch)

- **Request-a-vendor** currently uses a `mailto:` link. The spec wants
  submissions logged as demand instances (its pre-committed success
  metric needs a real count, ">10 = real pull") — a `mailto:` doesn't log
  anything. Upgrade to a GitHub-issue-template link or a lightweight form
  service once this has a public repo home.
- 28 of 36 rows are T4 (researched, unverified) — each is a candidate for
  the quick-check runbook in `methodology.html`. Update `data.json` and
  add a `changelog.html` entry when a row moves to T1.
