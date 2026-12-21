import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // Ensures relative asset paths for GitHub Pages / static hosting
  assetsInclude: ['**/*.bin'], // Baked trees and rocks
});
