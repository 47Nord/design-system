/**
 * Tailwind Config — AUTO-GENERATED from Figma design tokens
 * Do NOT edit manually. Run `npm run tokens:build` to regenerate.
 *
 * Manual overrides go in tailwind.overrides.js (if needed)
 */

import { readFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const tokensPath = join(__dirname, 'tokens', 'raw', 'tailwind-theme.json');

// Load generated theme tokens, fall back to empty if not yet generated
let figmaTheme = {};
if (existsSync(tokensPath)) {
  figmaTheme = JSON.parse(readFileSync(tokensPath, 'utf-8'));
}

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{ts,js,html}', './index.html'],
  theme: {
    extend: {
      // These values are injected from Figma tokens
      colors: figmaTheme.colors || {},
      fontFamily: figmaTheme.fontFamily || {},
      fontSize: figmaTheme.fontSize || {},
      fontWeight: figmaTheme.fontWeight || {},
      lineHeight: figmaTheme.lineHeight || {},
      spacing: figmaTheme.spacing || {},
      borderRadius: figmaTheme.borderRadius || {},
      boxShadow: figmaTheme.boxShadow || {},
    },
  },
  plugins: [],
};
