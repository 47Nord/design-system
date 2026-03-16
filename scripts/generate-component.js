#!/usr/bin/env node
/**
 * Component Generator — Figma → Web Component
 *
 * Takes a Figma component node URL or ID, fetches its spec from the Figma API,
 * and generates a production-ready Lit Web Component.
 *
 * Usage:
 *   node scripts/generate-component.js "https://www.figma.com/design/FILE/Name?node-id=123:456"
 *   node scripts/generate-component.js --node=123:456
 *   node scripts/generate-component.js --node=123:456 --name=ds-card
 *
 * What it does:
 *   1. Fetches component details from Figma API (layout, children, variants, auto-layout)
 *   2. Maps Figma properties → Web Component properties
 *   3. Maps Figma auto-layout → CSS Flexbox/Grid
 *   4. Maps Figma fills/strokes → CSS custom properties (design tokens)
 *   5. Generates a .ts file using the Lit framework
 *   6. Adds the component to the barrel export (src/index.ts)
 */

import 'dotenv/config';
import { writeFileSync, readFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const SRC = join(ROOT, 'src', 'components');

const FIGMA_TOKEN = process.env.FIGMA_ACCESS_TOKEN;
const FIGMA_FILE_KEY = process.env.FIGMA_FILE_KEY;
const BASE_URL = 'https://api.figma.com/v1';

// ─── Parse Arguments ────────────────────────────────────────────────────────
function parseArgs() {
  const args = process.argv.slice(2);
  let nodeId = null;
  let componentName = null;
  let fileKey = FIGMA_FILE_KEY;

  for (const arg of args) {
    if (arg.startsWith('--node=')) {
      nodeId = arg.split('=')[1];
    } else if (arg.startsWith('--name=')) {
      componentName = arg.split('=')[1];
    } else if (arg.startsWith('https://')) {
      // Parse Figma URL: figma.com/design/FILE_KEY/Name?node-id=X:Y
      const url = new URL(arg);
      const pathParts = url.pathname.split('/');
      fileKey = pathParts[2]; // /design/FILE_KEY/...
      nodeId = url.searchParams.get('node-id')?.replace('-', ':');
    }
  }

  if (!nodeId) {
    console.error('Usage: node scripts/generate-component.js <figma-url>');
    console.error('   or: node scripts/generate-component.js --node=123:456 --name=ds-card');
    process.exit(1);
  }

  return { nodeId, componentName, fileKey };
}

// ─── Figma API ──────────────────────────────────────────────────────────────
async function figmaFetch(endpoint) {
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    headers: { 'X-Figma-Token': FIGMA_TOKEN },
  });
  if (!res.ok) throw new Error(`Figma API ${res.status}: ${await res.text()}`);
  return res.json();
}

// ─── Figma → CSS Mapping ───────────────────────────────────────────────────
function figmaColorToVar(color, tokenColors) {
  const hex = `#${Math.round(color.r * 255).toString(16).padStart(2, '0')}${Math.round(color.g * 255).toString(16).padStart(2, '0')}${Math.round(color.b * 255).toString(16).padStart(2, '0')}`;

  // Try to match to an existing design token
  for (const [name, value] of Object.entries(tokenColors)) {
    if (value.toLowerCase() === hex.toLowerCase()) {
      return `var(--color-${name})`;
    }
  }
  return hex;
}

function layoutToCSS(node) {
  const styles = [];

  if (node.layoutMode === 'HORIZONTAL') {
    styles.push('display: flex');
    styles.push('flex-direction: row');
  } else if (node.layoutMode === 'VERTICAL') {
    styles.push('display: flex');
    styles.push('flex-direction: column');
  }

  if (node.itemSpacing) styles.push(`gap: ${node.itemSpacing}px`);
  if (node.paddingTop) styles.push(`padding-top: ${node.paddingTop}px`);
  if (node.paddingRight) styles.push(`padding-right: ${node.paddingRight}px`);
  if (node.paddingBottom) styles.push(`padding-bottom: ${node.paddingBottom}px`);
  if (node.paddingLeft) styles.push(`padding-left: ${node.paddingLeft}px`);

  if (node.primaryAxisAlignItems === 'CENTER') styles.push('justify-content: center');
  if (node.primaryAxisAlignItems === 'MAX') styles.push('justify-content: flex-end');
  if (node.primaryAxisAlignItems === 'SPACE_BETWEEN') styles.push('justify-content: space-between');

  if (node.counterAxisAlignItems === 'CENTER') styles.push('align-items: center');
  if (node.counterAxisAlignItems === 'MAX') styles.push('align-items: flex-end');

  if (node.cornerRadius) styles.push(`border-radius: ${node.cornerRadius}px`);

  return styles;
}

function nodeToCSS(node, tokenColors = {}) {
  const styles = layoutToCSS(node);

  // Background
  const fill = node.fills?.[0];
  if (fill?.type === 'SOLID' && fill.visible !== false) {
    styles.push(`background: ${figmaColorToVar(fill.color, tokenColors)}`);
  }

  // Border
  const stroke = node.strokes?.[0];
  if (stroke?.type === 'SOLID' && stroke.visible !== false) {
    const width = node.strokeWeight || 1;
    styles.push(`border: ${width}px solid ${figmaColorToVar(stroke.color, tokenColors)}`);
  }

  // Text styles
  if (node.type === 'TEXT' && node.style) {
    const s = node.style;
    styles.push(`font-family: '${s.fontFamily}', sans-serif`);
    styles.push(`font-size: ${s.fontSize}px`);
    styles.push(`font-weight: ${s.fontWeight}`);
    if (s.lineHeightPx) styles.push(`line-height: ${s.lineHeightPx}px`);
    if (fill?.type === 'SOLID') {
      styles.push(`color: ${figmaColorToVar(fill.color, tokenColors)}`);
    }
  }

  // Sizing
  if (node.absoluteBoundingBox) {
    const { width, height } = node.absoluteBoundingBox;
    if (node.layoutSizingHorizontal === 'FIXED') styles.push(`width: ${width}px`);
    if (node.layoutSizingVertical === 'FIXED') styles.push(`height: ${height}px`);
  }

  return styles;
}

// ─── Component Code Generator ───────────────────────────────────────────────
function generateComponent(name, node, tokenColors) {
  const className = name
    .split('-')
    .map(p => p.charAt(0).toUpperCase() + p.slice(1))
    .join('');

  // Detect variants from component set
  const variants = [];
  if (node.componentPropertyDefinitions) {
    for (const [propName, def] of Object.entries(node.componentPropertyDefinitions)) {
      if (def.type === 'VARIANT') {
        variants.push({
          name: propName.toLowerCase().replace(/\s+/g, ''),
          values: def.variantOptions || [],
          default: def.defaultValue,
        });
      } else if (def.type === 'BOOLEAN') {
        variants.push({
          name: propName.toLowerCase().replace(/\s+/g, ''),
          type: 'boolean',
          default: def.defaultValue,
        });
      }
    }
  }

  // Build CSS from node tree
  const hostStyles = nodeToCSS(node, tokenColors);

  // Build child elements
  const childElements = [];
  const childStyles = {};

  function processChildren(children, depth = 0) {
    if (!children) return;
    for (const child of children) {
      const childName = child.name?.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') || `element-${depth}`;
      const styles = nodeToCSS(child, tokenColors);

      if (styles.length > 0) {
        childStyles[`.${childName}`] = styles;
      }

      if (child.type === 'TEXT') {
        childElements.push({ tag: 'span', class: childName, text: child.characters || '', slot: true });
      } else if (child.children?.length > 0) {
        childElements.push({ tag: 'div', class: childName, children: true });
        processChildren(child.children, depth + 1);
      }
    }
  }
  processChildren(node.children);

  // Generate the component code
  let code = `import { LitElement, html, css } from 'lit';
import { customElement, property } from 'lit/decorators.js';

/**
 * <${name}> — Auto-generated from Figma
 *
 * Source: Figma node ${node.id} ("${node.name}")
 * Generated: ${new Date().toISOString()}
 *
${variants.map(v => ` * @property {${v.type || 'string'}} ${v.name} - ${v.values?.join(' | ') || 'boolean'} (default: "${v.default}")`).join('\n')}
 */
@customElement('${name}')
export class ${className} extends LitElement {
`;

  // Properties from variants
  for (const v of variants) {
    if (v.type === 'boolean') {
      code += `  @property({ type: Boolean, reflect: true })\n  ${v.name} = ${v.default ?? false};\n\n`;
    } else {
      const type = v.values?.map(v => `'${v}'`).join(' | ') || 'string';
      code += `  @property({ type: String, reflect: true })\n  ${v.name}: ${type} = '${v.default || v.values?.[0] || ''}';\n\n`;
    }
  }

  // Styles
  code += `  static styles = css\`\n`;
  code += `    :host {\n      display: block;\n`;
  for (const s of hostStyles) {
    code += `      ${s};\n`;
  }
  code += `    }\n\n`;

  for (const [selector, styles] of Object.entries(childStyles)) {
    code += `    ${selector} {\n`;
    for (const s of styles) {
      code += `      ${s};\n`;
    }
    code += `    }\n\n`;
  }
  code += `  \`;\n\n`;

  // Render
  code += `  render() {\n    return html\`\n`;
  if (childElements.length > 0) {
    for (const el of childElements) {
      if (el.slot) {
        code += `      <${el.tag} class="${el.class}"><slot>${el.text}</slot></${el.tag}>\n`;
      } else if (el.children) {
        code += `      <${el.tag} class="${el.class}"><slot name="${el.class}"></slot></${el.tag}>\n`;
      }
    }
  } else {
    code += `      <slot></slot>\n`;
  }
  code += `    \`;\n  }\n}\n\n`;

  // Global type declaration
  code += `declare global {\n  interface HTMLElementTagNameMap {\n    '${name}': ${className};\n  }\n}\n`;

  return code;
}

// ─── Main ───────────────────────────────────────────────────────────────────
async function main() {
  const { nodeId, componentName, fileKey } = parseArgs();

  console.log(`🧩 Component Generator`);
  console.log(`   Node: ${nodeId}`);
  console.log(`   File: ${fileKey}\n`);

  // Fetch node details
  console.log('1️⃣  Fetching component from Figma...');
  const data = await figmaFetch(`/files/${fileKey}/nodes?ids=${nodeId}`);
  const nodeData = data.nodes[nodeId];

  if (!nodeData?.document) {
    console.error(`❌ Node ${nodeId} not found in file ${fileKey}`);
    process.exit(1);
  }

  const node = nodeData.document;
  console.log(`   ✅ "${node.name}" (${node.type})`);

  // Determine component name
  const name = componentName || `ds-${node.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '')}`;
  console.log(`   Component name: <${name}>`);

  // Load existing tokens for color matching
  let tokenColors = {};
  const tokensPath = join(ROOT, 'tokens', 'raw', 'figma-tokens.json');
  if (existsSync(tokensPath)) {
    const tokens = JSON.parse(readFileSync(tokensPath, 'utf-8'));
    tokenColors = tokens.colors || {};
    console.log(`   Using ${Object.keys(tokenColors).length} color tokens for matching`);
  }

  // Generate component
  console.log('\n2️⃣  Generating Web Component...');
  const code = generateComponent(name, node, tokenColors);

  const outputPath = join(SRC, `${name}.ts`);
  writeFileSync(outputPath, code);
  console.log(`   ✅ Written to: ${outputPath}`);

  // Update barrel export
  console.log('\n3️⃣  Updating barrel export...');
  const indexPath = join(ROOT, 'src', 'index.ts');
  const indexContent = readFileSync(indexPath, 'utf-8');

  const className = name.split('-').map(p => p.charAt(0).toUpperCase() + p.slice(1)).join('');
  const exportLine = `export { ${className} } from './components/${name}.js';`;

  if (!indexContent.includes(exportLine)) {
    writeFileSync(indexPath, indexContent.trimEnd() + '\n' + exportLine + '\n');
    console.log(`   ✅ Added export for ${className}`);
  } else {
    console.log(`   ✅ Export already exists`);
  }

  console.log(`\n🎉 Component <${name}> generated successfully!`);
  console.log(`   Use it: <${name}></${name}>`);
}

main().catch(err => {
  console.error('❌ Fatal:', err.message);
  process.exit(1);
});
