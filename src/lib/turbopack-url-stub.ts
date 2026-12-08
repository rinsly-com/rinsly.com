/**
 * Browser stand-in for Node's `url`. Turbopack's client polyfill
 * (`next/dist/compiled/native-url`) has no `fileURLToPath`, and Payload's
 * dependency checker calls it while the module is loading:
 * `fileURLToPath is not a function`.
 *
 * The checker only needs a string so `path.dirname` can finish. It never
 * reads the filesystem from here (`fs` is stubbed). The server keeps Node's
 * real `url` module.
 */
export function fileURLToPath(input: string | URL | undefined): string {
  const href = typeof input === 'string' ? input : input instanceof URL ? input.href : ''
  if (!href.startsWith('file:')) return '/'
  try {
    return decodeURIComponent(new URL(href).pathname)
  } catch {
    return '/'
  }
}

export function pathToFileURL(filePath: string): URL {
  const path = filePath.startsWith('/') ? filePath : `/${filePath}`
  return new URL(`file://${path}`)
}

export const URL = globalThis.URL
export const URLSearchParams = globalThis.URLSearchParams
