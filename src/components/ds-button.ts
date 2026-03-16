import { LitElement, html, css, unsafeCSS } from 'lit';
import { customElement, property } from 'lit/decorators.js';

/**
 * <ds-button> — Design System Button
 *
 * A framework-agnostic button component using Web Components (Lit).
 * Uses design tokens from Figma via CSS custom properties.
 *
 * @example
 *   <ds-button variant="primary" size="md">Click me</ds-button>
 *   <ds-button variant="secondary" size="sm" disabled>Disabled</ds-button>
 *   <ds-button variant="ghost" size="lg" loading>Loading...</ds-button>
 *
 * @slot default - Button label content
 * @slot prefix - Icon or content before the label
 * @slot suffix - Icon or content after the label
 *
 * @fires ds-click - Dispatched when button is clicked (not when disabled/loading)
 *
 * @csspart button - The native button element
 */
@customElement('ds-button')
export class DsButton extends LitElement {
  /** Visual style variant */
  @property({ type: String, reflect: true })
  variant: 'primary' | 'secondary' | 'ghost' | 'danger' = 'primary';

  /** Size of the button */
  @property({ type: String, reflect: true })
  size: 'sm' | 'md' | 'lg' = 'md';

  /** Whether the button is disabled */
  @property({ type: Boolean, reflect: true })
  disabled = false;

  /** Whether the button shows a loading spinner */
  @property({ type: Boolean, reflect: true })
  loading = false;

  /** Button type attribute */
  @property({ type: String })
  type: 'button' | 'submit' | 'reset' = 'button';

  static styles = css`
    :host {
      display: inline-block;
    }

    :host([disabled]) {
      pointer-events: none;
      opacity: 0.5;
    }

    button {
      /* Reset */
      all: unset;
      box-sizing: border-box;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 0.5rem;
      cursor: pointer;
      font-family: var(--font-body-family, system-ui, sans-serif);
      font-weight: var(--font-body-weight, 500);
      border-radius: var(--radius-button, 0.5rem);
      transition: all 150ms ease;
      white-space: nowrap;
      position: relative;
      overflow: hidden;
    }

    /* ── Sizes ─────────────────────────────────── */
    :host([size='sm']) button {
      padding: 0.375rem 0.75rem;
      font-size: 0.8125rem;
      line-height: 1.25rem;
      min-height: 2rem;
    }

    :host([size='md']) button {
      padding: 0.5rem 1rem;
      font-size: 0.875rem;
      line-height: 1.25rem;
      min-height: 2.5rem;
    }

    :host([size='lg']) button {
      padding: 0.625rem 1.5rem;
      font-size: 1rem;
      line-height: 1.5rem;
      min-height: 3rem;
    }

    /* ── Variants ──────────────────────────────── */
    :host([variant='primary']) button {
      background: var(--color-primary, #2563eb);
      color: var(--color-on-primary, #ffffff);
      border: 1px solid transparent;
    }
    :host([variant='primary']) button:hover {
      background: var(--color-primary-hover, #1d4ed8);
      box-shadow: var(--shadow-sm, 0 1px 2px rgba(0,0,0,0.05));
    }
    :host([variant='primary']) button:active {
      background: var(--color-primary-active, #1e40af);
    }

    :host([variant='secondary']) button {
      background: var(--color-secondary, #f1f5f9);
      color: var(--color-on-secondary, #334155);
      border: 1px solid var(--color-border, #e2e8f0);
    }
    :host([variant='secondary']) button:hover {
      background: var(--color-secondary-hover, #e2e8f0);
    }

    :host([variant='ghost']) button {
      background: transparent;
      color: var(--color-primary, #2563eb);
      border: 1px solid transparent;
    }
    :host([variant='ghost']) button:hover {
      background: var(--color-primary-ghost-hover, rgba(37, 99, 235, 0.08));
    }

    :host([variant='danger']) button {
      background: var(--color-danger, #dc2626);
      color: #ffffff;
      border: 1px solid transparent;
    }
    :host([variant='danger']) button:hover {
      background: var(--color-danger-hover, #b91c1c);
    }

    /* ── Focus Ring ────────────────────────────── */
    button:focus-visible {
      outline: 2px solid var(--color-primary, #2563eb);
      outline-offset: 2px;
    }

    /* ── Loading ───────────────────────────────── */
    :host([loading]) button {
      color: transparent;
      pointer-events: none;
    }

    .spinner {
      position: absolute;
      width: 1em;
      height: 1em;
      border: 2px solid currentColor;
      border-right-color: transparent;
      border-radius: 50%;
      animation: spin 0.6s linear infinite;
    }

    :host([variant='primary'][loading]) .spinner {
      color: var(--color-on-primary, #ffffff);
    }

    @keyframes spin {
      to { transform: rotate(360deg); }
    }
  `;

  private _handleClick(e: MouseEvent) {
    if (this.disabled || this.loading) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    this.dispatchEvent(new CustomEvent('ds-click', {
      bubbles: true,
      composed: true,
      detail: { originalEvent: e },
    }));
  }

  render() {
    return html`
      <button
        part="button"
        type=${this.type}
        ?disabled=${this.disabled}
        aria-disabled=${this.disabled || this.loading}
        aria-busy=${this.loading}
        @click=${this._handleClick}
      >
        ${this.loading ? html`<span class="spinner"></span>` : ''}
        <slot name="prefix"></slot>
        <slot></slot>
        <slot name="suffix"></slot>
      </button>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'ds-button': DsButton;
  }
}
