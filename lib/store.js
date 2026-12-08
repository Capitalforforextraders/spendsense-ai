// Storage layer: one JSON document per key.
// On Vercel the documents live in a PRIVATE Vercel Blob store (only this server can read them).
// On a local computer (node dev-server.mjs) they are plain files in the .data folder.
import { promises as fs } from 'node:fs'
import path from 'node:path'

const onVercel = !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID)
const LOCAL_DIR = path.join(process.cwd(), '.data')

/** Read a JSON document, or null when it does not exist. */
export async function readJSON (key) {
  if (onVercel) {
    const { get } = await import('@vercel/blob')
    const file = await get(key, { access: 'private', useCache: false }).catch(() => null)
    if (!file || file.statusCode !== 200) return null
    return JSON.parse(await new Response(file.stream).text())
  }
  try {
    return JSON.parse(await fs.readFile(path.join(LOCAL_DIR, key), 'utf8'))
  } catch {
    return null
  }
}

/** Write (create or replace) a JSON document. */
export async function writeJSON (key, value) {
  const body = JSON.stringify(value)
  if (onVercel) {
    const { put } = await import('@vercel/blob')
    await put(key, body, { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: 'application/json', cacheControlMaxAge: 60 })
    return
  }
  const file = path.join(LOCAL_DIR, key)
  await fs.mkdir(path.dirname(file), { recursive: true })
  await fs.writeFile(file, body)
}
