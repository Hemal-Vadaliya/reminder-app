import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'

const basePath = process.env.VITE_BASE_PATH ?? '/'

// Defaults to root-relative paths for local dev. For GitHub Pages, the
// deploy workflow sets VITE_BASE_PATH to "/<repo-name>/" at build time so
// asset URLs resolve under the repo's subpath.
export default defineConfig({
  base: basePath,
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    globals: true,
  },
})
