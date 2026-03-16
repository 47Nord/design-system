// AUTO-GENERATED — Do not edit manually
// Source: Figma file "Design System Demo"

export const colors = {
  "primary": "#2563eb",
  "primary-hover": "#1d4ed8",
  "primary-active": "#1e40af",
  "on-primary": "#ffffff",
  "secondary": "#f1f5f9",
  "secondary-hover": "#e2e8f0",
  "on-secondary": "#334155",
  "danger": "#dc2626",
  "danger-hover": "#b91c1c",
  "success": "#16a34a",
  "warning": "#d97706",
  "border": "#e2e8f0",
  "text": "#1e293b",
  "text-muted": "#64748b",
  "background": "#ffffff",
  "surface": "#f8fafc"
} as const;

export const typography = {
  "heading-1": {
    "fontFamily": "Inter",
    "fontSize": "36px",
    "fontWeight": 700,
    "lineHeight": "44px",
    "letterSpacing": "-0.02em"
  },
  "heading-2": {
    "fontFamily": "Inter",
    "fontSize": "24px",
    "fontWeight": 600,
    "lineHeight": "32px",
    "letterSpacing": "-0.01em"
  },
  "heading-3": {
    "fontFamily": "Inter",
    "fontSize": "18px",
    "fontWeight": 600,
    "lineHeight": "28px",
    "letterSpacing": "normal"
  },
  "body": {
    "fontFamily": "Inter",
    "fontSize": "16px",
    "fontWeight": 400,
    "lineHeight": "24px",
    "letterSpacing": "normal"
  },
  "body-small": {
    "fontFamily": "Inter",
    "fontSize": "14px",
    "fontWeight": 400,
    "lineHeight": "20px",
    "letterSpacing": "normal"
  },
  "caption": {
    "fontFamily": "Inter",
    "fontSize": "12px",
    "fontWeight": 500,
    "lineHeight": "16px",
    "letterSpacing": "0.02em"
  }
} as const;

export const spacing = {
  "xs": "4px",
  "sm": "8px",
  "md": "16px",
  "lg": "24px",
  "xl": "32px",
  "2xl": "48px",
  "3xl": "64px"
} as const;

export const borderRadius = {
  "sm": "4px",
  "md": "8px",
  "lg": "12px",
  "xl": "16px",
  "full": "9999px"
} as const;

export const shadows = {
  "sm": "0 1px 2px rgba(0, 0, 0, 0.05)",
  "md": "0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -2px rgba(0, 0, 0, 0.1)",
  "lg": "0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -4px rgba(0, 0, 0, 0.1)",
  "xl": "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)"
} as const;

export type ColorToken = keyof typeof colors;
export type TypographyToken = keyof typeof typography;
export type SpacingToken = keyof typeof spacing;
