# Project skills

Methods the squad's agents (and any Claude Code session on this repo) use.
They are copies: the originals live elsewhere, so update a copy by replacing
the folder with the new version.

| Folder | Source | License | Used by (squad) |
|---|---|---|---|
| `product-strategist/` | Arthur's own skill | — | strategist |
| `product-designer/` | Arthur's own skill | — | designer, PM, design review |
| `emil-design-eng/`, `animate/`, `review-animations/` | Emil Kowalski's design-engineering skills | MIT (`LICENSE` in each folder) | designer, developer, design review |
| `mobbin-benchmark/` | Arthur's own skill | — | strategist, designer, PM (with the Mobbin tools) |
| `ui-audit/` | `reference/audit.md` from Impeccable | Apache 2.0 (`ui-audit/LICENSE`) | QA, design review |
| `impeccable/` | Impeccable 4.13.1 (`pbakaus/impeccable`, commit `5086aca`), installed with `npx skills add pbakaus/impeccable --skill impeccable --agent claude-code` | Apache 2.0 (`impeccable/LICENSE`, `NOTICE.md`) | guest invitation rebuild (`docs/product/guest-invitation-plan.md`) |
| `apple-design/`, `gestures/`, `interrupt-ui/`, `choreograph/`, `animation-performance/`, `animation-vocabulary/`, `prototype/` | Emil Kowalski's skills (`emilkowalski/skills`, commit `fba220c`) | MIT (`LICENSE` in each folder) | guest invitation rebuild |

Copied on 2026-10-21; Impeccable and the second batch of Emil's skills added on 2026-12-09. The older copies of `animate`, `emil-design-eng` and `review-animations` were not refreshed.

Impeccable's `scripts/impeccable` launcher downloads its engine binary from the project's GitHub releases on first run, checked against `scripts/engine-checksums.txt`. Impeccable may offer to write `PRODUCT.md` / `DESIGN.md`: in this repo `CLAUDE.md` and `apps/web/DESIGN.md` win over its defaults. `prototype` is user-only (`/prototype`). These skills were written for a conversation; inside the
squad nobody answers questions, so the rule in
`.github/squad/roles/_common.md` ("Skills") takes precedence over any step that
asks the user something.
