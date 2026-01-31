import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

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
  const { data, error } = await supabase
    .from("regions")
    .select("*")
    .order("name");
  if (error) throw error;
  return data || [];
}

export async function fetchTerritories(regionId?: number | null): Promise<Territory[]> {
  let query = supabase.from("territories").select("*").order("name");
  if (regionId) {
    query = query.eq("region_id", regionId);
  }
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function fetchCategories(): Promise<ProductCategory[]> {
  const { data, error } = await supabase
    .from("product_categories")
    .select("*")
    .order("name");
  if (error) throw error;
  return data || [];
}

export async function fetchSalesFact(filters: DashboardFilters): Promise<SalesFact[]> {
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
  if (error) throw error;
  return data || [];
}

export async function fetchSalesPlan(filters: DashboardFilters): Promise<SalesPlan[]> {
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
  if (error) throw error;
  return data || [];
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
