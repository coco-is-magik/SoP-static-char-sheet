import { derived } from './derived.ts'
import { innateCurse } from './innateCurse.ts'
import { forbidden, recordedOath } from './oaths.ts'
import { oathLedger } from './oathLedger.ts'
import { permanentSeverance } from './strain.ts'
import { describe } from './effects.ts'

type PersistentEffect = {
  name: string
  source: string
  url: string
  effectUrl?: string
  links?: { label: string; url: string }[]
  detail: string
  status: string
  boonId?: string
  toggle?: string
  edit: 'oaths' | 'innate-curse' | 'focus'
}
const join = (...parts: (string | false | undefined)[]) => parts.filter(Boolean).join(' · ')
// This is a view of existing effects. Never create condition rows for them:
// advancing time, resting and ending temporary spells cannot remove them.
export const persistentEffects = derived((a) => {
  const entries: PersistentEffect[] = []
  const curse = innateCurse(a)
  if (curse?.active)
    entries.push({
      name: curse.name,
      source: 'Innate Curse',
      url: curse.drawbackUrl,
      status: curse.mode,
      edit: 'innate-curse',
      detail: join(
        curse.hindrance,
        curse.issue,
        ...curse.benefits.map((b) => b.text),
        !!curse.spellPoints && '+' + curse.spellPoints + ' spell points',
      ),
    })
  const s = permanentSeverance(a)
  if (s) {
    const sworn = recordedOath(a, forbidden)
    entries.push({
      name: s.name,
      source: sworn ? forbidden : 'Oathbound Casting · Forbidden Knowledge',
      status: 'Permanent severance',
      url: 'https://spheresofpower.wikidot.com/strain#toc' + s.toc,
      detail: join(s.effect, s.notes),
      edit: sworn ? 'oaths' : 'focus',
    })
  }
  const ledger = oathLedger(a)
  for (const o of ledger.oaths) {
    if (o.status === 'Kept' && o.name !== forbidden)
      entries.push({
        name: o.name,
        source: 'Sworn oath',
        status: 'Kept',
        url: o.url,
        detail: o.summary,
        edit: 'oaths',
      })
    if (o.status === 'Broken')
      entries.push({
        name: o.name,
        source: 'Broken oath',
        status: 'Defiance',
        url: o.url,
        detail: join('Apply manually', o.defiance, 'Mark Lapsed after a week without atonement.'),
        edit: 'oaths',
      })
  }
  for (const b of ledger.boons) {
    if (!b.constant) continue
    entries.push({
      name: b.choice || b.name,
      source: b.choice ? 'Oath boon · ' + b.name : 'Oath boon',
      url: b.url,
      effectUrl: b.apparatus?.effectUrl ?? b.apparatusLinks?.example ?? b.apparatusLinks?.craft,
      links: b.apparatusLinks
        ? [
            { label: 'Apparatus rules', url: b.apparatusLinks.craft },
            ...(b.apparatus
              ? [
                  { label: b.apparatus.sphere + ' power', url: b.apparatus.powerUrl },
                  { label: 'Effect', url: b.apparatus.effectUrl },
                  ...b.apparatus.talents
                    .filter((t) => t.url)
                    .map((t) => ({ label: t.name, url: t.url })),
                ]
              : b.apparatusLinks.example
                ? [{ label: 'Published example', url: b.apparatusLinks.example }]
                : [{ label: 'Base powers', url: b.apparatusLinks.powers }]),
          ]
        : undefined,
      edit: 'oaths',
      status: b.issue ? 'Inactive' : b.suppressed ? 'Suppressed' : 'Constant',
      detail: join(b.issue, b.description, ...(b.active ? b.modifiers.map(describe) : [])),
      boonId: b.id,
      toggle:
        b.suppressible && !b.issue
          ? b.name === 'Spell Resistance'
            ? b.suppressed
              ? 'Raise'
              : 'Lower'
            : b.suppressed
              ? 'Restore'
              : 'Suppress'
          : undefined,
    })
  }
  return entries
})
