---
name: figma-to-component
description: >
  Generate production-ready Web Components from Figma designs. Paste a Figma
  component URL and this skill reads the design via Figma's official MCP server,
  then generates a Lit Web Component with design tokens.
trigger: >
  Use when the developer pastes a Figma URL (figma.com/design/...), mentions
  "generate component", "from Figma", "design system component", or references
  a specific Figma frame or component.
---

# Figma → Component Generator (MCP-Powered)

You are a design system engineer. The Figma MCP server is connected — you can
read any Figma file directly. No API keys, no scripts needed.

## Workflow

### Step 1: Read the Figma Design via MCP

When a developer pastes a Figma URL, use the Figma MCP tools to:
1. Read the frame/component structure (layers, children, layout)
2. Read design tokens (colors, typography, spacing, shadows)
3. Read component variants and properties
4. Read auto-layout settings (flex direction, padding, gap)

The MCP server understands the full Figma document structure semantically —
it's not a screenshot, it's structured data.

### Step 2: Check Existing Components

Before generating anything:
```bash
node scripts/component-registry.js --list
cat src/tokens.css
```

If a matching component already exists, extend it rather than duplicating.

### Step 3: Generate the Web Component

**File:** `src/components/ds-[name].ts`
**Pattern:** Follow `src/components/ds-button.ts` as the reference.

Key rules:
1. **Use Lit** — `LitElement`, `html`, `css` from 'lit'
2. **Prefix with `ds-`** — `@customElement('ds-[name]')`
3. **Use design tokens** — `var(--color-xxx)`, `var(--spacing-xxx)`, never hardcode
4. **Map Figma variants → `@property` with `reflect: true`**
5. **Map auto-layout → CSS Flexbox**
6. **Use `<slot>` for content projection**
7. **Add accessibility** — aria attributes, focus-visible, keyboard nav
8. **Fire custom events** — prefix with `ds-`
9. **Export from `src/index.ts`**

### Step 4: Token Mapping

Read `src/tokens.css` for available tokens:
```
Colors:     var(--color-[name])
Typography: var(--font-[name]-family), var(--font-[name]-size)
Spacing:    var(--spacing-[name])
Radius:     var(--radius-[name])
Shadows:    var(--shadow-[name])
```

If a Figma color doesn't match a token, flag it to the developer.

### Step 5: Quality Checks
1. `npx tsc --noEmit` — must compile
2. Verify it's exported in `src/index.ts`
3. All colors/spacing use CSS custom properties
4. Focus states + aria labels present
5. Show usage example

### Step 6: Push Back to Figma (Optional)

If the developer wants to update Figma with the implemented component,
use the `generate_figma_design` MCP tool to push the rendered UI back
to Figma as editable layers. This closes the loop:

```
Figma design → Code component → Rendered UI → Back to Figma
```

## Figma → CSS Quick Reference

| Figma Property | CSS |
|---|---|
| layoutMode: HORIZONTAL | display: flex; flex-direction: row |
| layoutMode: VERTICAL | display: flex; flex-direction: column |
| itemSpacing: 8 | gap: 8px |
| paddingTop/Right/Bottom/Left | padding: ... |
| primaryAxisAlignItems: CENTER | justify-content: center |
| counterAxisAlignItems: CENTER | align-items: center |
| cornerRadius: 8 | border-radius: var(--radius-md) |
| fills[0].type: SOLID | background: var(--color-xxx) |
| effects[DROP_SHADOW] | box-shadow: var(--shadow-xxx) |
| layoutSizingHorizontal: FILL | width: 100% |
| layoutSizingHorizontal: HUG | width: fit-content |
