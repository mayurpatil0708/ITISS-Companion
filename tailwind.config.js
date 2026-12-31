// color-mix preserves theme CSS variables with Tailwind opacity modifiers.
const themeColor = (token) => ({ opacityValue }) =>
  opacityValue === undefined
    ? `var(${token})`
    : `color-mix(in srgb, var(${token}) calc(${opacityValue} * 100%), transparent)`;

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        nexus: {
          bg: themeColor('--color-bg'),
          'bg-secondary': themeColor('--color-bg-secondary'),
          sidebar: themeColor('--color-sidebar'),
          surface: themeColor('--color-surface'),
          elevated: themeColor('--color-elevated'),
          'elevated-high': themeColor('--color-elevated-high'),
          border: themeColor('--color-border'),
          'border-subtle': themeColor('--color-border-subtle'),
          'border-strong': themeColor('--color-border-strong'),
          text: themeColor('--color-text'),
          'text-secondary': themeColor('--color-text-secondary'),
          'text-muted': themeColor('--color-text-muted'),
          accent: themeColor('--color-accent'),
          'accent-hover': themeColor('--color-accent-hover'),
          'accent-secondary': themeColor('--color-accent-secondary'),
          'accent-secondary-hover': themeColor('--color-accent-secondary-hover'),
          cyan: themeColor('--color-cyan'),
          'cyan-hover': themeColor('--color-cyan-hover'),
          teal: themeColor('--color-cyan'),
          'teal-hover': themeColor('--color-cyan-hover'),
          terracotta: themeColor('--color-terracotta'),
          'terracotta-hover': themeColor('--color-terracotta-hover'),
          glass: themeColor('--color-glass'),
          success: themeColor('--color-success'),
          warning: themeColor('--color-warning'),
          error: themeColor('--color-error'),
          'brand-primary': themeColor('--color-brand-primary'),
          'brand-highlight': themeColor('--color-brand-highlight'),
        }
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'SF Pro Text', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      borderRadius: {
        DEFAULT: '0.5rem',
        sm: '0.375rem',
        md: '0.5rem',
        lg: '0.75rem',
        xl: '1rem',
        '2xl': '1.25rem',
        '3xl': '1.5rem',
      },
      boxShadow: {
        subtle: '0 1px 2px 0 rgba(0, 0, 0, 0.04)',
        card: '0 2px 8px -2px var(--shadow-glass), 0 1px 3px 0 var(--color-border-subtle)',
        elevated: '0 8px 24px -4px var(--shadow-glass), 0 2px 6px -2px var(--color-border-subtle)',
        glass: '0 12px 36px 0 var(--shadow-glass), inset 0 1px 0 0 var(--sheen-color)',
        modal: '0 24px 64px -12px var(--shadow-glass), inset 0 1px 0 0 var(--sheen-color)',
      },
      transitionTimingFunction: {
        smooth: 'cubic-bezier(0.16, 1, 0.3, 1)',
      }
    },
  },
  plugins: [],
}
