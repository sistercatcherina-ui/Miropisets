/// <reference types="vitest" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// Адрес на GitHub Pages: https://sistercatcherina-ui.github.io/Miropisets/
// Поэтому при сборке все пути начинаются с /Miropisets/.
const base = process.env.BASE_PATH ?? '/Miropisets/';

export default defineConfig({
  base,
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Мирописец — блокнот писателя',
        short_name: 'Мирописец',
        description: 'Умный блокнот для писателей, сценаристов и блогеров: миры, сюжет, персонажи.',
        lang: 'ru',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'any',
        background_color: '#eef5fc',
        theme_color: '#1e3a6b',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        // Шрифты для греческого и вьетнамского не нужны офлайн — не скачиваем их заранее.
        globIgnores: ['**/*-greek*', '**/*-vietnamese*', '**/*-math*', '**/*-symbols*'],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
  },
});
