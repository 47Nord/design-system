#!/usr/bin/env node
/**
 * Component Registry — Discovers and catalogs all design system components
 *
 * Scans src/components/ and src/views/ to build a searchable registry.
 * The agent uses this to know what's available before generating new components.
 *
 * Usage:
 *   node scripts/component-registry.js             # Rebuild registry
 *   node scripts/component-registry.js --search card  # Search for components
 *   node scripts/component-registry.js --list       # List all with details
 *
 * Output: tokens/raw/component-registry.json
 */

import { readFileSync, writeFileSync, readdirSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const COMPONENTS_DIR = join(ROOT, 'src', 'components');
const VIEWS_DIR = join(ROOT, 'src', 'views');
const LAYOUTS_DIR = join(ROOT, 'src', 'layouts');
const OUTPUT = join(ROOT, 'tokens', 'raw', 'component-registry.json');

// ─── Parse a Lit component file ─────────────────────────────────────────────
function parseComponent(filePath, type) {
  const content = readFileSync(filePath, 'utf-8');

  // Extract tag name
  const tagMatch = content.match(/@customElement\(['"](.+?)['"]\)/);
  const tag = tagMatch?.[1] || null;

  // Extract class name
  const classMatch = content.match(/export class (\w+)/);
  const className = classMatch?.[1] || null;

  // Extract properties
  const properties = [];
  const propRegex = /@property\(([^)]*)\)\s*\n?\s*(\w+)(?:\s*[:?]\s*(.+?))?\s*=\s*(.+?);/g;
  let match;
  while ((match = propRegex.exec(content)) !== null) {
    const decoratorArgs = match[1];
    const name = match[2];
    const typeAnnotation = match[3]?.trim();
    const defaultValue = match[4]?.trim().replace(/['"]/g, '');

    properties.push({
      name,
      type: typeAnnotation || 'string',
      default: defaultValue,
      reflects: decoratorArgs.includes('reflect: true'),
    });
  }

  // Extract slots
  const slots = [];
  const slotRegex = /<slot(?:\s+name=['"](.+?)['"])?\s*>/g;
  while ((match = slotRegex.exec(content)) !== null) {
    slots.push(match[1] || 'default');
  }

  // Extract custom events
  const events = [];
  const eventRegex = /new CustomEvent\(['"](.+?)['"]/g;
  while ((match = eventRegex.exec(content)) !== null) {
    events.push(match[1]);
  }

  // Extract CSS parts
  const parts = [];
  const partRegex = /part=['"](.+?)['"]/g;
  while ((match = partRegex.exec(content)) !== null) {
    parts.push(match[1]);
  }

  // Extract JSDoc description
  const jsdocMatch = content.match(/\/\*\*\s*\n\s*\*\s*<[\w-]+>\s*—\s*(.+?)(?:\n|\*)/);
  const description = jsdocMatch?.[1]?.trim() || '';

  // Extract design tokens used
  const tokenRegex = /var\(--(\w[\w-]*)/g;
  const tokensUsed = new Set();
  while ((match = tokenRegex.exec(content)) !== null) {
    tokensUsed.add(match[1]);
  }

  // Extract imports (component dependencies)
  const deps = [];
  const importRegex = /import\s+.*?from\s+['"]\.\/([\w-]+)\.js['"]/g;
  while ((match = importRegex.exec(content)) !== null) {
    deps.push(match[1]);
  }

  return {
    tag,
    className,
    type,
    description,
    file: filePath.replace(ROOT + '/', ''),
    properties,
    slots,
    events,
    cssParts: parts,
    tokensUsed: [...tokensUsed],
    dependencies: deps,
  };
}

// ─── Scan directories ───────────────────────────────────────────────────────
function scanDir(dir, type) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter(f => f.endsWith('.ts') && !f.endsWith('.d.ts'))
    .map(f => parseComponent(join(dir, f), type))
    .filter(c => c.tag); // only valid components
}

// ─── Main ───────────────────────────────────────────────────────────────────
function main() {
  const args = process.argv.slice(2);

  console.log('📦 Component Registry\n');

  // Scan all component directories
  const components = [
    ...scanDir(COMPONENTS_DIR, 'component'),
    ...scanDir(VIEWS_DIR, 'view'),
    ...scanDir(LAYOUTS_DIR, 'layout'),
  ];

  // Handle --search
  const searchArg = args.find(a => a.startsWith('--search'));
  if (searchArg) {
    const query = args[args.indexOf(searchArg) + 1] || searchArg.split('=')[1];
    if (!query) {
      console.error('Usage: --search <query>');
      process.exit(1);
    }

    const results = components.filter(c =>
      c.tag?.includes(query) ||
      c.description?.toLowerCase().includes(query.toLowerCase()) ||
      c.properties.some(p => p.name.includes(query))
    );

    if (results.length === 0) {
      console.log(`No components matching "${query}"\n`);
      console.log('Available components:');
      components.forEach(c => console.log(`  <${c.tag}> — ${c.description}`));
    } else {
      results.forEach(c => printComponent(c));
    }
    return;
  }

  // Handle --list
  if (args.includes('--list')) {
    components.forEach(c => printComponent(c));
    return;
  }

  // Default: rebuild registry
  const registry = {
    _meta: {
      generatedAt: new Date().toISOString(),
      totalComponents: components.filter(c => c.type === 'component').length,
      totalViews: components.filter(c => c.type === 'view').length,
      totalLayouts: components.filter(c => c.type === 'layout').length,
    },
    components: {},
  };

  for (const comp of components) {
    registry.components[comp.tag] = comp;
  }

  writeFileSync(OUTPUT, JSON.stringify(registry, null, 2));
  console.log(`✅ Registry built: ${components.length} components`);
  console.log(`   Components: ${registry._meta.totalComponents}`);
  console.log(`   Views:      ${registry._meta.totalViews}`);
  console.log(`   Layouts:    ${registry._meta.totalLayouts}`);
  console.log(`   Output:     ${OUTPUT}`);

  // Summary table
  console.log('\n📋 Component Catalog:');
  console.log('─'.repeat(70));
  console.log('  Tag'.padEnd(30) + 'Type'.padEnd(15) + 'Props'.padEnd(8) + 'Slots');
  console.log('─'.repeat(70));
  for (const c of components) {
    console.log(
      `  <${c.tag}>`.padEnd(30) +
      c.type.padEnd(15) +
      String(c.properties.length).padEnd(8) +
      c.slots.join(', ')
    );
  }
}

function printComponent(c) {
  console.log(`\n${'═'.repeat(60)}`);
  console.log(`  <${c.tag}>`);
  console.log(`  ${c.description}`);
  console.log(`${'═'.repeat(60)}`);
  console.log(`  Type:    ${c.type}`);
  console.log(`  File:    ${c.file}`);

  if (c.properties.length > 0) {
    console.log(`  Props:`);
    for (const p of c.properties) {
      console.log(`    ${p.name}: ${p.type} = ${p.default}${p.reflects ? ' (reflects)' : ''}`);
    }
  }
  if (c.slots.length > 0) console.log(`  Slots:   ${c.slots.join(', ')}`);
  if (c.events.length > 0) console.log(`  Events:  ${c.events.join(', ')}`);
  if (c.cssParts.length > 0) console.log(`  Parts:   ${c.cssParts.join(', ')}`);
  if (c.dependencies.length > 0) console.log(`  Deps:    ${c.dependencies.join(', ')}`);
  console.log(`  Tokens:  ${c.tokensUsed.length} used`);
}

main();
