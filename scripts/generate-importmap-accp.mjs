// Regenerate src/app/(payload)/admin/importMap.js with the admin components
// accp uses (TOTP required for admins), without NODE_ENV=production, which
// would make the Payload CLI open the remote D1. See src/lib/localDevTotp.ts.
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

/**
 * Child env: NODE_ENV is forced to `development`, whatever the parent shell
 * has, so the Payload CLI uses the local D1 mock and never the remote D1.
 * The TOTP flag makes the config include accp's TOTP admin components.
 */
export function importMapChildEnv(parent = process.env) {
  return { ...parent, NODE_ENV: 'development', RINSLY_IMPORTMAP_TOTP: 'admin' }
}

// Run Payload's own CLI entry with the current Node binary. Spawning the
// `payload` / `payload.cmd` shim would need a shell on Windows, which Node
// refuses for .cmd files; this works the same on every platform.
export function payloadCliPath(rootDir = process.cwd()) {
  return path.join(rootDir, 'node_modules', 'payload', 'bin.js')
}

function main() {
  const result = spawnSync(process.execPath, [payloadCliPath(), 'generate:importmap'], {
    stdio: 'inherit',
    env: importMapChildEnv(),
  })
  if (result.error) {
    console.error(result.error)
    process.exit(1)
  }
  process.exit(result.status ?? 1)
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main()
}

