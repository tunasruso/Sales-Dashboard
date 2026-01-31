import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || "";

export const supabase = supabaseUrl && supabaseAnonKey 
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

const DEMO_REGIONS: Region[] = [
  { id: 1, name: "Москва и МО" },
  { id: 2, name: "Санкт-Петербург" },
  { id: 3, name: "Поволжье" },
  { id: 4, name: "Урал" },
];

const DEMO_TERRITORIES: Territory[] = [
  { id: 1, region_id: 1, name: "Москва Центр" },
  { id: 2, region_id: 1, name: "Москва Север" },
  { id: 3, region_id: 1, name: "Москва Юг" },
  { id: 4, region_id: 2, name: "СПб Центр" },
  { id: 5, region_id: 2, name: "СПб Пригород" },
  { id: 6, region_id: 3, name: "Казань" },
  { id: 7, region_id: 3, name: "Самара" },
  { id: 8, region_id: 4, name: "Екатеринбург" },
];

const DEMO_CATEGORIES: ProductCategory[] = [
  { id: 1, name: "Ткани" },
  { id: 2, name: "Фурнитура" },
  { id: 3, name: "Нитки" },
  { id: 4, name: "Аксессуары" },
];

function generateDemoSalesFact(filters: DashboardFilters): SalesFact[] {
  const result: SalesFact[] = [];
  const start = new Date(filters.startDate);
  const end = new Date(filters.endDate);
  
  const territories = filters.territoryIds.length > 0 
    ? filters.territoryIds 
    : DEMO_TERRITORIES.map(t => t.id);
  const categories = filters.categoryIds.length > 0 
    ? filters.categoryIds 
    : DEMO_CATEGORIES.map(c => c.id);
  
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const dateStr = d.toISOString().split("T")[0];
    territories.forEach(terId => {
      categories.forEach(catId => {
        if (Math.random() > 0.3) {
          result.push({
            date: dateStr,
            territory_id: terId,
            category_id: catId,
            amount_rub: Math.floor(50000 + Math.random() * 200000),
          });
        }
      });
    });
  }
  return result;
}

function generateDemoSalesPlan(filters: DashboardFilters): SalesPlan[] {
  const result: SalesPlan[] = [];
  const month = new Date(filters.startDate.getFullYear(), filters.startDate.getMonth(), 1);
  const monthStr = month.toISOString().split("T")[0];
  
  const territories = filters.territoryIds.length > 0 
    ? filters.territoryIds 
    : DEMO_TERRITORIES.map(t => t.id);
  const categories = filters.categoryIds.length > 0 
    ? filters.categoryIds 
    : DEMO_CATEGORIES.map(c => c.id);
  
  territories.forEach(terId => {
    categories.forEach(catId => {
      result.push({
        period_month: monthStr,
        territory_id: terId,
        category_id: catId,
        plan_amount_rub: Math.floor(2000000 + Math.random() * 3000000),
      });
    });
  });
  return result;
}

export interface Region {
  id: number;
  name: string;
}

export interface Territory {
  id: number;
  region_id: number;
  name: string;
}

export interface ProductCategory {
  id: number;
  name: string;
}

export interface SalesFact {
  date: string;
  territory_id: number;
  category_id: number;
  amount_rub: number;
}

export interface SalesPlan {
  period_month: string;
  territory_id: number;
  category_id: number;
  plan_amount_rub: number;
}

export interface DashboardFilters {
  startDate: Date;
  endDate: Date;
  regionId: number | null;
  territoryIds: number[];
  categoryIds: number[];
}

export async function fetchRegions(): Promise<Region[]> {
  if (!supabase) {
    return DEMO_REGIONS;
  }
  
  try {
    const { data, error } = await supabase
      .from("regions")
      .select("*")
      .order("name");
    if (error) {
      console.log("Supabase regions error, using demo data:", error.message);
      return DEMO_REGIONS;
    }
    return data && data.length > 0 ? data : DEMO_REGIONS;
  } catch (e) {
    console.log("Failed to fetch regions, using demo data");
    return DEMO_REGIONS;
  }
}

export async function fetchTerritories(regionId?: number | null): Promise<Territory[]> {
  if (!supabase) {
    const filtered = regionId 
      ? DEMO_TERRITORIES.filter(t => t.region_id === regionId)
      : DEMO_TERRITORIES;
    return filtered;
  }
  
  try {
    let query = supabase.from("territories").select("*").order("name");
    if (regionId) {
      query = query.eq("region_id", regionId);
    }
    const { data, error } = await query;
    if (error) {
      console.log("Supabase territories error, using demo data:", error.message);
      const filtered = regionId 
        ? DEMO_TERRITORIES.filter(t => t.region_id === regionId)
        : DEMO_TERRITORIES;
      return filtered;
    }
    if (data && data.length > 0) return data;
    const filtered = regionId 
      ? DEMO_TERRITORIES.filter(t => t.region_id === regionId)
      : DEMO_TERRITORIES;
    return filtered;
  } catch (e) {
    console.log("Failed to fetch territories, using demo data");
    const filtered = regionId 
      ? DEMO_TERRITORIES.filter(t => t.region_id === regionId)
      : DEMO_TERRITORIES;
    return filtered;
  }
}

export async function fetchCategories(): Promise<ProductCategory[]> {
  if (!supabase) {
    return DEMO_CATEGORIES;
  }
  
  try {
    const { data, error } = await supabase
      .from("product_categories")
      .select("*")
      .order("name");
    if (error) {
      console.log("Supabase categories error, using demo data:", error.message);
      return DEMO_CATEGORIES;
    }
    return data && data.length > 0 ? data : DEMO_CATEGORIES;
  } catch (e) {
    console.log("Failed to fetch categories, using demo data");
    return DEMO_CATEGORIES;
  }
}

export async function fetchSalesFact(filters: DashboardFilters): Promise<SalesFact[]> {
  if (!supabase) {
    return generateDemoSalesFact(filters);
  }
  
  try {
    let query = supabase
      .from("sales_fact")
      .select("*")
      .gte("date", filters.startDate.toISOString().split("T")[0])
      .lte("date", filters.endDate.toISOString().split("T")[0]);

    if (filters.territoryIds.length > 0) {
      query = query.in("territory_id", filters.territoryIds);
    }
    if (filters.categoryIds.length > 0) {
      query = query.in("category_id", filters.categoryIds);
    }

    const { data, error } = await query;
    if (error) {
      console.log("Supabase sales_fact error, using demo data:", error.message);
      return generateDemoSalesFact(filters);
    }
    return data && data.length > 0 ? data : generateDemoSalesFact(filters);
  } catch (e) {
    console.log("Failed to fetch sales fact, using demo data");
    return generateDemoSalesFact(filters);
  }
}

export async function fetchSalesPlan(filters: DashboardFilters): Promise<SalesPlan[]> {
  if (!supabase) {
    return generateDemoSalesPlan(filters);
  }
  
  try {
    const startMonth = new Date(filters.startDate.getFullYear(), filters.startDate.getMonth(), 1);
    const endMonth = new Date(filters.endDate.getFullYear(), filters.endDate.getMonth(), 1);

    let query = supabase
      .from("sales_plan")
      .select("*")
      .gte("period_month", startMonth.toISOString().split("T")[0])
      .lte("period_month", endMonth.toISOString().split("T")[0]);

    if (filters.territoryIds.length > 0) {
      query = query.in("territory_id", filters.territoryIds);
    }
    if (filters.categoryIds.length > 0) {
      query = query.in("category_id", filters.categoryIds);
    }

    const { data, error } = await query;
    if (error) {
      console.log("Supabase sales_plan error, using demo data:", error.message);
      return generateDemoSalesPlan(filters);
    }
    return data && data.length > 0 ? data : generateDemoSalesPlan(filters);
  } catch (e) {
    console.log("Failed to fetch sales plan, using demo data");
    return generateDemoSalesPlan(filters);
  }
}

export function formatCurrency(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1)} млн ₽`;
  }
  if (value >= 1_000) {
    return `${(value / 1_000).toFixed(0)} тыс ₽`;
  }
  return `${value.toLocaleString("ru-RU")} ₽`;
}

export function formatFullCurrency(value: number): string {
  return `${value.toLocaleString("ru-RU")} ₽`;
}
