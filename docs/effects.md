## Inline character choices — 2026-12-21

The 86 catalog entries cover Archives of Nethys PF1 Core and Other Races plus the Sphere Races index. Use `Cecaelia (Spheres)` for the separate Spheres version. Individual statistics were spot-checked, not audited exhaustively. Defaults use land speed and a single baseline where variants exist (e.g. Amet Cherufe). Class, favored class, alignment and deity store ordinary strings, never a dropdown sentinel.

Overview owns the inline character editor. Choosing a preset immediately replaces ancestry. A flexible ability selection changes only the bonus target. Preset scores are read-only and use the resolved, unsuppressed ancestry contributions. Manual racial numbers remain stored but inactive under a preset, including in older sheets that previously added both. Custom restores the manual numbers; Not set clears them. Point Buy still stages base scores. Combat, Spheres and Effects own their respective editors. Header shortcuts focus their inline targets.

Initial browser checks caught ambiguous file selectors after moving portrait upload to the header and a missing Overview attack summary. Scope import tests to the library dialog and keep attack editing in Combat with a summary on Overview.

Verification: 17 unit/API tests and 13 Chromium tests passed, including immediate replacement, custom-only editing, mobile reload, header navigation, imports and print. Production build and formatting checks passed.

# Character automation — 2026-12-21

The shared headless logic lives in `effects.ts`, `presets.ts` and `model.ts`. Input IDs remain assigned at the document boundary. `advance` and `maintain` return replacements; the player editor and isolated API apply them. API schema/template regenerated. Initial production build and 15 unit checks passed. Print inspection caught a missing preset-only movement row; render effective speed even without a numeric base. The local notes CLI had no registered vault, so this is the project handoff.

Scope: opt-in character defaults, named modifiers and game-time effects. Keep the v1 input contract: never infer an active preset from legacy Race or Size text. Old numeric fields remain manual; overrides win. Extend conditions instead of storing computed totals or running wall-clock timers. No server or new storage namespace.

Acceptance: a STR 14 hero carrying 150 lb can concentrate on CL 5 Energize Body, drop from heavy to light, reload, dismiss or pay for duration, and return to heavy without editing inventory. Check ability overrides, companion isolation, preset replacement, print, browser API and malformed imports. Also cover negative flat-footed Dexterity and STR 30 row scaling.

Verification: mobile test initially used exact label text for a select and an ambiguous Add item locator. Switched to the accessible combobox role and first Add item action. After formatting, production build, 15/15 Node tests and 11/11 Playwright tests passed on Node 26.13.1 with cached Chromium headless shell 1259. Node 24 and non-Chromium browsers were not exercised. Check `tests/effects.test.mjs` for deterministic restore, equipment, legacy inputs and calculations; `tests/effects.spec.js` for the 375px player flow, print thresholds and reload. See the static API guide for script use.

Scope limits: modifiers target individual totals rather than inferring rules from item text. Skill targets use exact names; reselect after renaming. Timers and costs belong to the selected actor; no automatic cross-character casting. Bonuses are compared within structured entries, plus the manual ability enhancement column; do not repeat other manual components. Presets represent selected statistics, not full racial trait packages. Encumbrance penalties remain manual. Back up before updating; older builds do not understand the added fields and should not be used to edit new saves.