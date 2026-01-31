import type { Express } from "express";
import { createServer, type Server } from "node:http";
import { query, testConnection } from "./db";

interface Region {
  id: number;
  name: string;
}

interface Territory {
  id: number;
  region_id: number;
  name: string;
}

interface ProductCategory {
  id: number;
  name: string;
}

interface SalesFact {
  date: string;
  territory_id: number;
  category_id: number;
  amount_rub: number;
}

interface SalesPlan {
  period_month: string;
  territory_id: number;
  category_id: number;
  plan_amount_rub: number;
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Test database connection on startup
  await testConnection();

  // Get all regions
  app.get("/api/regions", async (req, res) => {
    try {
      const regions = await query<Region>(
        "SELECT id, name FROM regions ORDER BY name"
      );
      res.json(regions);
    } catch (error) {
      console.error("Error fetching regions:", error);
      res.status(500).json({ error: "Failed to fetch regions" });
    }
  });

  // Get territories (optionally filtered by region)
  app.get("/api/territories", async (req, res) => {
    try {
      const { region_id } = req.query;
      let territories: Territory[];
      
      if (region_id) {
        territories = await query<Territory>(
          "SELECT id, region_id, name FROM territories WHERE region_id = $1 ORDER BY name",
          [Number(region_id)]
        );
      } else {
        territories = await query<Territory>(
          "SELECT id, region_id, name FROM territories ORDER BY name"
        );
      }
      res.json(territories);
    } catch (error) {
      console.error("Error fetching territories:", error);
      res.status(500).json({ error: "Failed to fetch territories" });
    }
  });

  // Get all product categories
  app.get("/api/categories", async (req, res) => {
    try {
      const categories = await query<ProductCategory>(
        "SELECT id, name FROM product_categories ORDER BY name"
      );
      res.json(categories);
    } catch (error) {
      console.error("Error fetching categories:", error);
      res.status(500).json({ error: "Failed to fetch categories" });
    }
  });

  // Get sales facts with filters
  app.get("/api/sales-fact", async (req, res) => {
    try {
      const { start_date, end_date, territory_ids, category_ids } = req.query;
      
      let sql = "SELECT date, territory_id, category_id, amount_rub FROM sales_fact WHERE 1=1";
      const params: any[] = [];
      let paramIndex = 1;

      if (start_date) {
        sql += ` AND date >= $${paramIndex}`;
        params.push(start_date);
        paramIndex++;
      }

      if (end_date) {
        sql += ` AND date <= $${paramIndex}`;
        params.push(end_date);
        paramIndex++;
      }

      if (territory_ids) {
        const ids = (territory_ids as string).split(",").map(Number);
        sql += ` AND territory_id = ANY($${paramIndex})`;
        params.push(ids);
        paramIndex++;
      }

      if (category_ids) {
        const ids = (category_ids as string).split(",").map(Number);
        sql += ` AND category_id = ANY($${paramIndex})`;
        params.push(ids);
        paramIndex++;
      }

      sql += " ORDER BY date";

      const salesFact = await query<SalesFact>(sql, params);
      res.json(salesFact);
    } catch (error) {
      console.error("Error fetching sales fact:", error);
      res.status(500).json({ error: "Failed to fetch sales fact" });
    }
  });

  // Get sales plan with filters
  app.get("/api/sales-plan", async (req, res) => {
    try {
      const { start_month, end_month, territory_ids, category_ids } = req.query;
      
      let sql = "SELECT period_month, territory_id, category_id, plan_amount_rub FROM sales_plan WHERE 1=1";
      const params: any[] = [];
      let paramIndex = 1;

      if (start_month) {
        sql += ` AND period_month >= $${paramIndex}`;
        params.push(start_month);
        paramIndex++;
      }

      if (end_month) {
        sql += ` AND period_month <= $${paramIndex}`;
        params.push(end_month);
        paramIndex++;
      }

      if (territory_ids) {
        const ids = (territory_ids as string).split(",").map(Number);
        sql += ` AND territory_id = ANY($${paramIndex})`;
        params.push(ids);
        paramIndex++;
      }

      if (category_ids) {
        const ids = (category_ids as string).split(",").map(Number);
        sql += ` AND category_id = ANY($${paramIndex})`;
        params.push(ids);
        paramIndex++;
      }

      sql += " ORDER BY period_month";

      const salesPlan = await query<SalesPlan>(sql, params);
      res.json(salesPlan);
    } catch (error) {
      console.error("Error fetching sales plan:", error);
      res.status(500).json({ error: "Failed to fetch sales plan" });
    }
  });

  // Health check endpoint
  app.get("/api/health", async (req, res) => {
    const dbConnected = await testConnection();
    res.json({ 
      status: dbConnected ? "healthy" : "unhealthy",
      database: dbConnected ? "connected" : "disconnected"
    });
  });

  const httpServer = createServer(app);
  return httpServer;
}
