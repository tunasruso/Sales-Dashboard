import { getApiUrl } from "./query-client";

export interface Region {
  id: number;
  name: string;
}

export interface Territory {
  id: number;
  name: string;
  region: string;
}

export interface ProductCategory {
  id: number;
  name: string;
}

export interface DashboardFilters {
  startDate: Date;
  endDate: Date;
  selectedRegions: string[];
  selectedTerritories: string[];
  selectedCategories: string[];
}

export interface DailySales {
  date: string;
  amount: number;
}

export interface SalesByCategory {
  name: string;
  amount: number;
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
    return data || [];
  } catch (e) {
    console.log("Failed to fetch regions:", e);
    return [];
  }
}

export async function fetchTerritories(region?: string | null): Promise<Territory[]> {
  try {
    const endpoint = region 
      ? `/api/territories?region=${encodeURIComponent(region)}`
      : "/api/territories";
    const data = await fetchFromApi<Territory[]>(endpoint);
    return data || [];
  } catch (e) {
    console.log("Failed to fetch territories:", e);
    return [];
  }
}

export async function fetchCategories(): Promise<ProductCategory[]> {
  try {
    const data = await fetchFromApi<ProductCategory[]>("/api/categories");
    return data || [];
  } catch (e) {
    console.log("Failed to fetch categories:", e);
    return [];
  }
}

export async function fetchProductGroups(): Promise<ProductCategory[]> {
  try {
    const data = await fetchFromApi<ProductCategory[]>("/api/product-groups");
    return data || [];
  } catch (e) {
    console.log("Failed to fetch product groups:", e);
    return [];
  }
}

export async function fetchSalesSummary(filters: DashboardFilters): Promise<{ total_fact: number }> {
  try {
    const params = new URLSearchParams();
    params.set("start_date", filters.startDate.toISOString().split("T")[0]);
    params.set("end_date", filters.endDate.toISOString().split("T")[0]);
    
    if (filters.selectedRegions.length > 0) {
      params.set("regions", filters.selectedRegions.join(","));
    }
    if (filters.selectedTerritories.length > 0) {
      params.set("territories", filters.selectedTerritories.join(","));
    }
    if (filters.selectedCategories.length > 0) {
      params.set("categories", filters.selectedCategories.join(","));
    }

    const data = await fetchFromApi<{ total_fact: number }>(`/api/sales-summary?${params.toString()}`);
    return data;
  } catch (e) {
    console.log("Failed to fetch sales summary:", e);
    return { total_fact: 0 };
  }
}

export async function fetchPlanSummary(filters: DashboardFilters): Promise<{ total_plan: number }> {
  try {
    const year = filters.startDate.getFullYear();
    const month = filters.startDate.getMonth() + 1;
    
    const params = new URLSearchParams();
    params.set("year", year.toString());
    params.set("month", month.toString());
    params.set("metric_type", "revenue");
    
    if (filters.selectedRegions.length > 0) {
      params.set("regions", filters.selectedRegions.join(","));
    }
    if (filters.selectedTerritories.length > 0) {
      params.set("territories", filters.selectedTerritories.join(","));
    }
    if (filters.selectedCategories.length > 0) {
      params.set("categories", filters.selectedCategories.join(","));
    }

    const data = await fetchFromApi<{ total_plan: number }>(`/api/plan-summary?${params.toString()}`);
    return data;
  } catch (e) {
    console.log("Failed to fetch plan summary:", e);
    return { total_plan: 0 };
  }
}

export async function fetchDailySales(filters: DashboardFilters): Promise<DailySales[]> {
  try {
    const params = new URLSearchParams();
    params.set("start_date", filters.startDate.toISOString().split("T")[0]);
    params.set("end_date", filters.endDate.toISOString().split("T")[0]);
    
    if (filters.selectedRegions.length > 0) {
      params.set("regions", filters.selectedRegions.join(","));
    }
    if (filters.selectedTerritories.length > 0) {
      params.set("territories", filters.selectedTerritories.join(","));
    }
    if (filters.selectedCategories.length > 0) {
      params.set("categories", filters.selectedCategories.join(","));
    }

    const data = await fetchFromApi<DailySales[]>(`/api/sales-daily?${params.toString()}`);
    return data || [];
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
    
    if (filters.selectedCategories.length > 0) {
      params.set("categories", filters.selectedCategories.join(","));
    }

    const data = await fetchFromApi<SalesByCategory[]>(`/api/sales-by-region?${params.toString()}`);
    return data || [];
  } catch (e) {
    console.log("Failed to fetch sales by region:", e);
    return [];
  }
}

export async function fetchSalesByTerritory(filters: DashboardFilters): Promise<SalesByCategory[]> {
  try {
    const params = new URLSearchParams();
    params.set("start_date", filters.startDate.toISOString().split("T")[0]);
    params.set("end_date", filters.endDate.toISOString().split("T")[0]);
    
    if (filters.selectedRegions.length > 0) {
      params.set("regions", filters.selectedRegions.join(","));
    }
    if (filters.selectedCategories.length > 0) {
      params.set("categories", filters.selectedCategories.join(","));
    }

    const data = await fetchFromApi<SalesByCategory[]>(`/api/sales-by-territory?${params.toString()}`);
    return data || [];
  } catch (e) {
    console.log("Failed to fetch sales by territory:", e);
    return [];
  }
}

export async function fetchSalesByCategory(filters: DashboardFilters): Promise<SalesByCategory[]> {
  try {
    const params = new URLSearchParams();
    params.set("start_date", filters.startDate.toISOString().split("T")[0]);
    params.set("end_date", filters.endDate.toISOString().split("T")[0]);
    
    if (filters.selectedRegions.length > 0) {
      params.set("regions", filters.selectedRegions.join(","));
    }
    if (filters.selectedTerritories.length > 0) {
      params.set("territories", filters.selectedTerritories.join(","));
    }

    const data = await fetchFromApi<SalesByCategory[]>(`/api/sales-by-category?${params.toString()}`);
    return data || [];
  } catch (e) {
    console.log("Failed to fetch sales by category:", e);
    return [];
  }
}

export function formatCurrency(value: number): string {
  if (value >= 1_000_000_000) {
    return `${(value / 1_000_000_000).toFixed(1)} млрд ₽`;
  }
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

export function formatPercent(value: number): string {
  return `${value.toFixed(1)}%`;
}
