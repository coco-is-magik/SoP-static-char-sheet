## Equipment weight and Lighten — 2026-12-22

Use **Add effect → Add modifier → Applies to → Item weight** instead of a spell-specific button. Select a row and multiply its unit weight by a nonnegative number. Active multipliers combine by multiplication before quantity and container factors. They do not change armor stats. Existing Lighten records retain their original rules and controls.

`effectiveGear` combines the saved unit weight, material or masterwork pack, wearer fit and strongest valid [Lighten](https://spheresofpower.wikidot.com/enhancement#toc27). Apply quantity and container factors afterward. Never resize the contents just because the container is smaller. Use the [weapon rules](https://aonprd.com/Rules.aspx?ID=111), [armor table 6–8](https://aonprd.com/Rules.aspx?ID=361) and only footnote 1 goods in [table 6–9](https://www.legacy.aonprd.com/coreRulebook/equipment.html). The catalog generator previously skipped the belt pouch and sack because their weights use ASCII fractions. The cached regeneration matches all 238 entries.

Lighten targets an actor-local inventory ID, not the name or wearer. Removing the target clears that ID. A lower CL can suspend the selected mode without changing the player's choice. Armor adjusts check penalty, maximum Dexterity and spell failure, not armor category. Movement of floating objects and creature effects are manual. The focused tests cover thresholds, expiry, stacking, storage and validation. Early fixtures needed UUIDs; the static API schema check also requires regeneration when condition fields change.

## Calculated records — 2026-12-22

[Current automation notes](automation.md) supersede earlier instructions about manual class totals, HP, load, effect removal and companion navigation. The panel placement contract below remains in force.

## Stable panel placement — 2026-12-22

Verification: 22 unit/API tests and 19 Chromium tests passed, including disclosure and collapse checks on Overview and Inventory and placement after dragging. Production build, formatting and whitespace checks passed.

Supersedes the resize balancing behavior below. Chromium reproduced Ability Scores jumping columns during a disclosure/collapse test. Reading the layout now uses saved or default columns, independent of measured heights. Only deliberate drag and keyboard moves can rebalance columns. ResizeObserver still updates the vertical offsets below a resized panel to preserve spacing.

## Top insertion — 2026-12-22

The old preview chose a slot before balancing, which could move another panel above it. Chromium reproduced a preview at y=1215 instead of y=381. Balance the destination first, then insert into that stable column. The gap above the grid accepts a first-position drop. Upward scrolling stops when the first row clears the sticky bar. Focused Chromium tests passed for both columns, reload, cancellation and touch scrolling.

## Left sidebar and balanced columns — 2026-12-22

Verification: 22 unit/API tests, 17 Chromium tests, production build and formatting passed. Browser checks compare the drop to its preview and measure column gaps and height balance after collapse, restore and reload.

The sidebar and mobile drawer open from the left. Desktop layout scores the nonempty splits of the small set of visible panels by rendered height including gaps. Within one gap of the best split it prefers fewer changes to saved placement. The drag preview constrains the moved panel to its destination side; the same split becomes the preferred placement on drop. Resizing and expanding or collapsing content recalculate the visual split without writing automatic changes to the character. Mobile retains one ordered stack.

## Sidebar and live panel placement — 2026-12-22

Chromium initially measured a 61 px offset when the test sampled the sheet before the responsive sidebar docked. Waiting for docking and fonts and checking the initial grab position resolved the timing issue. Four repeated drag tests passed with the original two-pixel tolerance.

The original reordered grid coupled both columns to the tallest panel in each row. The new layout measures each panel independently and uses the CSS gap for both axes. ResizeObserver repacks after height or width changes. Dragging keeps the actual editor mounted under the pointer and reserves its measured footprint with a dashed placeholder. Only a valid release saves the preview. Desktop column membership uses the optional `right` list; old saved orders alternate columns. Narrow screens use the same order in one column. Sidebar visibility is UI state, not a character setting.

## Sheet rules, physical stats and sections — 2026-12-22

This supersedes the earlier size and speed override guidance. The v1 sheet owns `optionalRules` once. `withRules` exposes that shared object to actor calculations without serializing it on actors. IndexedDB and JSON validation default old documents to no rules. Class totals and feat costs are inputs, not rewritten results. Turning rules off keeps skill rows. Rank spending assigns eligible ranks to job, then background, then ordinary ranks; negative ordinary balances remain visible rather than deleting overspending. Use parenthesized specialties, e.g. Profession (cook).

References: [Background Skills](https://legacy.aonprd.com/unchained/skillsAndOptions/backgroundSkills.html), [original Elephant in the Room article](https://michaeliantorno.com/feat-taxes-in-pathfinder/), [Created](https://spheresofpower.wikidot.com/created). Feat matching uses English names and category Feat. This is budget accounting and combat guidance, not prerequisite enforcement or a rewrite of free-text attacks. Class eligibility is editable for nonstandard progressions. Race data remains spot-checked; Created covers the standard four points for movement, not alternate traits or archetype points.

`movement.ts` provides racial bases. `model.ts` applies active condition adjustments. Legacy values survive export and remain fallback inputs without a preset. Old physical modifiers on items and features are inactive; move them to Effects. `layout.ts` stores panel titles by tab on drop or collapse. Keep titles unique within a tab. No separate storage or network service was introduced.

Verification: generated API artifacts, 21 unit/API tests, production build, 16 Chromium tests including simulated touch, formatting and whitespace checks passed. The notes CLI reported no configured vault; this file is the handoff. Future catalog work should verify individual racial exceptions and class defaults against source books.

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
