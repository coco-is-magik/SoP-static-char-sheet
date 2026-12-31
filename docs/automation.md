# Sheet automation — 2026-12-22

## Portable character files

The `.char` download uses the complete version 1 sheet, not a calculated view. Import validates with `characterInput` and retains sheet-local references. A repeated import changes only the colliding library key. The first fresh-context test found equal records but different top-level JSON key order after reload. Serialize version first to keep the reference fixture byte-identical. Test coverage compares a real download with the source IndexedDB record, reloads in an isolated context, verifies a linked cohort, re-exports and imports again.

## Live calculations

### Conscript specializations

The [Conscript rules](https://spheresofpower.wikidot.com/conscript) use class level, not total HD. Previously a level 6 Conscript paid for Indomitable Will but retained +2 base Will. The class progression now substitutes +5 before multiclass addition. No saved bonus or migration is needed. The defense tests cover level changes, removal, and mobile reload.

Specializations derive grants, restricted feat slots, resources, Mount, Ride, speed and class power summaries from active selections. Teamwork and squadron slots increase the total feat budget while leaving the ordinary allowance unchanged. Finesse Training uses comma-separated weapon names in unlock order (levels 4/12/18). Use `Bite` for a Kobold’s Dragonmaw. Dexterity can improve the attack roll as soon as Finesse Training is active.

Keep paid Guardian and Berserker rows at `origin: "Combat"`. With Cavalier Training, leave `details["Guardian package"]` set to the original choice. A paid Patrol keeps its cost and gains Challenge. If Challenge was already purchased, the first active, paid Guardian talent that meets its prerequisites and has no drawback link receives the bonus. With Barbarian Training, retain the original Undying or Savage Offense row and its `drawbackId` link on Deathless or Savage. The class grant buys off the drawback, so the sphere stays paid. Removing the specialization restores the saved choices.

The combat reference uses [Conscript Martial Flexibility](https://spheresofpower.wikidot.com/conscript#toc25) at levels 2, 8 and 16, including levels in Brawler once the specialization unlocks. Studied Target, Inspiration and Spell Drain provide separate action timings and triggers. Players still choose temporary feats and adjudicate situational effects such as favored enemies, weapon groups, maneuvers, smites and precision damage.

### Kobold ancestry

The [Pathfinder traits](https://www.aonprd.com/RacesDisplay.aspx?ItemName=Kobold) and [Spheres replacements](https://spheresofpower.wikidot.com/alternate-racial-traits) share the ordered ancestry replacement list. Armor and Crafty are derived, not saved bonuses. Day Raider trades both vision traits. Conditional modifiers remain reminders. Racial choices and remaining uses use the existing details and pool keys, so changing replacements does not refill powers or erase choices.

Draconic Debtor reserves the free form on Conjuration slot 1 only. Active cards with explicit `details.Slot` or generated `details.Roster` numbers take priority. Imported cards without a number fill the remaining slots in sheet order. To keep a particular companion first across reordering, set its `details.Slot` to `"1"`.

Dragon-Scaled overrides the Dragon’s Breath energy selection without overwriting it. Draconic Debtor reserves the first Conjuration slot’s free form for Draconic Creature; incompatible picks remain on the card. Regression coverage: the ancestry Node and mobile suites.

### Bound Creature

An active [Bound Creature](https://spheresofpower.wikidot.com/casting-traditions#toc288) boon grants Conjuration without a talent charge. If another source supplies Conjuration, it grants Extra Companion instead, preserving any purchase. Evaluate prerequisites without the pending boon so a linked sphere row cannot count as a second source. The original failure affected both manual boon selection and Wild-Born; the automation tests cover both paths.

The human sheet shares expensive calculations through Vue computed values keyed by the current actor. Keep these calculations pure and treat their results as read-only. Plain objects in the automation API recompute on demand. The print sheet mounts only for native printing, PDF export or a print media preview.

## Combat actions

Regression cases: same-name weapons were collapsed by attack name and a saved manual timing could expose an unfunded boon. Keep inventory identity through timing resolution and check casting eligibility before applying overrides.

`combatActions(actor)` and `Sheet.calculate().hero.combatActions` derive the action reference from current equipment, attacks, class progression, grants, racial powers, active features, sphere packages and tradition choices. Pinned and unpinned features share the same `choices.Action`. A manually assigned timing replaces the automatic rows for that feature. Removing it restores all applicable rows. An entry marked passive stays under **Check timing** so the choice can be undone. Custom actions are zero-cost Special ability rows and travel with the character JSON.

- [Pathfinder actions in combat](https://legacy.aonprd.com/coreRulebook/combat.html), [sphere concentration](https://spheresofpower.wikidot.com/using-spheres-of-power#toc12) and [martial focus](https://spheresofpower.wikidot.com/using-spheres-of-might#toc13) supply the baseline. `src/actionRules.ts` applies package and action changes. [Easy Focus](https://spheresofpower.wikidot.com/casting-traditions#toc293) changes standard maintenance only. [Tabulated Mind](https://spheresofpower.wikidot.com/divination#toc122) changes Divine separately. [Extended Casting](https://spheresofpower.wikidot.com/casting-traditions#toc30) changes casting times. [Swift Guardian](https://spheresofpower.wikidot.com/guardian#toc24) applies only to the selected packages.
- `src/combatActions.ts` combines explicit rules, talent tags, indexed timing mentions and user overrides. The static reference does not decide whether a trigger has occurred, whether an action is currently legal, or whether resources are sufficient. Indexed entries labeled **Check trigger and cost** can describe a conditional use. Some abilities require a manual timing, especially custom abilities, alternate forms, and effects with several choices. Look up the linked rule for exceptions. Multiple rows for one ability can represent different costs, triggers or targets.
- Run `python -B scripts/action_times.py` after refreshing the sphere, feat or class catalogs. This uses the existing wiki and Archives of Nethys page cache. It saves action types and source anchors in `src/actionTimes.json` and `src/classActions.json`. No network access is needed at play time. Run `node --test --test-isolation=none tests/combatActions.test.mjs` and the combat browser tests after changing rules.

## Equipment and Shield defenses

[Armored Deflection](https://spheresofpower.wikidot.com/equipment-sphere#toc5) and [Armored Defense](https://spheresofpower.wikidot.com/equipment-sphere#toc4) share the same circumstance bonus. Use the smaller of `floor(worn armor / 2)` and `max(1, floor(BAB / 3))`. With +1 armor the first term is zero. Shield bonuses, natural armor and armor from spells do not increase it. Read the equipped suit before comparing its armor bonus to other AC sources. A higher spell bonus can win that comparison without changing the suit.

[Equipment](https://spheresofpower.wikidot.com/equipment-sphere) also supplies Armor Expert, Shield Expert, Tower Shield Mastery, Unfettering Armor, Magic Armor, Balanced Defense, Force Redirection Technique and Unarmored Training. The expert talents modify the item before deriving other defenses, including [Deflecting Shield and Tough Shield](https://spheresofpower.wikidot.com/shield). Evaluate carrying capacity before checking Unarmored Training to keep calculations of Strength independent of load. Guarded Combatant and Immovable Object report only the applicable maneuver bonuses.

The Combat and Overview panels, print view and static API share the report in `src/defenses.ts`. Only player choices are saved. Equipment, level and talent changes recalculate the values on existing sheets.

## Granted sphere editors

Granted and purchased spheres use the same row header and talent picker. Granted rows start closed. Only explicitly opened grants expand during the current visit, so closed rows stay closed after navigation or reload. Open a sphere to choose its package and any included talent beside the regular talent list. Closing the row returns those choices to the package overview or trade tradition. A grant needs no saved sphere row until a talent or drawback is linked. Selecting a package does not buy the sphere.

The separate grant editor previously left package choices away from the filtered talent list. The Ratfolk regression tests compare every eligible talent for Cohort, Follower, Formulae and Poison against purchased spheres. Browser tests cover the first purchase, reload, and trade grants including Performance's free talent.

## Companion skills and Body Control — 2026-12-22

Open **Companion skills** on a Conjuration card to allocate paid ranks. The shared Skills editor uses the companion's Hit Dice, ability modifiers and class skills. Trade Expertise replaces the normal list. Under **Traditions, spheres and drawbacks → Class skills and overlaps**, keep a duplicate for +4 when trained or exchange it for another class skill within the trade limit. Older compact cards had no skill rows, which disabled replacement menus. Roster sync fills empty lists without replacing existing allocations.

Open **Body Control** to choose one free non-exceptional (control) talent. This uses the shared bonus picker, including when the sphere comes from Automatic skill. The companion card tests cover the empty-list repair, trained bonuses, invalid picks and reload.

## Trade traditions

[Trade traditions](https://spheresofpower.wikidot.com/trade-traditions) supply the tiered packages and the suggested skill replacements in `tradeTraditions.json`. The [Vocation](https://spheresofpower.wikidot.com/vocation) talent descriptions supply `tradeSkills.json`. Keep these two curated files in sync with the catalog names. The rules use the talent descriptions where the summary lists disagree. For example, Burglar grants Climb even though the Thief summary lists Escape Artist. Only actual overlaps are replaceable and the cap is one per two trade talents. The default suggestions can be changed.

A trade is derived from one saved choice for the first active class. Class lists are suppressed only while the exchange is active. The class tables for Guile classes use the published “Without Trade Traditions” lists where available. Bravo explicitly has Adroit rank at 4 + INT. Under “Increasing Trade Rank”, moving from 2 + INT to 4 + INT unlocks the bonus package even though either class alone would be Competent. A new class also grants its own Vocation trade talent. Level order dates the grants when available.

[Using Spheres of Guile](https://spheresofpower.wikidot.com/using-spheres-of-guile) supplies the rank cap, shared associated skill bonus and duplicate grant rules. Associated ranks are derived for both granted and purchased spheres, capped at Hit Dice. The [Scoundrel](https://spheresofpower.wikidot.com/scoundrel), [Tech](https://spheresofpower.wikidot.com/tech) and [Warleader](https://spheresofpower.wikidot.com/warleader-sphere) spheres grant Sleight of Hand, Craft (mechanical) and Diplomacy respectively. A skill with sphere training uses the highest sphere grant plus paid ranks up to the Hit Dice cap. Overlapping grants use the existing competence bonus rules. Only manually allocated ranks consume ordinary, job or background allowances. Players keep paid ranks for retraining. Check the linked rules for retraining time, GM approvals and situational effects outside these calculations.

The additional associated skills in [Bluster](https://spheresofpower.wikidot.com/bluster), [Infiltration](https://spheresofpower.wikidot.com/infiltration), Navigation, Spellhacking, Communication, Study and Artifice follow the same rank count as the base skill. The [Vocation](https://spheresofpower.wikidot.com/vocation) specialty lists come from each talent’s Specialty Skills entry. Specialties, Working Folk and [Equipment’s Craftsman](https://spheresofpower.wikidot.com/equipment-sphere) grant ranks equal to Hit Dice independently of other talent purchases. A repeated choice belongs to its feature ID. Custom Craft, Artistry and Profession skills entered on Skills are available for open choices. Temporary effects and GM-approved equivalents for a listed profession remain manual.

The package table in `src/packages.ts` follows the package and expansion sections of each sphere page linked in `spheresData.json`. It covers [Faction](https://spheresofpower.wikidot.com/faction), Artifice, Herbalism, Navigation, Performance, Survivalism, Alchemy, Athletics, Beastmastery, Guardian, Leadership, Pilot, Tinker and [Nature](https://spheresofpower.wikidot.com/nature). Use the same choices for talent tags, explicit package requirements, associated ranks, companion limits and printed summaries. Master Of Elements can satisfy Nature package requirements specifically for spirit talents. Retainer asks the player to judge which specialty can recall members of their faction. Check alternate starts outside published trade presets manually.

[Counting Bonus Talents](https://spheresofpower.wikidot.com/using-spheres-of-guile) excludes additional talents granted by a base sphere, package or drawback from the talents spent for ranks. `src/packageBonuses.ts` resolves the free picks after calculating ranks. [Artifice](https://spheresofpower.wikidot.com/artifice) grants a matching function and [Performance](https://spheresofpower.wikidot.com/performance) a matching performance talent, once per package including expansions. Both exclude exceptional talents. The catalog records the wiki section explicitly because some exceptional talents have no rank prerequisite. [Alchemy](https://spheresofpower.wikidot.com/alchemy) grants a qualifying formula when first gaining Formulae, including via Master Chemist. Poison has no equivalent toxin pick.

[Survivalism](https://spheresofpower.wikidot.com/survivalism) provides Disrupt Terrain for Dredge and Talisman for Harvest. Chef’s Hunter drawback substitutes Meat. [Navigation](https://spheresofpower.wikidot.com/navigation) grants Clear Shot once per sphere. Keeper’s [Rancher alternate start](https://spheresofpower.wikidot.com/herbalism) offers Domestic Botany or Large Batch. Fixed benefits appear automatically. All these grants stay outside the purchased features list and the initial trade allotment. Missing or invalid choices are listed in Advancement. Removing a source suspends its grants while keeping its saved picks.

`src/vocation.ts` describes the ability alternatives under each [trade talent](https://spheresofpower.wikidot.com/vocation). Resolve choices against active copies and ranked specialties before comparing modifiers. A repeated talent that broadens coverage leaves its original pick saved. Ties keep the base ability. The Skills switches apply Entertainer, Interlocutor, Chronicler and Fabulist for the indicated checks. Substituting a different skill check entirely, such as Pirate's balancing option, remains a player decision.

One Dazzler pick offers CHA for either Fly or Stealth. Previously the second pick only covered those two skills. It now offers DEX and CHA for Bluff, Fly, Knowledge (nobility) and Stealth on heroes and companions. The effective modifier appears above the saved base ability. Removing the second copy restores the first choice.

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

The old attack path only matched Light Melee. Use the supplied EitR Changes Only document's Finesse and Agile equipment distinctions, independently of grip. PF1 Archives of Nethys Special Materials and PRD Masterwork Weapons supply costs and passive adjustments. `gear.ts` derives effective values from base records; never write those results back as inputs. Catalog choices use isolated drafts; only Buy pays coins. Named catalog filters cover common compositions, not custom construction or campaign legality. `Sheet.calculate().hero.sizeModifiers` provides a source label and numeric bonuses for Attack, AC (including touch and flat-footed), CMB, CMD, Stealth and Fly. These are already included in calculated totals. For equipped weapons, `Sheet.calculate().hero.attacks` includes `itemId` and `toHit` with a numeric `total` and a list of `parts`. Each part gives the source and value. Skip parts marked `suppressed` when summing. Enhancement modifiers to Attack and Damage on a weapon are local to that item and compete with shared enhancements per target. Masterwork competes for Attack only. The item's untyped Attack modifiers field remains additive.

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

### Ratfolk exchanges — 2026-12-22

`ratfolk.ts` combines the Pathfinder catalog with the five Spheres exchanges before checking each variant's actual abilities. Bosavian trades Bravado for Swarming options but has no Slow Speed. Mousegard trades Brave and Jolly Explorers for Rodent Empathy and Tinker options respectively. Keep Tinker skill bonuses independent of the Tinker sphere. Extra Combat Talent is already spent on its prescribed sphere; do not increase the general budget. Leadership cohorts and followers cannot select Familial Ties.

Six ancestry regressions failed before implementation. The replacement matrix checks every option and restoration; browser coverage checks the phone menu and print output. The desktop print test once raced the mobile menu during resize; wait for desktop navigation before selecting a tab.

### Feat and talent ownership — 2026-12-22

`acquisitions.ts` derives fixed racial, named class and martial equipment grants separately from saved purchases. Character level is unknown for multiclass class grants; retain the class level in the source. Racial choices are keyed by source and milestone in `details`; learned Skill Focus uses the skill ID. Nonstacking skill and save benefits count once. Reference: [core feats](https://legacy.aonprd.com/coreRulebook/feats.html), cached Archives of Nethys alternate racial traits, and the sphere pages linked in the catalog. Conditional choices are not inferred. Rank grants preserve purchased ranks and use the higher value, capped by level for the grant. Custom Craft and Profession specializations require a named skill row.

New grant-backed sphere links retain their source. Losing it suspends linked attacks and modifiers without charging for the sphere. Explicit deletion archives linked talents. Legacy records without attribution retain their old semantics. The first Chromium acquisition test failed on an exact label locator; the snapshot exposed the correct combobox role and name. Test that user-facing role directly.

`scripts/catalog.py` is a maintainer-only Python/curl importer. Its raw page cache is under ignored `node_modules/.cache/sheet-rules`. Source data is embedded at build time. Run `gear`, `traditions` and `specializations` individually. `classes`, `spheres` and `races` take a zero-based start and count (maximum 20); they merge into the checked-in catalogs. Review fetch failures and diffs; a merge does not prune obsolete keys. Class and sphere rows retain source URLs. References: [Incanter](https://spheresofpower.wikidot.com/incanter), [Conscript](https://spheresofpower.wikidot.com/conscript), [Conjuration](https://spheresofpower.wikidot.com/conjuration), [Leadership](https://spheresofpower.wikidot.com/leadership), [Spell Attack](https://spheresofpower.wikidot.com/champion-feats), [equipment](https://legacy.aonprd.com/coreRulebook/equipment.html), [Vampire Hunter](https://www.d20pfsrd.com/classes/base-classes/vampire-hunter/), [Omdura](https://www.d20pfsrd.com/classes/base-classes/omdura/).

`progression.ts` reads tables and selections. `model.ts` owns derived totals and allocation, `play.ts` attacks, pool maxima and exact change, `companions.ts` the hero-scaled reference. No network, browser storage, clocks or random choices are needed by these calculations. Saved actors retain their original IDs. Native JSON still carries historical numeric inputs, not a snapshot of every computed value. Use `calculate()` for derived values. Save a backup before replacing a legacy class: deliberately changing class clears its old progression inputs and associated specializations. Disabling optional rules does not delete investments. HP uses first die at maximum, then half + 1 or saved rolls. Companion defaults use average dice, rounded down. Current resources are not automatically restored on level changes.

The catalog is a selection index, not executable rules for every entry. Structural checks cover all 93 class tables, not every cell. Incanter and Conscript have dedicated choice logic. Other class-specific branches, archetype substitutions, prerequisites, conditional attack riders, adroit choices, individual drawback exceptions, restricted feat budgets and all talent interactions are not comprehensively evaluated. Explicit effects and custom records remain available. Alternate trait data covers 20 ancestries; replacement conflicts, Human bonus feat/Skilled/Dual Talent and several racial modifiers are calculated, not every alternate's benefits. Leadership and Conjuration cards use the source tables, selected forms and selected numeric archetype/talent adjustments. Other sources are reference cards. Printed and API summaries expose the reference separately from legacy actor fields. The inventory index is core table entries plus selected worn items, not all supplemental equipment.

After formatting, Vite caught an invalid multi-statement companion undo handler missed by the type checker. Moved it to a named function; the rebuilt production output passed 22 Chromium workflows before extra companion/effect coverage was added.

Final verification: Node 26.13.1, `npm run build` (vue-tsc + Vite), `npm test` 30/30, Chromium headless shell 1259 `npm run e2e` 23/23, Prettier checks for edited TS/Vue/CSS/test sources and `git diff --check`. Includes inventory purchases and insufficient funds, automatic armor and weapon effects, skill overspend/reset, HP effect deletion, delayed specializations, activated casting, companions, stable panels, touch, backup and print. Other browsers, exhaustive content correctness and visual comparison were not verified. No commit or deployment. Further rule coverage needs source-specific fixtures rather than treating unparsed names as mechanics.

### Companion cards

Leadership cards show the profession die, average dice total rounded down, and the full CON contribution (CHA for undead). Current HP changes separately. The runtime training view previously omitted the die and profession modifiers. It now shares the card maximum and uses INT for Student and Thief, CON for Warrior, and WIS for Woodsman when calculating talent save DC. Magic cohorts use casting instead. Squad attack dice are separate from HP dice.

[Conjuration](https://spheresofpower.wikidot.com/conjuration) uses the Companion table through caster level 40. [Leadership](https://spheresofpower.wikidot.com/leadership) uses ranks to find the individual HD cap and actual cohort HD for saves, feats, training and enhancements. [Faction](https://spheresofpower.wikidot.com/faction) uses Retainer Statistics, Optional Detailed Statistics and each profession's die and progressions. The profession HP value rounds up per die. The first two feat slots are included in skill modifiers. Retainer Detail affects the maximum only for combatants when using its last added slot.

`syncRoster` in `src/roster.ts` runs in the editor and in the static API. The generated source and slot identify a card across package changes. Existing manual entries can satisfy a grant. Hidden cards stay in exports, outside the active roster, timers, rests and print view. The hero owns the sphere purchases. A companion stores its local selections, effects, current resources and portrait. A paid form references its purchase by ID. Lost purchases suspend bonuses and an assignment can be released to move it.

`companionStats(hero, card, cards)` is shared by the editor, rest preview, printing and automation. Pass the entire roster for shared limits and purchases. The calculation evaluates the recipient's own feats and effects with equipment and chart bonuses. Situational benefits are shown as reminders. NPC stat blocks, unlisted feat mechanics and GM choices remain editable. Authorization totals are a reference for play. See [the API example](../public/api/docs.md#companion-roster) and the unit and browser tests in `tests/companionCards.*`.

### Companion size and form eligibility

[Companion archetypes](https://spheresofpower.wikidot.com/conjuration#toc2) determine free picks. `freeFormSlots` reserves the Mage pick for Magical Companion regardless of feature order. Beast adds an independent form. A removed hero purchase can be replaced on the same card without losing the selected direction. With multiple summons, assign the new purchase to the intended recipient.

`resolveForms` supplies eligible records and per-ID explanations to the card, stats, print view and static API. Each [Altered Size](https://spheresofpower.wikidot.com/conjuration#toc28) contributes one step with the [Size Change](https://spheresofpower.wikidot.com/alteration#toc29) adjustments. [Greater Altered Size](https://spheresofpower.wikidot.com/conjuration#toc97) requires CL 15 and an active Altered Size. [Variable Size](https://spheresofpower.wikidot.com/conjuration#toc133) suppresses both without clearing the saved directions.

### PC feat search

The PC’s **Abilities** picker includes the [Spheres feat lists](https://spheresofpower.wikidot.com/feats) and feats published on individual sphere pages. [Tabulated Mind](https://spheresofpower.wikidot.com/divination#toc122) is a Divination example. Its reminder in Effects applies to concentration on divine effects. The player decides when to spend spell points. The PC needs no companion to choose a sphere feat.

### Companion feat search and training

The companion picker uses the [Pathfinder feat index](https://www.aonprd.com/Feats.aspx), including [monster feats](https://www.aonprd.com/Feats.aspx?Category=Monster), alongside sphere feats. Search spans all groups. Common picks keep the initial mobile menu short. Leadership cohorts exclude magic item creation. The sheet checks specific prerequisites for supported combat picks and [Conjuration Companion feats](https://spheresofpower.wikidot.com/conjuration). Broader catalog entries show available prerequisite text and a source link. Use local notes and modifiers for situational benefits and abilities without a built-in calculation.

A caster can spend a feat on one eligible summon. The sheet stores the recipient by ID, charges the caster, and applies the effect on the selected card. The caster and summon cannot both claim the same Companion feat for that summon. The card retains local selections that lose a slot or a required form. Restoring the requirement reactivates them. Variable Size suppresses Altered Size and Greater Altered Size together. Restoring them uses the saved direction of each change and the original base size.

Training uses the card’s Hit Dice, attack progression and caster level for its own sphere choices. Chart HD are never saved as PC class levels. Leadership magic professions receive a casting tradition and two initial magic talents. Magical Companion alone gives natural casting without free magic talents. Basic Magic Training grants a sphere. Extra Magic, Combat and Skill Talent each add one corresponding pick. Trade traditions use the adroit rank on eligible cards. Check profession-specific choices with the GM. Sphere drawbacks can grant a linked talent or feat. Choose an offered feat directly under the drawback even when regular slots are full.

Cohort and retainer racial adjustments come from the existing race presets. The Faction profession tables include a human +2 in the highest score. A replacement race removes that bonus before applying the chosen racial modifiers and HD improvements. The card shows the calculation. GM-provided NPC stat blocks and custom race differences remain manual.

Regenerate the offline data with `python -B scripts/feats.py` for Spheres and the feat rewards in [Casting Traditions](https://spheresofpower.wikidot.com/casting-traditions), and `python -B scripts/companion_feats.py` for Pathfinder. These development scripts read public indexes. Selecting or calculating feats on the site needs no network connection.
