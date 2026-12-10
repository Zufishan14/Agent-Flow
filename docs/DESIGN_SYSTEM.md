# AgentFlow Design System

## Overview
This document outlines the root-level design system architecture implemented across the AgentFlow codebase. All styling is now centralized in `globals.css` using CSS custom properties and data attributes, eliminating inline styles where possible.

## Typography

### Font Family
- **Primary Font**: Inter (system font stack fallback)
- **Configuration**: `--font-sans: "Inter", "system-ui", "-apple-system", "sans-serif"`
- **Usage**: Automatically applied via `body` element
- **Removed**: Geist Mono (monospace font removed for consistency)

### Font Sizes
Use standard Tailwind utility classes:
- `text-xs` - 0.75rem
- `text-sm` - 0.875rem
- `text-base` - 1rem (default)
- `text-lg` - 1.125rem
- `text-xl` - 1.25rem
- `text-2xl` - 1.5rem
- etc.

## Layout System

### Sidebar Dimensions
Defined as CSS custom properties in `@theme inline`:

```css
--sidebar-width: 16rem;
--sidebar-width-mobile: 18rem;
--sidebar-width-icon: 3rem;
```

**Utility Classes**:
- `.w-sidebar` - Standard sidebar width
- `.w-sidebar-mobile` - Mobile sidebar width
- `.w-sidebar-icon` - Collapsed icon-only width

**Component Usage**:
- `SidebarProvider`: No inline styles needed (uses CSS variables)
- `Sidebar`: Uses utility classes instead of inline width declarations
- `SidebarMenuSkeleton`: Width calculated once, set on parent via CSS custom property

## Component Patterns

### Progress Indicator
**Before** (inline style):
```tsx
<Indicator style={{ transform: `translateX(-${100 - value}%)` }} />
```

**After** (data attribute + CSS):
```tsx
<Root style={{ '--progress-value': value }}>
  <Indicator data-progress />
</Root>
```

```css
[data-progress] {
  --progress-value: 0;
  transform: translateX(calc(-100% + var(--progress-value) * 1%));
}
```

### Chart Indicators
**Before** (inline style):
```tsx
<div style={{ 
  '--color-bg': color,
  '--color-border': color 
}} />
```

**After** (data attribute + CSS):
```tsx
<div 
  data-chart-indicator 
  style={{ '--indicator-color': color }} 
/>
```

```css
[data-chart-indicator] {
  --indicator-color: currentColor;
  background-color: var(--indicator-color);
  border-color: var(--indicator-color);
}
```

### Animation Delays
**Before** (inline style):
```tsx
<div style={{ animationDelay: '150ms' }} />
```

**After** (utility class):
```tsx
<div className="animate-bounce animate-bounce-delay-150" />
```

Available classes:
- `.animate-bounce-delay-0` (0ms)
- `.animate-bounce-delay-150` (150ms)
- `.animate-bounce-delay-300` (300ms)

### Toast Notifications
**Before** (inline style object):
```tsx
<Sonner style={{ 
  '--normal-bg': 'var(--popover)',
  '--normal-text': 'var(--popover-foreground)',
  '--normal-border': 'var(--border)'
}} />
```

**After** (CSS class):
```tsx
<Sonner className="toaster" />
```

```css
.toaster {
  --normal-bg: var(--popover);
  --normal-text: var(--popover-foreground);
  --normal-border: var(--border);
}
```

## CSS Architecture

### Layer Organization

```css
@theme inline {
  /* Typography */
  --font-sans: ...;
  
  /* Layout dimensions */
  --sidebar-width: ...;
  --sidebar-width-mobile: ...;
  --sidebar-width-icon: ...;
  
  /* Colors */
  --color-background: var(--background);
  /* ... */
}

@layer base {
  /* Global element resets */
  * { @apply border-border; }
  body { @apply bg-background text-foreground; }
}

@layer utilities {
  /* Custom utility classes */
  .gradient-ai-primary { /* ... */ }
  .w-sidebar { /* ... */ }
  [data-progress] { /* ... */ }
  [data-chart-indicator] { /* ... */ }
}
```

### Naming Conventions

#### CSS Custom Properties
- Typography: `--font-{type}`
- Layout: `--sidebar-{variant}`
- Colors: `--color-{semantic-name}`
- Component-specific: `--{component}-{property}`

#### Utility Classes
- Layout: `.w-{semantic-name}`
- Animation: `.animate-{name}-delay-{ms}`
- Component states: `[data-{component}-{state}]`

## Migration Guide

### When to Use Inline Styles
Only use inline styles when the value is:
1. **Dynamic/calculated at runtime** (e.g., progress percentage, chart data colors)
2. **User-controlled** (e.g., theme overrides, custom positioning)
3. **Performance-critical** (e.g., animation transforms)

Use CSS custom properties as a bridge:
```tsx
<div style={{ '--dynamic-value': calculatedValue }} />
```

### When to Use Utility Classes
Use Tailwind utilities for:
- Static layout properties
- Responsive design
- State variants (hover, focus, dark mode)
- Standard spacing, sizing, colors

### When to Create Global Classes
Create global utility classes when:
- Pattern repeats across 3+ components
- Complex property combinations
- Animation keyframes
- Data attribute selectors

## Benefits

### Performance
- Reduced runtime style calculations
- Better CSS caching
- Smaller bundle size (no duplicate style objects)

### Maintainability
- Single source of truth in `globals.css`
- Easier theming and design token updates
- Type-safe with Tailwind IntelliSense

### Consistency
- Unified design language
- No font family mismatches
- Predictable component behavior

## Files Modified

### Core Files
- `app/globals.css` - Centralized design system
- `app/layout.tsx` - Inter font configuration

### Components
- `components/ui/progress.tsx` - Data attribute pattern
- `components/ui/sidebar.tsx` - CSS custom properties
- `components/ui/chart.tsx` - Data attribute pattern
- `components/ui/sonner.tsx` - Global class approach
- `components/dashboard/chat-interface.tsx` - Animation delay utilities

## Future Enhancements

### Phase 2 Considerations
1. **Design Tokens Package**: Extract to `@agentflow/design-tokens`
2. **CSS Variables Generator**: Auto-generate from config
3. **Component Variants**: Extend CVA (class-variance-authority) usage
4. **Animation Library**: Centralize all keyframe animations
5. **Spacing Scale**: Document and enforce spacing system

### Tailwind v4 Migration Notes
- Already using `@theme inline` directive
- No v3-specific plugins in use
- Ready for future Tailwind features

## Testing Checklist

- [x] Font family consistent (Inter only)
- [x] No inline `style={{ font... }}` declarations
- [x] Sidebar widths use CSS variables
- [x] Progress indicators use data attributes
- [x] Chart colors use data attributes
- [x] Animation delays use utility classes
- [x] Toaster uses global CSS class
- [x] All Tailwind sizes standard (sm, base, lg, etc.)

## Support

For questions or enhancements to the design system:
1. Check this document first
2. Review `app/globals.css` for available utilities
3. Search for existing patterns in components
4. Create new utilities following naming conventions
