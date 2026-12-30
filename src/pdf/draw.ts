import { PDFDocument, PDFString, type PDFFont, type PDFPage, type PDFImage, rgb } from 'pdf-lib'
import fontkit from '@pdf-lib/fontkit'
import regular from '@fontsource/source-sans-3/files/source-sans-3-latin-400-normal.woff?url'
import bold from '@fontsource/source-sans-3/files/source-sans-3-latin-700-normal.woff?url'
import display from '@fontsource/cinzel/files/cinzel-latin-700-normal.woff?url'
import extended from '@fontsource/source-sans-3/files/source-sans-3-latin-ext-400-normal.woff?url'
import greek from '@fontsource/source-sans-3/files/source-sans-3-greek-400-normal.woff?url'
import cyrillic from '@fontsource/source-sans-3/files/source-sans-3-cyrillic-400-normal.woff?url'
import type { Report } from './report.ts'

export const ink = rgb(0.09, 0.16, 0.17),
  teal = rgb(0.06, 0.26, 0.26),
  link = rgb(0.02, 0.34, 0.34)
export const muted = rgb(0.27, 0.35, 0.36),
  gold = rgb(0.71, 0.51, 0.23),
  white = rgb(1, 1, 1)
export const line = rgb(0.77, 0.81, 0.8),
  pale = rgb(0.946, 0.963, 0.957),
  cream = rgb(0.981, 0.967, 0.93)
export const width = 612,
  height = 792,
  margin = 30,
  column = 268,
  right = width - margin - column,
  bottom = 741
type Face = 'regular' | 'bold' | 'display'
const substitutes: Record<string, string> = {
  '→': '->',
  '←': '<-',
  '★': '*',
  '✓': 'yes',
  '‑': '-',
  '⅓': '1/3',
  '⅔': '2/3',
}
const clean = (s: string) =>
  s
    .normalize()
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ')
    .replace(/[→←★✓‑⅓⅔]/gu, (c) => substitutes[c])

async function embed(doc: PDFDocument, url: string) {
  const response = await fetch(url)
  if (!response.ok) throw new Error('Cannot load sheet font')
  const font = await doc.embedFont(await response.arrayBuffer(), {
    subset: true,
    features: { liga: false, kern: false },
  })
  return { font, chars: new Set(font.getCharacterSet()) }
}
type Font = Awaited<ReturnType<typeof embed>>

// Normalize user portraits, including imported WebP, at print resolution.
// Never make an external image request or embed the source file's metadata.
async function portrait(doc: PDFDocument, source: string) {
  const bitmap = await createImageBitmap(await (await fetch(source)).blob())
  try {
    const canvas = document.createElement('canvas')
    const side = Math.min(bitmap.width, bitmap.height)
    canvas.width = canvas.height = Math.min(side, 320)
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(
      bitmap,
      (bitmap.width - side) / 2,
      (bitmap.height - side) / 2,
      side,
      side,
      0,
      0,
      canvas.width,
      canvas.height,
    )
    return await doc.embedJpg(canvas.toDataURL('image/jpeg', 0.91))
  } finally {
    bitmap.close()
  }
}

export async function prepare(data: Report) {
  const doc = await PDFDocument.create()
  doc.setTitle(data.name + ' — Character sheet')
  doc.setCreator('Spheres character sheet')
  doc.registerFontkit(fontkit)
  const [body, strong, heading] = await Promise.all(
    [regular, bold, display].map((url) => embed(doc, url)),
  )
  const extra: Font[] = []
  const content = JSON.stringify(data)
  for (const [test, url] of [
    [/[\u0100-\u024f\u1e00-\u1eff]/, extended],
    [/\p{Script=Greek}/u, greek],
    [/\p{Script=Cyrillic}/u, cyrillic],
  ] as const)
    if (test.test(content)) extra.push(await embed(doc, url))
  const out = new Drawing(doc, { regular: body, bold: strong, display: heading }, extra)
  const pictures = new Set([data.portrait, ...data.groups.flatMap((g) => g.rows.map((r) => r.portrait))])
  for (const url of pictures)
    if (url) {
      try {
        out.images.set(url, await portrait(doc, url))
      } catch {
        out.warnings.add('A portrait could not be included.')
      }
    }
  return out
}

// Coordinates are in points from the top left. Use the same embedded glyphs
// for line measurement and drawing, independent of browser zoom and device DPI.
export class Drawing {
  page!: PDFPage
  images = new Map<string, PDFImage>()
  warnings = new Set<string>()
  private widths = new Map<PDFFont, Map<string, number>>()
  constructor(
    readonly doc: PDFDocument,
    private fonts: Record<Face, Font>,
    private extra: Font[],
  ) {}
  newPage() {
    this.page = this.doc.addPage([width, height])
  }
  box(x: number, y: number, w: number, h: number, color = pale) {
    this.page.drawRectangle({ x, y: height - y - h, width: w, height: h, color })
  }
  rule(x: number, y: number, x2: number, y2: number, color = line, thickness = 0.55) {
    this.page.drawLine({ start: { x, y: height - y }, end: { x: x2, y: height - y2 }, color, thickness })
  }
  picture(url: string, x: number, y: number, size: number) {
    const image = this.images.get(url)
    if (!image) return false
    this.box(x - 1, y - 1, size + 2, size + 2, gold)
    this.page.drawImage(image, { x, y: height - y - size, width: size, height: size })
    return true
  }
  private glyph(c: string, face: Face) {
    const code = c.codePointAt(0)!
    const font = this.fonts[face].chars.has(code)
      ? this.fonts[face].font
      : this.fonts.regular.chars.has(code)
        ? this.fonts.regular.font
        : this.extra.find((f) => f.chars.has(code))?.font
    if (font) return { c, font }
    this.warnings.add(
      'Some characters are unavailable in the PDF fonts. Use Print / Save PDF for system fonts.',
    )
    return { c: '?', font: this.fonts.regular.font }
  }
  private advance(font: PDFFont, c: string) {
    let widths = this.widths.get(font)
    if (!widths) {
      widths = new Map()
      this.widths.set(font, widths)
    }
    if (!widths.has(c)) widths.set(c, font.widthOfTextAtSize(c, 1))
    return widths.get(c)!
  }
  measure(text: string, size: number, face: Face = 'regular') {
    let w = 0
    for (const char of clean(text)) {
      const { font, c } = this.glyph(char, face)
      w += this.advance(font, c)
    }
    return w * size
  }
  wrap(text: string, max: number, size: number, face: Face = 'regular') {
    const lines: string[] = []
    for (const part of clean(text.replace(/\r\n?/g, '\n')).split('\n')) {
      let row = '',
        w = 0
      const space = this.measure(' ', size, face)
      for (const word of part.trim().split(/\s+/)) {
        const len = this.measure(word, size, face)
        if (row && w + space + len > max) {
          lines.push(row)
          row = ''
          w = 0
        }
        if (len <= max) {
          if (row) {
            row += ' '
            w += space
          }
          row += word
          w += len
        } else {
          for (const c of word) {
            const cw = this.measure(c, size, face)
            if (w + cw > max && row) {
              lines.push(row)
              row = ''
              w = 0
            }
            row += c
            w += cw
          }
        }
      }
      lines.push(row)
    }
    return lines
  }
  // Use fit only for bounded, short labels. Player text is wrapped separately.
  text(
    text: string,
    x: number,
    y: number,
    size: number,
    face: Face = 'regular',
    color = ink,
    max = Infinity,
    align: 'left' | 'right' | 'center' = 'left',
  ) {
    const w = this.measure(text, size, face)
    if (w > max) size *= max / w
    if (align !== 'left') x -= Math.min(w, max) * (align === 'center' ? 0.5 : 1)
    const runs: { font: PDFFont; text: string; w: number }[] = []
    for (const char of clean(text)) {
      const { font, c } = this.glyph(char, face)
      let last = runs.at(-1)
      if (last?.font !== font) {
        last = { font, text: '', w: 0 }
        runs.push(last)
      }
      last.text += c
      last.w += this.advance(font, c) * size
    }
    for (const run of runs) {
      this.page.drawText(run.text, { x, y: height - y, font: run.font, size, color })
      x += run.w
    }
  }
  // The report resolves links through the same HTTP(S) allowlist as the editor.
  url(url: string, x: number, y: number, w: number, h: number) {
    const obj = this.doc.context.obj({
      Type: 'Annot',
      Subtype: 'Link',
      Rect: [x, height - y - h, x + w, height - y],
      Border: [0, 0, 0],
      A: {
        S: 'URI',
        URI: PDFString.of(url.replace(/[()\\]/g, (c) => '%' + c.charCodeAt(0).toString(16))),
      },
    })
    this.page.node.addAnnot(this.doc.context.register(obj))
  }
  star(x: number, y: number, r: number, color = gold) {
    const points = Array.from({ length: 16 }, (_, i) => {
      const radius = r * (i % 2 ? 0.25 : i % 4 ? 0.64 : 1)
      return [x + Math.cos((i * Math.PI) / 8) * radius, y + Math.sin((i * Math.PI) / 8) * radius]
    })
    points.forEach(([x, y], i) =>
      this.rule(x, y, points[(i + 1) % 16][0], points[(i + 1) % 16][1], color, 0.92),
    )
  }
  title(x: number, y: number, label: string, aside = '') {
    this.box(x, y, column, 20, teal)
    this.box(x, y, 3, 20, gold)
    const w = aside ? this.measure(aside, 8.6, 'bold') + 12 : 0
    this.text(label, x + 9, y + 13.8, 10.4, 'display', white, column - 16 - w)
    if (aside) this.text(aside, x + column - 7, y + 13.6, 8.6, 'bold', white, w - 4, 'right')
  }
}
