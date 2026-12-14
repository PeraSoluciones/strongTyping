// Fija la zona horaria de los tests antes de usar Date: días y semanas locales son deterministas.
process.env.TZ = 'America/Santiago'

import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: './src/test/setup.ts',
  },
})
