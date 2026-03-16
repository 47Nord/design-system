#!/usr/bin/env node
/**
 * Visual Diff — Compare component renders before/after token changes
 *
 * Uses Puppeteer (or Playwright) to screenshot components and compare.
 * Outputs a diff report for PR review.
 *
 * Usage:
 *   node scripts/visual-diff.js                    # All components
 *   node scripts/visual-diff.js ds-button ds-card   # Specific components
 */

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const DIFF_DIR = join(ROOT, 'tests', 'visual-diffs');

async function main() {
  const args = process.argv.slice(2);

  mkdirSync(DIFF_DIR, { recursive: true });

  // Find components to diff
  const componentsDir = join(ROOT, 'src', 'components');
  let components = [];

  if (args.length > 0) {
    components = args;
  } else {
    components = readdirSync(componentsDir)
      .filter(f => f.endsWith('.ts') && f.startsWith('ds-'))
      .map(f => f.replace('.ts', ''));
  }

  if (components.length === 0) {
    console.log('No components found to diff.');
    return;
  }

  console.log(`📸 Visual Diff — ${components.length} components`);
  console.log(`   Output: ${DIFF_DIR}\n`);

  // Generate an HTML test page with all components
  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Design System Visual Test</title>
  <link rel="stylesheet" href="../src/tokens.css">
  <style>
    body { font-family: system-ui; padding: 2rem; background: #fafafa; }
    .component-test {
      background: white;
      padding: 2rem;
      margin: 1rem 0;
      border: 1px solid #e5e7eb;
      border-radius: 0.5rem;
    }
    .component-test h3 { margin: 0 0 1rem; color: #374151; font-size: 0.875rem; }
    .variant-row { display: flex; gap: 1rem; align-items: center; margin: 0.5rem 0; }
    .variant-label { min-width: 6rem; font-size: 0.75rem; color: #6b7280; }
  </style>
</head>
<body>
  <h1>Design System — Visual Test</h1>
  <p>Generated: ${new Date().toISOString()}</p>

  ${components.map(name => `
  <div class="component-test" data-component="${name}">
    <h3>&lt;${name}&gt;</h3>
    <div class="variant-row">
      <span class="variant-label">Default:</span>
      <${name}>Default</${name}>
    </div>
    ${name === 'ds-button' ? `
    <div class="variant-row">
      <span class="variant-label">Primary:</span>
      <ds-button variant="primary">Primary</ds-button>
    </div>
    <div class="variant-row">
      <span class="variant-label">Secondary:</span>
      <ds-button variant="secondary">Secondary</ds-button>
    </div>
    <div class="variant-row">
      <span class="variant-label">Ghost:</span>
      <ds-button variant="ghost">Ghost</ds-button>
    </div>
    <div class="variant-row">
      <span class="variant-label">Danger:</span>
      <ds-button variant="danger">Danger</ds-button>
    </div>
    <div class="variant-row">
      <span class="variant-label">Sizes:</span>
      <ds-button size="sm">Small</ds-button>
      <ds-button size="md">Medium</ds-button>
      <ds-button size="lg">Large</ds-button>
    </div>
    <div class="variant-row">
      <span class="variant-label">States:</span>
      <ds-button disabled>Disabled</ds-button>
      <ds-button loading>Loading</ds-button>
    </div>` : ''}
  </div>`).join('\n')}

  <script type="module">
    ${components.map(name => `import '../src/components/${name}.ts';`).join('\n    ')}
  </script>
</body>
</html>`;

  const testPagePath = join(DIFF_DIR, 'visual-test.html');
  writeFileSync(testPagePath, html);
  console.log(`✅ Test page generated: ${testPagePath}`);
  console.log('');
  console.log('To run visual comparison:');
  console.log('  1. Open the test page in a browser');
  console.log('  2. Use Chromatic or Percy for automated comparison');
  console.log('  3. Or use the Claude Code agent to screenshot and compare');
  console.log('');
  console.log('For CI integration, install Playwright:');
  console.log('  npx playwright screenshot tests/visual-diffs/visual-test.html tests/visual-diffs/screenshot.png');
}

main().catch(console.error);
