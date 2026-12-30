import {
  type Drawing,
  margin,
  width,
  right,
  column,
  bottom,
  teal,
  gold,
  ink,
  muted,
  pale,
  cream,
  link,
  line,
  white,
} from './draw.ts'
import type { Group, Entry, Report, Metric } from './report.ts'

const edge = width - margin
const leading = 12
type Line = { text: string; value?: string; bold?: boolean; url?: string }
type Block = { lines: Line[]; portrait?: string }
type Section = { title: string; rows: Block[] }
const rowHeight = (row: Block) => Math.max(row.portrait ? 46 : 0, row.lines.length * leading) + 8
const sectionHeight = (s: Section) => 20 + s.rows.reduce((n, r) => n + rowHeight(r), 0)
function block(d: Drawing, r: Entry): Block {
  const w = column - 14 - (r.portrait ? 54 : 0)
  const lines: Line[] = d
    .wrap(r.label, w, 10.2, 'bold')
    .filter(Boolean)
    .map((text) => ({ text, bold: true, url: r.url }))
  if (r.value) {
    const last = lines.at(-1)
    if (last && d.measure(last.text, 10.2, 'bold') + d.measure(r.value, 9.8, 'bold') + 10 <= w)
      last.value = r.value
    else lines.push(...d.wrap(r.value, w, 9.8, 'bold').map((text) => ({ text: '', value: text })))
  }
  if (r.text) lines.push(...d.wrap(r.text, w, 9.8).map((text) => ({ text })))
  return { lines, portrait: r.portrait }
}
function section(d: Drawing, g: Group): Section {
  const long = d.measure(g.title, 9, 'display') > column - 18
  const rows = long ? [{ label: g.title }, ...g.rows] : g.rows
  return {
    title: long ? 'Details' : g.title,
    rows: rows.map((r) => block(d, r)).filter((r) => r.lines.length),
  }
}
function drawSection(d: Drawing, s: Section, x: number, y: number) {
  d.title(x, y, s.title)
  y += 20
  for (const [i, row] of s.rows.entries()) {
    const h = rowHeight(row)
    if (i % 2) d.box(x, y, column, h, pale)
    if (row.portrait) d.picture(row.portrait, x + column - 52, y + 5, 44)
    for (const [j, r] of row.lines.entries()) {
      const base = y + 13.4 + j * leading
      d.text(
        r.text,
        x + 7,
        base,
        r.bold ? 10.2 : 9.8,
        r.bold ? 'bold' : 'regular',
        r.url ? link : r.bold ? ink : muted,
      )
      if (r.value)
        d.text(
          r.value,
          x + column - (row.portrait ? 61 : 7),
          base,
          9.8,
          'bold',
          teal,
          column - 14,
          'right',
        )
      if (r.url && r.text) {
        const w = d.measure(r.text, 10.2, 'bold')
        d.rule(x + 7, base + 1.5, x + 7 + w, base + 1.5, link, 0.4)
        d.url(r.url, x + 7, base - 9.5, w, 12)
      }
    }
    y += h
  }
  d.rule(x, y, x + column, y)
  return y + 10
}

// Fill a column with whole rows when possible. For a row longer than an
// entire column, split its already wrapped lines and repeat the section title.
function pack(sections: Section[], limit: number) {
  const columns: Section[][] = [[]]
  let left = limit
  function next() {
    columns.push([])
    left = limit
  }
  for (const s of sections) {
    let current: Section | undefined
    const h = sectionHeight(s)
    if (h <= limit && h > left && left < Math.min(155, h)) next()
    for (const original of s.rows) {
      let row: Block | undefined = original
      while (row) {
        const available = left - (current ? 0 : 20)
        let part: Block = row
        if (rowHeight(row) > available) {
          if (rowHeight(row) + 20 <= limit || available < 70) {
            next()
            current = undefined
            continue
          }
          const count = Math.floor((available - 8) / leading)
          part = { ...row, lines: row.lines.slice(0, count) }
          row = { lines: row.lines.slice(count) }
        } else row = undefined
        if (!current) {
          current = { title: s.title, rows: [] }
          columns.at(-1)!.push(current)
          left -= 20
        }
        current.rows.push(part)
        left -= rowHeight(part)
      }
    }
    left -= 10
  }
  return columns
}
function references(d: Drawing, data: Report, sections: Section[]) {
  const start = 83,
    limit = bottom - start
  if (!sections.length) return
  const columns = pack(sections, limit)
  // Balance the last spread without shrinking the type or adding a page.
  const offset = Math.floor((columns.length - 1) / 2) * 2
  const last = columns.slice(offset).flat()
  let best = columns.slice(offset),
    score = Infinity
  for (let cap = limit; cap >= 150; cap -= 16) {
    const candidate = pack(last, cap)
    if (candidate.length > 2) break
    const lengths = candidate.map((col) => col.reduce((n, s) => n + sectionHeight(s) + 10, 0))
    const diff = Math.abs(lengths[0] - (lengths[1] || 0))
    const cost = diff + candidate.flat().length * 30
    if (cost < score) {
      score = cost
      best = candidate
    }
  }
  columns.splice(offset, columns.length, ...best)
  let lastBottom = start
  for (const [i, col] of columns.entries()) {
    if (i % 2 === 0) {
      d.newPage()
      d.text('SPHERES OF POWER     /     CHARACTER REFERENCE', margin, 36, 9, 'bold', muted)
      d.text(short(d, data.name, 460, 18, 'display'), margin, 61, 18, 'display', teal, 464)
      d.text('Level ' + data.level, edge, 59, 12, 'bold', teal, 68, 'right')
      d.rule(margin, 70, edge, 70, gold, 1.2)
    }
    let y = start
    for (const s of col) y = drawSection(d, s, i % 2 ? right : margin, y)
    if (i >= offset) lastBottom = Math.max(lastBottom, y)
  }
  // Make space on a short final page useful at the table.
  if (bottom - lastBottom > 150) {
    d.text('Session notes', margin, lastBottom + 18, 11, 'display', teal)
    d.rule(margin, lastBottom + 24, edge, lastBottom + 24, gold, 1)
    for (let y = lastBottom + 46; y < bottom; y += 22) d.rule(margin, y, edge, y)
  }
}
function short(
  d: Drawing,
  str: string,
  w: number,
  size: number,
  face: 'regular' | 'bold' | 'display' = 'regular',
) {
  if (d.measure(str, size, face) <= w) return str
  return d.wrap(str, w - d.measure('…', size, face), size, face)[0] + '…'
}
function metrics(d: Drawing, y: number, values: Metric[], highlight = false) {
  const w = (column - 6) / 3
  for (const [i, [label, v]] of values.entries()) {
    const x = right + (i % 3) * (w + 3),
      t = y + Math.floor(i / 3) * 40
    d.box(x, t, w, 37, highlight && !i ? cream : pale)
    d.text(label.toUpperCase(), x + w / 2, t + 11, 8.1, 'bold', muted, w - 7, 'center')
    d.text(v, x + w / 2, t + 30, 17, 'bold', teal, w - 7, 'center')
  }
  return y + Math.ceil(values.length / 3) * 40
}
function abilities(d: Drawing, data: Report, y: number) {
  d.title(margin, y, 'Ability scores')
  y += 20
  const xs = [7, 61, 96, 129, 160, 192, 221, 251]
  function row(cells: string[], header = false) {
    for (const [i, text] of cells.entries()) {
      const strong = i <= 2
      d.text(
        text,
        margin + xs[i],
        y + (header ? 10 : 11.7),
        header ? 8 : strong ? 10.7 : 9.6,
        header || strong ? 'bold' : 'regular',
        header ? muted : i === 1 ? teal : ink,
        i === 0 ? 38 : 28,
        i ? 'center' : 'left',
      )
    }
  }
  row(['Ability', 'Mod', 'Score', 'Base', 'Race', 'Enh.', 'Other', 'Temp'], true)
  y += 14
  for (const [i, a] of data.abilities.entries()) {
    if (i % 2 === 0) d.box(margin, y, column, 16)
    d.box(margin + 45, y, 32, 16, cream)
    row(a)
    y += 16
  }
  d.rule(margin, y, margin + column, y)
  return y + 10
}
function skills(d: Drawing, data: Report, y: number, more: Group[]) {
  const rows: Entry[] = []
  d.title(margin, y, 'Skills', data.skillBudget)
  y += 20
  const xs = [6, 143, 174, 201, 226, 252]
  function row(cells: string[], header = false) {
    for (const [i, text] of cells.entries())
      d.text(
        text,
        margin + xs[i],
        y + (header ? 10 : 9.35),
        header ? 8 : i === 5 ? 10.5 : 9.35,
        header || i === 5 ? 'bold' : 'regular',
        header ? muted : i === 5 ? teal : ink,
        i ? (i === 1 ? 38 : 24) : 117,
        i ? 'center' : 'left',
      )
  }
  row(['Skill', 'Ability', 'Ranks', 'Class', 'Misc', 'Total'], true)
  y += 14
  let count = 0
  for (const s of data.skills) {
    const parts = [
      s.ability + ' ' + s.mod,
      s.ranks + (s.free ? '*' : ''),
      s.training ? (s.ranks ? '+' + s.training : 'C') : '—',
      String(s.other),
      s.total + (s.manual ? '!' : ''),
    ]
    const names = d.wrap(s.name, 116, 9.35)
    const h = 12.4 * names.length
    if (y + h > bottom - 24 || rows.length) {
      rows.push({
        label: s.name,
        value: s.total,
        text: [
          parts[0],
          s.ranks + ' ranks' + (s.free ? ' (includes free)' : ''),
          s.training ? 'Class skill' : '',
          s.other ? 'Misc ' + s.other : '',
          s.manual ? 'Manual total' : '',
        ]
          .filter(Boolean)
          .join(' · '),
      })
      continue
    }
    if (count++ % 2 === 0) d.box(margin, y, column, h)
    d.box(margin + 238, y, 30, h, cream)
    for (const [i, name] of names.entries()) {
      row(i ? [name] : [name, ...parts])
      y += 12.4
    }
  }
  if (rows.length) more.push({ title: 'More skills', rows })
  d.rule(margin, y, margin + column, y)
  d.text(
    'C  Class skill     *  Includes free ranks     !  Manual override',
    margin + 3,
    y + 11,
    8.3,
    'regular',
    muted,
  )
  if (rows.length)
    d.text('Additional skills in character reference', margin + 3, y + 21, 8.3, 'bold', teal)
}
function overview(d: Drawing, data: Report) {
  d.newPage()
  const more: Group[] = []
  const title = short(d, data.name, 403, 21, 'display')
  const identity = short(d, data.identity, 403, 10.5, 'bold')
  const byline = short(d, data.byline, 403, 9.5)
  if (title !== data.name || identity !== data.identity || data.byline !== byline)
    more.push({
      title: 'Identity',
      rows: [{ label: data.name, text: [data.identity, data.byline].filter(Boolean).join('\n') }],
    })
  if (!d.picture(data.portrait, margin, 30, 55)) {
    d.star(57.5, 57, 27, teal)
    d.star(57.5, 57, 16)
  }
  d.text('SPHERES OF POWER     /     CHARACTER SHEET', 97, 35, 8.6, 'bold', muted)
  d.text(title, 97, 58, 21, 'display', teal, 405)
  d.text(identity, 97, 72, 10.5, 'bold')
  d.text(byline, 97, 85, 9.5, 'regular', muted)
  d.box(edge - 64, 30, 64, 55, teal)
  d.text('LEVEL', edge - 32, 45, 9, 'bold', white, 55, 'center')
  d.text(String(data.level), edge - 32, 74, 26, 'display', white, 55, 'center')
  d.rule(margin, 94, edge, 94, gold, 1.35)
  const start = 104
  skills(d, data, abilities(d, data, start), more)
  let y = metrics(d, start, data.vitals, true)
  d.text(data.status, right + 3, y + 9, 9.2, 'regular', muted, column - 6)
  y += 18
  d.title(right, y, 'Defenses & maneuvers')
  y = metrics(d, y + 23, data.defense)
  y += 7
  d.title(right, y, data.focus ? 'Spherecasting & focus' : 'Martial training')
  y = metrics(d, y + 23, data.magic)
  if (data.focus) d.text(data.focus, right + 3, y + 9, 9.2, 'regular', muted, column - 6)
  y += data.focus ? 19 : 7
  for (const g of data.quick) {
    const s = section(d, g)
    let h = 20,
      count = 0
    for (const r of s.rows) {
      if (y + h + rowHeight(r) > bottom - 14) break
      h += rowHeight(r)
      count++
    }
    if (count) y = drawSection(d, { title: g.title, rows: s.rows.slice(0, count) }, right, y)
    if (count < s.rows.length) more.push({ title: g.title, rows: g.rows.slice(count) })
  }
  const sections = [...more, ...data.groups].map((g) => section(d, g)).filter((s) => s.rows.length)
  // A short character can fit on one page without losing the load table.
  if (sections.reduce((h, s) => h + sectionHeight(s) + 10, y) <= bottom + 10) {
    for (const s of sections) y = drawSection(d, s, right, y)
    sections.length = 0
  } else if (more.length) {
    d.text('Continued in character reference', right + 3, y + 4, 8.5, 'bold', teal)
    y += 13
  }
  if (y + 50 < bottom) {
    d.title(right, y, 'Session notes')
    for (y += 40; y < bottom; y += 20) d.rule(right, y, edge, y)
  }
  references(d, data, sections)
}
export function drawSheet(d: Drawing, data: Report) {
  overview(d, data)
  const pages = d.doc.getPages()
  for (const [i, p] of pages.entries()) {
    d.page = p
    d.rule(margin, 750, edge, 750, line, 0.8)
    d.text(short(d, data.name, 222, 9, 'bold'), margin, 764, 9, 'bold', teal, 226)
    d.star(width / 2, 760, 6)
    d.text(
      'SPHERES OF POWER     /     ' + (i + 1) + '  OF  ' + pages.length,
      edge,
      764,
      8.5,
      'bold',
      muted,
      200,
      'right',
    )
  }
}
