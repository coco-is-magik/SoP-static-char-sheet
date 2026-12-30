# Spheres character JSON v1

General casting features accept optional `choices` string maps, e.g. `{"category":"Drawback","source":"General drawback","name":"Oathbound Casting [DbH]","choices":{"Oath":"Oath against Harm"}}`. Use `"Times":"2"` for a second selection, or `"Daily Power":"yes"` for a Charged Spells condition. The sheet calculates credit independently of `cost`. Ineligible selections remain stored.

### Trade traditions

`Sheet.calculate().hero.tradeTraditions` lists the supported names. Set `details['Trade tradition']` to one name or the empty string to keep class skills. Choices use the same JSON format as other sheet details.

```js
Sheet.create({
  name: 'Jori',
  classes: [{ name: 'Rogue', level: 2 }],
  details: { 'Trade tradition': 'Thief' }
})
const start = Sheet.calculate().hero.tradeTradition
const bonus = start.choices.find(slot => slot.label === 'Adroit bonus')
Sheet.update({ details: { [bonus.key]: 'Infiltration: Light Touch' } })
const result = Sheet.calculate().hero.tradeTradition
```

The report is `null` until there is an active class, a known rank and a selected tradition. For a custom class, set `classes[i].choices['Skill ranks per level']` to a string such as `'5'` before INT. The ordinary `ranks` field is the total and does not determine trade rank.

Read `rank`, `count` (3 or 6), `multiclass` (extra picks), `grants`, `skills`, `increased` and `links` (associated ranks). For each unfilled entry in `choices`, use the returned `key` and an exact value from `options` as shown above. Recalculate after each pick. For a custom skill feat, set `details['Trade: Custom · Skill feat']` to its name. For `swaps`, choose one of the offered replacement skills or set the key to `''` to keep the +4 bonus. The skill rows in `hero.skills` include the class bonus that applies with at least one rank. Grants already appear in acquisitions and known spheres. Adding them again as purchases can spend additional talents.

### Sphere packages and Vocation

Read both `hero.tradeTradition` (when active) and `hero.sphereChoices` in the result of `Sheet.calculate()`. The first contains choices for trade grants. The second covers other spheres and standalone Vocation training. Each report has `choices`, `training`, `links` and `adjustments`. Set a returned choice key in `details`, then recalculate to discover dependent options. A fixed package appears in `training[].packages` without an editable choice. Each link gives its selected skill and rank grant. When a specialty has no skill row yet, add the matching skill with its usual ability and zero paid ranks.

```js
Sheet.create({ classes: [{ name: 'Rogue', level: 4 }], spheres: [{ name: 'Faction', origin: 'Skill' }] })
const pick = (label, value) => {
  const hero = Sheet.calculate().hero
  const choices = [...(hero.tradeTradition?.choices ?? []), ...hero.sphereChoices.choices]
  const slot = choices.find(c => c.label === label)
  if (!slot?.options.includes(value)) throw new Error('Unavailable choice ' + label)
  Sheet.update({ details: { [slot.key]: value } })
}
pick('Faction package', 'Retainer')
pick('Faction associated skill', 'Knowledge (local)')
```

Look for `bonus: true` in either report’s `choices` after selecting a package. Set the exact returned `key` in `details` to a string from `options`. Recalculate between picks because some packages share options. Each `training[].bonuses` lists the resulting grants, including fixed benefits. The same grants appear in `hero.acquisitions` and count for talent prerequisites. Keep them out of `features` to avoid spending a talent and adding ranks. A saved choice stops applying if the package or a prerequisite is lost.

A second Strongarm or Loner replaces the single choice with all eligible skills. Virtuoso needs a named Perform specialty with paid or sphere ranks. Conditional adjustments have a `condition` and a `key`. Set that detail to `'yes'` for the relevant check and clear it afterward. Calculated skill rows include `baseAbility`, effective `ability`, `abilitySource`, effective `ranks`, `classBonus` and `total`. Calculated rows also report `paidRanks`, `sphereRanks` and `excessPaidRanks`. For example, at 8 Hit Dice, 5 sphere ranks plus 1 paid rank give 6 effective ranks and spend 1. The saved `skills[].ranks` field stores **only paid ranks**. Keep it separate from the calculated total to avoid charging the player for free ranks. Paid ranks above the cap stay allocated until retrained. Package changes can invalidate a talent or skill choice without erasing the saved record.

A training link with a `talent` field identifies an additional skill grant. Make each selection through the returned choice key, including separate copies of repeatable talents. A named skill can have a grant before it has a row in `skills`. Add the row with zero paid ranks to report its check total.

### Drawback Feat

`Sheet.calculate().hero.drawbackFeatOptions` lists eligible `{ name, url }` choices for **one more** Drawback Feat boon. It returns an empty array when fewer than two drawback credits remain or no feat qualifies. Recalculate after each selection because one feat can unlock another.

```js
Sheet.create({
  name: 'Mira',
  classes: [{ name: 'Incanter', level: 1 }],
  features: [
    { name: 'Unsettling Casting [Cata. HB]', category: 'Drawback', source: 'General drawback' },
    { name: 'Verbal Casting', category: 'Drawback', source: 'General drawback' }
  ]
})
const options = Sheet.calculate().hero.drawbackFeatOptions
const pick = options.find(option => option.name === 'No Cost Too Great')
if (pick) {
  Sheet.update({ features: [...Sheet.get().hero.features, {
    name: 'Drawback Feat', category: 'Boon', source: 'Boon', choices: { Feat: pick.name }
  }] })
}
```

A qualifying pick appears once in `hero.acquisitions` with `source: 'Drawback Feat'` and `granted: true`. It spends two drawback credits and no ordinary feat slots. Unknown or ineligible choices stay in the saved boon without spending credit or granting prerequisites.

Use published names for feats and talents. For custom feats include the type in parentheses, e.g. `(Metamagic)`. Record additional class abilities as `Class feature`, `Archetype feature` or `Special ability`. For abilities without dedicated fields, a special ability named `Technique: Agonizing Draw` records a known technique and `Spell: Light` records a spell. A `Tradition` feature named `Arcane (CL 1)` records another casting tradition for theurge prerequisites. Record `Shared casting effect` as a special ability if the traditions can produce the same effect.

### Innate Curse

For a custom tradition, put the hindrance and any follow-up selections on the drawback. The saved key `'Oracle curse'` identifies the source of the hindrance. It grants no Oracle class feature and leaves a separate class curse unchanged. Read `innateCurse.mode` for `Hindrance only` or `Curse Mastery`. The latter unlocks benefits at MSB, including later penalty reductions. Use `drawbackUrl` for the casting rules and `url` for the full curse reference.

```js
Sheet.create({
  name: 'Rin',
  classes: [{ name: 'Incanter', level: 6 }],
  details: { 'Casting tradition': 'Custom' },
  features: [
    { category: 'Drawback', source: 'General drawback', name: 'Innate Curse [Apoc]',
      choices: { 'Oracle curse': 'Tongues', 'Combat language': 'Aklo', 'Second language': 'Infernal' } },
    { category: 'Feat', name: 'Curse Mastery' }
  ]
})
const curse = Sheet.calculate().hero.innateCurse
```

Without the drawback, `innateCurse` is `null`. Otherwise read `options` for eligible names and `fields` for the current follow-up choices. Each field has a `key`, a `value` and optional `options`. Check `active` and `issue` for incomplete or conflicting picks. The result includes `msb`, `hindrance`, `mastery`, unlocked `benefits`, `spellLevels`, bonus `spellPoints` and the rules `url`. The example's second language needs Curse Mastery and MSB 5.

For a preset or a Casting Blockage severance that supplies Innate Curse, use `details['Innate Curse']` and prefix the remaining field keys with `Innate Curse · `. For example, set `details['Innate Curse'] = 'Elemental Imbalance'` and `details['Innate Curse · Element'] = 'Fire'`. Keep these separate from saved custom drawback choices.

### Sworn oaths and persistent effects

Use the hero's `oaths` and `oathBoons` arrays. Both default to empty. A character can swear an oath without a casting tradition. Companions cannot swear oaths independently.

```js
Sheet.create({
  name: 'Rin',
  classes: [{ name: 'Incanter', level: 6 }],
  oaths: [
    { name: 'Oath of Forbidden Knowledge', choices: { Severance: 'Cognitive Block' } },
    { name: 'Oath against Harm' }
  ],
  oathBoons: [{
    name: 'Imbued Spell', apparatus: { power: 'Deflection' },
    funding: { 'Oath against Harm': 4 }
  }]
})
const { oathLedger, persistentEffects } = Sheet.calculate().hero
// Suppress just the apparatus. Keep its allocation and other saved boons.
const boons = Sheet.get().hero.oathBoons
boons[0].suppressed = true
Sheet.update({ oathBoons: boons })
```

- Read `hero.oathLedger.availableOaths` for unused names and `availableBoons` for definitions, minimum cost (`cost`), maximum cost (`max`) and choice prompts. Check funding and eligibility in the calculated rows. Use each oath name once. `choices` uses the same terms as the corresponding casting focus below, with the name supplied by `name`. Both records support `notes`.
- Set oath `status` to `Kept` (default), `Broken`, `Lapsed` or `Forsworn`. Set boon `choice` to the selected effect or target and `points` to the cost for variable-price boons. Split `funding` across exact oath names using whole points. Integral Oath funds itself through its selected oath. Keep the saved choices and assignments through a breach. Update the complete array, preserving generated boon IDs.
- Read `earned`, `committed`, `remaining`, `activePoints` and `cap` on the ledger. When `uncapped` is true, `cap` tracks the full pool. Inspect each oath's `spent`, `remaining`, `defiance` and `issue`, and each boon's `active`, `issue`, `suppressed` and `modifiers`. The Drawback boon contributes `drawbackCredits` to the casting tradition. For Forbidden Knowledge, read `severance` and `strain` on the ledger even without a casting focus.
- `hero.persistentEffects` is a calculated view. Change the original oath, boon or drawback to update it. Never copy these entries into timed conditions. Suppression keeps the boon's points committed.

#### Imbued Spell

- Read `hero.oathLedger.apparatusCatalog` for `powers`, `examples` and [apparatus rules](https://spheresofpower.wikidot.com/magical-items#toc115) links. Each power supplies its `name`, `sphere`, `initial` complexity including duration, `help`, rule URLs and any `field`, `options` or `increase` label.
- Set `apparatus.power` to an exact name. For example, `apparatus: { power: 'Armored Magic', choices: ['Shield'] }` costs 6 complexity. `personal: true` reduces the range to personal where possible. Set `increase` for extra fast healing, immunities or traits. Use `choices` in display order, one string per selection. Use an empty string for an unfinished choice.
- For [Energize Body](https://spheresofpower.wikidot.com/enhancement#toc21), use `apparatus: { power: 'Energize Body', personal: true }` for complexity 7. Add `increase: 1` to fully suppress exhaustion for 1 additional complexity. Powers with `binaryIncrease` accept only 0 or 1. Omit the power's `includedTalent` from added talents.
- Optional `apparatus.talents` entries take `name`, `advanced` (default false) and additional `spellPoints` (default 0). Use talents from the same sphere. Check prerequisites, targets and special costs with the GM. For exceptions, set a signed `apparatus.adjustment` and a nonempty `apparatus.reason`.
- Inspect the calculated boon's `casterLevel`, `choice`, `complexity`, `maxComplexity`, `issue`, `modifiers` and `apparatus.parts`. Guided effects derive their own name, complexity and supported bonuses. Supply only additional adjustments in the saved boon's `modifiers`. Conditional benefits and added talent effects may require manual tracking.
- To use a custom effect or published example, omit `apparatus` and supply `choice`, `complexity` and any `modifiers` on the boon. An exact published name adds a reference link. Saved custom fields are retained while a guided power is selected.

### Oathbound Casting

Set `choices.Oath` to the [published name](https://spheresofpower.wikidot.com/oaths#toc2) of the oath already sworn. [Oathbound Casting](https://spheresofpower.wikidot.com/casting-traditions#toc42) uses this as its focus. This selection awards casting drawback credits only. If a sworn oath of the same name exists, its terms take precedence and its status can suspend casting. The shared severance applies once. For Artifice or Ritual, set `Tier` to `"1"`, `"2"` or `"3"`. For the first Ritual tier, `Sacrifice: "yes"` applies the 24-hour maximum HP reduction until cleared.

```js
Sheet.create({
  name: 'Mira',
  classes: [{ name: 'Incanter', level: 6 }],
  features: [{
    category: 'Drawback', source: 'General drawback', name: 'Oathbound Casting [DbH]',
    choices: { Oath: 'Oath of Forbidden Knowledge', Severance: 'Cognitive Block' }
  }],
  strain: { abilities: ['INT', 'WIS'], damage: 0, abilityDamage: 0 }
})
Sheet.update({ strain: { damage: 6 } })
const { oathboundCasting, stats } = Sheet.calculate().hero
```

Read `hero.oathboundCasting` for `focus`, `drawbackCredits`, `spellcraftDC`, `restriction`, `suspended` and `vulnerability`. It is `null` without a valid focus. Use `choices.Suspended = 'yes'` to mark a loss of spellcasting, then clear it after atonement or an 8-hour change of focus. This is a play reminder. Spell points and character progression remain intact. The legacy `hero.oath` field describes the same drawback for older scripts. Its `points` value always means casting drawback credits.

For Forbidden Knowledge use a [severance name](https://spheresofpower.wikidot.com/strain#toc10) without book tags. Lesser grants 2 credits and greater grants 4. The first eligible selection applies once, including at zero strain. Read `oathboundCasting.severance.effect`, `oathboundCasting.severance.notes` and `stats.Concentration`. The two distinct strain abilities can be CON, INT, WIS or CHA. Use `abilityDamage` for their combined damage and drain. Set `damage` to the accumulated strain total. The partial update merges strain fields. Record additional severances in `strain.notes` and persistent insanity in `strain.insanity`. Calculated `oathboundCasting.strain` includes score, edge, threshold and recovery per week after choosing the abilities.

Use `Detail` for an imposed drawback, substance, belief or other GM choice. For Severed Senses set `Loss` to Blinded, Deafened, Hand, Both hands, Fly, Swim, Climb, Burrow or Other sense or limb. Set `HeavyClothing`, `Fatigued` or `Suppressed` to `"yes"` when applicable. Defeatism uses `Stacks` as a whole-number string. Phobia and Isolation Terror accept `Fear` values Shaken, Scared or Frightened.

### Sphere drawbacks and equipment

Use `category: "Combat talent"` for Equipment and Shield talents. For Armored Deflection or Armored Defense, equip an Armor item with `slot: "Armor"` and e.g. `stats: {"AC":"6"}`. Keep the base AC separate from an optional item modifier such as `{"target":"Armor class","type":"Enhancement","value":2}`. A custom item's Armor or Shield modifier can also supply its base bonus. A manual modifier on the talent itself replaces its automatic bonus for that target.

`calculate().hero.defensiveTalents` is null when no supported talent is active. Otherwise it reports `talents`, `bab`, `armor`, `shield`, `half` (worn armor rounded down after halving), `cap` (at least 1, otherwise BAB divided by 3 and rounded down), `armoredBonus` (the lower value), `scaling` and `notes`. Use `hero.stats` for totals and `hero.modifiers` for individual adjustments. Maneuver-specific CMD bonuses appear in the notes only.

Optional actor `details` keys are `Force Redirection Technique` (`"STR"`), `Suspend Unarmored Training` and `Suspend Balanced Defense` (`"yes"`). Clear a key to turn the option off. `Force Redirection scaling` accepts `"Climb"` or `"Swim"` and `Unarmored Training scaling` accepts `"Acrobatics"`. Each defaults to `"BAB"` and falls back to it when a selected skill ceases to be a class skill.

A sphere drawback is a feature with `category: "Drawback"`, `source: "Sphere drawback"` and `sphere` referencing its sphere. On a purchased talent or feat, optional `drawbackId` references that feature by ID or unique name. Keep its normal budget and cost. Active matching credits reduce calculated spending; removing a drawback restores the cost.

For a backpack set `stats.Masterwork` to `yes` and optionally `stats['Pack size']` to `Small`. Calculated equipment `carryingStr` is the potential bonus; only worn packs contribute and duplicates do not stack.

Keep original unit weight, value and stats on items. Optional string keys under `items[].stats`: `Material` (Darkwood, Mithral, Darkleaf cloth, Adamantine, Dragonhide, Cold iron, Alchemical silver or Custom), `Custom material`, `Masterwork` (`yes`), `Finesse` (Finesse, Agile or Neither) and `Attack ability` (STR or DEX). Blank restores defaults. Calculated `equipment` rows report adjusted unit values, stats, label, intrinsic attack and damage adjustments and armor DR by item ID, including stored items. Only active weapons contribute attacks.

For sized equipment, `stats["Made for"]` (backpacks: `stats["Pack size"]`) defaults to the character's effective size. Set `Medium` to use the entered weight without size scaling. `equipment[].weight` includes material, size, active Lighten and item weight multipliers, before quantity, storage and container factors. Original values remain in `items`.

Example condition: `{"rounds":10,"modifiers":[{"target":"Item weight","itemId":"Longsword","value":0.5}]}`. Use a local item ID or unique name. Blank is unassigned. Nonnegative multipliers stack multiplicatively; zero makes the row weightless. This does not grant armor bonuses.

Example condition: `{"name":"Lighten","rounds":10,"lighten":{"itemId":"Longsword","size":"Small","cl":3,"mode":"Weightless"}}`. Supply the item's ID or unambiguous name on the same actor; blank means unassigned. `size` describes the object, independently of fit. `cl` is an integer from 1 to 1000. `mode` is `Half`, `Weightless` or `Float`. Insufficient CL leaves the weight unchanged. Only the strongest eligible active effect applies per row. The initial spell point is tracked by the caller.

Calculated `hands` reports total, used, free, over and held rows. Optional inputs: `nums.Hands` (default 2), equipped item `stats.Grip` (string hand count, blank for auto), `details['Custom size']`, `ancestry.size` for Created, and `classes[].choices.Archetype` (e.g. `Martial Thaumaturge`). Stored tradition and casting preferences can be inactive. Starting traditions use class row order.

To create a sheet with any script, write a UTF-8 file named `hero.usop.json` containing:

```json
{ "version": 1, "hero": { "name": "Mara" } }
```

That is a complete, importable input. Hand it to the player for **Characters → Import character** on the main site. Each import creates a new local copy. You can create files offline with no library or browser.

**Export → Download .char** writes the active version 1 sheet as UTF-8 JSON, including embedded portraits and all companions. A `.char` import preserves sheet-local IDs and assigns a new hero ID only on a library collision. Legacy JSON imports continue to assign new actor IDs and remap companion links. Neither format includes other sheets or browser storage metadata.

## From scratch in Python

```python
import json
from pathlib import Path

sheet = {
    "version": 1,
    "hero": {
        "name": "Mara",
        "race": "Human",
        "classes": [{"name": "Conscript", "level": 3, "bab": 3}],
        "abilities": {"STR": 16, "DEX": 14},
        "hp": 23, "maxHp": 28,
        "nums": {"Gold": 40, "AC Armor": 4},
        "items": [{"name": "Rope", "qty": 2, "weight": 10, "value": 1}]
    }
}
Path("Mara.usop.json").write_text(json.dumps(sheet, indent=2), encoding="utf-8")
```

## Static resources

Read these files with GET under `/api/` on the site. These are ordinary static files. There are no HTTP write, calculation or storage endpoints.

- [Template](./template.json) contains a blank sheet with every standard skill and no IDs.
- [Schema](./schema.json) describes accepted inputs in JSON Schema draft 2020-12.
- [Basic hero](./examples/hero.json) and [hero with companion](./examples/party.json) are ready to import.
- [Browser workspace](/api/) runs locally in the current tab. Reloading clears its session. It never opens the player's saved characters.
- This guide at `/api/docs.md` is plain Markdown.

Visiting `/api/` or the main sheet online installs a browser service worker on supported HTTPS or localhost builds. Once active, it can serve this workspace, the examples, schema, template and guide offline in the same browser profile. Export your temporary document before leaving. A standalone script making HTTP requests outside that browser needs a connection or its own saved copies of the files.

To populate the template with JavaScript, run this on the same origin or use an absolute URL in a script with fetch support.

```js
const response = await fetch('/api/template.json')
if (!response.ok) throw new Error('Could not load template')
const doc = await response.json()
doc.hero.name = 'Rill'
doc.hero.details.Race = 'Elf'
doc.hero.scores[0].base = 14
doc.hero.skills.find((s) => s.name === 'Perception').ranks = 3
const fileContents = JSON.stringify(doc, null, 2)
```

## Input conventions

- Require numeric `version: 1`, `hero` and a string `name` for each character. An empty name is allowed. Optional `companions` is an array with the same character fields. Omit IDs. The sheet assigns them automatically.
- Omitted fields get defaults including six base scores of 10, no class, 35 skills, and five selection budgets. Supplied lists replace the defaults. Use the template to edit individual default skills. `skills: []` intentionally removes all skills.
- `classes` uses exact picker names. Example: `{"name":"Incanter","level":3,"specializations":["Sphere Specialization","Channel Energy"],"choices":{"Sphere Specialization":"Destruction","Channel Energy":"Positive"},"rolls":{"2":5}}`. Order determines first hit die and Incanter activation. Set `details["Casting ability"]` to an ability abbreviation. Class fields `bab`, `cl` and `hd` are fallback inputs for custom classes. Original rank totals and legacy overrides are retained.
- `Sheet.calculate().hero.combatActions` lists the hero’s actions in timing order. Each row has `type`, `name`, `source`, `note` and `url`. Exclude `core: true` to omit Pathfinder basics and `type: "Check timing"` to skip unclassified or passive entries. This is a reference, so callers must still check costs, triggers and circumstances. To add a custom action, use a feature such as `{"category":"Special ability","name":"Signal the lookout","cost":0,"choices":{"Action":"Swift"}}`. Set a feature’s `choices.Action` to override its timing, or clear it to restore automatic timing. No pin is required.
- `calculate()` returns derived `classes` (including grants), `hitPoints` (`max`, `temporary`), `casting`, `spheres`, `attacks`, `blended`, `pools` and companion `reference` summaries. Use `hp` and `nonlethal` for current values. `maxHp` is a fallback without a die; legacy `tempHp` is retained, not added. Use an active condition targeting `Temporary HP`. New modifiers also include `Maximum HP`, `Attack`, `Damage` and `Extra lb`.
- Sphere `origin` of `Magic`, `Combat` or `Skill` normally charges a selection. `Granted`, `Tradition` and omitted origins are free. Standard talent and feat earnings are derived. `ancestry.alternate` holds selected replacement names. For a companion use `details.Source` of `Conjuration` or `Leadership` with `details.Form` such as `Biped` or `Warrior` respectively.
- The [Equipment sphere](https://spheresofpower.wikidot.com/equipment-sphere) includes its first talent. Use `{"name":"Equipment","origin":"Combat"}` in `spheres` and give each purchased feature `category: "Combat talent"`, `sphere: "Equipment"` and `budget: "Combat talents"`. The row costs zero and each purchase defaults to one, including the first. Reserve `cost: 0` for actual grants.
- `race` and `alignment` set `details.Race` and `details.Alignment`. `abilities` sets base scores by uppercase abbreviation. These shortcuts take priority over matching native fields. A native `scores` array must contain six objects in STR, DEX, CON, INT, WIS, CHA order. Each score accepts base, racial, enhance, misc and temp numbers. Use an empty string to clear a manual total or mod.
- Use numbers for `hp`, `maxHp`, `tempHp`, `sp`, `tempSp`, class levels, ranks, quantities, weight and value. Use strings for `details` values, attack descriptions and sphere `cl` and `dc`. Use booleans for checkboxes.
- `calculate().hero.acquisitions` combines automatic grants and recorded feats/talents with `name`, `category`, `level`, `source`, `granted`, `active` and `archived`. A blank level means the character level is unknown. Do not copy grants into `features`. For a learned Skill Focus, use `category: "Feat"`, `name: "Skill Focus"` and `skillId` (skill ID or unique skill name on input). Preserve `details` for racial choices and `spheres[].grantSource` and `grantTradition` for source-bound sphere records.
- `nums` holds numeric inputs such as Gold, Silver, Copper, Platinum, Speed, AC Armor, CAM and Spell points Base. `overrides` maps total names such as Armor class, Initiative and Spell points to numbers. Omit an override to calculate the value.
- Use `features` for talents, feats and other abilities. A feature can carry `category`, `source`, `book`, `level`, `wiki`, `notes`, `sphere`, `budget`, `cost` and `archived`. A missing budget means free. Otherwise cost defaults to 1. Archived records do not count toward spending.
- Link `features[].sphere` to a sphere, `features[].budget` to a budget and `items[].container` to a container. Use an exact, unique name on the same character or its row UUID. Empty string means unlinked. Full exports use UUIDs. Keep existing row IDs when editing those files.
- `items` use `qty`, pounds per unit in `weight`, and gp per unit in `value`. A stored item retains value and adds no load. A container's `factor` multiplies the carried weight of its contents.
- Validation checks types, unknown fields, duplicate row IDs and references. The schema checks structure. Use the page for reference checks and arithmetic. Game legality, prerequisites and progression remain up to the player.

### Common keys in the native fields

These keys are case-sensitive. Custom keys in the maps are preserved but only recognized keys drive the display and calculations.

| Map         | Use                                    | Keys                                                                                            |
| ----------- | -------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `details`   | Identity                               | Player, Campaign, Race, Alignment, Deity, Size, Languages, XP, Next level XP                    |
| `details`   | Magic                                  | Casting ability, Practitioner ability, Caster level, Casting tradition, Martial tradition       |
| `nums`      | Currency and assets                    | Platinum, Gold, Silver, Copper, Valuables, Loans owed to you, Debts, Other assets               |
| `nums`      | Movement in feet                       | Speed, Armored, Swim, Fly, Climb, Burrow                                                        |
| `nums`      | Defense                                | AC Armor, AC Shield, AC Dodge, AC Natural, AC Deflection, AC Size                               |
| `nums`      | Magic                                  | Spell points Base, CAM, Spell points Bonus, MSB Base, Spell save DC Half CL, Talent save DC PAM |
| `nums`      | Capacity                               | Size factor, Capacity factor, Extra lb                                                          |
| `overrides` | Load thresholds and effective Strength | Light, Medium, Heavy, Strength                                                                  |
| `overrides` | Skill rank budget and computed totals  | Ranks, plus any key in `Sheet.calculate().hero.stats`                                           |

## Presets, modifiers and game time

Version 1 accepts optional `ancestry` (a preset snapshot), `languages` (`name`, `source`), and legacy `body`. Free-text race alone never applies a preset. When ancestry is present, it replaces manual racial scores, size components, size factor, body and movement without deleting their stored values. `nums["Carrying STR"]` adds to real Strength before `overrides.Strength` takes precedence.

`optionalRules` is one top-level object shared by the hero and companions. Omitted flags are off. `Sheet.setRules({backgroundSkills:true,jobSkillPoint:true})` replaces the selection. The other boolean keys are `classNotAnAnimal`, `elephantInTheRoom`, `traitExchange` and `extraCampaignTrait`. `classes[].twoPlusInt` overrides class eligibility. `calculate()` includes `rankBudget` (unrestricted `left`, plus restricted allowances and usage), `size`, `body` and `movement`. Actor `layout` optionally stores tab names mapped to `order`, `closed` and optional `right` arrays of panel titles. The latter identifies the right column at desktop widths. Older orders without it use alternating columns.

For Created use `ancestry.creation`, e.g. `{"Legs":2,"Wings":2}`. Legs, Wings, Fins, Burrow and Climber are nonnegative integer counts totaling at most four. Physical modifiers only contribute on running conditions: `Size` uses signed whole category steps, `Body` uses 1 for quadruped or -1 for biped (last active wins), and `Speed`, `Armored`, `Fly`, `Swim`, `Climb`, `Burrow` adjust feet. Armored follows adjusted land speed before its own adjustment. Effects never rewrite the racial base.

Items, features and conditions accept a `modifiers` list: `{"target":"Carrying STR","value":1,"type":"Untyped"}`. Use `Capacity` for positive factors and `Skill: Perception` for a named skill. See the schema for targets and types. Equipped items must be carried and have positive quantity; features must not be archived. Running conditions contribute until ended or expired. A blank `rounds` means indefinite; `concentrating` pauses the clock and `extend` sets the number of rounds purchasable for one SP.

Hero session example:

```js
Sheet.create({ name: 'Mara', sp: 1, abilities: { STR: 14 }, items: [{ weight: 150 }] })
Sheet.applyRace('Human', 'WIS')
// All published presets in the editor use the same names here, including Cecaelia (Spheres).
// Primitive Human accepts STR, DEX or CON. Created accepts any ability like Human.
const id = Sheet.energize(5).hero.conditions.at(-1).id
Sheet.calculate().hero.load // Light; see hero.modifiers for applied and suppressed sources
Sheet.maintain(id) // spend one current SP for 50 rounds, or use Sheet.end(id) instead
Sheet.advance(50) // positive whole rounds; Heavy again
```

## Browser API

Wait for `window.Sheet` on `/api/`. All methods are synchronous and use one temporary document per tab.

```js
const api = window.Sheet
api.create({ name: 'Sel', abilities: { DEX: 16 } })
api.update({ hp: 12, maxHp: 15, nums: { Gold: 20 } })
const report = api.validate()
const totals = api.calculate()
const documentCopy = api.get()
const json = api.export()
```

| Method                    | Behavior                                                                                                                                                                                                           |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `create(heroFields = {})` | Start a fresh character and return a full document.                                                                                                                                                                |
| `load(document)`          | Read a versioned object or JSON string, expand defaults and replace the current document. Returns a full document.                                                                                                 |
| `get()`                   | Return an independent copy. To edit companions, change this copy and pass it to load.                                                                                                                              |
| `update(heroFields)`      | Patch the hero only. Merges keys in details, nums and overrides. Other fields, including lists, replace their prior values. Returns a full document.                                                               |
| `validate(document?)`     | Return `{valid, errors}` for the supplied document or the loaded sheet.                                                                                                                                            |
| `calculate(document?)`    | Return hero and companion summaries with level, abilities, stats, skills, budgets, point buy, wealth and load. Uses purchased scores when available. Point-buy spending is null for scores outside the 7–18 table. |
| `export()`                | Return the full loaded document as JSON text for writing to a file.                                                                                                                                                |

Validate and calculate do not modify the loaded document. On invalid input, create, update, load and calculate throw a `SheetError` with an `errors` array and keep the last good sheet. Each issue contains a code, a path array using zero-based indexes, and a message. For example:

```json
{
  "valid": false,
  "errors": [
    {
      "code": "custom",
      "path": ["hero", "items", 0, "container"],
      "message": "No matching name or ID on this character."
    }
  ]
}
```

## Browser controls

Set `#character-input` to your JSON text. Click a button and read the JSON text in `#character-output` via its value property.

- `#create-character` resets the current sheet. `#import-character` opens the file chooser for `#character-file`.
- `#load-character` loads the input and returns its full normalized document.
- `#validate-character` and `#calculate-character` inspect the text in the editor.
- `#export-character` loads the editor text and downloads the expanded character file, including companions.

Editing the textarea alone does not change the loaded JavaScript document. Use Load before calling methods that read the current sheet. Exported files contain notes and any portraits. Share them only with intended recipients.

### Class powers and saves
Read `Sheet.calculate().hero.powers` for scoped effects, effective levels, dice, pool keys and DCs. `hero.saves` separates class contributions, Divine Grace, legacy inputs and overrides. Custom class rows accept string bases in `choices.Fortitude`, `choices.Reflex` and `choices.Will`. A manual Divine Grace bonus can be retained with `details["Divine Grace"] = "Manual"`.

### Companion roster
Create the hero first. The API fills available Conjuration, Leadership (Cohort) and Faction (Retainer) slots on create, load or update. Use the returned document to configure each recipient. Keep its generated ID and source fields.

```js
const party = Sheet.create({
  name: 'Ira',
  classes: [{ name: 'Incanter', level: 8 }],
  spheres: [{ name: 'Conjuration' }, { name: 'Leadership' }, { name: 'Faction' }],
  details: {
    'Leadership package': 'Cohort',
    'Faction package': 'Retainer',
    'Faction associated skill': 'Knowledge (local)',
  },
  features: [{ name: 'Extra Companion', sphere: 'Conjuration' }],
})
const summons = party.companions.filter(c => c.details.Source === 'Conjuration')
summons[0].details.Form = 'Biped'
summons[0].features.push({
  category: 'Companion talent', name: 'Altered Size (form)', choices: { Option: 'Decrease' },
})
party.hero.features.push({
  category: 'Feat', name: 'Variable Size (Companion)',
  budget: party.hero.budgets.find(b => b.name === 'Feats').id,
  choices: { Companion: summons[0].id },
})
summons[1].details.Form = 'Quadruped'
const ally = party.companions.find(c => c.details.Source === 'Leadership')
ally.name = 'Beryl'
ally.details.Form = 'Warrior'
ally.details.Race = 'Dwarf'
ally.details['Martial tradition'] = 'Custom'
ally.features.push({ category: 'Feat', name: 'Iron Will' })
const courier = party.companions.find(c => c.details.Source === 'Faction')
courier.details.Form = 'Courier'
Sheet.load(party)
const result = Sheet.calculate()
const warrior = result.companions.find(c => c.name === 'Beryl')
console.log(warrior.reference.saves, warrior.reference.attack)
```

- Read `result.roster` for grants, recruitment limits, available retainer jobs, unassigned purchases and indexed warnings. Cards retain their document order. Skip entries with `active === false`. These cards keep their choices while a grant is unavailable. Preserve them when saving. Use `Sheet.get()` for the editable file.
- The calculated `reference` has `hd`, `maximum` (chart HD limit), `scores` in STR, DEX, CON, INT, WIS, CHA order, `absent` for missing abilities, `saves` in Fortitude, Reflex, Will order, `bab`, `attack`, `ac`, `touch`, `flat`, `cmb`, `cmd`, `hp` (maximum), `temporary`, `featSlots`, applied `feats` and conditional `notes`. Current HP is the card's saved `hp` field. A null feat limit indicates a manual or unconfigured card. For chart creatures use the reference for attacks and combat values.
- Set `details['Increase 4']` to an ability such as `'STR'`, then use 8, 12 and so on. Cohorts can set `nums['Cohort HD']` below the cap, `details['Enhancement 0']` for the first enhancement and `details.Squad = 'yes'` when eligible. Bind a Talented purchase with `choices.Cohort` equal to the selected card ID. Faction's `details.Role` is the cost as a string such as `'2'`. Pick the role from `roster.jobs` for the selected profession. Expert and Driver use `details.Specialty` for the ability at 15.
- Set `details.Archetype` and optionally pipe-separated `details.ExtraArchetypes`. Add `{ category: 'Companion talent', name: 'Bestial (form)', choices: { Option: 'Bite' } }` to the recipient's features for a free selection with an available head. For a purchased form use its exact name and the hero feature ID in `choices.Purchase`. Check existing assignments first. The only eligible summon can already have an automatic assignment. A purchase applies once.
- For a Conjuration companion, read `reference.archetypes.selected`, `active`, `inactive` (reason by name), `issues` and `trades`. The first compatible selections in saved order apply. Incompatible entries remain saved. Resolve reported conflicts before summoning. Check `trades.canBattle`, `canImplement`, `canTradeSpecial` and `canTradeAttacks` before changing an exchange. The matching `battleReason`, `implementReason`, `specialReason` and `guileReason` identify other claims on those abilities.
- Look up a saved feature ID in `reference.inactiveForms` or `reference.inactiveFeatReasons` for a reason when a pick is blocked. `reference.sizeNotes` explains unresolved choices, suppression and size limits by form ID. For Altered Size use `choices.Option` of `Increase` or `Decrease`. A Mage uses its original free pick for Magical Companion. Its Beast pick or a linked purchase can supply Altered Size.
- For a PC feat such as `Tabulated Mind`, add a `Feat` to `hero.features` and use the hero’s `Feats` budget ID. Only a caster paying for a designated Companion feat needs `choices.Companion`. The example above gives one summon Variable Size. Set `details.SuppressSize = 'yes'` on that summon to suppress Altered Size. Its `details.Size` is the base size. Read `reference.size` for the effective size.
- Read `reference.companionOptions` for eligible, unclaimed Conjuration Companion feats. For a companion-paid feat, push a `Feat` onto the recipient's `features`. The chart assigns its own feat budget. `reference.casterFeats` lists feats the caster paid for. `reference.inactiveFeats` and `reference.drawbackFeats` contain local feature IDs.
- Set `details.Race` on cohorts and retainers. Set `details.Racial` to an ability such as `'DEX'` for a flexible bonus. Human retainers already have their bonus in their profession scores. Read `reference.racialSummary` to check the adjustments.
- On a chart-based companion, use the card’s own `details['Casting tradition']`, `details['Martial tradition']`, `details['Trade tradition']`, `spheres`, `features` and budget IDs. See `reference.training` for tradition eligibility and the calculated card’s `budgets` for totals. Each Extra Magic Talent, Extra Combat Talent or Extra Skill Talent is a separate feat. A sphere drawback has `category: 'Drawback'`, `source: 'Sphere drawback'` and the local sphere ID in `sphere`. Link the granted feat or talent using its `drawbackId`. Save the document returned by `get()`. The calculated HD row only exists during calculation.
- Read `bound` on calculated companions. The [Bound Creature](https://spheresofpower.wikidot.com/casting-traditions#toc288) card has an empty `summonOptions` list. Roster sync manages its bond.
- For Martial Companion, set `details.Archetype` to `'Martial Companion'` and `details.Practitioner` to `'INT'`, `'WIS'` or `'CHA'`. Set `details.Battle = 'yes'` to trade base attacks for Battle Creature. The bonus form appears in `reference.bonusForms` without a saved talent row. Set `details.Weapon` and `details.Secondary` to proficient weapon names. An omitted primary weapon defaults to Dagger during the exchange and an explicit empty string selects None. Clear `details.Battle` to restore the base attacks. Read `reference.attack` for the resulting attack line. A separate Battle Creature pick brings `reference.battleForms` to 2, sets `reference.fighterLevel` to HD and opens the martial tradition option. For a free second pick, add `{ category: 'Companion talent', name: 'Battle Creature (form)' }` to the card when its free slot is available. Alternatively, a Biped with `details.Archetype = 'Warrior'` receives both picks automatically. Warrior and Martial Companion both replace Multiattack and cannot stack. Set `details['Martial tradition']` on the recipient to a preset name or `'Custom'`, or leave it empty to keep proficiency with all martial weapons. Read `reference.training.Combat` for combat talent progression and `reference.training.martial` for martial tradition eligibility.
- Skillful Companion uses `details['Skillful Companion 1']` through `details['Skillful Companion 3']` for three different new class skill names. Camouflaged Companion includes its free Stealth ranks in `sphereRanks`. Set `details.Camouflage = 'off'` to suppress only the circumstance bonus.
- Store feats and conditions on the companion. Use `choices.Target` on a feat such as Weapon Focus. Feats with custom effects can include `modifiers`. Advancing time ticks active companion conditions and timed summons. Read costs in `summonOptions`.
- Additional manual cards use `{ name: '', skills: [], budgets: [], details: { Card: 'Compact', Source: 'Other' } }`. Other sources include Familiar, Pet, Mount, Beastmastery and Tamed. Set hero details `Beastmastery package` to Ride or Handle Animal. For [Pet](https://spheresofpower.wikidot.com/beastmastery#toc18), set hero details `Combine pet` and `Pet benefits` to `'yes'` only when taking the optional stacking and normal benefits. Character class rows take `choices.Bond` for optional bonds.

### Adventure Paths

Omit `optionalRules.adventurePath` for None. The supported value is `Curse of the Crimson Throne`. The field applies to the whole sheet. A calculated actor’s `adventurePath` is null or a copy of the selected guide with `backgrounds`, `feats` and `equipment`. Check `hero.traitOptions` for available campaign traits before taking one. Each background has two named benefits. A benefit with `skills` requires one choice. Orphaned also accepts an existing named specialty of a listed skill.

```js
Sheet.create({ name: 'Korvosan' })
const path = 'Curse of the Crimson Throne'
Sheet.setRules({ ...Sheet.get().optionalRules, adventurePath: path })
const ap = Sheet.calculate().hero.adventurePath
Sheet.update({
  features: [{
    name: 'Drug Addict', category: 'Trait', budget: 'Traits', source: 'Campaign',
    book: ap.guide + ' p. 15', level: 1,
    choices: {
      Catalog: 'yes', List: 'Campaign', AdventurePath: path,
      Benefit: 'Addicted Friend', Skill: 'Knowledge (local)'
    }
  }],
  items: [ap.equipment.find(item => item.name === 'Harrow deck')]
})
```

For a guide feat use its exact name, `category: 'Feat'`, `budget: 'Feats'` and `choices: { AdventurePath: path }`. Review `requires` and copy the feat’s `effect` to notes for situational reminders. Harrowed can use `Resource: 'Pool Harrowed'` and `Cost: '1'` in its choices. Include a Jump (STR) or Gather Information (CHA) skill row for those checks in a scripted document. Passive bonuses and class skill grants use the guide’s original check names. The UI adds those rows when needed. Removing the rule deactivates tagged selections without deleting them. Gear remains ordinary owned inventory.

### Traits and racial choices
The hero starts with two traits. Loading a hero with a missing Traits budget or a legacy zero restores two picks. Set the budget’s `earned` value to the campaign allowance. For an intentional zero use `{name:'Traits', earned:0, customAllowance:true}`. A Character drawback without a budget adds one pick. Additional Traits adds two.

Set `optionalRules.extraCampaignTrait` to `true` to reserve a separate pick for the Campaign list, including any enabled Adventure Path. Store the selection as a normal trait with `budget: 'Traits'` and the default cost of one. While the rule is active the first active Campaign trait uses the reserved pick. The calculated Traits budget covers regular picks only. Turning the rule off restores the regular cost without editing any records.

`Sheet.calculate().hero.campaignTraitSlot` is `null` when disabled. When enabled, it gives the selected feature’s `id` and `name`, both empty strings when available. Use entries with `list === 'Campaign'` in `hero.traitOptions` for this slot. They remain available when regular picks are exhausted. The other lists still use the regular budget, with Drawback handled separately.

Read `Sheet.calculate().hero.traitOptions` for available selections. Pick at most one per list. A `check` flag means a manual qualification is needed. For example, use `{name:'Influence', category:'Trait', budget:'Traits', choices:{Catalog:'yes', List:'Social', Skill:'Intimidate'}}`. Read `hero.traitChoices` after selecting a standard catalog trait. Each entry gives its feature `id`, `name` and `fields`. Store each answer under its field’s `key` in the feature’s `choices`. Each field includes a label, options and the selected value. A `free` field takes text. Recalculate after each choice to see dependent fields. For an Adventure Path use the guide’s backgrounds and benefits described above.

Use `Sheet.applyRace` to start from a preset. Read `Sheet.calculate().hero.racialTraits` for `rows` (base abilities with optional `replacedBy`), available `options` with their `replaces` lists and rules URLs, and ordered `active` and `inactive` names. Set `ancestry.alternate` to the complete list of chosen names. The first valid selection claims all its replacements. Unknown or overlapping selections remain inactive. Removing a name recalculates the list and can reactivate a later selection.

Dwarf, Duergar, `Ratfolk`, `Bosavian (Ratfolk)` and `Mousegard (Ratfolk)` include Pathfinder and Spheres options. Read `selections[].fields` after each change. Write the chosen value to `details[field.key]`. An empty options array means free text. Recalculate to discover newly available fields. Gourmand takes an entree and flavor; recording Recipes as a class or archetype feature adds the recipe insight choice. For Craftsman and Tinkerer, use `details["Racial: " + traitName + " · " + skill.id] = "yes"` for Craft or Profession rows that always involve metal or stone.

```js
const { hero } = Sheet.applyRace('Duergar', 'STR')
const racial = () => Sheet.calculate().hero.racialTraits
const trait = racial().options.find(o => o.name === 'Mindbender')
Sheet.update({ ancestry: { ...hero.ancestry, alternate: [trait.name] } })
const field = racial().selections[0].fields[0]
Sheet.update({ details: { [field.key]: 'Mind' } })
const enlarge = racial().uses.find(p => p.name === 'Enlarge Person')
Sheet.update({ nums: { [enlarge.key]: 0 } })
Sheet.rest({ poolKeys: [enlarge.key] })
Sheet.update({ ancestry: { ...hero.ancestry, alternate: [] } })
```

`gifts` lists racial spheres, talents, fixed packages and drawbacks. An empty sphere awaits a choice. Do not add duplicate purchases. `uses` reports active daily abilities with `key`, `current`, `max` and `detail`. A hidden ability keeps its previous counter. Situational modifiers in descriptions still depend on play conditions.

### Hedgewitch

```js
Sheet.create({ classes: [{ name: 'Hedgewitch', level: 10, choices: {
  'Path 1': 'Covenant', Aura: 'Law', Energy: 'Positive', 'Path 2': 'Green Magic',
  'Secret 2': 'Divine Portfolio', 'Secret 2 choice': 'Air', 'Secret 2 verified': 'Air',
  'Secret 4': 'Extra Healing', 'Secret 10': 'Greater Divinity', 'Secret 10 choice': 'Air'
} }] })
const { hedgewitch, powers } = Sheet.calculate().hero
```

Read `hedgewitch.settings` for path-specific keys and `slots` for secret keys, available names, subchoices and active state. Set a setting at its exact key. Set a secret at its key and the nested choice at that key plus `" choice"`. Where `review` is true, check the source and prerequisites before storing that exact subchoice under the key plus `" verified"`. The explicit review covers conditions beyond the indexed data. Inactive choices are preserved. For Martial Hedgewitch use `Archetype` and `Retain` ("Path 1" or "Path 2"). For Dreamwalking Initiate without the class, store Extra Secret choices in hero.details. Read the slot key after adding the feat. Power scope and effective level apply only to that ability. Costs with the same pool key spend the same balance. See the [Ultimate Hedgewitch rules](https://spheresofpower.wikidot.com/hedgewitch#toc5).

### Advancement and play

Use the isolated `window.Sheet` in `/api/`. The human page keeps its own library. The additions reuse optional v1 choice maps and IDs. The JSON schema validates the stored character. The calculations below are derived, so leave them out of imports.

- Read `Sheet.calculate().pending` for open selections and destinations. Read `hero.levelOrder` for multiclass history. Keep the first class first and set `details["Level 2"]`, etc. to class row IDs.
- Read `hero.allocations` for ordinary and class-specific selections. The existing aggregate Feats budget includes both. Assign a feat by putting the slot ID in `choices.Slot` and the Feats budget ID in `budget`. The slot's `automatic` array lists supported shortcuts. For another choice, check the linked class rule and prerequisites first. Set `choices.Reviewed` to the slot ID, one space and the exact feat name after review. The source and feat must stay active.
- Read `hero.talents` for known-sphere candidates. Exclude entries with `review` for automated selection. Review flags mark unsupported conditions. Missing prerequisites exclude candidates. Read `hero.qualifications` for purpose-specific fighter levels, channel dice, modifying feats and associated feats. Associated feats count for [feat prerequisites and compatible modifications](https://spheresofpower.wikidot.com/using-spheres-of-might). Do not copy them into the learned feat list.
- Set `details["Pin " + power.id]` to `"yes"` for class abilities. For a learned feature use string fields on `choices` named Pin, Action, Range, DC, Duration, Resource and Cost. Use `"SP"`, the supplied class pool key or `"custom/" + pool.id`. Check `hero.pins` before spending. Spending consumes temporary spell points first.
- Preview with `Sheet.previewRest(options)` and apply with `Sheet.rest(options)`. Pass only requested changes. `spellPoints` restores SP and eligible Conjuration resources, `healing` maps companion IDs to HP recovered during that rest, `newDay` clears resummoning blocks, `dismiss` ends active summons, and `poolKeys` lists individual resources to refill. Save a copy with `Sheet.get()` before changes and use `Sheet.load(copy)` to restore it.

```js
Sheet.create({
  name: 'Rowan', classes: [{ name: 'Incanter', level: 3 }], sp: 3,
  features: [{ name: 'Quick reference', category: 'Special ability',
    choices: { Pin: 'yes', Action: 'Standard', Resource: 'SP', Cost: '1' } }]
})
const pin = Sheet.calculate().hero.pins[0]
if (pin.canSpend) Sheet.spend(pin.id)
const preview = Sheet.previewRest({ spellPoints: true })
const json = Sheet.export()
```

Incanter class slots also provide `options` for indexed qualifying drawback, theurge and item creation feats. Store the option name at `classes[i].choices["Bonus feat " + slot.at]`. This consumes that class selection without drawing on casting boons. Losing a prerequisite suspends the choice. Clear the value before assigning the same slot to a different feature.
