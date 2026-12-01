import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// base: './' → GitHub Pages(https://아이디.github.io/저장소명/) 어떤 경로에서도 동작
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
})
