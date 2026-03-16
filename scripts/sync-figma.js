#!/usr/bin/env node
/**
 * Full Sync Pipeline — Figma → Tokens → Components
 *
 * Orchestrates the complete sync:
 * 1. Fetch tokens from Figma API
 * 2. Detect what changed (diff against last sync)
 * 3. Rebuild CSS/Tailwind from tokens
 * 4. Identify affected components
 * 5. Regenerate affected components
 * 6. Report changes (console + optional Telegram/Slack)
 *
 * Usage:
 *   node scripts/sync-figma.js           # Full sync
 *   node scripts/sync-figma.js --dry-run # Show what would change, don't write
 *   node scripts/sync-figma.js --force   # Regenerate all components
 */

import 'dotenv/config';
import { execSync } from 'child_process';
import { readFileSync, existsSync, readdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const RAW_DIR = join(ROOT, 'tokens', 'raw');

const DRY_RUN = process.argv.includes('--dry-run');
const FORCE = process.argv.includes('--force');

// ─── Helpers ────────────────────────────────────────────────────────────────
function run(cmd, options = {}) {
  console.log(`  $ ${cmd}`);
  if (DRY_RUN && !options.readOnly) {
    console.log('    (dry-run: skipped)');
    return '';
  }
  return execSync(cmd, { cwd: ROOT, encoding: 'utf-8', stdio: 'pipe', ...options });
}

function diffTokens(oldTokens, newTokens) {
  const changes = {
    added: [],
    removed: [],
    modified: [],
    categories: new Set(),
  };

  for (const category of ['colors', 'typography', 'spacing', 'borderRadius', 'shadows']) {
    const oldCat = oldTokens[category] || {};
    const newCat = newTokens[category] || {};

    for (const key of Object.keys(newCat)) {
      if (!(key in oldCat)) {
        changes.added.push(`${category}.${key}`);
        changes.categories.add(category);
      } else if (JSON.stringify(oldCat[key]) !== JSON.stringify(newCat[key])) {
        changes.modified.push({
          path: `${category}.${key}`,
          old: oldCat[key],
          new: newCat[key],
        });
        changes.categories.add(category);
      }
    }

    for (const key of Object.keys(oldCat)) {
      if (!(key in newCat)) {
        changes.removed.push(`${category}.${key}`);
        changes.categories.add(category);
      }
    }
  }

  return changes;
}

async function sendNotification(message) {
  // Telegram
  const telegramToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (telegramToken && chatId) {
    try {
      await fetch(`https://api.telegram.org/bot${telegramToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: message,
          parse_mode: 'Markdown',
        }),
      });
      console.log('  📱 Telegram notification sent');
    } catch (e) {
      console.log(`  ⚠️  Telegram failed: ${e.message}`);
    }
  }

  // Slack
  const slackWebhook = process.env.SLACK_WEBHOOK_URL;
  if (slackWebhook) {
    try {
      await fetch(slackWebhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: message }),
      });
      console.log('  💬 Slack notification sent');
    } catch (e) {
      console.log(`  ⚠️  Slack failed: ${e.message}`);
    }
  }
}

// ─── Main Pipeline ──────────────────────────────────────────────────────────
async function main() {
  const startTime = Date.now();

  console.log('🔄 Figma Sync Pipeline');
  console.log(`   Mode: ${DRY_RUN ? 'DRY RUN' : FORCE ? 'FORCE' : 'INCREMENTAL'}`);
  console.log(`   Time: ${new Date().toISOString()}\n`);

  // ── Step 1: Snapshot current tokens ────────────────────────────────────
  console.log('1️⃣  Saving current token snapshot...');
  let oldTokens = null;
  const tokensPath = join(RAW_DIR, 'figma-tokens.json');
  if (existsSync(tokensPath)) {
    oldTokens = JSON.parse(readFileSync(tokensPath, 'utf-8'));
    console.log(`   ✅ Previous tokens from: ${oldTokens._meta.extractedAt}`);
  } else {
    console.log('   ℹ️  No previous tokens (first sync)');
  }

  // ── Step 2: Fetch fresh tokens from Figma ─────────────────────────────
  console.log('\n2️⃣  Fetching tokens from Figma...');
  run('node tokens/figma-extractor.js');
  console.log('   ✅ Tokens fetched');

  // ── Step 3: Diff tokens ───────────────────────────────────────────────
  console.log('\n3️⃣  Detecting changes...');
  const newTokens = JSON.parse(readFileSync(tokensPath, 'utf-8'));

  let changes = null;
  if (oldTokens && !FORCE) {
    changes = diffTokens(oldTokens, newTokens);
    const totalChanges = changes.added.length + changes.removed.length + changes.modified.length;

    if (totalChanges === 0) {
      console.log('   ✅ No changes detected. Everything is up to date!');
      console.log(`\n⏱️  Done in ${((Date.now() - startTime) / 1000).toFixed(1)}s`);
      return;
    }

    console.log(`   📋 Changes detected:`);
    if (changes.added.length > 0) {
      console.log(`      + ${changes.added.length} added`);
      changes.added.forEach(a => console.log(`        + ${a}`));
    }
    if (changes.modified.length > 0) {
      console.log(`      ~ ${changes.modified.length} modified`);
      changes.modified.forEach(m => console.log(`        ~ ${m.path}`));
    }
    if (changes.removed.length > 0) {
      console.log(`      - ${changes.removed.length} removed`);
      changes.removed.forEach(r => console.log(`        - ${r}`));
    }
  } else {
    console.log('   ℹ️  Full rebuild (no previous state or --force)');
  }

  // ── Step 4: Rebuild CSS/Tailwind from tokens ──────────────────────────
  console.log('\n4️⃣  Rebuilding CSS + Tailwind theme...');
  run('node tokens/style-dictionary.config.js');
  console.log('   ✅ Tokens transformed');

  // ── Step 5: Identify affected components ──────────────────────────────
  console.log('\n5️⃣  Checking component impact...');
  const componentsDir = join(ROOT, 'src', 'components');
  const componentFiles = existsSync(componentsDir)
    ? readdirSync(componentsDir).filter(f => f.endsWith('.ts'))
    : [];

  const affectedComponents = [];

  if (FORCE || !changes) {
    // All components need regeneration on force/first run
    affectedComponents.push(...componentFiles);
    console.log(`   ✅ All ${componentFiles.length} components marked for review`);
  } else if (changes.categories.size > 0) {
    // Check which components use changed tokens
    for (const file of componentFiles) {
      const content = readFileSync(join(componentsDir, file), 'utf-8');
      let affected = false;

      for (const cat of changes.categories) {
        const changedKeys = [
          ...changes.added.filter(a => a.startsWith(cat)),
          ...changes.modified.map(m => m.path).filter(p => p.startsWith(cat)),
          ...changes.removed.filter(r => r.startsWith(cat)),
        ].map(k => k.split('.')[1]);

        for (const key of changedKeys) {
          if (content.includes(key)) {
            affected = true;
            break;
          }
        }
        if (affected) break;
      }

      if (affected) {
        affectedComponents.push(file);
        console.log(`   ⚡ ${file} — uses changed tokens`);
      }
    }

    if (affectedComponents.length === 0) {
      console.log('   ✅ No components directly affected by token changes');
    }
  }

  // ── Step 6: Report ────────────────────────────────────────────────────
  const duration = ((Date.now() - startTime) / 1000).toFixed(1);
  const totalChanges = changes
    ? changes.added.length + changes.removed.length + changes.modified.length
    : 'full rebuild';

  console.log('\n' + '═'.repeat(50));
  console.log('📊 Sync Summary');
  console.log('═'.repeat(50));
  console.log(`   File: ${newTokens._meta.fileName}`);
  console.log(`   Changes: ${totalChanges}`);
  console.log(`   Affected components: ${affectedComponents.length}/${componentFiles.length}`);
  console.log(`   Duration: ${duration}s`);
  console.log('═'.repeat(50));

  // Send notification
  if (!DRY_RUN) {
    const msg = [
      `🎨 *Design System Sync*`,
      `File: ${newTokens._meta.fileName}`,
      `Changes: ${totalChanges}`,
      `Affected: ${affectedComponents.length} components`,
      `Duration: ${duration}s`,
    ].join('\n');
    await sendNotification(msg);
  }

  console.log(`\n⏱️  Done in ${duration}s`);
}

main().catch(err => {
  console.error('❌ Sync failed:', err.message);
  process.exit(1);
});
