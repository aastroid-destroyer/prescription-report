# RxBangla AI — Design System Master Specification

> Generated using `ui-ux-pro-max` clinical & accessibility design principles combined with the project's **60-30-10 Cloud White / Sky Blue / Scarlet Red** high-contrast specification.

## 1. Visual Direction & Aesthetic Principles
- **Product Domain**: Clinical Healthcare Assistant — Bangla Prescription Decoder, Lab Report Analyzer, Drug Safety Checker (MediSafe BD), and Anemia/Jaundice Colorimetry Screening (HematoScan BD).
- **Style Synthesis**: **Minimalism & Swiss Clinical Style + Accessible & Ethical** (from `ui-ux-pro-max` `Medical Clinic`, `Medication & Pill Reminder`, and `Patient Portal / Health Records` profiles).
- **Aesthetic Pillars**:
  - Airy, crisp, modern clinical clarity with generous whitespace (`space-y-6`, `p-5 sm:p-7`, `gap-5`).
  - Flat, crisp Pure White (`#FFFFFF`) cards resting on a Cloud White (`#F8FAFC`) canvas, separated by `1px solid #E2E8F0` hairlines and whisper-soft ambient elevation.
  - Zero decorative gradients, zero AI purple/pink accents, zero muddy tinted surfaces, zero emojis as structural icons.
  - All clinical numbers, gauges, timers, and reference values use `tabular-nums`.

---

## 2. 60-30-10 Color Token Architecture

### 60% — Cloud White & Crisp Neutral Surfaces
| Token | Hex | Usage |
|-------|-----|-------|
| `--background` | `#F8FAFC` | Main page canvas, inset metadata tiles, subtle table zebra rows |
| `--card` / `--popover` | `#FFFFFF` | Elevated cards, modals, dialogs, dropdowns, input fields |
| `--muted` | `#F1F5F9` | Subtle secondary wells, disabled tracks, subtle separators |
| `--border` | `#E2E8F0` | Card borders, input borders, header/footer dividers |
| `--input` | `#CBD5E1` | Stronger interactive control borders & hover outlines |

### 30% — Sky Blue Structural & Brand Accents
| Token | Hex | Usage |
|-------|-----|-------|
| `--sky-accent` | `#38BDF8` | Active tabs, navigation highlights, active selection borders, secondary pill fills, structural accent strips, focus ring highlights |
| `--sky-tint` | `#E0F2FE` | Soft tinted hover states, icon containers, info callout strips, active card soft backgrounds |
| `--sky-border` | `#BAE6FD` | Subtle border around `#E0F2FE` tinted info surfaces |
| `--sky-strong` | `#0284C7` | Brand emblem, standalone meaningful icons on white/`#E0F2FE`, focus outlines, and **any Sky Blue surface requiring white (`#FFFFFF`) text** |
| `--sky-deep` | `#0369A1` | High-contrast small links/labels on `#E0F2FE` or `#FFFFFF` |

> **HARD CONTRAST RULE**: **Never** place `#FFFFFF` text directly on `#38BDF8`.
> - On `#38BDF8` surfaces → always pair with **Deep Slate `#0F172A`** (Contrast **9.53:1**, WCAG AAA).
> - When white `#FFFFFF` text is required on Sky Blue → always use **`#0284C7`** (Contrast **4.57:1**, WCAG AA) or `#0369A1` (**6.02:1**).

### 10% — Scarlet Red Primary Actions & Focal Points
| Token | Hex | Usage |
|-------|-----|-------|
| `--primary` / `--destructive` | `#DC2626` | **Strictly** primary CTA buttons (one focal CTA per view/card), critical notifications, active urgent indicators, destructive actions, and RED clinical risk states |
| `--primary-hover` | `#B91C1C` | Primary CTA hover state (Contrast with `#FFFFFF`: **6.47:1**) |
| `--primary-foreground` | `#FFFFFF` | Text & icons on `#DC2626` / `#B91C1C` (Contrast on `#DC2626`: **4.83:1**) |
| `--scarlet-tint` | `#FEF2F2` | Soft error/high-risk alert surface |
| `--scarlet-border` | `#FECACA` | Border for error/high-risk alert surfaces |
| `--scarlet-text` | `#991B1B` | High-contrast text on `#FEF2F2` (**7.56:1**, WCAG AAA) |

### Typography & Neutrals
| Token | Hex | Contrast on `#FFFFFF` / `#F8FAFC` | Usage |
|-------|-----|-----------------------------------|-------|
| `--foreground` | `#0F172A` | 17.85:1 / 17.07:1 (AAA) | Primary headings, body text, text on `#38BDF8` & `#E0F2FE` |
| `--muted-foreground` | `#475569` | 7.58:1 / 7.25:1 (AAA) | Secondary labels, helper copy, timestamps, metadata |

### Clinical Triage Semantics (Medical Results Only)
Used **exclusively** for clinical status meaning (Lab Normal vs Abnormal, MediSafe Traffic-Light GREEN/YELLOW/RED, HematoScan Gauges) — never for navigation or decorative UI chrome:
- **Safe / Normal (GREEN)**: `#059669` accent, `#ECFDF5` surface, `#A7F3D0` border, `#065F46` text (7.45:1 on `#ECFDF5`).
- **Caution / Moderate / Low-Confidence (YELLOW)**: `#D97706` accent, `#FFFBEB` surface, `#FDE68A` border, `#92400E` text (7.12:1 on `#FFFBEB`).
- **High Risk / Critical / Abnormal High (RED)**: Unified with Scarlet Red (`#DC2626`, `#FEF2F2`, `#FECACA`, `#991B1B`).

---

## 3. Typography & Spacing Scale
- **Fonts**: `Hind Siliguri` (Bengali + Latin, weights 400–700) paired with `Plus Jakarta Sans` (Latin/clinical metrics, weights 500–800).
- **Large Text Accessibility Mode** (`.large-text-mode`): Scales base type to `112.5%` with `1.7` line-height on copy, table cells, and lists.
- **Spacing Rhythm (8px grid)**:
  - Page container: `max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-9`
  - Section rhythm: `space-y-6 sm:space-y-7`
  - Card padding: `p-5 sm:p-7` (dense telemetry cards `p-4 sm:p-5`)
  - Interactive touch targets: minimum `h-11` (`44px`) for primary/secondary buttons and nav tabs, minimum `size-10`–`size-11` for icon buttons.

---

## 4. Accessibility & Interaction Contracts
1. **Keyboard & Focus**: Global `scroll-padding-top: 6rem` so sticky header never obscures focused targets; crisp `2px` `#0284C7` focus-visible ring with offset. Skip-to-content link at top of page.
2. **Reduced Motion**: `@media (prefers-reduced-motion: reduce)` disables fade-up, equalizer wave, and spinner motion gracefully.
3. **Icons**: Consistent Lucide icons, `aria-hidden="true"` when paired with visible labels, explicit `aria-label` on icon-only buttons.
4. **Never Color-Only**: Every clinical status badge pairs color + icon + explicit Bangla text label.
5. **Responsive Balance**: Mobile 2-column tab bar spans the 5th tab (`col-span-2 sm:col-span-1`) so no orphan half-width gap appears on 375px screens.
