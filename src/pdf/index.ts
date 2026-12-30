import { prepare } from './draw.ts'
import { drawSheet } from './layout.ts'
import { report, type PdfOptions } from './report.ts'
import type { Sheet } from '../model.ts'

export async function characterPdf(snapshot: Sheet, options: PdfOptions) {
  const data = report(snapshot, options)
  const drawing = await prepare(data)
  drawSheet(drawing, data)
  const bytes = await drawing.doc.save()
  return {
    blob: new Blob([new Uint8Array(bytes)], { type: 'application/pdf' }),
    warnings: [...drawing.warnings],
  }
}
