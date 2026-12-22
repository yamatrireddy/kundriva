import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      '@engine': resolve('packages/engine/src'),
      '@shared': resolve('src/shared'),
      '@': resolve('src/renderer/src'),
    },
  },
  test: { include: ['tests/unit/**/*.test.ts', 'tests/db/**/*.test.ts'], environment: 'node' },
})
