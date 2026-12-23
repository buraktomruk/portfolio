import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { legalPagesPlugin, resolveLegal } from './scripts/legal-pages.js'

// https://vitejs.dev/config/
export default defineConfig(({ command }) => {
  // Only a build creates the legal pages, so the dev server shows no links to them.
  const legal = command === 'build' ? resolveLegal() : { impressum: false, privacy: false }
  return {
    plugins: [react(), legalPagesPlugin(legal)],
    define: {
      __LEGAL_IMPRESSUM__: JSON.stringify(legal.impressum),
      __LEGAL_PRIVACY__: JSON.stringify(legal.privacy),
    },
  }
})
