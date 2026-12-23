import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tsconfigPaths from 'vite-tsconfig-paths'

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  resolve: {
    // server-only throws outside the react-server condition, which Vitest does not set.
    alias: { 'server-only': new URL('./tests/serverOnlyStub.ts', import.meta.url).pathname },
  },
  test: {
    environment: 'node',
    include: ['tests/unit/**/*.unit.spec.ts', 'tests/unit/**/*.unit.spec.tsx'],
  },
})
