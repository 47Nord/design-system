#!/usr/bin/env node
/**
 * Figma Token Extractor
 *
 * Connects to the Figma API and extracts design tokens:
 * - Colors (fills, strokes)
 * - Typography (font families, sizes, weights, line heights)
 * - Spacing (auto-layout padding/gaps)
 * - Border radius
 * - Shadows (drop shadows, inner shadows)
 * - Figma Variables (modern token collections)
 *
 * Usage:
 *   node tokens/figma-extractor.js                    # Uses .env config
 *   node tokens/figma-extractor.js --file=FILE_KEY    # Override file key
 *   node tokens/figma-extractor.js --nodes=1:2,3:4    # Specific nodes only
 */

import 'dotenv/config';
import { writeFileSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const RAW_DIR = join(__dirname, 'raw');

// ─── Config ───────────────────────────────────────────────────────────────────
const FIGMA_TOKEN = process.env.FIGMA_ACCESS_TOKEN;
const FIGMA_FILE_KEY = process.argv.find(a => a.startsWith('--file='))?.split('=')[1]
  || process.env.FIGMA_FILE_KEY;
const FIGMA_NODE_IDS = process.argv.find(a => a.startsWith('--nodes='))?.split('=')[1]
  || process.env.FIGMA_NODE_IDS;

const BASE_URL = 'https://api.figma.com/v1';

if (!FIGMA_TOKEN) {
  console.error('❌ FIGMA_ACCESS_TOKEN not set. Copy .env.example → .env and add your token.');
  console.error('   Get one at: https://www.figma.com/developers/api#access-tokens');
  process.exit(1);
}
if (!FIGMA_FILE_KEY) {
  console.error('❌ FIGMA_FILE_KEY not set. Add it to .env or pass --file=KEY');
  process.exit(1);
}

// ─── Figma API Client ────────────────────────────────────────────────────────
async function figmaFetch(endpoint) {
  const url = `${BASE_URL}${endpoint}`;
  console.log(`  📡 GET ${url.replace(BASE_URL, '')}`);

  const res = await fetch(url, {
    headers: { 'X-Figma-Token': FIGMA_TOKEN },
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Figma API ${res.status}: ${body}`);
  }
  return res.json();
}

// ─── Token Extraction ─────────────────────────────────────────────────────────

/** Convert Figma RGBA (0-1) to CSS hex/rgba */
function figmaColorToCSS(color) {
  const r = Math.round(color.r * 255);
  const g = Math.round(color.g * 255);
  const b = Math.round(color.b * 255);
  const a = color.a ?? 1;

  if (a === 1) {
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  }
  return `rgba(${r}, ${g}, ${b}, ${a.toFixed(2)})`;
}

/** Convert Figma shadow to CSS box-shadow */
function figmaShadowToCSS(effect) {
  const { offset, radius, spread, color } = effect;
  const x = offset?.x ?? 0;
  const y = offset?.y ?? 0;
  const blur = radius ?? 0;
  const sp = spread ?? 0;
  const c = figmaColorToCSS(color);
  const inset = effect.type === 'INNER_SHADOW' ? 'inset ' : '';
  return `${inset}${x}px ${y}px ${blur}px ${sp}px ${c}`;
}

/** Extract tokens from Figma styles */
function extractStyleTokens(styles, nodes) {
  const tokens = {
    colors: {},
    typography: {},
    shadows: {},
  };

  for (const [nodeId, styleMeta] of Object.entries(styles)) {
    const node = nodes[nodeId];
    if (!node?.document) continue;

    const doc = node.document;
    const name = styleMeta.name
      .toLowerCase()
      .replace(/\//g, '-')
      .replace(/\s+/g, '-')
      .replace(/[^a-z0-9-]/g, '');

    switch (styleMeta.style_type) {
      case 'FILL': {
        const fill = doc.fills?.[0];
        if (fill?.type === 'SOLID') {
          tokens.colors[name] = figmaColorToCSS(fill.color);
        }
        break;
      }
      case 'TEXT': {
        const style = doc.style;
        if (style) {
          tokens.typography[name] = {
            fontFamily: style.fontFamily,
            fontSize: `${style.fontSize}px`,
            fontWeight: style.fontWeight,
            lineHeight: style.lineHeightPx ? `${style.lineHeightPx}px` : 'normal',
            letterSpacing: style.letterSpacing ? `${style.letterSpacing}px` : 'normal',
          };
        }
        break;
      }
      case 'EFFECT': {
        const shadow = doc.effects?.filter(e =>
          e.type === 'DROP_SHADOW' || e.type === 'INNER_SHADOW'
        );
        if (shadow?.length) {
          tokens.shadows[name] = shadow.map(figmaShadowToCSS).join(', ');
        }
        break;
      }
    }
  }

  return tokens;
}

/** Walk the node tree to extract spacing and border-radius from components */
function extractComponentTokens(document) {
  const spacing = {};
  const borderRadius = {};

  function walk(node, path = '') {
    const name = node.name?.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') || '';
    const fullPath = path ? `${path}-${name}` : name;

    // Extract auto-layout spacing
    if (node.layoutMode && (node.itemSpacing || node.paddingTop)) {
      if (node.itemSpacing) spacing[`${fullPath}-gap`] = `${node.itemSpacing}px`;
      if (node.paddingTop) spacing[`${fullPath}-pt`] = `${node.paddingTop}px`;
      if (node.paddingRight) spacing[`${fullPath}-pr`] = `${node.paddingRight}px`;
      if (node.paddingBottom) spacing[`${fullPath}-pb`] = `${node.paddingBottom}px`;
      if (node.paddingLeft) spacing[`${fullPath}-pl`] = `${node.paddingLeft}px`;
    }

    // Extract border radius
    if (node.cornerRadius) {
      borderRadius[fullPath] = `${node.cornerRadius}px`;
    } else if (node.rectangleCornerRadii) {
      const [tl, tr, br, bl] = node.rectangleCornerRadii;
      borderRadius[fullPath] = `${tl}px ${tr}px ${br}px ${bl}px`;
    }

    // Recurse into children
    if (node.children) {
      for (const child of node.children) {
        walk(child, node.type === 'CANVAS' ? '' : fullPath);
      }
    }
  }

  walk(document);
  return { spacing, borderRadius };
}

/** Extract Figma Variables (modern token system) */
async function extractVariables() {
  try {
    const data = await figmaFetch(`/files/${FIGMA_FILE_KEY}/variables/local`);

    const variables = {};
    const collections = data.meta?.variableCollections || {};
    const vars = data.meta?.variables || {};

    for (const [varId, variable] of Object.entries(vars)) {
      const collection = collections[variable.variableCollectionId];
      const collectionName = collection?.name?.toLowerCase().replace(/\s+/g, '-') || 'default';
      const varName = variable.name.toLowerCase().replace(/\//g, '-').replace(/\s+/g, '-');

      if (!variables[collectionName]) variables[collectionName] = {};

      // Get the value from the default mode
      const defaultModeId = collection?.defaultModeId;
      const value = variable.valuesByMode?.[defaultModeId];

      if (value && variable.resolvedType === 'COLOR') {
        variables[collectionName][varName] = figmaColorToCSS(value);
      } else if (value && variable.resolvedType === 'FLOAT') {
        variables[collectionName][varName] = `${value}px`;
      } else if (value && variable.resolvedType === 'STRING') {
        variables[collectionName][varName] = value;
      }
    }

    return variables;
  } catch (err) {
    console.log('  ⚠️  Variables API not available (requires Figma Enterprise or newer plan)');
    console.log(`     ${err.message}`);
    return null;
  }
}

// ─── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  console.log('🎨 Figma Token Extractor');
  console.log(`   File: ${FIGMA_FILE_KEY}`);
  console.log('');

  // 1. Fetch file metadata (styles + structure)
  console.log('1️⃣  Fetching file structure...');
  const file = await figmaFetch(`/files/${FIGMA_FILE_KEY}`);
  console.log(`   ✅ "${file.name}" — ${file.lastModified}`);

  // 2. Fetch published styles
  console.log('\n2️⃣  Fetching styles...');
  const stylesData = await figmaFetch(`/files/${FIGMA_FILE_KEY}/styles`);
  const styles = {};
  for (const style of stylesData.meta?.styles || []) {
    styles[style.node_id] = style;
  }
  console.log(`   ✅ Found ${Object.keys(styles).length} styles`);

  // 3. Fetch style node details
  let styleTokens = { colors: {}, typography: {}, shadows: {} };
  if (Object.keys(styles).length > 0) {
    console.log('\n3️⃣  Fetching style details...');
    const nodeIds = Object.keys(styles).join(',');
    const nodesData = await figmaFetch(`/files/${FIGMA_FILE_KEY}/nodes?ids=${nodeIds}`);
    styleTokens = extractStyleTokens(styles, nodesData.nodes || {});
    console.log(`   ✅ Colors: ${Object.keys(styleTokens.colors).length}`);
    console.log(`   ✅ Typography: ${Object.keys(styleTokens.typography).length}`);
    console.log(`   ✅ Shadows: ${Object.keys(styleTokens.shadows).length}`);
  }

  // 4. Extract component-level tokens (spacing, radius)
  console.log('\n4️⃣  Extracting component tokens...');
  const componentTokens = extractComponentTokens(file.document);
  console.log(`   ✅ Spacing: ${Object.keys(componentTokens.spacing).length}`);
  console.log(`   ✅ Border Radius: ${Object.keys(componentTokens.borderRadius).length}`);

  // 5. Try Figma Variables API (Enterprise/newer plans)
  console.log('\n5️⃣  Fetching Figma Variables...');
  const variables = await extractVariables();
  if (variables) {
    console.log(`   ✅ Variable collections: ${Object.keys(variables).length}`);
  }

  // 6. Combine and write output
  const allTokens = {
    _meta: {
      source: 'figma',
      fileKey: FIGMA_FILE_KEY,
      fileName: file.name,
      lastModified: file.lastModified,
      extractedAt: new Date().toISOString(),
    },
    colors: { ...styleTokens.colors, ...(variables?.colors || {}) },
    typography: styleTokens.typography,
    spacing: componentTokens.spacing,
    borderRadius: componentTokens.borderRadius,
    shadows: styleTokens.shadows,
    variables: variables || {},
  };

  mkdirSync(RAW_DIR, { recursive: true });

  const outputPath = join(RAW_DIR, 'figma-tokens.json');
  writeFileSync(outputPath, JSON.stringify(allTokens, null, 2));
  console.log(`\n✅ Tokens written to: ${outputPath}`);

  // 7. Also write a component manifest (for the generator)
  console.log('\n6️⃣  Building component manifest...');
  const components = {};
  const componentSets = {};

  function walkComponents(node) {
    if (node.type === 'COMPONENT') {
      components[node.id] = {
        name: node.name,
        description: node.description || '',
        width: node.absoluteBoundingBox?.width,
        height: node.absoluteBoundingBox?.height,
      };
    }
    if (node.type === 'COMPONENT_SET') {
      componentSets[node.id] = {
        name: node.name,
        description: node.description || '',
        variants: node.children?.map(c => c.name) || [],
      };
    }
    if (node.children) node.children.forEach(walkComponents);
  }
  walkComponents(file.document);

  const manifestPath = join(RAW_DIR, 'component-manifest.json');
  writeFileSync(manifestPath, JSON.stringify({
    _meta: allTokens._meta,
    components,
    componentSets,
  }, null, 2));
  console.log(`   ✅ ${Object.keys(components).length} components, ${Object.keys(componentSets).length} component sets`);
  console.log(`   Written to: ${manifestPath}`);

  console.log('\n🎉 Done! Run `npm run tokens:build` to transform into CSS/Tailwind.');
}

main().catch(err => {
  console.error('❌ Fatal error:', err.message);
  process.exit(1);
});
