import { toRaw } from 'vue'
import { openDB } from 'idb'
import { copy, sheet, uid, type Sheet } from './model.ts'

interface Record {
  data: Sheet
  revision: number
}
const database = openDB('spheres-sheet', 1, {
  upgrade(db) {
    db.createObjectStore('characters')
  },
})
export async function all(): Promise<Record[]> {
  const db = await database
  const records: Record[] = await db.getAll('characters')
  return records.map((r) => ({ ...r, data: sheet.parse(r.data) }))
}
// Tabs can have different snapshots of the library. Check the key and insert
// in one read/write transaction so concurrent imports never share a revision.
export async function saveImport(data: Sheet) {
  const db = await database
  const tx = db.transaction('characters', 'readwrite')
  while ((await tx.store.getKey(data.hero.id)) !== undefined) data.hero.id = uid()
  await tx.store.add({ data: copy(toRaw(data)), revision: 1 }, data.hero.id)
  await tx.done
}
export class Conflict extends Error {}
export async function save(data: Sheet, revision: number, remove = false) {
  const db = await database
  const tx = db.transaction('characters', 'readwrite')
  const key = data.hero.id
  const stored: Record | undefined = await tx.store.get(key)
  if ((stored?.revision ?? 0) !== revision) throw new Conflict()
  if (remove) await tx.store.delete(key)
  else await tx.store.put({ data: copy(toRaw(data)), revision: revision + 1 }, key)
  await tx.done
}
