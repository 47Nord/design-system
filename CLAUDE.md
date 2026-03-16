# Design System — Agent Instructions

## Overview
This is a Figma-to-Code design system pipeline using **Figma's official MCP server**.
Claude Code has direct access to Figma files — no custom API scripts needed.

## Figma MCP Server (The Core)

The official Figma MCP server is connected. It gives you direct access to:
- **Read any Figma file** — layers, components, layout, styles, variables
- **Read design tokens** — colors, typography, spacing, shadows, border-radius
- **Read component variants** — all variant properties and values
- **Read auto-layout** — flex direction, padding, gap, alignment
- **Push code back to Figma** — "Code to Canvas" (generate_figma_design)

### How to use it
Just paste a Figma URL or describe what you see in Figma. The MCP tools handle the rest.

To connect (one-time setup):
```bash
claude mcp add --transport http figma https://mcp.figma.com/mcp
```

## 4 Developer Interaction Modes

### Mode 1: "Here's a Figma URL" → Exact Translation
Developer pastes a Figma frame/component URL → agent reads it via MCP → generates code.
**Skill:** `figma-to-component`

### Mode 2: "I need a pricing card" → Natural Language Build
Developer describes what they need → agent builds it using tokens + existing components.
**Skill:** `ui-builder`

### Mode 3: "Build me a settings page" → Page Composition
Developer asks for a full page/view → agent composes from existing components.
**Skill:** `compose-view`

### Mode 4: "Show me how it looks" → Live Preview
Developer wants visual feedback → agent renders and screenshots.
**Skill:** `preview-component`

## Key Commands
- `npm run tokens:sync` — Fetch tokens from Figma + build CSS/Tailwind/TS
- `npm run generate -- <figma-url>` — Generate a component from Figma (script fallback)
- `npm run sync` — Full pipeline (fetch → diff → rebuild → notify)
- `npm run registry` — Rebuild component registry
- `npm run registry:list` — List all components with props/slots/events
- `npm run dev` — Start dev server with live reload

## Component Conventions
1. All components are Lit Web Components in `src/components/`
2. Composed views go in `src/views/`, layouts in `src/layouts/`
3. Naming: `ds-[name]` prefix (no HTML element conflicts)
4. All visual values MUST use CSS custom properties from `tokens.css`
5. Never hardcode colors, spacing, font sizes — always `var(--token-name)`
6. Export every component from `src/index.ts`
7. Use `@property({ reflect: true })` for variant/state props
8. Always check `npm run registry:list` FIRST before creating new components

## Design Tokens
Tokens live in `tokens/raw/figma-tokens.json` and are transformed to:
- `src/tokens.css` — CSS custom properties
- `tokens/raw/tailwind-theme.json` — Tailwind theme extension
- `src/tokens.ts` — TypeScript constants with types

## Before Building Anything
1. Check existing components: `node scripts/component-registry.js --list`
2. Read design tokens: `cat src/tokens.css`
3. If a Figma URL is provided, use the MCP server to read it directly
