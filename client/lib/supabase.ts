import { getApiUrl } from "./query-client";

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
  region?: string;
  product?: string;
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
  selectedRegions?: string[];
  selectedCategories?: string[];
}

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

async function fetchFromApi<T>(endpoint: string): Promise<T> {
  const baseUrl = getApiUrl();
  const url = new URL(endpoint, baseUrl);
  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error(`API error: ${response.status}`);
  }
  return response.json();
}

export async function fetchRegions(): Promise<Region[]> {
  try {
    const data = await fetchFromApi<Region[]>("/api/regions");
    return data && data.length > 0 ? data : DEMO_REGIONS;
  } catch (e) {
    console.log("Failed to fetch regions, using demo data:", e);
    return DEMO_REGIONS;
  }
}

export async function fetchTerritories(regionId?: number | null): Promise<Territory[]> {
  try {
    const endpoint = regionId 
      ? `/api/territories?region_id=${regionId}`
      : "/api/territories";
    const data = await fetchFromApi<Territory[]>(endpoint);
    if (data && data.length > 0) return data;
    const filtered = regionId 
      ? DEMO_TERRITORIES.filter(t => t.region_id === regionId)
      : DEMO_TERRITORIES;
    return filtered;
  } catch (e) {
    console.log("Failed to fetch territories, using demo data:", e);
    const filtered = regionId 
      ? DEMO_TERRITORIES.filter(t => t.region_id === regionId)
      : DEMO_TERRITORIES;
    return filtered;
  }
}

export async function fetchCategories(): Promise<ProductCategory[]> {
  try {
    const data = await fetchFromApi<ProductCategory[]>("/api/categories");
    return data && data.length > 0 ? data : DEMO_CATEGORIES;
  } catch (e) {
    console.log("Failed to fetch categories, using demo data:", e);
    return DEMO_CATEGORIES;
  }
}

export async function fetchSalesFact(filters: DashboardFilters): Promise<SalesFact[]> {
  try {
    const params = new URLSearchParams();
    params.set("start_date", filters.startDate.toISOString().split("T")[0]);
    params.set("end_date", filters.endDate.toISOString().split("T")[0]);
    
    if (filters.selectedRegions && filters.selectedRegions.length > 0) {
      params.set("regions", filters.selectedRegions.join(","));
    }
    if (filters.selectedCategories && filters.selectedCategories.length > 0) {
      params.set("categories", filters.selectedCategories.join(","));
    }

    const data = await fetchFromApi<SalesFact[]>(`/api/sales-fact?${params.toString()}`);
    return data && data.length > 0 ? data : generateDemoSalesFact(filters);
  } catch (e) {
    console.log("Failed to fetch sales fact, using demo data:", e);
    return generateDemoSalesFact(filters);
  }
}

export async function fetchSalesPlan(filters: DashboardFilters): Promise<SalesPlan[]> {
  try {
    const startMonth = new Date(filters.startDate.getFullYear(), filters.startDate.getMonth(), 1);
    const endMonth = new Date(filters.endDate.getFullYear(), filters.endDate.getMonth(), 1);
    
    const params = new URLSearchParams();
    params.set("start_month", startMonth.toISOString().split("T")[0]);
    params.set("end_month", endMonth.toISOString().split("T")[0]);

    const data = await fetchFromApi<SalesPlan[]>(`/api/sales-plan?${params.toString()}`);
    return data && data.length > 0 ? data : generateDemoSalesPlan(filters);
  } catch (e) {
    console.log("Failed to fetch sales plan, using demo data:", e);
    return generateDemoSalesPlan(filters);
  }
}

export interface DailySales {
  date: string;
  amount: number;
}

export interface SalesByCategory {
  name: string;
  amount: number;
}

export async function fetchDailySales(filters: DashboardFilters): Promise<DailySales[]> {
  try {
    const params = new URLSearchParams();
    params.set("start_date", filters.startDate.toISOString().split("T")[0]);
    params.set("end_date", filters.endDate.toISOString().split("T")[0]);
    
    if (filters.selectedRegions && filters.selectedRegions.length > 0) {
      params.set("regions", filters.selectedRegions.join(","));
    }
    if (filters.selectedCategories && filters.selectedCategories.length > 0) {
      params.set("categories", filters.selectedCategories.join(","));
    }

    const data = await fetchFromApi<DailySales[]>(`/api/sales-daily?${params.toString()}`);
    return data;
  } catch (e) {
    console.log("Failed to fetch daily sales:", e);
    return [];
  }
}

export async function fetchSalesByRegion(filters: DashboardFilters): Promise<SalesByCategory[]> {
  try {
    const params = new URLSearchParams();
    params.set("start_date", filters.startDate.toISOString().split("T")[0]);
    params.set("end_date", filters.endDate.toISOString().split("T")[0]);
    
    if (filters.selectedCategories && filters.selectedCategories.length > 0) {
      params.set("categories", filters.selectedCategories.join(","));
    }

    const data = await fetchFromApi<SalesByCategory[]>(`/api/sales-by-region?${params.toString()}`);
    return data;
  } catch (e) {
    console.log("Failed to fetch sales by region:", e);
    return [];
  }
}

export async function fetchSalesByProduct(filters: DashboardFilters): Promise<SalesByCategory[]> {
  try {
    const params = new URLSearchParams();
    params.set("start_date", filters.startDate.toISOString().split("T")[0]);
    params.set("end_date", filters.endDate.toISOString().split("T")[0]);
    
    if (filters.selectedRegions && filters.selectedRegions.length > 0) {
      params.set("regions", filters.selectedRegions.join(","));
    }

    const data = await fetchFromApi<SalesByCategory[]>(`/api/sales-by-product?${params.toString()}`);
    return data;
  } catch (e) {
    console.log("Failed to fetch sales by product:", e);
    return [];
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
