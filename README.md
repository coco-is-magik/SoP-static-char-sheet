# Spheres of Power character sheet

A static Pathfinder 1e / Spheres character manager based on the seven-page USoP form. Vue, TypeScript and Vite compile to HTML, JavaScript, CSS, fonts and images. All editing, storage, arithmetic, imports and printing run in the browser. No server functions, accounts, database service, external assets or API keys are required.

## Branches and Cloudflare Pages

- `main` is reserved for production. Its initial content is a standalone Hello World `index.html`.
- `dev` contains the sheet. Make changes here. A merge into `main` is a separate release decision.

For Git integration, keep **Production branch** set to **main**. To test the sheet independently, allow preview deployments from **dev**. Use the repository root and Node 24. Set the output directory to `dist`. While the two branches have different build requirements, use this build command so the production placeholder still works:

```sh
if [ -f package.json ]; then npm run build; else mkdir -p dist && cp index.html dist/; fi
```

A dev-only build uses `npm run build`. For manual hosting, upload the **contents** of `dist/` at the site root to a separate test project. Do not upload the source tree or private character backups. The app uses HTTPS browser APIs. Test via localhost or HTTPS, not by opening index.html directly from disk.

## During play

- Start with **Edit character**. Open the initial class to name it and enter levels, base attack bonus, caster level, skill rank allowance and hit die. Change the portrait to use your own image. The browser crops it to a square and saves a compressed copy.
- Select HP or spell points to edit totals, temporary points or a custom change. The + and − controls adjust current values by one. Temporary HP and conditions are separate reminders. Click armor class, initiative and speed for quick edits. On narrow screens, swipe the section bar or use its menu.
- **Overview** has ability components and a point-buy preview. Apply changes to copy the plan into base scores. Editing a score or modifier overrides it. Clear that input to resume calculation. Component editors and skill totals support the same convention.
- **Combat** holds attacks, defenses, saving throws, conditions and movement. **Skills** adds +3 for trained class skills. Enter armor penalties as positive numbers.
- In **Spheres**, open a sphere to link talents. **Abilities** also lists feats, features, boons, drawbacks and custom entries. Add full HTTP(S) wiki addresses for quick links. No wiki content is downloaded automatically.
- In **Advancement**, enter earned selections by budget. Set a budget, cost, level and acquisition source on an ability to track it. Free and archived records consume no selections. Level history is a journal. No advancement, prerequisites or bonus stacking are enforced.
- **Inventory** counts each item once. Value is in gp per unit, weight in pounds per unit. Choose a slot to equip it. Storage removes carried weight while keeping value. A container's factor affects its contents only. Count the bag itself as a separate item. Coin weight is optional. Net wealth adds gear, cash, valuables, loans receivable and other assets and subtracts debts.
- Load uses the standard PF1e Strength table, multiplied by the two chosen factors, then adds extra pounds to each threshold. Set factors explicitly for size, body type and other effects. Load never modifies combat stats automatically.
- **Companions** share the same editing tools. Use the return button above the portrait to go back to the hero. Export always includes the primary character and all companions.

## Saves, sharing and migration

IndexedDB autosaves characters for the current browser profile and site origin. The last selected ID is kept in local storage. A save conflict in two tabs raises a warning instead of overwriting newer data. Export unsaved changes before reloading.

**Keep JSON backups.** Site data can be lost when clearing storage, using private browsing or changing devices. Preview deployments and production have different origins. Use **Export → Download JSON** on the old address and **Characters → Import JSON** on the new one. Imported files create separate characters. Backups include portraits, links, notes and companions. Share only the information you intend to disclose.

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
