# ЛидерТекс Sales Dashboard

## Overview

ЛидерТекс is a real-time sales performance monitoring dashboard built for field sales teams. The application provides instant visibility into Plan vs Actual metrics across regions, territories, and product categories. It's designed as a mobile-first React Native/Expo application with web support, featuring a clean Bloomberg Terminal-inspired aesthetic with high contrast data visualization.

The core functionality includes:
- Dashboard with key sales metrics (Actual, Plan, Completion %)
- Interactive charts (Line chart for dynamics, Pie chart for structure, Bar chart for territory rankings)
- Filterable views by date range, region, territory, and product category
- Real-time data refresh with pull-to-refresh support

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: Expo SDK 54 with React Native 0.81.5 and React 19
- **Navigation**: React Navigation with native stack navigator (single dashboard screen, no authentication required)
- **State Management**: TanStack React Query for server state and data fetching
- **Animations**: React Native Reanimated for smooth UI transitions
- **Styling**: StyleSheet-based with a comprehensive theme system supporting light/dark modes

### Backend Architecture
- **Server**: Express.js 5.x running on Node.js
- **API Pattern**: RESTful API with routes prefixed under `/api`
- **Database ORM**: Drizzle ORM with PostgreSQL dialect
- **Schema Validation**: Zod via drizzle-zod for type-safe schema definitions

### Data Layer
- **Primary Database**: External PostgreSQL Data Warehouse (host: 46.173.29.136, database: crm_analytics)
- **Connection**: Direct pg client connection with credentials in secrets (DW_HOST, DW_PORT, DW_USER, DW_PASSWORD, DW_DATABASE)
- **Schemas Used**:
  - `raw` schema: productsale (sales transactions), product (products), opportunities, users, teams
  - `mart` schema: territory_teams_mapping (regions/territories), sku_category_mapping (product categories), excel_plans_territories (sales plans)
- **Categories**: Using `mart.sku_category_mapping` for 11 product categories (Перчатки, ХПП, Облив, etc.)
- **Data Fetching**: REST API endpoints with pg queries, React Query for frontend caching

### Project Structure
```
client/           # React Native/Expo frontend
  components/     # Reusable UI components
  screens/        # Screen components (DashboardScreen is main)
  navigation/     # Navigation configuration
  hooks/          # Custom React hooks
  lib/            # Utilities (Supabase client, React Query setup)
  constants/      # Theme and styling constants

server/           # Express backend
  routes.ts       # API route definitions
  storage.ts      # Data access layer
  templates/      # HTML templates for web

shared/           # Shared code between client/server
  schema.ts       # Drizzle database schemas

migrations/       # Drizzle database migrations
```

### Design Patterns
- **Component Architecture**: Presentational components with hooks for logic separation
- **Error Handling**: ErrorBoundary component wrapping the app with fallback UI
- **Theming**: Hook-based theme system (`useTheme`) with brand colors
- **Path Aliases**: `@/` for client, `@shared/` for shared modules

## External Dependencies

### Data Services
- **Supabase**: Primary data backend (configured via `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`)
- **PostgreSQL**: Relational database for persistent storage (via `DATABASE_URL`)

### Key npm Packages
- **expo**: Cross-platform mobile/web runtime
- **@tanstack/react-query**: Data fetching and caching
- **drizzle-orm**: TypeScript ORM for database operations
- **react-native-reanimated**: Performance animations
- **expo-blur/expo-haptics**: Native platform features
- **react-native-svg**: Chart rendering

### Environment Variables Required
- `DATABASE_URL`: PostgreSQL connection string
- `EXPO_PUBLIC_SUPABASE_URL`: Supabase project URL
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`: Supabase anonymous key
- `EXPO_PUBLIC_DOMAIN`: API server domain for client requests
- `REPLIT_DEV_DOMAIN`: Development domain (Replit-specific)

### Build & Development
- **Metro Bundler**: Expo's JavaScript bundler
- **esbuild**: Server-side TypeScript compilation
- **tsx**: TypeScript execution for development
- **drizzle-kit**: Database migration tooling