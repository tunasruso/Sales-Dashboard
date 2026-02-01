import type { Express } from "express";
import { createServer, type Server } from "node:http";
import { query, testConnection } from "./db";

export async function registerRoutes(app: Express): Promise<Server> {
  await testConnection();

  // Debug: Check table columns and data
  app.get("/api/debug/category-check", async (req, res) => {
    try {
      const { category, region } = req.query;
      const cat = category || 'Перчатки';
      const reg = region || 'Москва';
      
      // Check productsale columns
      const psColumns = await query<{ column_name: string; data_type: string }>(
        `SELECT column_name, data_type 
         FROM information_schema.columns 
         WHERE table_schema = 'raw' AND table_name = 'productsale'
         ORDER BY ordinal_position`
      );
      
      // Check opportunities columns
      const oppColumns = await query<{ column_name: string; data_type: string }>(
        `SELECT column_name, data_type 
         FROM information_schema.columns 
         WHERE table_schema = 'raw' AND table_name = 'opportunities'
         ORDER BY ordinal_position`
      );
      
      // Sample productsale record
      const samplePS = await query<any>(
        `SELECT * FROM raw.productsale LIMIT 1`
      );
      
      // Sample opportunity record  
      const sampleOpp = await query<any>(
        `SELECT * FROM raw.opportunities WHERE sales_stage = 'Closed Won' LIMIT 1`
      );
      
      // Check how many products are in sku_category_mapping for this category
      const skuMappingCount = await query<{ cnt: string }>(
        `SELECT COUNT(DISTINCT product_id) as cnt FROM mart.sku_category_mapping WHERE category_name = $1`,
        [cat]
      );
      
      // Check how many unique products sold in this region for this category
      const soldProductsCount = await query<{ cnt: string }>(
        `SELECT COUNT(DISTINCT p.id) as cnt
         FROM raw.productsale ps
         LEFT JOIN raw.product p ON ps.product_id = p.id
         LEFT JOIN mart.sku_category_mapping scm ON p.id = scm.product_id
         LEFT JOIN raw.opportunities o ON ps.opportunity_id = o.id
         LEFT JOIN raw.users u ON o.assigned_user_id = u.id
         LEFT JOIN raw.teams t ON u.team_id = t.id
         INNER JOIN mart.territory_teams_mapping ttm ON t.name = ttm.team_name
         WHERE ps.deleted = false 
           AND ps.date_entered >= '2026-01-01' 
           AND ps.date_entered <= '2026-01-31'
           AND ttm.region = $1
           AND scm.category_name = $2`,
        [reg, cat]
      );
      
      // Check total ALL categories for this region (to compare) - check sales_stage values
      const salesStageCheck = await query<{ sales_stage: string; cnt: string; total: string }>(
        `SELECT o.sales_stage, COUNT(*) as cnt, SUM(ps.amount) as total
         FROM raw.productsale ps
         LEFT JOIN raw.product p ON ps.product_id = p.id
         LEFT JOIN mart.sku_category_mapping scm ON p.id = scm.product_id
         INNER JOIN raw.opportunities o ON ps.opportunity_id = o.id
         LEFT JOIN raw.users u ON o.assigned_user_id = u.id
         LEFT JOIN raw.teams t ON u.team_id = t.id
         INNER JOIN mart.territory_teams_mapping ttm ON t.name = ttm.team_name
         WHERE ps.deleted = false 
           AND ps.date_entered >= '2026-01-01' 
           AND ps.date_entered <= '2026-01-31'
           AND ttm.region = $1
         GROUP BY o.sales_stage
         ORDER BY o.sales_stage`,
        [reg]
      );
      
      // Get distinct sales_stage values
      const allSalesStages = await query<{ sales_stage: string }>(
        `SELECT DISTINCT o.sales_stage FROM raw.opportunities o LIMIT 20`
      );
      
      // Get distinct opportunity_type values
      const allOppTypes = await query<{ opportunity_type: string }>(
        `SELECT DISTINCT o.opportunity_type FROM raw.opportunities o WHERE o.opportunity_type IS NOT NULL`
      );
      
      // Check by opportunity_type for Closed Won
      const salesByOppType = await query<{ opportunity_type: string; cnt: string; total: string }>(
        `SELECT o.opportunity_type, COUNT(*) as cnt, SUM(ps.amount) as total
         FROM raw.productsale ps
         INNER JOIN raw.opportunities o ON ps.opportunity_id = o.id
         LEFT JOIN raw.users u ON o.assigned_user_id = u.id
         LEFT JOIN raw.teams t ON u.team_id = t.id
         INNER JOIN mart.territory_teams_mapping ttm ON t.name = ttm.team_name
         WHERE ps.deleted = false 
           AND ps.date_entered >= '2026-01-01' 
           AND ps.date_entered <= '2026-01-31'
           AND ttm.region = $1
           AND o.sales_stage = 'Closed Won'
         GROUP BY o.opportunity_type
         ORDER BY total DESC`,
        [reg]
      );
      
      const allCategoriesTotal = await query<{ category_name: string; total: string }>(
        `SELECT scm.category_name, SUM(ps.amount) as total
         FROM raw.productsale ps
         LEFT JOIN raw.product p ON ps.product_id = p.id
         LEFT JOIN mart.sku_category_mapping scm ON p.id = scm.product_id
         INNER JOIN raw.opportunities o ON ps.opportunity_id = o.id
         LEFT JOIN raw.users u ON o.assigned_user_id = u.id
         LEFT JOIN raw.teams t ON u.team_id = t.id
         INNER JOIN mart.territory_teams_mapping ttm ON t.name = ttm.team_name
         WHERE ps.deleted = false 
           AND ps.date_entered >= '2026-01-01' 
           AND ps.date_entered <= '2026-01-31'
           AND ttm.region = $1
         GROUP BY scm.category_name
         ORDER BY total DESC`,
        [reg]
      );
      
      // Check plans for this region
      const plansByCategory = await query<{ product_group: string; plan: string }>(
        `SELECT ep.product_group, SUM(ep.plan_value) as plan
         FROM mart.excel_plans_territories ep
         INNER JOIN (SELECT DISTINCT territory, region FROM mart.territory_teams_mapping) ttm 
           ON ep.territory = ttm.territory AND UPPER(ep.region) = UPPER(ttm.region)
         WHERE ep.year = 2026 AND ep.month = 1 AND ep.metric_type = 'revenue'
           AND UPPER(ep.region) = UPPER($1)
         GROUP BY ep.product_group
         ORDER BY plan DESC`,
        [reg]
      );
      
      res.json({
        psColumns: psColumns.map(c => c.column_name),
        oppColumns: oppColumns.map(c => c.column_name),
        samplePS: samplePS[0],
        sampleOpp: sampleOpp[0],
        allOppTypes: allOppTypes.map(o => o.opportunity_type),
        salesByOppType,
        skuMappingProductCount: Number(skuMappingCount[0]?.cnt || 0),
        soldProductsInRegion: Number(soldProductsCount[0]?.cnt || 0),
        allSalesStages: allSalesStages.map(s => s.sales_stage),
        salesByStage: salesStageCheck,
        factByCategory: allCategoriesTotal,
        planByCategory: plansByCategory
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Get unique regions from territory mapping
  app.get("/api/regions", async (req, res) => {
    try {
      const result = await query<{ region: string }>(
        "SELECT DISTINCT region FROM mart.territory_teams_mapping WHERE region IS NOT NULL ORDER BY region"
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

  // Get territories (optionally filtered by region)
  app.get("/api/territories", async (req, res) => {
    try {
      const { region } = req.query;
      let sql = "SELECT DISTINCT territory, region FROM mart.territory_teams_mapping WHERE territory IS NOT NULL";
      const params: any[] = [];
      
      if (region) {
        sql += " AND region = $1";
        params.push(region);
      }
      sql += " ORDER BY territory";

      const result = await query<{ territory: string; region: string }>(sql, params);
      const territories = result.map((r, index) => ({
        id: index + 1,
        name: r.territory,
        region: r.region
      }));
      res.json(territories);
    } catch (error) {
      console.error("Error fetching territories:", error);
      res.json([]);
    }
  });

  // Get product categories from SKU mapping
  app.get("/api/categories", async (req, res) => {
    try {
      const result = await query<{ category_name: string }>(
        "SELECT DISTINCT category_name FROM mart.sku_category_mapping WHERE category_name IS NOT NULL ORDER BY category_name"
      );
      const categories = result.map((p, index) => ({
        id: index + 1,
        name: p.category_name
      }));
      res.json(categories);
    } catch (error) {
      console.error("Error fetching categories:", error);
      res.json([]);
    }
  });

  // Get product groups from plans (for filter alignment)
  app.get("/api/product-groups", async (req, res) => {
    try {
      const result = await query<{ product_group: string }>(
        "SELECT DISTINCT product_group FROM mart.excel_plans_territories WHERE product_group IS NOT NULL ORDER BY product_group"
      );
      res.json(result.map((p, index) => ({
        id: index + 1,
        name: p.product_group
      })));
    } catch (error) {
      console.error("Error fetching product groups:", error);
      res.json([]);
    }
  });

  // Main dashboard data - sales facts with all joins (only completed deals: sales_stage 4-6)
  app.get("/api/sales-fact", async (req, res) => {
    try {
      const { start_date, end_date, regions, territories, categories } = req.query;
      
      let sql = `
        SELECT 
          ps.date_entered::date AS sale_date,
          ps.amount,
          scm.category_name,
          t.name AS team_name,
          ttm.territory,
          ttm.region
        FROM raw.productsale ps
        LEFT JOIN raw.product p ON ps.product_id = p.id
        LEFT JOIN mart.sku_category_mapping scm ON p.id = scm.product_id
        INNER JOIN raw.opportunities o ON ps.opportunity_id = o.id
        LEFT JOIN raw.users u ON o.assigned_user_id = u.id
        LEFT JOIN raw.teams t ON u.team_id = t.id
        INNER JOIN mart.territory_teams_mapping ttm ON t.name = ttm.team_name
        WHERE ps.deleted = false
          AND o.sales_stage = 'Closed Won'
      `;
      const params: any[] = [];
      let paramIndex = 1;

      if (start_date) {
        sql += ` AND ps.date_entered >= $${paramIndex}`;
        params.push(start_date);
        paramIndex++;
      }

      if (end_date) {
        sql += ` AND ps.date_entered <= $${paramIndex}`;
        params.push(end_date);
        paramIndex++;
      }

      if (regions) {
        const regionList = (regions as string).split(",");
        sql += ` AND ttm.region = ANY($${paramIndex})`;
        params.push(regionList);
        paramIndex++;
      }

      if (territories) {
        const territoryList = (territories as string).split(",");
        sql += ` AND ttm.territory = ANY($${paramIndex})`;
        params.push(territoryList);
        paramIndex++;
      }

      if (categories) {
        const categoryList = (categories as string).split(",");
        sql += ` AND scm.category_name = ANY($${paramIndex})`;
        params.push(categoryList);
        paramIndex++;
      }

      sql += " ORDER BY ps.date_entered";

      const salesData = await query<any>(sql, params);
      res.json(salesData);
    } catch (error) {
      console.error("Error fetching sales fact:", error);
      res.json([]);
    }
  });

  // Aggregated summary for dashboard metrics
  // Only count sales with sales_stage 4-6 in opportunities (completed deals)
  app.get("/api/sales-summary", async (req, res) => {
    try {
      const { start_date, end_date, regions, territories, categories } = req.query;
      
      let sql = `
        SELECT 
          COALESCE(SUM(ps.amount), 0) as total_fact
        FROM raw.productsale ps
        LEFT JOIN raw.product p ON ps.product_id = p.id
        LEFT JOIN mart.sku_category_mapping scm ON p.id = scm.product_id
        INNER JOIN raw.opportunities o ON ps.opportunity_id = o.id
        LEFT JOIN raw.users u ON o.assigned_user_id = u.id
        LEFT JOIN raw.teams t ON u.team_id = t.id
        INNER JOIN mart.territory_teams_mapping ttm ON t.name = ttm.team_name
        WHERE ps.deleted = false
          AND o.sales_stage = 'Closed Won'
      `;
      const params: any[] = [];
      let paramIndex = 1;

      if (start_date) {
        sql += ` AND ps.date_entered >= $${paramIndex}`;
        params.push(start_date);
        paramIndex++;
      }

      if (end_date) {
        sql += ` AND ps.date_entered <= $${paramIndex}`;
        params.push(end_date);
        paramIndex++;
      }

      if (regions) {
        const regionList = (regions as string).split(",");
        sql += ` AND ttm.region = ANY($${paramIndex})`;
        params.push(regionList);
        paramIndex++;
      }

      if (territories) {
        const territoryList = (territories as string).split(",");
        sql += ` AND ttm.territory = ANY($${paramIndex})`;
        params.push(territoryList);
        paramIndex++;
      }

      if (categories) {
        const categoryList = (categories as string).split(",");
        sql += ` AND scm.category_name = ANY($${paramIndex})`;
        params.push(categoryList);
        paramIndex++;
      }

      const result = await query<{ total_fact: string }>(sql, params);
      
      res.json({
        total_fact: Number(result[0]?.total_fact || 0)
      });
    } catch (error) {
      console.error("Error fetching sales summary:", error);
      res.json({ total_fact: 0 });
    }
  });

  // Get sales plans from Excel import
  app.get("/api/sales-plan", async (req, res) => {
    try {
      const { year, month, regions, territories, product_groups } = req.query;
      
      let sql = `
        SELECT 
          year,
          month,
          region,
          territory,
          product_group,
          metric_type,
          COALESCE(SUM(plan_value), 0) as plan_value
        FROM mart.excel_plans_territories
        WHERE 1=1
      `;
      const params: any[] = [];
      let paramIndex = 1;

      if (year) {
        sql += ` AND year = $${paramIndex}`;
        params.push(Number(year));
        paramIndex++;
      }

      if (month) {
        sql += ` AND month = $${paramIndex}`;
        params.push(Number(month));
        paramIndex++;
      }

      if (regions) {
        const regionList = (regions as string).split(",");
        sql += ` AND region = ANY($${paramIndex})`;
        params.push(regionList);
        paramIndex++;
      }

      if (territories) {
        const territoryList = (territories as string).split(",");
        sql += ` AND territory = ANY($${paramIndex})`;
        params.push(territoryList);
        paramIndex++;
      }

      if (product_groups) {
        const productList = (product_groups as string).split(",");
        sql += ` AND product_group = ANY($${paramIndex})`;
        params.push(productList);
        paramIndex++;
      }

      sql += " GROUP BY year, month, region, territory, product_group, metric_type ORDER BY year, month";

      const result = await query<any>(sql, params);
      res.json(result);
    } catch (error) {
      console.error("Error fetching sales plan:", error);
      res.json([]);
    }
  });

  // Total plan for period (only ЛидерТекс territories from territory_teams_mapping)
  app.get("/api/plan-summary", async (req, res) => {
    try {
      const { year, month, regions, territories, categories, metric_type } = req.query;
      
      // Join with territory_teams_mapping to only include ЛидерТекс territories (case-insensitive region match)
      let sql = `
        SELECT COALESCE(SUM(ep.plan_value), 0) as total_plan
        FROM mart.excel_plans_territories ep
        INNER JOIN (SELECT DISTINCT territory, region FROM mart.territory_teams_mapping) ttm 
          ON ep.territory = ttm.territory AND UPPER(ep.region) = UPPER(ttm.region)
        WHERE 1=1
      `;
      const params: any[] = [];
      let paramIndex = 1;

      if (year) {
        sql += ` AND ep.year = $${paramIndex}`;
        params.push(Number(year));
        paramIndex++;
      }

      if (month) {
        sql += ` AND ep.month = $${paramIndex}`;
        params.push(Number(month));
        paramIndex++;
      }

      if (metric_type) {
        sql += ` AND ep.metric_type = $${paramIndex}`;
        params.push(metric_type);
        paramIndex++;
      }

      if (regions) {
        const regionList = (regions as string).split(",").map(r => r.toUpperCase());
        sql += ` AND UPPER(ep.region) = ANY($${paramIndex})`;
        params.push(regionList);
        paramIndex++;
      }

      if (territories) {
        const territoryList = (territories as string).split(",");
        sql += ` AND ep.territory = ANY($${paramIndex})`;
        params.push(territoryList);
        paramIndex++;
      }

      // Categories from sku_category_mapping map to product_group (uppercase)
      if (categories) {
        const categoryList = (categories as string).split(",").map(c => c.toUpperCase());
        sql += ` AND UPPER(ep.product_group) = ANY($${paramIndex})`;
        params.push(categoryList);
        paramIndex++;
      }

      const result = await query<{ total_plan: string }>(sql, params);
      res.json({ total_plan: Number(result[0]?.total_plan || 0) });
    } catch (error) {
      console.error("Error fetching plan summary:", error);
      res.json({ total_plan: 0 });
    }
  });

  // Daily sales for line chart (only completed deals: sales_stage 4-6)
  app.get("/api/sales-daily", async (req, res) => {
    try {
      const { start_date, end_date, regions, territories, categories } = req.query;
      
      let sql = `
        SELECT 
          ps.date_entered::date AS date,
          SUM(ps.amount) as daily_amount
        FROM raw.productsale ps
        LEFT JOIN raw.product p ON ps.product_id = p.id
        LEFT JOIN mart.sku_category_mapping scm ON p.id = scm.product_id
        INNER JOIN raw.opportunities o ON ps.opportunity_id = o.id
        LEFT JOIN raw.users u ON o.assigned_user_id = u.id
        LEFT JOIN raw.teams t ON u.team_id = t.id
        INNER JOIN mart.territory_teams_mapping ttm ON t.name = ttm.team_name
        WHERE ps.deleted = false
          AND o.sales_stage = 'Closed Won'
      `;
      const params: any[] = [];
      let paramIndex = 1;

      if (start_date) {
        sql += ` AND ps.date_entered >= $${paramIndex}`;
        params.push(start_date);
        paramIndex++;
      }

      if (end_date) {
        sql += ` AND ps.date_entered <= $${paramIndex}`;
        params.push(end_date);
        paramIndex++;
      }

      if (regions) {
        const regionList = (regions as string).split(",");
        sql += ` AND ttm.region = ANY($${paramIndex})`;
        params.push(regionList);
        paramIndex++;
      }

      if (territories) {
        const territoryList = (territories as string).split(",");
        sql += ` AND ttm.territory = ANY($${paramIndex})`;
        params.push(territoryList);
        paramIndex++;
      }

      if (categories) {
        const categoryList = (categories as string).split(",");
        sql += ` AND scm.category_name = ANY($${paramIndex})`;
        params.push(categoryList);
        paramIndex++;
      }

      sql += " GROUP BY ps.date_entered::date ORDER BY date";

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

  // Sales by region for pie chart (only completed deals: sales_stage 4-6)
  app.get("/api/sales-by-region", async (req, res) => {
    try {
      const { start_date, end_date, categories } = req.query;
      
      let sql = `
        SELECT 
          ttm.region AS name,
          SUM(ps.amount) as total_amount
        FROM raw.productsale ps
        LEFT JOIN raw.product p ON ps.product_id = p.id
        LEFT JOIN mart.sku_category_mapping scm ON p.id = scm.product_id
        INNER JOIN raw.opportunities o ON ps.opportunity_id = o.id
        LEFT JOIN raw.users u ON o.assigned_user_id = u.id
        LEFT JOIN raw.teams t ON u.team_id = t.id
        INNER JOIN mart.territory_teams_mapping ttm ON t.name = ttm.team_name
        WHERE ps.deleted = false AND ttm.region IS NOT NULL
          AND o.sales_stage IN ('4', '5', '6')
      `;
      const params: any[] = [];
      let paramIndex = 1;

      if (start_date) {
        sql += ` AND ps.date_entered >= $${paramIndex}`;
        params.push(start_date);
        paramIndex++;
      }

      if (end_date) {
        sql += ` AND ps.date_entered <= $${paramIndex}`;
        params.push(end_date);
        paramIndex++;
      }

      if (categories) {
        const categoryList = (categories as string).split(",");
        sql += ` AND scm.category_name = ANY($${paramIndex})`;
        params.push(categoryList);
        paramIndex++;
      }

      sql += " GROUP BY ttm.region ORDER BY total_amount DESC";

      const result = await query<{ name: string; total_amount: string }>(sql, params);
      
      res.json(result.map(r => ({
        name: r.name,
        amount: Number(r.total_amount)
      })));
    } catch (error) {
      console.error("Error fetching sales by region:", error);
      res.json([]);
    }
  });

  // Sales by territory for bar chart (only completed deals: sales_stage 4-6)
  app.get("/api/sales-by-territory", async (req, res) => {
    try {
      const { start_date, end_date, regions, categories } = req.query;
      
      let sql = `
        SELECT 
          ttm.territory AS name,
          SUM(ps.amount) as total_amount
        FROM raw.productsale ps
        LEFT JOIN raw.product p ON ps.product_id = p.id
        LEFT JOIN mart.sku_category_mapping scm ON p.id = scm.product_id
        INNER JOIN raw.opportunities o ON ps.opportunity_id = o.id
        LEFT JOIN raw.users u ON o.assigned_user_id = u.id
        LEFT JOIN raw.teams t ON u.team_id = t.id
        INNER JOIN mart.territory_teams_mapping ttm ON t.name = ttm.team_name
        WHERE ps.deleted = false AND ttm.territory IS NOT NULL
          AND o.sales_stage IN ('4', '5', '6')
      `;
      const params: any[] = [];
      let paramIndex = 1;

      if (start_date) {
        sql += ` AND ps.date_entered >= $${paramIndex}`;
        params.push(start_date);
        paramIndex++;
      }

      if (end_date) {
        sql += ` AND ps.date_entered <= $${paramIndex}`;
        params.push(end_date);
        paramIndex++;
      }

      if (regions) {
        const regionList = (regions as string).split(",");
        sql += ` AND ttm.region = ANY($${paramIndex})`;
        params.push(regionList);
        paramIndex++;
      }

      if (categories) {
        const categoryList = (categories as string).split(",");
        sql += ` AND scm.category_name = ANY($${paramIndex})`;
        params.push(categoryList);
        paramIndex++;
      }

      sql += " GROUP BY ttm.territory ORDER BY total_amount DESC LIMIT 10";

      const result = await query<{ name: string; total_amount: string }>(sql, params);
      
      res.json(result.map(r => ({
        name: r.name,
        amount: Number(r.total_amount)
      })));
    } catch (error) {
      console.error("Error fetching sales by territory:", error);
      res.json([]);
    }
  });

  // Sales by category
  app.get("/api/sales-by-category", async (req, res) => {
    try {
      const { start_date, end_date, regions, territories } = req.query;
      
      let sql = `
        SELECT 
          scm.category_name AS name,
          SUM(ps.amount) as total_amount
        FROM raw.productsale ps
        LEFT JOIN raw.product p ON ps.product_id = p.id
        LEFT JOIN mart.sku_category_mapping scm ON p.id = scm.product_id
        LEFT JOIN raw.opportunities o ON ps.opportunity_id = o.id
        LEFT JOIN raw.users u ON o.assigned_user_id = u.id
        LEFT JOIN raw.teams t ON u.team_id = t.id
        INNER JOIN mart.territory_teams_mapping ttm ON t.name = ttm.team_name
        WHERE ps.deleted = false AND scm.category_name IS NOT NULL
      `;
      const params: any[] = [];
      let paramIndex = 1;

      if (start_date) {
        sql += ` AND ps.date_entered >= $${paramIndex}`;
        params.push(start_date);
        paramIndex++;
      }

      if (end_date) {
        sql += ` AND ps.date_entered <= $${paramIndex}`;
        params.push(end_date);
        paramIndex++;
      }

      if (regions) {
        const regionList = (regions as string).split(",");
        sql += ` AND ttm.region = ANY($${paramIndex})`;
        params.push(regionList);
        paramIndex++;
      }

      if (territories) {
        const territoryList = (territories as string).split(",");
        sql += ` AND ttm.territory = ANY($${paramIndex})`;
        params.push(territoryList);
        paramIndex++;
      }

      sql += " GROUP BY scm.category_name ORDER BY total_amount DESC";

      const result = await query<{ name: string; total_amount: string }>(sql, params);
      
      res.json(result.map(r => ({
        name: r.name,
        amount: Number(r.total_amount)
      })));
    } catch (error) {
      console.error("Error fetching sales by category:", error);
      res.json([]);
    }
  });

  // Health check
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
