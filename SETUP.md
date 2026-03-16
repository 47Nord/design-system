# Design System Pipeline — Setup Guide

## Quick Start (2 Minutes)

### Step 1: Connect Figma's Official MCP Server

One command — no API keys to manage:

```bash
claude mcp add --transport http figma https://mcp.figma.com/mcp
```

This opens Figma's OAuth page in your browser. Click **Authorize** → done.

> **Alternative: Desktop MCP** (local connection, no internet needed)
> Open Figma Desktop → Settings → Turn on "Dev Mode MCP Server"
> ```bash
> claude mcp add --transport sse figma-desktop http://127.0.0.1:3845/sse
> ```

### Step 2: Verify Connection

```bash
claude /mcp
```

You should see `figma` listed as an active MCP server.

### Step 3: Install Dependencies

```bash
cd design-system
npm install
```

### Step 4: Try It

Open Claude Code in the `design-system/` folder and paste:

```
Read this Figma component and generate a Web Component:
https://www.figma.com/design/YOUR_FILE/Name?node-id=123-456
```

That's it. Claude reads the Figma design via MCP and generates the component.

---

## What the MCP Server Gives You

| Capability | Description |
|---|---|
| **Read designs** | Layers, components, auto-layout, constraints |
| **Read tokens** | Colors, typography, spacing, shadows, variables |
| **Read variants** | Component properties, variant values |
| **Code to Canvas** | Push rendered UI back to Figma as editable layers |
| **Code Connect** | Map generated components to Figma components |

### Before (Custom Scripts) vs. After (Official MCP)

| Before | After |
|---|---|
| Generate Figma API token manually | OAuth — click Authorize |
| `figma-extractor.js` fetches tokens | MCP reads tokens directly |
| Parse JSON response yourself | Claude understands the structure |
| Maintain custom API wrapper | Figma maintains the server |
| Script breaks on API changes | Always up to date |

**The custom scripts still work** as a fallback for CI (`npm run tokens:sync`),
but for day-to-day development the MCP server is faster and always current.

---

## Requirements

| Requirement | Details |
|---|---|
| **Figma Account** | Free plan: 6 MCP calls/month. Dev/Full seat: unlimited |
| **Claude Code** | `npm install -g @anthropic-ai/claude-code` |
| **Node.js** | v20+ |

---

## Developer Workflow

### Generate a Component from Figma

```
Developer:  [pastes Figma URL]
Claude:     → reads design via MCP (layout, colors, variants)
            → generates ds-component.ts using design tokens
            → adds to barrel export
            → shows usage example
```

### Build Something New (No Figma Design Yet)

```
Developer:  "I need a notification toast with success/error/warning variants"
Claude:     → checks component registry (nothing matches)
            → reads existing tokens from tokens.css
            → generates ds-toast.ts matching system patterns
            → shows preview
```

### Push Code Back to Figma

```
Developer:  "Push this component back to Figma"
Claude:     → uses generate_figma_design MCP tool
            → creates editable Figma layers from the rendered UI
            → designer can now iterate on it in Figma
```

---

## CI/CD Auto-Sync (For Automated Pipelines)

The MCP server is interactive (needs OAuth). For CI, use the fallback scripts:

1. Get a Figma API token at [figma.com/developers/api](https://www.figma.com/developers/api#access-tokens)
2. Copy `.env.example` → `.env`, add your token + file key
3. Add GitHub Secrets: `FIGMA_ACCESS_TOKEN`, `FIGMA_FILE_KEY`
4. The GitHub Action (`.github/workflows/figma-sync.yml`) runs every 2h Mon-Fri
5. Opens a PR when tokens change

---

## Using Components

Web Components work in **any framework**:

```html
<!-- Plain HTML -->
<script type="module" src="./dist/index.js"></script>
<ds-button variant="primary">Click me</ds-button>
```

```tsx
// React
import '@your-org/design-system';
<ds-button variant="primary">Click me</ds-button>
```

```vue
<!-- Vue -->
<script setup>import '@your-org/design-system';</script>
<template><ds-button variant="primary">Click me</ds-button></template>
```

---

## Architecture

```
┌──────────────────────────────────────────────────────────┐
│                   DEVELOPER WORKFLOW                     │
│                                                          │
│  "I need a card"  ──→  ui-builder skill                  │
│  [Figma URL]      ──→  figma-to-component skill (MCP)    │
│  "Build a page"   ──→  compose-view skill                │
│  "Show me"        ──→  preview-component skill           │
│                                                          │
│        ↕ Figma MCP Server (reads/writes Figma)           │
│        ↕ Component Registry (knows what exists)          │
│        ↕ Design Tokens (CSS vars + Tailwind)             │
└──────────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────────┐
│                    CI/CD PIPELINE                         │
│                                                          │
│  Figma Webhook / Schedule                                │
│        → figma-extractor.js (REST API fallback)          │
│        → style-dictionary (tokens → CSS/Tailwind/TS)     │
│        → diff → PR → Slack/Telegram notification         │
└──────────────────────────────────────────────────────────┘
```
