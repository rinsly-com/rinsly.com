// Regenerate src/app/(payload)/admin/importMap.js with the admin components
// accp uses (TOTP required for admins), without NODE_ENV=production, which
// would make the Payload CLI open the remote D1. See src/lib/localDevTotp.ts.
import { spawnSync } from 'node:child_process'

const result = spawnSync(
  process.platform === 'win32' ? 'payload.cmd' : 'payload',
  ['generate:importmap'],
  {
    stdio: 'inherit',
    env: { ...process.env, RINSLY_IMPORTMAP_TOTP: 'admin' },
  },
)
process.exit(result.status ?? 1)
