# Sheet automation — 2026-12-22

## Trade traditions

[Trade traditions](https://spheresofpower.wikidot.com/trade-traditions) supply the tiered packages and the suggested skill replacements in `tradeTraditions.json`. The [Vocation](https://spheresofpower.wikidot.com/vocation) talent descriptions supply `tradeSkills.json`. Keep these two curated files in sync with the catalog names. The rules use the talent descriptions where the summary lists disagree. For example, Burglar grants Climb even though the Thief summary lists Escape Artist. Only actual overlaps are replaceable and the cap is one per two trade talents. The default suggestions can be changed.

A trade is derived from one saved choice for the first active class. Class lists are suppressed only while the exchange is active. The class tables for Guile classes use the published “Without Trade Traditions” lists where available. Bravo explicitly has Adroit rank at 4 + INT. Under “Increasing Trade Rank”, moving from 2 + INT to 4 + INT unlocks the bonus package even though either class alone would be Competent. A new class also grants its own Vocation trade talent. Level order dates the grants when available.

[Using Spheres of Guile](https://spheresofpower.wikidot.com/using-spheres-of-guile) supplies the rank cap, shared associated skill bonus and duplicate grant rules. Associated ranks are derived for both granted and purchased spheres, capped at Hit Dice. Players keep paid ranks for retraining. Check the linked rules for retraining time, GM approvals, bonus talent grants from packages, and situational effects outside these calculations.

The package table in `src/packages.ts` follows the package and expansion sections of each sphere page linked in `spheresData.json`. It covers [Faction](https://spheresofpower.wikidot.com/faction), Artifice, Herbalism, Navigation, Performance, Survivalism, Alchemy, Athletics, Beastmastery, Guardian, Leadership, Pilot, Tinker and [Nature](https://spheresofpower.wikidot.com/nature). Use the same choices for talent tags, explicit package requirements, associated ranks, companion limits and printed summaries. Master Of Elements can satisfy Nature package requirements specifically for spirit talents. Retainer asks the player to judge which specialty can recall members of their faction. Check alternate starts outside published trade presets manually.

`src/vocation.ts` describes the ability alternatives under each [trade talent](https://spheresofpower.wikidot.com/vocation). Resolve choices against active copies and ranked specialties before comparing modifiers. A repeated talent that broadens coverage leaves its original pick saved. Ties keep the base ability. The Skills switches apply Entertainer, Interlocutor, Chronicler and Fabulist for the indicated checks. Substituting a different skill check entirely, such as Pirate's balancing option, remains a player decision.

## Casting choices — 2026-12-22

The general picker admitted every drawback and the balance counted rows, while two Chromium fixtures bypassed the Draining Casting prerequisite. Use the casting-traditions and oaths rules, not feature cost, to derive eligibility and the two credit totals. Preserve inactive rows, notes and sphere credits. The Obsidian configuration was unavailable.

`evaluateCasting` applies recognized fixed grants before added choices within each category, then checks boons against remaining credits in order. Manual choices use optional feature string maps. Review alternatives in compound presets, free-text immunities and GM approvals manually. Verified schema generation, production build with type checking, 47 Node tests and 30 Chromium tests, including oath changes, repeat limits, prerequisite loss and recovery. Formatting and whitespace checks passed.

## Traditions and spheres — 2026-12-22

Verified: 348 indexed entries, generated API schema, production build, 45 Node tests and 29 Chromium tests, including the spell-point layout at 390 and 1280 px. The old all-sphere dropdown lost scope; use sphere IDs and validate credits on every calculation instead.

The old tradition checkbox bypassed the existing first-casting allowance. Keep that allowance once and charge active legacy casting choices against it. Count martial choices against the standard four slots minus indexed equipment, fixed spheres and existing tradition choices. This estimates open slots for nonstandard packages; check the preset reference for restrictions. Purchases remain saved if a budget shrinks. Fixed grants still suspend with their source.

Rebuild the local index with `python -B scripts/drawbacks.py` from the Spheres wiki casting and martial tradition pages. Sphere drawback credits are explicit links, never floating talents or spell points. Standard rewards, dual-sphere feats and selected exceptions are indexed; players check prerequisites, repeatability, incompatibilities and special rewards. Unlinked old drawbacks are reused on selection. No vault configuration was available.

## Masterwork backpack — 2026-12-22

Generic quality previously left the common backpack unchanged. PF1 Ultimate Equipment, Adventuring Gear: derive 50 gp and 4 lb (Small: 1 lb), with one carrying-only STR adjustment while equipped. Volume is informational. Build, type check, 43 Node and 28 Chromium tests passed, including container purchase and removal. Obsidian configuration unavailable.

## Equipment quality and finesse — 2026-12-22

Local verification: build, 42 Node and 27 Chromium tests passed. The initial formatting check flagged both documentation files; reformatted them. Vault configuration unavailable. Material compatibility remains approximate for mixed construction; use Custom for exceptions.

The old attack path only matched Light Melee. Use the supplied EitR Changes Only document's Finesse and Agile equipment distinctions, independently of grip. PF1 Archives of Nethys Special Materials and PRD Masterwork Weapons supply costs and passive adjustments. `gear.ts` derives effective values from base records; never write those results back as inputs. Catalog choices use isolated drafts; only Buy pays coins. Named catalog filters cover common compositions, not custom construction or campaign legality. Active attack enhancement suppresses the masterwork attack bonus; untyped attack fields remain additive.

## Character choices — 2026-12-22

Final checks: TypeScript and 25 Chromium tests passed on the rebuilt production bundle, including the combined race, archetype, boon, talent search and attack workflow.

Starting martial eligibility uses the first positive class row or an independent named feature. Casting uses caster classes or explicit grants. Never consult sphere-linked choices to unlock their own source. Keep inactive saved preferences and derive current options; the seven martial class exchanges use the corresponding Spheres wiki Martial archetype pages. The three special base actions are distinct from ordinary attack modifiers and talent actions.

The initial test incorrectly expected two level-four Shifter talents. Its table provides three; blended training transfers those but not initial casting talents. Martial Raveler instead removes casting. Production build and 38 Node tests passed after these checks.

Run `python3 -B scripts/talent_index.py` after regenerating sphere data with the same cached pages. The first extraction crossed paragraph boundaries; stop at paragraph or line breaks. Check Berserker toc42 for just the Deathless prerequisite. Search checks active spheres, exact duplicates, recognized repeatability and simple requirements, not alternatives or campaign permissions. Results are candidates, not an adjudication. The local vault configuration was unavailable; verification is recorded here.

The original class picker listed names without rules. Blank level-one rows, manual budgets, load overrides and HP totals cannot distinguish choices from derived values. Preserve explicit v1 data and IDs. Compute class grants, resources, attacks and defense from inputs rather than repeatedly inserting generated records. No live network access or database migration. Keep the existing stable panel placement and actor/tab layout keys.

Catalog sources: Archives of Nethys PF1 class and race pages, legacy PRD Core equipment tables 6–4, 6–6 and 6–9, Spheres of Power wiki class, tradition and sphere tables. Extract option names and numeric facts only. Check table exceptions against source before enabling automation. The local notes CLI could not read its vault configuration; this file is the working record.

The workspace received HTTP 410 for the two d20PFSRD base class pages. Vampire Hunter and Omdura were checked via their web tables and entered separately in the progression module. Checks found multi-row headers, singular alternate trait headings, and mixed Pilot/Conjuration headings. Primary and adroit trade grants are different: use the primary list only. Initial type check caught ES2023 `findLastIndex` on the ES2022 target. Initial Chromium run: 19/22; fixed live level editing and explicit select labels, and restricted the Beacon assertion to recorded entries rather than similarly named catalog options. All three passed on focused rerun.

## Rules and scope

Acquisition verification (2026-12-22): regenerated the API schema; production build, 34 Node tests, 24 Chromium tests (including the corrected role locator), formatting for changed source/tests and whitespace checks passed. The earlier 30/23 counts below are the pre-acquisition baseline.

### Feat and talent ownership — 2026-12-22

`acquisitions.ts` derives fixed racial, named class and martial equipment grants separately from saved purchases. Character level is unknown for multiclass class grants; retain the class level in the source. Racial choices are keyed by source and milestone in `details`; learned Skill Focus uses the skill ID. Nonstacking skill and save benefits count once. Reference: [core feats](https://legacy.aonprd.com/coreRulebook/feats.html), cached Archives of Nethys alternate racial traits, and the sphere pages linked in the catalog. Conditional choices are not inferred. Rank grants preserve purchased ranks and use the higher value, capped by level for the grant. Custom Craft and Profession specializations require a named skill row.

New grant-backed sphere links retain their source. Losing it suspends linked attacks and modifiers without charging for the sphere. Explicit deletion archives linked talents. Legacy records without attribution retain their old semantics. The first Chromium acquisition test failed on an exact label locator; the snapshot exposed the correct combobox role and name. Test that user-facing role directly.

`scripts/catalog.py` is a maintainer-only Python/curl importer. Its raw page cache is under ignored `node_modules/.cache/sheet-rules`. Source data is embedded at build time. Run `gear`, `traditions` and `specializations` individually. `classes`, `spheres` and `races` take a zero-based start and count (maximum 20); they merge into the checked-in catalogs. Review fetch failures and diffs; a merge does not prune obsolete keys. Class and sphere rows retain source URLs. References: [Incanter](https://spheresofpower.wikidot.com/incanter), [Conscript](https://spheresofpower.wikidot.com/conscript), [Conjuration](https://spheresofpower.wikidot.com/conjuration), [Leadership](https://spheresofpower.wikidot.com/leadership), [Spell Attack](https://spheresofpower.wikidot.com/champion-feats), [equipment](https://legacy.aonprd.com/coreRulebook/equipment.html), [Vampire Hunter](https://www.d20pfsrd.com/classes/base-classes/vampire-hunter/), [Omdura](https://www.d20pfsrd.com/classes/base-classes/omdura/).

`progression.ts` reads tables and selections. `model.ts` owns derived totals and allocation, `play.ts` attacks, pool maxima and exact change, `companions.ts` the hero-scaled reference. No network, browser storage, clocks or random choices are needed by these calculations. Saved actors retain their original IDs. Native JSON still carries historical numeric inputs, not a snapshot of every computed value. Use `calculate()` for derived values. Save a backup before replacing a legacy class: deliberately changing class clears its old progression inputs and associated specializations. Disabling optional rules does not delete investments. HP uses first die at maximum, then half + 1 or saved rolls. Companion defaults use average dice, rounded down. Current resources are not automatically restored on level changes.

The catalog is a selection index, not executable rules for every entry. Structural checks cover all 93 class tables, not every cell. Incanter and Conscript have dedicated choice logic. Other class-specific branches, archetype substitutions, prerequisites, conditional attack riders, adroit choices, individual drawback exceptions, restricted feat budgets and all talent interactions are not comprehensively evaluated. Explicit effects and custom records remain available. Alternate trait data covers 20 ancestries; replacement conflicts, Human bonus feat/Skilled/Dual Talent and several racial modifiers are calculated, not every alternate's benefits. Leadership and Conjuration cards use the source tables, selected forms and selected numeric archetype/talent adjustments. Other sources are reference cards. Printed and API summaries expose the reference separately from legacy actor fields. The inventory index is core table entries plus selected worn items, not all supplemental equipment.

After formatting, Vite caught an invalid multi-statement companion undo handler missed by the type checker. Moved it to a named function; the rebuilt production output passed 22 Chromium workflows before extra companion/effect coverage was added.

Final verification: Node 26.13.1, `npm run build` (vue-tsc + Vite), `npm test` 30/30, Chromium headless shell 1259 `npm run e2e` 23/23, Prettier checks for edited TS/Vue/CSS/test sources and `git diff --check`. Includes inventory purchases and insufficient funds, automatic armor and weapon effects, skill overspend/reset, HP effect deletion, delayed specializations, activated casting, companions, stable panels, touch, backup and print. Other browsers, exhaustive content correctness and visual comparison were not verified. No commit or deployment. Further rule coverage needs source-specific fixtures rather than treating unparsed names as mechanics.
