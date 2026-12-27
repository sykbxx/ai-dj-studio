import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  base: '/ai-dj-studio/',
  plugins: [react()],
  build: { license: { fileName: 'THIRD_PARTY_NOTICES.md' } },
})
