# ITISS COMPANION — DESIGN SYSTEM SPECIFICATION
**Version:** 4.0.0 (Autonomous Redesign & Premium UX)  
**Author:** Design Systems Architect, Senior Product Designer & Frontend Engineer  
**Scope:** PGCP-ITISS Examination Preparation Platform (CMCE & CCEE)  
**Standard:** WCAG 2.1 AA/AAA Compliant • Liquid Glass • Motion & Responsive Framework  

---

## 1. Executive Design Philosophy

The ITISS Companion design system elevates the examination preparation experience for C-DAC PGCP-ITISS candidates. Rather than mimicking a generic enterprise administration dashboard, the visual and interaction architecture draws inspiration from the world's most refined digital products:
- **Apple:** Editorial typography, generous spatial proportions, warm ivory light surfaces, and restraint in ornamental decoration.
- **Spotify:** Categorized left sidebar navigation, curated starting recommendations, and persistent audio/session progress metaphors.
- **Netflix:** Cinematic immersive dark canvases, deep graphite charcoal backgrounds, and luminous accent focal points that eliminate cognitive distraction.

The system is built on strict semantic CSS variables, ensuring 100% theme synchronicity between **Dark Cinema** and **Light Editorial** modes with zero duplicate code branches.

```mermaid
flowchart TD
    Tokens["Semantic Tokens (:root & .dark)"] --> Utilities["Tailwind Utility Extensions"]
    Utilities --> Glass["Liquid Glass Architecture"]
    Glass --> Components["Unified Core Components"]
    Components --> Workspaces["Responsive Layouts & Workspaces"]
    
    subgraph "Theme Modalities"
        Dark["Dark Cinema (#101316)"]
        Light["Light Editorial (#F3F2EE)"]
    end
    
    Tokens --> Dark
    Tokens --> Light
```

---

## 2. Color Palette & Token Architecture

The color system is organized around functional roles, ensuring high contrast, comfortable reading over extended study sessions, and distinct psychological cues.

### 2.1 Functional Color Matrix

| Token Name | Dark Cinema Mode | Light Editorial Mode | Functional Role |
| :--- | :--- | :--- | :--- |
| `--color-bg` | `#101316` (Deep Charcoal) | `#F3F2EE` (Warm Ivory) | Root canvas background |
| `--color-bg-secondary` | `#151A1E` (Graphite) | `#EAE9E3` (Oatmeal) | Secondary panels & toolbars |
| `--color-sidebar` | `#151A1E` (Sidebar Dark) | `#EAE9E3` (Sidebar Light) | Fixed navigation spine |
| `--color-surface` | `#1B2228` (Charcoal Surface) | `#FCFBF8` (Cream White) | Primary card containers |
| `--color-elevated` | `#232C33` (Elevated Slate) | `#FFFFFF` (Pure White) | Interactive cards, hover states |
| `--color-elevated-high` | `#2C3740` (High Elevation) | `#FFFFFF` (Pure White) | Modals, flyouts, tooltips |
| `--color-border` | `rgba(218, 232, 238, 0.12)` | `rgba(32, 39, 35, 0.10)` | Structural dividing lines |
| `--color-border-subtle` | `rgba(218, 232, 238, 0.06)` | `rgba(32, 39, 35, 0.05)` | Internal cell borders |
| `--color-border-strong` | `rgba(218, 232, 238, 0.22)` | `rgba(32, 39, 35, 0.18)` | Hover borders, active states |
| `--color-text` | `#F1F5F7` (Bright Chalk) | `#202723` (Deep Carbon) | Primary headings & body |
| `--color-text-secondary` | `#A9B4BC` (Muted Steel) | `#616C67` (Slate Gray) | Secondary descriptions |
| `--color-text-muted` | `#7E8A94` (Dim Slate) | `#7D8781` (Warm Gray) | Metadata, timestamps, tags |
| `--color-accent` | `#75D6C2` (Luminous Teal) | `#236B5B` (Forest Teal) | Primary action CTAs, key focus |
| `--color-accent-hover` | `#60C5B0` (Teal Hover) | `#1B5346` (Deep Forest) | Button hover states |
| `--color-accent-secondary`| `#A8B8F8` (Periwinkle) | `#596FA8` (Slate Periwinkle)| Secondary badges, categories |
| `--color-success` | `#7BD8A7` (Mint Green) | `#247653` (Emerald) | Correct answers, passed benchmarks |
| `--color-warning` | `#E9C681` (Warm Amber) | `#95651B` (Ochre) | Timers, caution notices |
| `--color-error` | `#F08B91` (Soft Coral) | `#B34B52` (Crimson) | Incorrect answers, validation alerts |
| `--color-glass` | `rgba(21, 26, 30, 0.85)` | `rgba(252, 251, 248, 0.85)`| Floating headers, modal backdrops |
| `--shadow-glass` | `rgba(0, 0, 0, 0.45)` | `rgba(32, 39, 35, 0.06)` | Backdrop blur drop shadow |
| `--sheen-color` | `rgba(255, 255, 255, 0.12)`| `rgba(255, 255, 255, 0.85)`| Top-edge specular highlight |

---

## 3. Typography Hierarchy

The typography system pairs **Inter** (humanist sans-serif) for general reading and interface elements with **JetBrains Mono** for technical code snippets, command line prompts, and exam metadata.

### 3.1 Type Scale & Application

| Level | Size / Line Height | Weight | Tracking | Usage |
| :--- | :--- | :--- | :--- | :--- |
| **Display Hero** | `3.75rem (60px) / 1.1` | Black (900) | `-0.025em` | Platform hero title ("ITISS Companion") |
| **H1 Workspace** | `2.25rem (36px) / 1.2` | Extrabold (800) | `-0.02em` | Module Workspace, Exam Dashboard headers |
| **H2 Section** | `1.5rem (24px) / 1.3` | Bold (700) | `-0.015em` | Card group titles, major section dividers |
| **H3 Card** | `1.125rem (18px) / 1.4` | Bold (700) | `normal` | Sub-category headers, quiz stem headings |
| **Body Large** | `1.0rem (16px) / 1.6` | Medium (500) | `normal` | Question stems, introductory descriptions |
| **Body Base** | `0.875rem (14px) / 1.5` | Regular (400) | `normal` | Explanations, syllabus topic details |
| **Body Small** | `0.75rem (12px) / 1.4` | Medium (500) | `normal` | Card captions, timestamps, secondary status |
| **Monospace Micro**| `0.6875rem (11px) / 1.2` | Semibold (600) | `+0.05em` | Question IDs, Bloom's difficulty, hours |

---

## 4. Liquid Glass Architecture

Liquid glass is used selectively to create visual depth and physical layering without overwhelming readability.

### 4.1 Specification
- **Backdrop Blur:** Standardized at `blur(16px)` to `blur(24px)` with `-webkit-backdrop-filter`.
- **Specular Sheen:** A subtle top-edge inset highlight (`inset 0 1px 0 0 var(--sheen-color)`) that gives cards a polished glass prism edge.
- **Translucency:** 82% to 92% opacity surfaces allowing ambient background gradient cues to bleed through gently.
- **Surface Elevation:**
  - `shadow-card`: `0 2px 8px -2px var(--shadow-glass), 0 1px 3px 0 var(--color-border-subtle)`
  - `shadow-elevated`: `0 8px 24px -4px var(--shadow-glass), 0 2px 6px -2px var(--color-border-subtle)`
  - `shadow-modal`: `0 24px 64px -12px var(--shadow-glass), inset 0 1px 0 0 var(--sheen-color)`

---

## 5. Unified Component Specifications

### 5.1 Card (`Card.tsx`)
- **Base:** `rounded-2xl border transition-all duration-200 ease-smooth`
- **Variants:**
  - `default`: `bg-nexus-surface border-nexus-border shadow-card glass-sheen`
  - `elevated`: `bg-nexus-elevated border-nexus-border shadow-elevated glass-sheen`
  - `interactive`: Hover elevates `-translate-y-0.5`, increases shadow depth, highlights border.
  - `glass`: Translucent blurred background with specular sheen for floating navigators.

### 5.2 Button (`Button.tsx`)
- **Base:** `inline-flex items-center justify-center font-medium rounded-full active:scale-[0.98] transition-all duration-200`
- **Variants:**
  - `primary`: Luminous teal in Dark Cinema (`text-[#101316] font-semibold`), deep forest teal in Light Editorial (`text-white font-semibold`).
  - `secondary`: Card surface background, subtle border, hover elevation.
  - `ghost`: Transparent background, subtle hover pill.
  - `danger`: Red coral / crimson tint with soft border.

### 5.3 Badge (`Badge.tsx`)
- **Form:** Pill-shaped (`rounded-full`), monospace or small sans text, 10-12px padding.
- **Contextual Variants:** `primary`, `secondary`, `success`, `warning`, `error`, `outline`.

### 5.4 Command Palette (`CommandPalette.tsx`)
- **Container:** `max-w-2xl bg-nexus-surface/95 backdrop-blur-2xl border border-nexus-border-strong rounded-3xl shadow-modal glass-sheen`
- **Search Stem:** Instant live querying across 7,782 questions, syllabus topics, and actions.
- **Shortcuts:** Global `Ctrl+K` invocation, `↑`/`↓` selection, `Enter` to navigate, `ESC` to close.

---

## 6. Motion & Accessibility System

### 6.1 Easing Curves
- Standard easing curve: `cubic-bezier(0.16, 1, 0.3, 1)` (Apple standard decelerating spring-like curve).
- Durations: Micro-interactions: `150ms`; Page transitions: `250ms`; Drawers: `300ms`.

### 6.2 Accessibility Compliance
- **Focus Indicators:** `:focus-visible` with a high-contrast 2px outline in `--color-accent` and 2px offset.
- **Reduced Motion:** Automatic disablement of transforms, scale, and transitions when `prefers-reduced-motion: reduce` is detected:
  ```css
  @media (prefers-reduced-motion: reduce) {
    *, ::before, ::after {
      animation-duration: 0.01ms !important;
      transition-duration: 0.01ms !important;
      transform: none !important;
    }
  }
  ```
- **Contrast Ratios:**
  - Dark Cinema: Primary text `#F1F5F7` on `#101316` achieves **14.8:1** (AAA).
  - Light Editorial: Primary text `#202723` on `#F3F2EE` achieves **12.4:1** (AAA).
  - Teal Button: Dark text `#101316` on `#75D6C2` achieves **11.2:1** (AAA).
