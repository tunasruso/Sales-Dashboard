# ЛидерТекс Sales Dashboard - Design Guidelines

## Brand Identity

**Purpose**: Real-time sales performance monitoring for field sales teams. Users need instant visibility into Plan vs Actual metrics while on the go.

**Aesthetic Direction**: Professional Editorial - Clean data visualization with executive polish. Think Bloomberg Terminal meets modern fintech. High contrast, typographic hierarchy, and data-first layout. Memorable element: Bold metric cards with dramatic color-coded performance indicators.

**Differentiation**: Immediate visual clarity on performance status through color-coded metrics and streamlined mobile-first data display.

## Navigation Architecture

**Root Navigation**: Stack-Only (single-page dashboard)

**Screens**:
1. Dashboard (Home) - Main sales metrics and visualizations with sidebar filters
2. No authentication required (internal tool)

## Screen Specifications

### Dashboard Screen
**Purpose**: Monitor sales performance across regions, territories, and product categories.

**Layout**:
- Header: Fixed top bar with app logo/name "ЛидерТекс", transparent background
- Sidebar: Collapsible filter panel (overlay on mobile)
- Main content: Scrollable dashboard with metrics cards and charts
- Safe area insets: top (insets.top + 16px), bottom (insets.bottom + 80px for floating filter button on mobile)

**Components**:
- **Filter Sidebar** (overlay on mobile, persistent on tablet/desktop):
  - Date range picker
  - Region dropdown (loads from `regions` table)
  - Territory dropdown (filtered by selected region)
  - Product categories multiselect
  - Apply/Reset buttons at bottom
- **Metrics Cards** (horizontal scroll on mobile, 3-column grid on tablet+):
  - Факт (Actual) card - large number, secondary label
  - План (Plan) card - large number, secondary label
  - % Исполнения (Completion %) card - extra large number with background color (green ≥100%, red <100%), icon indicator
- **Charts Section** (full-width cards, vertical stack):
  - Динамика (Dynamics) - Line chart with dual Y-axis (Plan and Fact lines)
  - Структура (Structure) - Pie/Donut chart showing category breakdown
  - Рейтинг (Rating) - Horizontal bar chart of top 5 territories
- **Floating Action Button** (mobile only): Filter icon, bottom-right corner, opens sidebar overlay

**Empty States**: 
- No data for selected filters: "Нет данных за выбранный период" with illustration

## Color Palette

**Primary**: #1E3A8A (Deep Corporate Blue) - headers, primary actions
**Accent**: #3B82F6 (Bright Blue) - chart lines, interactive elements
**Success**: #059669 (Professional Green) - positive metrics, ≥100% completion
**Warning**: #DC2626 (Alert Red) - negative metrics, <100% completion
**Background**: #F8FAFC (Soft Gray) - app background
**Surface**: #FFFFFF (White) - card backgrounds
**Text Primary**: #1E293B (Charcoal) - headings, labels
**Text Secondary**: #64748B (Medium Gray) - descriptions, captions
**Border**: #E2E8F0 (Light Gray) - dividers, card borders

## Typography

**Font**: System default (SF Pro for iOS, Roboto for Android) for maximum legibility in data contexts

**Type Scale**:
- Display (48px, Bold) - Large metric numbers
- Heading 1 (24px, Bold) - Card titles
- Heading 2 (18px, Semibold) - Section headers
- Body (16px, Regular) - Labels, descriptions
- Caption (14px, Regular) - Chart legends, secondary info

## Visual Design

- **Metric Cards**: White background, subtle border (1px, Border color), 16px padding, 8px border radius, no shadow
- **Charts**: Clean grid lines, 8px border radius, white background
- **Floating Filter Button**: Primary color, white icon, drop shadow (offset: 0,2 / opacity: 0.10 / radius: 4)
- **Touchable Feedback**: 0.7 opacity on press for all interactive elements
- **Success/Warning States**: Background tint (10% opacity of Success/Warning color) + bold colored text

## Assets to Generate

**Required**:
1. **icon.png** - App icon featuring stylized "ЛТ" letters or bar chart in corporate blue
2. **splash-icon.png** - Simplified version of app icon for launch screen
3. **empty-data.png** - Minimal illustration of empty chart/graph with muted colors (WHERE USED: Dashboard when no sales data matches filters)
4. **filter-illustration.png** - Simple icon showing sliders/funnel for filter explanation (WHERE USED: First-time user tooltip on filter button)

**Optional**:
5. **success-badge.png** - Trophy/star icon for ≥100% completion celebrations (WHERE USED: Metric card overlay when plan exceeded)

---

**Implementation Notes**:
- Prioritize data readability over decorative elements
- Ensure chart labels are readable at minimum mobile width (360px)
- Use consistent 16px spacing between all major sections
- Filter sidebar must persist selections until user hits Reset
- All numbers should use thousand separators (space or comma) and "₽" symbol