import { writeFileSync } from 'node:fs'
import { z } from 'zod'
import { characterInput, newSheet } from '../src/model.ts'

// Generated IDs belong to individual sheets. Never publish reusable ID defaults.
export function files() {
  const schema = z.toJSONSchema(characterInput, {
    io: 'input',
    reused: 'ref',
    override({ jsonSchema }) {
      if (jsonSchema.format === 'uuid' || Array.isArray(jsonSchema.default)) delete jsonSchema.default
    },
  })
  schema.title = 'Spheres character document v1'
  schema.description =
    'Accepts full saves and partial characters. Names in reference fields must resolve uniquely within their character.'
  const template = JSON.parse(JSON.stringify(newSheet(), (k, v) => (k === 'id' ? undefined : v)))
  return { 'schema.json': schema, 'template.json': template }
}

if (import.meta.main) {
  for (const [file, value] of Object.entries(files())) {
    writeFileSync(
      new URL('../public/api/' + file, import.meta.url),
      JSON.stringify(value, null, 2) + '\n',
    )
  }
}
