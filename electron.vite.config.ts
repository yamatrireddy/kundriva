import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const alias = {
  '@engine': resolve('packages/engine/src'),
  '@shared': resolve('src/shared'),
  '@': resolve('src/renderer/src'),
}

export default defineConfig({
  main: {
    resolve: { alias },
    build: { rollupOptions: { external: ['better-sqlite3', 'electron', 'node-llama-cpp'] } },
  },
  preload: {
    resolve: { alias },
    // A sandboxed preload script must be a single CommonJS file.
    build: { rollupOptions: { output: { format: 'cjs', entryFileNames: '[name].cjs' } } },
  },
  renderer: { resolve: { alias }, build: { minify: true }, plugins: [react(), tailwindcss()] },
})
