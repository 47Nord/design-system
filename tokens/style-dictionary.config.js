#!/usr/bin/env node
/**
 * Style Dictionary — Transforms Figma tokens into:
 * 1. CSS custom properties (tokens.css)
 * 2. Tailwind theme extension (tailwind-theme.json)
 * 3. TypeScript constants (tokens.ts)
 *
 * Run: npm run tokens:build
 */

import { readFileSync, writeFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RAW_DIR = join(__dirname, 'raw');
const SRC_DIR = join(__dirname, '..', 'src');
const TOKENS_FILE = join(RAW_DIR, 'figma-tokens.json');

if (!existsSync(TOKENS_FILE)) {
  console.error('❌ No tokens found. Run `npm run tokens:fetch` first.');
  process.exit(1);
}

const tokens = JSON.parse(readFileSync(TOKENS_FILE, 'utf-8'));
console.log(`🔧 Style Dictionary — Building from "${tokens._meta.fileName}"`);
console.log(`   Extracted: ${tokens._meta.extractedAt}\n`);

// ─── 1. Generate CSS Custom Properties ──────────────────────────────────────
function generateCSS(tokens) {
  let css = `/* AUTO-GENERATED — Do not edit manually */\n`;
  css += `/* Source: Figma file "${tokens._meta.fileName}" */\n`;
  css += `/* Generated: ${new Date().toISOString()} */\n\n`;
  css += `:root {\n`;

  // Colors
  css += `  /* Colors */\n`;
  for (const [name, value] of Object.entries(tokens.colors)) {
    css += `  --color-${name}: ${value};\n`;
  }

  // Typography
  css += `\n  /* Typography */\n`;
  for (const [name, style] of Object.entries(tokens.typography)) {
    css += `  --font-${name}-family: '${style.fontFamily}', sans-serif;\n`;
    css += `  --font-${name}-size: ${style.fontSize};\n`;
    css += `  --font-${name}-weight: ${style.fontWeight};\n`;
    css += `  --font-${name}-line-height: ${style.lineHeight};\n`;
    if (style.letterSpacing !== 'normal') {
      css += `  --font-${name}-letter-spacing: ${style.letterSpacing};\n`;
    }
  }

  // Spacing
  if (Object.keys(tokens.spacing).length > 0) {
    css += `\n  /* Spacing */\n`;
    for (const [name, value] of Object.entries(tokens.spacing)) {
      css += `  --spacing-${name}: ${value};\n`;
    }
  }

  // Border Radius
  if (Object.keys(tokens.borderRadius).length > 0) {
    css += `\n  /* Border Radius */\n`;
    for (const [name, value] of Object.entries(tokens.borderRadius)) {
      css += `  --radius-${name}: ${value};\n`;
    }
  }

  // Shadows
  if (Object.keys(tokens.shadows).length > 0) {
    css += `\n  /* Shadows */\n`;
    for (const [name, value] of Object.entries(tokens.shadows)) {
      css += `  --shadow-${name}: ${value};\n`;
    }
  }

  // Figma Variables (grouped by collection)
  for (const [collection, vars] of Object.entries(tokens.variables)) {
    if (typeof vars !== 'object' || Object.keys(vars).length === 0) continue;
    css += `\n  /* Variables: ${collection} */\n`;
    for (const [name, value] of Object.entries(vars)) {
      css += `  --${collection}-${name}: ${value};\n`;
    }
  }

  css += `}\n`;
  return css;
}

// ─── 2. Generate Tailwind Theme Extension ───────────────────────────────────
function generateTailwindTheme(tokens) {
  const theme = {
    colors: {},
    fontFamily: {},
    fontSize: {},
    fontWeight: {},
    lineHeight: {},
    spacing: {},
    borderRadius: {},
    boxShadow: {},
  };

  // Colors → use CSS variables so they stay reactive
  for (const name of Object.keys(tokens.colors)) {
    theme.colors[name] = `var(--color-${name})`;
  }

  // Typography → extract unique families, sizes, weights
  const families = new Set();
  for (const [name, style] of Object.entries(tokens.typography)) {
    const familyKey = style.fontFamily.toLowerCase().replace(/\s+/g, '-');
    if (!families.has(familyKey)) {
      families.add(familyKey);
      theme.fontFamily[familyKey] = [`'${style.fontFamily}'`, 'sans-serif'];
    }
    theme.fontSize[name] = [style.fontSize, { lineHeight: style.lineHeight }];
    theme.fontWeight[name] = String(style.fontWeight);
    theme.lineHeight[name] = style.lineHeight;
  }

  // Spacing → simplify names
  for (const [name, value] of Object.entries(tokens.spacing)) {
    theme.spacing[name] = value;
  }

  // Border Radius
  for (const [name, value] of Object.entries(tokens.borderRadius)) {
    theme.borderRadius[name] = value;
  }

  // Shadows
  for (const [name, value] of Object.entries(tokens.shadows)) {
    theme.boxShadow[name] = value;
  }

  return theme;
}

// ─── 3. Generate TypeScript Constants ───────────────────────────────────────
function generateTypeScript(tokens) {
  let ts = `// AUTO-GENERATED — Do not edit manually\n`;
  ts += `// Source: Figma file "${tokens._meta.fileName}"\n\n`;

  ts += `export const colors = ${JSON.stringify(tokens.colors, null, 2)} as const;\n\n`;
  ts += `export const typography = ${JSON.stringify(tokens.typography, null, 2)} as const;\n\n`;
  ts += `export const spacing = ${JSON.stringify(tokens.spacing, null, 2)} as const;\n\n`;
  ts += `export const borderRadius = ${JSON.stringify(tokens.borderRadius, null, 2)} as const;\n\n`;
  ts += `export const shadows = ${JSON.stringify(tokens.shadows, null, 2)} as const;\n\n`;

  ts += `export type ColorToken = keyof typeof colors;\n`;
  ts += `export type TypographyToken = keyof typeof typography;\n`;
  ts += `export type SpacingToken = keyof typeof spacing;\n`;

  return ts;
}

// ─── Build ──────────────────────────────────────────────────────────────────
const css = generateCSS(tokens);
const cssPath = join(SRC_DIR, 'tokens.css');
writeFileSync(cssPath, css);
console.log(`✅ CSS Custom Properties → ${cssPath}`);

const tailwindTheme = generateTailwindTheme(tokens);
const tailwindPath = join(RAW_DIR, 'tailwind-theme.json');
writeFileSync(tailwindPath, JSON.stringify(tailwindTheme, null, 2));
console.log(`✅ Tailwind Theme       → ${tailwindPath}`);

const tsTokens = generateTypeScript(tokens);
const tsPath = join(SRC_DIR, 'tokens.ts');
writeFileSync(tsPath, tsTokens);
console.log(`✅ TypeScript Constants  → ${tsPath}`);

// ─── Diff Report ────────────────────────────────────────────────────────────
const prevPath = join(RAW_DIR, 'figma-tokens.prev.json');
if (existsSync(prevPath)) {
  const prev = JSON.parse(readFileSync(prevPath, 'utf-8'));
  const changes = [];

  for (const category of ['colors', 'typography', 'spacing', 'borderRadius', 'shadows']) {
    const oldKeys = new Set(Object.keys(prev[category] || {}));
    const newKeys = new Set(Object.keys(tokens[category] || {}));

    for (const key of newKeys) {
      if (!oldKeys.has(key)) changes.push(`  + ${category}.${key}`);
    }
    for (const key of oldKeys) {
      if (!newKeys.has(key)) changes.push(`  - ${category}.${key}`);
    }
    for (const key of newKeys) {
      if (oldKeys.has(key)) {
        const oldVal = JSON.stringify(prev[category][key]);
        const newVal = JSON.stringify(tokens[category][key]);
        if (oldVal !== newVal) changes.push(`  ~ ${category}.${key}`);
      }
    }
  }

  if (changes.length > 0) {
    console.log(`\n📋 Changes since last build:`);
    changes.forEach(c => console.log(c));

    // Write changelog
    const changelogPath = join(RAW_DIR, 'changelog.json');
    const changelog = existsSync(changelogPath)
      ? JSON.parse(readFileSync(changelogPath, 'utf-8'))
      : [];
    changelog.unshift({
      date: new Date().toISOString(),
      changes: changes.map(c => c.trim()),
    });
    writeFileSync(changelogPath, JSON.stringify(changelog.slice(0, 50), null, 2));
  } else {
    console.log('\n✅ No changes since last build.');
  }
}

// Save current as prev for next diff
writeFileSync(prevPath, JSON.stringify(tokens, null, 2));

console.log('\n🎉 Build complete! Tailwind config will auto-load the theme.');
