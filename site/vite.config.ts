// Builds the GitHub Pages site (landing page + privacy policy) into dist-site/.
// Run: npm run site:build. The demo imports the extension's own code from src/.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import { markdownToHtml } from './markdown';

const root = import.meta.dirname;

function privacyPolicy(): Plugin {
  return {
    name: 'hourtag-privacy',
    transformIndexHtml(html) {
      if (!html.includes('<!--PRIVACY-->')) return html;
      const md = readFileSync(resolve(root, '../docs/privacy.md'), 'utf8');
      return html.replace('<!--PRIVACY-->', markdownToHtml(md));
    },
  };
}

export default defineConfig({
  root,
  base: './',
  publicDir: resolve(root, 'public'),
  resolve: { alias: { '@': resolve(root, '../src') } },
  plugins: [privacyPolicy()],
  build: {
    outDir: resolve(root, '../dist-site'),
    emptyOutDir: true,
    rollupOptions: {
      input: { index: resolve(root, 'index.html'), privacy: resolve(root, 'privacy.html') },
    },
  },
});
