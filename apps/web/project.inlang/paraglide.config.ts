import { defineConfig } from '@inlang/paraglide-js';

// Keep these explicit: the Vite plugin and the CLI have different defaults, and both write `outdir`.
export default defineConfig({
  outdir: './src/paraglide',
  strategy: ['localStorage', 'preferredLanguage', 'baseLocale'],
  outputStructure: 'locale-modules',
  isDevelopment: 'import.meta.env.DEV',
  emitTsDeclarations: true,
});
