import { defineConfig } from '@playwright/test'

// Each spec launches its own app with its own data folder, so files can run side by side.
export default defineConfig({ testDir: 'tests/e2e', timeout: 60_000, expect: { timeout: 15_000 }, workers: 4, fullyParallel: false, reporter: 'list', outputDir: 'test-results' })
