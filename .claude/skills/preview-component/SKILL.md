---
name: preview-component
description: >
  Live preview any design system component in the browser. Starts the dev server,
  creates a test page, takes a screenshot, and lets the developer iterate visually.
trigger: >
  Use when the developer says "preview", "show me", "what does it look like",
  "render it", "open in browser", "see it live", "screenshot", "how does it look",
  or asks to visually verify a component after generation.
---

# Component Preview — Live Visual Feedback

Preview design system components in the browser so developers can see exactly
what they built and iterate visually.

## Workflow

### Step 1: Start the Dev Server

```bash
# Use Claude Preview (launch.json is configured)
```

Or use the preview_start MCP tool with `design-system-dev`.

### Step 2: Create a Preview Page

If one doesn't exist, create `preview/[component].html`:

```html
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Preview: ds-[name]</title>
  <link rel="stylesheet" href="../src/tokens.css">
  <style>
    body {
      font-family: system-ui;
      padding: 2rem;
      background: #f8fafc;
    }
    .preview-section {
      background: white;
      padding: 2rem;
      border-radius: 12px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.1);
      margin-bottom: 1.5rem;
    }
    .preview-section h3 {
      margin: 0 0 1rem;
      font-size: 0.875rem;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }
    .row {
      display: flex;
      gap: 1rem;
      align-items: center;
      flex-wrap: wrap;
      margin-bottom: 1rem;
    }
  </style>
</head>
<body>
  <h1>Preview: &lt;ds-[name]&gt;</h1>

  <div class="preview-section">
    <h3>Default</h3>
    <ds-[name]>Content</ds-[name]>
  </div>

  <div class="preview-section">
    <h3>Variants</h3>
    <div class="row">
      <!-- Show all variants -->
    </div>
  </div>

  <div class="preview-section">
    <h3>Sizes</h3>
    <div class="row">
      <!-- Show all sizes -->
    </div>
  </div>

  <div class="preview-section">
    <h3>States</h3>
    <div class="row">
      <!-- disabled, loading, error, etc. -->
    </div>
  </div>

  <script type="module">
    import '../src/components/ds-[name].ts';
  </script>
</body>
</html>
```

### Step 3: Take Screenshot

Use the Claude Preview tools:
1. `preview_start` with `design-system-dev`
2. Navigate to `/preview/[component].html`
3. `preview_screenshot` to capture the render
4. Show it to the developer

### Step 4: Iterate

Developer says "make the padding bigger" or "the shadow is too strong":
1. Edit the component `.ts` file
2. The dev server auto-reloads
3. Take another screenshot
4. Show the diff

### For Full Page Views

Navigate to `/preview/[view]-demo.html` and use:
- `preview_resize` with `preset: "mobile"` to test responsive
- `preview_resize` with `preset: "tablet"` for tablet
- `preview_resize` with `preset: "desktop"` for desktop
- Take screenshots at each breakpoint

### Visual Comparison

When iterating on a component:
1. Screenshot BEFORE the change
2. Make the change
3. Screenshot AFTER
4. Describe the visual diff to the developer
