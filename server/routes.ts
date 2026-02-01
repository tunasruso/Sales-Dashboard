import type { Express } from "express";
import { createServer, type Server } from "node:http";
import { query, testConnection } from "./db";

interface SalesRow {
  id: number;
  date: string;
  product: string;
  amount: number;
  region: string;
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Test database connection on startup
  await testConnection();

  // Get unique regions from sales table
  app.get("/api/regions", async (req, res) => {
    try {
      const result = await query<{ region: string }>(
        "SELECT DISTINCT region FROM sales WHERE region IS NOT NULL ORDER BY region"
      );
      const regions = result.map((r, index) => ({
        id: index + 1,
        name: r.region
      }));
      res.json(regions);
    } catch (error) {
      console.error("Error fetching regions:", error);
      res.json([]);
    }
  });

  // Get territories (using regions as territories for this schema)
  app.get("/api/territories", async (req, res) => {
    try {
      const { region_id } = req.query;
      const result = await query<{ region: string }>(
        "SELECT DISTINCT region FROM sales WHERE region IS NOT NULL ORDER BY region"
      );
      const territories = result.map((r, index) => ({
        id: index + 1,
        region_id: index + 1,
        name: r.region
      }));
      
      if (region_id) {
        const filtered = territories.filter(t => t.id === Number(region_id));
        res.json(filtered);
      } else {
        res.json(territories);
      }
    } catch (error) {
      console.error("Error fetching territories:", error);
      res.json([]);
    }
  });

  // Get unique product categories
  app.get("/api/categories", async (req, res) => {
    try {
      const result = await query<{ product: string }>(
        "SELECT DISTINCT product FROM sales WHERE product IS NOT NULL ORDER BY product"
      );
      const categories = result.map((p, index) => ({
        id: index + 1,
        name: p.product
      }));
      res.json(categories);
    } catch (error) {
      console.error("Error fetching categories:", error);
      res.json([]);
    }
  });

  // Get sales facts with filters
  app.get("/api/sales-fact", async (req, res) => {
    try {
      const { start_date, end_date, regions, categories } = req.query;
      
      let sql = "SELECT date, product, amount, region FROM sales WHERE 1=1";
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

      if (regions) {
        const regionList = (regions as string).split(",");
        sql += ` AND region = ANY($${paramIndex})`;
        params.push(regionList);
        paramIndex++;
      }

      if (categories) {
        const categoryList = (categories as string).split(",");
        sql += ` AND product = ANY($${paramIndex})`;
        params.push(categoryList);
        paramIndex++;
      }

      sql += " ORDER BY date";

      const salesData = await query<{ date: string; product: string; amount: number; region: string }>(sql, params);
      
      // Transform to expected format
      const result = salesData.map(row => ({
        date: row.date,
        territory_id: 1,
        category_id: 1,
        amount_rub: Number(row.amount),
        region: row.region,
        product: row.product
      }));
      
      res.json(result);
    } catch (error) {
      console.error("Error fetching sales fact:", error);
      res.json([]);
    }
  });

  // Get aggregated sales data for dashboard
  app.get("/api/sales-summary", async (req, res) => {
    try {
      const { start_date, end_date, regions, categories } = req.query;
      
      let sql = `
        SELECT 
          COALESCE(SUM(amount), 0) as total_fact,
          COUNT(*) as record_count,
          MIN(date) as min_date,
          MAX(date) as max_date
        FROM sales 
        WHERE 1=1
      `;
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

      if (regions) {
        const regionList = (regions as string).split(",");
        sql += ` AND region = ANY($${paramIndex})`;
        params.push(regionList);
        paramIndex++;
      }

      if (categories) {
        const categoryList = (categories as string).split(",");
        sql += ` AND product = ANY($${paramIndex})`;
        params.push(categoryList);
        paramIndex++;
      }

      const result = await query<{ total_fact: string; record_count: string }>(sql, params);
      
      res.json({
        total_fact: Number(result[0]?.total_fact || 0),
        record_count: Number(result[0]?.record_count || 0)
      });
    } catch (error) {
      console.error("Error fetching sales summary:", error);
      res.json({ total_fact: 0, record_count: 0 });
    }
  });

  // Get daily sales for chart
  app.get("/api/sales-daily", async (req, res) => {
    try {
      const { start_date, end_date, regions, categories } = req.query;
      
      let sql = `
        SELECT 
          date,
          SUM(amount) as daily_amount
        FROM sales 
        WHERE 1=1
      `;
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

      if (regions) {
        const regionList = (regions as string).split(",");
        sql += ` AND region = ANY($${paramIndex})`;
        params.push(regionList);
        paramIndex++;
      }

      if (categories) {
        const categoryList = (categories as string).split(",");
        sql += ` AND product = ANY($${paramIndex})`;
        params.push(categoryList);
        paramIndex++;
      }

      sql += " GROUP BY date ORDER BY date";

      const result = await query<{ date: string; daily_amount: string }>(sql, params);
      
      res.json(result.map(r => ({
        date: r.date,
        amount: Number(r.daily_amount)
      })));
    } catch (error) {
      console.error("Error fetching daily sales:", error);
      res.json([]);
    }
  });

  // Get sales by region for pie chart
  app.get("/api/sales-by-region", async (req, res) => {
    try {
      const { start_date, end_date, categories } = req.query;
      
      let sql = `
        SELECT 
          region,
          SUM(amount) as total_amount
        FROM sales 
        WHERE region IS NOT NULL
      `;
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

      if (categories) {
        const categoryList = (categories as string).split(",");
        sql += ` AND product = ANY($${paramIndex})`;
        params.push(categoryList);
        paramIndex++;
      }

      sql += " GROUP BY region ORDER BY total_amount DESC";

      const result = await query<{ region: string; total_amount: string }>(sql, params);
      
      res.json(result.map(r => ({
        name: r.region,
        amount: Number(r.total_amount)
      })));
    } catch (error) {
      console.error("Error fetching sales by region:", error);
      res.json([]);
    }
  });

  // Get sales by product for bar chart
  app.get("/api/sales-by-product", async (req, res) => {
    try {
      const { start_date, end_date, regions } = req.query;
      
      let sql = `
        SELECT 
          product,
          SUM(amount) as total_amount
        FROM sales 
        WHERE product IS NOT NULL
      `;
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

      if (regions) {
        const regionList = (regions as string).split(",");
        sql += ` AND region = ANY($${paramIndex})`;
        params.push(regionList);
        paramIndex++;
      }

      sql += " GROUP BY product ORDER BY total_amount DESC";

      const result = await query<{ product: string; total_amount: string }>(sql, params);
      
      res.json(result.map(r => ({
        name: r.product,
        amount: Number(r.total_amount)
      })));
    } catch (error) {
      console.error("Error fetching sales by product:", error);
      res.json([]);
    }
  });

  // Sales plan endpoint (returns empty since no plan table exists)
  app.get("/api/sales-plan", async (req, res) => {
    res.json([]);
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
