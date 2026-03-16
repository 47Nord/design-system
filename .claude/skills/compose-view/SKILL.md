---
name: compose-view
description: >
  Compose full pages, views, and layouts from existing design system components.
  Takes a wireframe description or a list of sections and builds a complete,
  responsive page using ds-* components and design tokens.
trigger: >
  Use when the developer asks for a full page, view, dashboard, landing page,
  settings screen, or any multi-section layout. Trigger phrases: "page for...",
  "dashboard with...", "landing page", "settings view", "compose a view",
  "build a page", "layout with sidebar", "admin panel", "full screen".
  Also trigger when user provides an ASCII wireframe or section list.
---

# View Composer — Pages & Layouts from Components

You compose full-page views by assembling existing design system components.
Think of yourself as an architect arranging building blocks.

## Workflow

### Step 1: Inventory Available Components

```bash
ls src/components/
cat src/index.ts
```

Build a mental map of what's available. If a section needs a component that
doesn't exist yet, generate it first using the ui-builder pattern, then compose.

### Step 2: Parse the Page Structure

Developer might say:
- "A dashboard with a sidebar, top nav, stats cards, and a data table"
- "A landing page: hero, features grid, pricing, testimonials, footer"
- Or provide an ASCII wireframe:

```
┌─────────────────────────────────────┐
│           Top Navigation            │
├──────────┬──────────────────────────┤
│          │      Stats Cards         │
│ Sidebar  ├──────────────────────────┤
│          │      Data Table          │
│          ├──────────────────────────┤
│          │      Charts              │
└──────────┴──────────────────────────┘
```

### Step 3: Generate the View

Create in `src/views/[name]-view.ts`:

```typescript
import { LitElement, html, css } from 'lit';
import { customElement, state } from 'lit/decorators.js';

// Import all needed components
import '../components/ds-button.js';
import '../components/ds-card.js';
// ... etc

@customElement('[name]-view')
export class [Name]View extends LitElement {
  static styles = css`
    :host {
      display: grid;
      grid-template-columns: 250px 1fr;
      grid-template-rows: auto 1fr;
      min-height: 100vh;
      background: var(--color-surface);
    }

    /* Responsive: stack on mobile */
    @media (max-width: 768px) {
      :host {
        grid-template-columns: 1fr;
      }
    }

    /* Use CSS Grid areas for clean layout */
    .nav { grid-column: 1 / -1; }
    .sidebar { /* ... */ }
    .main {
      padding: var(--spacing-lg);
      display: flex;
      flex-direction: column;
      gap: var(--spacing-md);
    }
  `;

  render() {
    return html`
      <nav class="nav">...</nav>
      <aside class="sidebar">...</aside>
      <main class="main">
        <section class="stats">...</section>
        <section class="content">...</section>
      </main>
    `;
  }
}
```

### Step 4: Layout Patterns

Use these standard layouts:

**Dashboard Layout:**
```css
:host {
  display: grid;
  grid-template: "nav nav" auto "sidebar main" 1fr / 250px 1fr;
}
```

**Landing Page:**
```css
:host {
  display: flex;
  flex-direction: column;
}
section { padding: var(--spacing-xl) var(--spacing-lg); max-width: 1200px; margin: 0 auto; }
```

**Settings Page:**
```css
:host {
  max-width: 800px;
  margin: 0 auto;
  padding: var(--spacing-lg);
}
```

**Split View:**
```css
:host {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--spacing-md);
}
```

### Step 5: Wire Up Interactions

For each interactive section, add:
- `@state()` for local UI state (active tab, expanded sections, etc.)
- Event handlers that dispatch custom events to the parent
- Loading/empty/error states for data sections

```typescript
@state() private activeTab = 'general';
@state() private data: Item[] = [];
@state() private loading = true;

// In render:
${this.loading
  ? html`<ds-skeleton rows="5"></ds-skeleton>`
  : html`<ds-table .data=${this.data}></ds-table>`
}
```

### Step 6: Responsive Rules

Every view MUST work on these breakpoints:
- **Mobile** (< 768px): Single column, stacked sections, hamburger menu
- **Tablet** (768–1024px): Collapsed sidebar, 2-column grids become 1
- **Desktop** (> 1024px): Full layout as designed

### Step 7: Create a Demo Page

After generating the view, create a demo HTML file:

```bash
# Create tests/views/[name]-demo.html
```

```html
<!DOCTYPE html>
<html>
<head>
  <link rel="stylesheet" href="../../src/tokens.css">
</head>
<body>
  <[name]-view></ [name]-view>
  <script type="module">import '../../src/views/[name]-view.ts';</script>
</body>
</html>
```

### Step 8: Iterate

After showing the generated view, ask:
"Here's your [dashboard/page/view]. Want me to:
- Adjust the layout grid?
- Add/remove sections?
- Change responsive breakpoints?
- Add data loading states?
- Wire up navigation between views?"
