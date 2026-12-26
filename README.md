# Spheres of Power character sheet

Choose Initial size beside Custom or Created race. Select supported martial archetypes on the class row. The first active class determines starting traditions unless an independent feature grants access. Under Spheres, search active spheres by talent or sphere name and use Learn to record the selection. Check listed prerequisites for alternatives and special conditions. Combat and Inventory share grip controls and free-hand counts; automatic spiked chain grip assumes attachment and proficiency when wearing a chain coat. Select 2H for a detached chain.

A static Pathfinder 1e / Spheres character manager based on the seven-page USoP form. Vue, TypeScript and Vite compile to HTML, JavaScript, CSS, fonts and images. All editing, storage, arithmetic, imports and printing run in the browser. No server functions, accounts, database service, external assets or API keys are required.

## Branches and Cloudflare Pages

- **Only `main` may be published.** A merge into `main` requires a separate, explicitly authorized release decision.
- **Never deploy `dev`**, including preview deployments. Develop and test locally with `npm run dev` or `npm run build` followed by `npm run preview`. Use localhost rather than opening the HTML file directly.
- Deploy only the built `dist/` directory from `main`, never the source tree or private character backups. Do not enable automatic Cloudflare Git builds alongside GitHub Actions.

### One-time production setup

1. Use a Cloudflare Pages project with production branch `main`. For a new Direct Upload project, run `npx wrangler@4 login` and `npx wrangler@4 pages project create`, choosing `main` when prompted. For a Git-connected project, set **Settings → Build → Branch control** to `main`, turn off automatic production deployments and set preview branches to **None**. Save before pushing any changes.
2. Create a Cloudflare API token with **Account → Cloudflare Pages → Edit** limited to the target account. No Worker or signaling service is required.
3. In GitHub **Settings → Environments**, create `production`. Under **Deployment branches and tags**, allow only the branch `main` (no tags). Store `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` as environment secrets and `CLOUDFLARE_PROJECT_NAME` as an environment variable containing the Pages project name, not a URL. Keep credentials out of the repository and Vite configuration.
4. Release the workflow together with the application and committed lockfile, not separately on a placeholder branch. Once on `main`, **Deploy to Cloudflare Pages** runs on pushes to `main` or a manual run selecting `main`. Other refs skip the job. It runs `npm ci`, Node tests, type checking, the Vite build and Chromium tests before uploading. Correct stale lockfiles locally. After release, check the sheet and `/api/` on the production domain.

## Adventure Paths

**Optional Rules → Adventure Path** defaults to **None** on new and existing sheets. Select **Curse of the Crimson Throne** for the 2008 Player’s Guide. The choice belongs to the current sheet and is included in JSON backups and printouts.

- **Overview → Traits** offers Drug Addict, Framed, Love Lost, Missing Child and Unhappy Childhood at the top of the list. Choose one benefit and any required skill. By default, each pick uses the Campaign list and costs one regular trait. Edit the benefit in the same panel. Orphaned can target an existing named Craft, Perform or Profession specialty.
- **Optional Rules → Extra campaign trait** gives you two regular picks by default plus a separate **Campaign trait** dropdown. It lists the selected Adventure Path’s traits first and also offers the built-in Campaign list, even with no Adventure Path selected. You can spend only regular picks on the utility talent exchange. Turning the rule off keeps your choices and counts the campaign trait toward the regular allowance again. If you go over, clear a pick or change your starting allowance in Overview.
- **Abilities → Feats** shows the five guide feats with prerequisites, effects and page references. Review prerequisites when learning a feat. The sheet applies Shingle Runner’s skill bonuses and tracks Harrowed as a daily resource. Pin Harrowed to Combat to spend it. For Sable Company Marine, use **Companions → Beastmastery / Animal companion → Hippogriff**. Enter the creature’s stats on its card. The guide provides no stat block.
- **Inventory** lets you browse just the 15 guide items, or search the combined catalog. The standard starknife appears once. The klar is one shield with a blade attack. Check **Klar attack** when attacking and clear it on your next action to restore the shield bonus.
- The guide uses **Gather Information** and **Jump** as separate checks. Taking the relevant options adds missing rows with zero paid ranks. Conditional bonuses, such as a doctor’s mask against airborne toxins, are reminders in the notes. Apply them only when relevant.

Choosing **None** again hides the additional catalog options and suspends the guide’s feats, traits and selection costs. Saved choices, skill rows and owned equipment remain. Selecting the campaign again restores the choices.

## Offline play and installation

1. Open the site once online in your usual browser. Check **Characters** or the footer for **Ready offline**. If setup fails, check the connection and free space, select the status and choose **Retry offline setup**.
2. For an optional app shortcut, select **Ready offline → How to install** under **Characters**. Use **Install app** if offered. In Safari on iPhone or iPad, choose **Share → Add to Home Screen**. Export a JSON backup first. Some devices keep a separate library for installed apps. Open the installed app online once, confirm readiness there and import your backup if needed.
3. Reopen the same site or app offline. Editing, calculations, local catalogs, companions, imports, JSON backups and print views work without connectivity. External rules links still need internet access.

Offline files and characters belong to that site and browser profile. Private windows, clearing site data and browser storage eviction can remove them. Keep JSON backups elsewhere. An offline copy does not sync characters across devices.

The browser checks for updates on visits and when connectivity returns. **Update ready** means the new files have downloaded. Choose **Save and refresh** in the banner or under **Offline access** to finish saving and reload this tab with the update, even if you’ve gone offline. It returns to the same character and section. Other tabs and app windows stay open until you refresh them individually. If a save fails or another tab has changed the character, your edits stay open so you can retry or export a backup.

You can also wait until play ends, confirm your changes are saved, then close all tabs and app windows for the site and reopen. An interrupted download leaves the previous version usable.

### Hosting and testing offline support

Serve the production build at the site root over HTTPS or localhost. `npm run build` generates `dist/sw.js` from the final files. The browser service worker checks their integrity before activating and only caches listed, same-origin static files. Serve the output unchanged, including `_headers`. Disable any host features that rewrite the built HTML or scripts. Character saves remain in IndexedDB.

Use `npm run build` followed by `npm run preview` for offline testing. The development server skips registration. After **Ready offline**, disconnect, reopen the site, edit a character, reload and export JSON. The Playwright suite also exercises failed downloads and a release change with an open sheet.

## During play

- **Spheres → Trade tradition** or **Skills → Trade class skills for a tradition** lets any first class take one [trade tradition](https://spheresofpower.wikidot.com/trade-traditions) at character creation. Keep **None** to use your ordinary class skills. The exchange replaces every class’s skill list, including later classes. It preserves paid ranks and independent grants such as traits and Hedgewitch paths. Use the class’s usual ranks per level before INT. For a custom class, enter this number in the panel.
- **Competent** (4 + INT or fewer) gives three talents. **Adroit** (5 + INT or more, also [Bravo](https://spheresofpower.wikidot.com/bravo)) gives six. The panel includes all 34 published traditions and a GM-approved custom option. Complete the dropdowns for the chosen package. Grants are separate from ordinary skill talent purchases. Check Advancement for open choices and grant sources.
- **Class skills and overlaps** shows the defaults and lets you replace one duplicate per two [Vocation trade talents](https://spheresofpower.wikidot.com/vocation). Unreplaced overlaps give +4 when trained. Each additional class grants one trade talent. A later class with more ranks per level than the starting class or a higher trade rank also unlocks any missing bonus talents once. Retraining after creation follows the [Guile retraining rules](https://spheresofpower.wikidot.com/using-spheres-of-guile).
- **Trade talent choices** appear under the tradition, or under **Spheres & Talents** for separately learned Vocation talents without a tradition. Pick one skill for Loner or Strongarm. A second copy covers the whole eligible list. The **Virtuoso skill** dropdown lets you choose a ranked Perform specialty, name an existing paid Perform row, or explicitly spend one rank to train a new specialty. Choosing one granted by Performance adds a missing skill row for free. Switching specialties keeps paid ranks and applies Virtuoso only to the current choice. **Skills** shows the best applicable modifier and its source above the saved base ability. Enable conditional uses such as Entertainer only for the relevant checks.
- **Packages & skill choices** appear when you learn a sphere. A tradition that grants the sphere shows these controls in its own panel. For [Faction](https://spheresofpower.wikidot.com/faction), Supply gives Appraise. Retainer offers Knowledge (local) or another relevant Knowledge or Profession skill. Add a named specialty on **Skills** if necessary. The package controls filter talent choices and update granted ranks without spending or refunding your paid ranks. **Advancement** links incomplete choices. **Add skill** puts a missing specialty on the sheet.
- **Package bonus talents** have their own free dropdown. Choose a regular function for each [Artifice](https://spheresofpower.wikidot.com/artifice) package, a regular matching talent for each [Performance](https://spheresofpower.wikidot.com/performance) package, or a qualifying formula for [Alchemy’s Formulae](https://spheresofpower.wikidot.com/alchemy) package. Expanded packages get their own picks. The grants appear in Advancement and on the printed sheet. They satisfy prerequisites without spending a talent or adding skill ranks. Existing purchases stay paid. If you already recorded a bonus as a purchase, archive that purchase before selecting it here.

- **Spheres → Casting tradition:** add a general drawback and complete the controls below its name. For [Oathbound Casting](https://spheresofpower.wikidot.com/casting-traditions#toc42), choose a sworn oath. The picker includes the five listed choices and the remaining [oaths](https://spheresofpower.wikidot.com/oaths#toc2) with GM permission. Artifice and Ritual have variable costs. Use **Times** for repeatable drawbacks and check additional conditions where applicable. The panel tracks credit for boons and spell points separately. Search for a missing choice to see why it is unavailable. Inactive selections stay saved and can reactivate when prerequisites return.

- **Spheres → Casting tradition → Boons → Drawback Feat** lists [feats](https://spheresofpower.wikidot.com/drawback-feats) you qualify for. Each pick uses two drawback credits and appears in Abilities as a granted feat. For example, Unsettling Casting unlocks No Cost Too Great. Taking that feat unlocks In Too Deep for a second boon. If you lose a prerequisite, the sheet keeps your choice and returns its credits until it qualifies again. The link beside each pick opens its rules. Enter prerequisite feats by their published names. For a custom metamagic feat, append `(Metamagic)`.

  The picker treats “Area Casting” in [Localized Arcana](https://spheresofpower.wikidot.com/drawback-feats#toc38) and [Secrets of the Land](https://spheresofpower.wikidot.com/drawback-feats#toc72) as **Area Bound**, the area restriction in the casting tradition list. It counts only expressly listed drawbacks for Rerouted Costs. Additional GM-approved exceptions require manual bookkeeping.

- **Forbidden Knowledge** grants 2 drawback credits for one lesser severance or 4 for one greater severance. Its effects remain active at zero strain. Select the severance under Oathbound Casting. Record GM choices and save outcomes there. Check Overview, Combat, Skills or Effects for the active restrictions. Explicit stat overrides still take precedence.
- **[Strain](https://spheresofpower.wikidot.com/strain#toc1)** has its own panel in **Effects** for characters with a permanent severance. Use **Track strain** beside the oath rules to open it directly. Choose the two abilities used at first level and record their combined damage and drain once. Use **Take strain** once per incident after saves. The threshold applies to that incident and the edge compares against the new total. Record additional GM-selected severances in the notes. Use **Heal strain** for other treatment or **7 days of rest** for natural recovery.

- **Spheres → Spheres & Talents:** learn base spheres alongside talents. The first Casting grant includes two magic talents once. Martial choices account for indexed fixed grants; check nonstandard packages against the linked tradition. Search general drawbacks and boons in Casting tradition. Open a sphere to choose a sphere-specific drawback, learn the required talent or feat, then assign it as the bonus. Removing the drawback restores its cost. Spell Points keeps the calculation editors under **Calculations & overrides**.

- Search **masterwork backpack** in Inventory or Containers. Equip the pack to gain +1 carrying STR. Select Small for a pack manufactured for a Small wearer. Volume is shown for reference only.

- **Inventory → Quality & material** on a catalog result lets you configure an item before buying. Expand an owned item to correct its material or masterwork status without spending coins. Keep the original weight, price and armor stats in the base fields. Custom materials require manual adjustments.
- **Skills → Armor and load** shows the calculation behind the check penalty. Masterwork and the **Armor Expert** combat trait each reduce a suit’s penalty by 1, down to zero. A masterwork chain shirt with Armor Expert has no penalty. Shields contribute separately, and a heavier load can still impose a larger penalty.
- **Weapon Finesse / Elephant in the Room:** eligible equipped weapons use the higher attack modifier by default. Pick STR or DEX in the item editor, or set a custom weapon's Finesse type. The attack line shows the actual ability used. This choice does not replace Strength for damage.

- **Overview → Character Details** edits the sheet directly. Race changes take effect immediately. Where offered, choose the **Bonus ability**. The **Racial** column shows preset adjustments and is editable only for **Custom**. Switching to a preset keeps custom numbers inactive until you return to Custom. **Not set** clears them. Use **Race setup** for Created movement traits and Created or Alraun size.
- **Abilities → Racial traits** shares the race picker with Overview. Select **Dwarf** or **Duergar** to see the base abilities and separate Pathfinder and Spheres options. The menu only offers exchanges that can still be paid in full. Remove a selection to restore the original abilities. For example, a duergar can trade Invisibility for Mindbender and still trade Enlarge Person for Ironskinned. Removing both brings back Cruel. Spent daily uses stay spent until restored or refreshed through Rest.
- Choose a trait’s benefits under its name. Further package choices appear in **Spheres**. Racial grants cost no trait, feat or talent slots. Sphere ranks are separate from paid ranks. Mark relevant metal or stone specialties for Craftsman or Tinkerer. Other circumstances such as creature type, light, terrain or material are reminders. Apply these bonuses when the conditions hold. Profession rows added by a selection remain available for any manual ranks you enter.
- Sources include the Pathfinder race entries for [dwarf](https://www.aonprd.com/RacesDisplay.aspx?ItemName=Dwarf) and [duergar](https://www.aonprd.com/RacesDisplay.aspx?ItemName=Duergar) and the [Spheres racial options](https://spheresofpower.wikidot.com/alternate-racial-traits#toc15). For Duergar Weapon Training, the racial page’s Deep Weapon Training and Dwarven Weapon Training are mapped to Deep Fighter Training and Dwarven Heritage in the [Equipment catalog](https://spheresofpower.wikidot.com/equipment-sphere).
- **Optional Rules** starts unchecked. One selection applies to the entire saved sheet, including companions. **Class not an animal** uses 4 + INT for qualifying classes. Check the class's 2 + INT designation for custom progressions. Enter the original total or leave zero for automatic calculation on qualifying classes. Rank budget overrides replace ordinary ranks only. Background skills add two restricted ranks per PC level. Job grants one rank total for Artistry, Perform or Profession. Elephant in the Room adjusts feat costs and adds Combat guidance; situational attacks remain manual.
- Click a section heading to collapse or restore it. Opening details or minimizing a panel preserves the order and columns. Only the panels below it in the same column shift to maintain spacing. Drag a header to insert the panel where the dashed outline appears. On mobile, hold the header still for 0.7 seconds until the gold outline appears, then drag. Swipe normally to scroll. During a drag, desktop keeps the dragged panel in your chosen column and balances the others by height. Escape or dropping outside the layout cancels the move. Keyboard: focus a heading and use Alt + Up/Down to reorder or Alt + Left/Right to change columns. Order, columns and collapsed sections save with the sheet.
- **Classes** starts empty. Choose a class in Character Details, set its level and add other classes as needed. Class tables supply BAB, base saves, class skills, hit dice, progression features and talent allowances. Incanter and Conscript offer specialization choices and show the bonus feats traded away through the updated grants. Custom classes retain manual progression inputs. Export a backup before replacing a class: replacement clears its specialization choices.
- **Effects** tracks conditions and timed modifiers. End removes a record; inactive and expired records also have a delete button. Blank duration is indefinite. Concentrate on Energize Body from the learned Enhancement talent in Spheres. It changes capacity only. Time does not pass on reload.
- In an ability or inventory record, add explicit modifiers to grant bonuses when unarchived or equipped and carried. Descriptive equipment text does not affect calculations. Check **Modifier sources** for suppression. [Details and limitations](docs/effects.md).

- Select the portrait to upload a replacement. The browser crops it to a square and saves a compressed copy. Use **Sections** to hide the sidebar and the current section button to reopen it. On narrow screens the drawer closes on selection, Escape or a tap outside.
- **Combat** lets you type or step current HP and nonlethal damage. Maximum HP uses class dice and Constitution; temporary HP comes from active effects. Use Restore to refill. Equipped weapons, Destruction, strike talents and supported special actions appear automatically. Defense components are read-only; clear a total override to resume calculation.
- **Overview** has ability components and a point-buy preview. Apply changes to copy the plan into base scores. Editing a score or modifier overrides it. Clear that input to resume calculation. Component editors and skill totals support the same convention.
- **Extra skill ranks from talents** appear with the sphere or trade tradition that grants them. For example, Skilled Sneak adds Stealth to ordinary Infiltration. Focused Study prompts for another Knowledge or Lore skill. Vocation specialties, Working Folk and Craftsman give ranks equal to Hit Dice. Choose the specialty on Spheres and use **Add skill** to put a missing row on Skills.
- **Skills** tracks ordinary, background and job allowances. Only enter ranks you spend in **Paid ranks**. Sphere ranks are free. For example, a character with 8 Hit Dice and 5 free ranks in Diplomacy can spend 3 more to reach 8. If you already spent ranks that put you above the cap, reduce that skill’s paid ranks to reassign the excess when retraining. Reset and undo affect only paid ranks. Turning an option off keeps your allocations and flags overspending. Armor and carried load affect penalties and speed.
- **Spheres** separates casting, martial and trade traditions. Choose spheres and their talents from local catalogs. Select a casting class or Basic Magic Training to reveal spell points. **Abilities** separates feats, racial options, class grants and other abilities. Talents are edited in Spheres, not copied to Abilities.
- **Advancement** derives standard feat and talent budgets. First level uses the full hit die. Later levels use half + 1 unless you enter a die roll. Choose HP or a rank per favored level. History notes are separate from calculated grants.
- **Inventory** searches equipment and containers. Add without payment or buy at list price with loose coins. Equip, unequip or delete directly on the row. Storage excludes weight and equipped modifiers but retains value. Container catalog entries include the empty container item. Wealth separates loose coins, inventory and total value. Adjust load via effects; existing legacy adjustments can be cleared.
- **Companions** keeps the hero selected. Choose a Conjuration form or Leadership cohort type on the companion card. Cards use average HP and show the reference stats, talents and current HP. Export includes all companions.
- **Tracking feats and talents:** Look in Abilities for granted feats and Spheres for granted talents. Choose a skill for Skill Focus. Advancement shows when and where you acquired each entry; multiclass grants with unknown character level show the class level under Unassigned. Edit learned records to correct their level or source. Granted entries follow their source and cost no selections.
- **Changing a build:** Restore a missing sphere grant or choose to spend a talent to keep the sphere. Explicitly deleting the sphere archives its linked talents; recover them in Spheres → Talents without a sphere. Clear Archived and assign the sphere. The recovery panel only appears when needed. Older saves without grant details keep their existing costs.
- **Coverage:** see [supported grants, passive bonuses and sources](docs/automation.md). Custom records and modifiers are available for choices outside the catalog.

## Saves, sharing and migration

IndexedDB autosaves characters for the current browser profile and site origin. The last selected ID is kept in local storage. A save conflict in two tabs raises a warning instead of overwriting newer data. Export unsaved changes before reloading.

**Keep JSON backups.** Site data can be lost when clearing storage, using private browsing or changing devices. Localhost and production have different origins. Use **Export → Download JSON** on the old address and **Characters → Import JSON** on the new one. Imported files create separate characters. Backups include portraits, links, notes and companions. Share only the information you intend to disclose.

For a readable copy, choose **Export → Print / Save PDF** and select the browser's PDF destination. Printing includes all sections independently of which panels are open. This format flows onto additional pages as the character grows. JSON is the editable exchange format. The app does not import the original PDF.

## Static automation interface

Scripts can generate a valid character from scratch with just `{"version":1,"hero":{"name":"Mara"}}`. Save the document as UTF-8 JSON and import it through Characters. The [integration guide](public/api/docs.md) covers optional fields, Python and JavaScript examples, named links and validation.

The deployed site exposes `/api/`, `/api/docs.md`, `/api/schema.json`, `/api/template.json` and `/api/examples/`. The separate HTML entry point exposes `window.Sheet` for temporary browser sessions. It has no access code for the human library. Both pages share the versioned input parser and arithmetic. Only the player page imports the IndexedDB adapter. These pages share an origin and do not provide a security boundary.

Run `npm run generate:api` after model changes and commit the generated schema and template. The tests check these artifacts against the source definitions.

## Development and verification

Use Node 24 and npm.

```sh
git switch dev
npm ci
npm run dev
```

```sh
npm test
npm run build
npx playwright install chromium
npm run e2e
```

The browser tests serve `dist` on localhost port 4173. If Chromium is already installed, set `CHROMIUM_PATH` to its executable instead of downloading it. Run `npm run preview` to inspect the production build locally. Keep the versioned import schema and migration path compatible with exported saves when changing the model.

The landscape and default ranger portrait are original generated illustrations. Cinzel and Source Sans 3 are bundled locally via Fontsource. Icons are from Lucide, with a custom compass mark.

### Advancement and play tools

- **Overview** sets class bonds, custom save bases, specializations and [Hedgewitch paths](https://spheresofpower.wikidot.com/hedgewitch#toc5). Select secrets and nested choices in **Advancement**. Changing level or retaining a path for Martial Hedgewitch keeps dormant selections. Spell points, shared pools, effective levels and source links follow the active choices.
- **Abilities** shows scoped class powers, racial replacements, class bonus feats and associated feats. Enable the optional utility talent exchange in **Optional Rules** if used.
- **Overview → Traits** starts with two picks, one per list. Search by name or list, then use either dropdown to choose, replace or clear a trait. Choose its benefits and skills directly below it. Changing the trait removes its follow-up fields. Open-ended choices such as a spell name accept text. Choosing a specialty can add a skill row with zero paid ranks.
- Open **Character drawback, allowance and records** to change the starting allowance or edit saved entries. A character drawback adds one pick and Additional Traits adds two. Old characters missing the allowance or showing zero start at two. Set **Starting traits** to zero here to keep a deliberate zero. Check any previous manual adjustments before adding a catalog trait.
- **Advancement** links unfinished choices and records multiclass level order. Aggregate budgets remain compatible with older saves. Assign existing bonus feats to their source in the feat editor to see the ordinary balance. **Spheres** separates unresolved talent prerequisites for manual review.
- **Companions** tracks [Conjuration](https://spheresofpower.wikidot.com/conjuration), [Leadership](https://spheresofpower.wikidot.com/leadership), [Beastmastery](https://spheresofpower.wikidot.com/beastmastery), familiars and animal bonds. Choose packages, bind each purchase once and review warnings when a source changes. Use the card reference for individual feats, equipment and exceptions.
- **Combat** shows pinned powers, talents and features. Spending and rest are explicit. Review the proposed changes and enter companion healing before applying a rest. Undo is available for the most recent quick action while the panel stays mounted and the affected balances are unchanged. Use **Effects** for timed modifiers.
- Catalogs include choices whose situational or campaign effects still need player adjudication. A review checkbox records that decision. A source link or effective class level does not imply every effect has been automated. Public rules are read by maintainer scripts only. Runtime calculations and the [script interface](public/api/docs.md) work from the static build.
