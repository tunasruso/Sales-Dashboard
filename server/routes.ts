import type { Express } from "express";
import { createServer, type Server } from "node:http";
import { query, testConnection } from "./db";

// Category mappings for aggregate categories
// For FACT queries (from sku_category_mapping) - use original case from database
const NASH_TOVAR_CATEGORIES_FACT = ['Перчатки', 'Облив', 'Вафля'];
const PEREKUP_CATEGORIES_FACT = ['Ветошь', 'Мешки', 'Рукавицы', 'Китайские перчатки', 'Стретч', 'Микрофибра', 'Чистая звезда', 'ХПП'];
// For PLAN queries (from excel_plans_territories) - use UPPERCASE
const NASH_TOVAR_CATEGORIES_PLAN = ['ПЕРЧАТКИ', 'ОБЛИВ', 'ВАФЛЯ'];
const PEREKUP_CATEGORIES_PLAN = ['ВЕТОШЬ', 'МЕШКИ', 'РУКАВИЦЫ', 'КИТАЙСКИЕ ПЕРЧАТКИ', 'СТРЕЙЧ', 'МИКРОФИБРА', 'ЧИСТИК', 'ВАФЛЯ УЗБ.', 'ХПП', 'ПРОЧЕЕ'];

// Helper function to expand aggregate categories to their component categories (for FACT queries)
function expandCategories(categoryList: string[]): string[] {
  const expanded: string[] = [];
  for (const cat of categoryList) {
    const upperCat = cat.toUpperCase();
    if (upperCat === 'НАШ ТОВАР') {
      expanded.push(...NASH_TOVAR_CATEGORIES_FACT);
    } else if (upperCat === 'ПЕРЕКУП' || upperCat === 'ПЕРЕКУПНОЙ ТОВАР') {
      expanded.push(...PEREKUP_CATEGORIES_FACT);
    } else {
      expanded.push(cat); // Keep original case for fact queries
    }
  }
  return [...new Set(expanded)]; // Remove duplicates
}

// Helper function to expand aggregate categories for PLAN queries (uppercase)
function expandCategoriesForPlan(categoryList: string[]): string[] {
  const expanded: string[] = [];
  for (const cat of categoryList) {
    const upperCat = cat.toUpperCase();
    if (upperCat === 'НАШ ТОВАР') {
      expanded.push(...NASH_TOVAR_CATEGORIES_PLAN);
    } else if (upperCat === 'ПЕРЕКУП' || upperCat === 'ПЕРЕКУПНОЙ ТОВАР') {
      expanded.push(...PEREKUP_CATEGORIES_PLAN);
    } else {
      expanded.push(upperCat);
    }
  }
  return [...new Set(expanded)]; // Remove duplicates
}

export async function registerRoutes(app: Express): Promise<Server> {
  await testConnection();

  // ============= AUTHENTICATION =============
  
  // Login endpoint - validates username/password against raw.auth_users
  app.post("/api/auth/login", async (req, res) => {
    try {
      const { username, password } = req.body;
      
      if (!username || !password) {
        return res.status(400).json({ error: "Требуется имя пользователя и пароль" });
      }
      
      // Check credentials against raw.auth_users
      const result = await query<{ username: string; password: string }>(
        `SELECT username, password FROM raw.auth_users WHERE username = $1 AND password = $2`,
        [username, password]
      );
      
      if (result.length === 0) {
        return res.status(401).json({ error: "Неверное имя пользователя или пароль" });
      }
      
      // Store in session
      (req.session as any).user = { username: result[0].username };
      
      res.json({ success: true, user: { username: result[0].username } });
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ error: "Ошибка сервера" });
    }
  });
  
  // Check current session
  app.get("/api/auth/me", (req, res) => {
    const user = (req.session as any)?.user;
    if (user) {
      res.json({ authenticated: true, user });
    } else {
      res.json({ authenticated: false });
    }
  });
  
  // Logout endpoint
  app.post("/api/auth/logout", (req, res) => {
    req.session.destroy((err) => {
      if (err) {
        return res.status(500).json({ error: "Ошибка при выходе" });
      }
      res.json({ success: true });
    });
  });
  
  // ============= DEBUG ENDPOINTS =============

  // Debug: Check auth_users table structure
  app.get("/api/debug/auth-users-schema", async (req, res) => {
    try {
      const cols = await query<{ column_name: string; data_type: string }>(
        `SELECT column_name, data_type FROM information_schema.columns 
         WHERE table_schema = 'raw' AND table_name = 'auth_users'
         ORDER BY ordinal_position`
      );
      const sample = await query<any>(`SELECT * FROM raw.auth_users LIMIT 3`);
      res.json({ columns: cols, sample });
    } catch (error) {
      console.error("Error checking auth_users:", error);
      res.json({ error: String(error) });
    }
  });

  // Debug: Check opportunities_audit table and test correct query
  app.get("/api/debug/category-check", async (req, res) => {
    try {
      const { region, start_date, end_date } = req.query;
      const reg = region || 'Москва';
      const startDt = start_date || '2026-01-01';
      const endDt = end_date || '2026-01-31';
      
      // Check if opportunities_audit table exists
      const auditTableExists = await query<{ cnt: string }>(
        `SELECT COUNT(*) as cnt FROM information_schema.tables 
         WHERE table_schema = 'raw' AND table_name = 'opportunities_audit'`
      );
      
      // Check opportunities_audit columns if exists
      let auditColumns: string[] = [];
      let sampleAudit: any = null;
      if (Number(auditTableExists[0]?.cnt) > 0) {
        const cols = await query<{ column_name: string }>(
          `SELECT column_name FROM information_schema.columns 
           WHERE table_schema = 'raw' AND table_name = 'opportunities_audit'
           ORDER BY ordinal_position`
        );
        auditColumns = cols.map(c => c.column_name);
        
        const sample = await query<any>(
          `SELECT * FROM raw.opportunities_audit 
           WHERE after_value_string = 'Shipment expectation' 
           LIMIT 1`
        );
        sampleAudit = sample[0];
      }
      
      // Test the CORRECT query using opportunities_audit
      // This matches the PHP query logic
      const correctFactQuery = await query<{ category_name: string; total_amount: string; cnt: string }>(
        `SELECT scm.category_name, SUM(ps.amount) as total_amount, COUNT(*) as cnt
         FROM raw.opportunities o
         INNER JOIN raw.productsale ps ON ps.opportunity_id = o.id
         INNER JOIN raw.product p ON ps.product_id = p.id
         LEFT JOIN mart.sku_category_mapping scm ON p.id = scm.product_id
         LEFT JOIN raw.users u ON o.assigned_user_id = u.id
         LEFT JOIN raw.teams t ON u.team_id = t.id
         INNER JOIN mart.territory_teams_mapping ttm ON t.name = ttm.team_name
         WHERE ps.deleted = false
           AND o.deleted = false
           AND ttm.region = $1
           AND o.sales_stage IN ('Shipment expectation', 'Order send', 'Closed Won')
           AND o.id IN (
             SELECT parent_id 
             FROM raw.opportunities_audit 
             WHERE after_value_string = 'Shipment expectation'
               AND date_created >= $2
               AND date_created <= $3
           )
         GROUP BY scm.category_name
         ORDER BY total_amount DESC`,
        [reg, startDt, endDt]
      );
      
      // Check plans for comparison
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
        auditTableExists: Number(auditTableExists[0]?.cnt) > 0,
        auditColumns,
        sampleAudit,
        correctFactByCategory: correctFactQuery,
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
      
      // Add aggregate categories at the beginning for convenience
      const aggregateCategories = [
        { id: -1, name: 'НАШ ТОВАР', isAggregate: true },
        { id: -2, name: 'ПЕРЕКУП', isAggregate: true }
      ];
      
      const regularCategories = result.map((p, index) => ({
        id: index + 1,
        name: p.category_name,
        isAggregate: false
      }));
      
      res.json([...aggregateCategories, ...regularCategories]);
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
        const expandedCategories = expandCategories(categoryList);
        sql += ` AND scm.category_name = ANY($${paramIndex})`;
        params.push(expandedCategories);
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
  // Uses opportunities_audit to find deals that reached 'Shipment expectation' in period
  app.get("/api/sales-summary", async (req, res) => {
    try {
      const { start_date, end_date, regions, territories, categories } = req.query;
      
      // Base query uses opportunities_audit for date filtering
      // Only counts deals that reached 'Shipment expectation' status during the period
      // Uses aggregated territory mapping to avoid duplicates (one team = multiple territories)
      let sql = `
        SELECT 
          COALESCE(SUM(ps.amount), 0) as total_fact
        FROM raw.opportunities o
        INNER JOIN raw.productsale ps ON ps.opportunity_id = o.id
        INNER JOIN raw.product p ON ps.product_id = p.id
        LEFT JOIN mart.sku_category_mapping scm ON p.id = scm.product_id
        LEFT JOIN raw.users u ON o.assigned_user_id = u.id
        LEFT JOIN raw.teams t ON u.team_id = t.id
        LEFT JOIN (
          SELECT team_name, 
                 (array_agg(region))[1] as region,
                 (array_agg(territory))[1] as territory
          FROM mart.territory_teams_mapping
          GROUP BY team_name
        ) ttm ON t.name = ttm.team_name
        WHERE ps.deleted = false
          AND o.deleted = false
          AND o.sales_stage IN ('Shipment expectation', 'Order send', 'Closed Won')
      `;
      const params: any[] = [];
      let paramIndex = 1;

      // Date filter uses opportunities_audit subquery
      if (start_date && end_date) {
        sql += ` AND o.id IN (
          SELECT parent_id FROM raw.opportunities_audit 
          WHERE after_value_string = 'Shipment expectation'
            AND date_created >= $${paramIndex}
            AND date_created <= $${paramIndex + 1}
        )`;
        params.push(start_date, end_date);
        paramIndex += 2;
      } else if (start_date) {
        sql += ` AND o.id IN (
          SELECT parent_id FROM raw.opportunities_audit 
          WHERE after_value_string = 'Shipment expectation'
            AND date_created >= $${paramIndex}
        )`;
        params.push(start_date);
        paramIndex++;
      } else if (end_date) {
        sql += ` AND o.id IN (
          SELECT parent_id FROM raw.opportunities_audit 
          WHERE after_value_string = 'Shipment expectation'
            AND date_created <= $${paramIndex}
        )`;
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
        const expandedCategories = expandCategories(categoryList);
        sql += ` AND scm.category_name = ANY($${paramIndex})`;
        params.push(expandedCategories);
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
  // Excludes aggregate categories "НАШ ТОВАР" and "ПЕРЕКУП"/"ПЕРЕКУПНОЙ ТОВАР" from total
  // These are convenience groupings that sum other categories
  app.get("/api/plan-summary", async (req, res) => {
    try {
      const { year, month, regions, territories, categories, metric_type } = req.query;
      
      // Join with territory_teams_mapping to only include ЛидерТекс territories (case-insensitive region match)
      // Default to 'revenue' metric_type if not specified
      let sql = `
        SELECT COALESCE(SUM(ep.plan_value), 0) as total_plan
        FROM mart.excel_plans_territories ep
        INNER JOIN (SELECT DISTINCT territory, region FROM mart.territory_teams_mapping) ttm 
          ON ep.territory = ttm.territory AND UPPER(ep.region) = UPPER(ttm.region)
        WHERE ep.metric_type = $1
      `;
      const params: any[] = [metric_type || 'revenue'];
      let paramIndex = 2;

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
        const categoryList = (categories as string).split(",");
        // Use dedicated function for plan queries (already returns uppercase)
        const expandedCategories = expandCategoriesForPlan(categoryList);
        
        sql += ` AND UPPER(ep.product_group) = ANY($${paramIndex})`;
        params.push(expandedCategories);
        paramIndex++;
      } else {
        // No specific categories selected - exclude aggregate categories from total
        sql += ` AND UPPER(ep.product_group) NOT IN ('НАШ ТОВАР', 'ПЕРЕКУП', 'ПЕРЕКУПНОЙ ТОВАР')`;
      }

      const result = await query<{ total_plan: string }>(sql, params);
      res.json({ total_plan: Number(result[0]?.total_plan || 0) });
    } catch (error) {
      console.error("Error fetching plan summary:", error);
      res.json({ total_plan: 0 });
    }
  });

  // Daily sales for line chart 
  // Uses opportunities_audit to find deals by date when they reached 'Shipment expectation'
  app.get("/api/sales-daily", async (req, res) => {
    try {
      const { start_date, end_date, regions, territories, categories } = req.query;
      
      // Group by audit date (when deal reached Shipment expectation)
      // Uses aggregated territory mapping to avoid duplicates
      let sql = `
        SELECT 
          oa.date_created::date AS date,
          SUM(ps.amount) as daily_amount
        FROM raw.opportunities o
        INNER JOIN raw.productsale ps ON ps.opportunity_id = o.id
        INNER JOIN raw.product p ON ps.product_id = p.id
        LEFT JOIN mart.sku_category_mapping scm ON p.id = scm.product_id
        LEFT JOIN raw.users u ON o.assigned_user_id = u.id
        LEFT JOIN raw.teams t ON u.team_id = t.id
        LEFT JOIN (
          SELECT team_name, 
                 (array_agg(region))[1] as region,
                 (array_agg(territory))[1] as territory
          FROM mart.territory_teams_mapping
          GROUP BY team_name
        ) ttm ON t.name = ttm.team_name
        INNER JOIN raw.opportunities_audit oa ON oa.parent_id = o.id 
          AND oa.after_value_string = 'Shipment expectation'
        WHERE ps.deleted = false
          AND o.deleted = false
          AND o.sales_stage IN ('Shipment expectation', 'Order send', 'Closed Won')
      `;
      const params: any[] = [];
      let paramIndex = 1;

      if (start_date) {
        sql += ` AND oa.date_created >= $${paramIndex}`;
        params.push(start_date);
        paramIndex++;
      }

      if (end_date) {
        sql += ` AND oa.date_created <= $${paramIndex}`;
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
        const expandedCategories = expandCategories(categoryList);
        sql += ` AND scm.category_name = ANY($${paramIndex})`;
        params.push(expandedCategories);
        paramIndex++;
      }

      sql += " GROUP BY oa.date_created::date ORDER BY date";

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

  // Sales by region for pie chart
  // Uses opportunities_audit for date filtering
  // Uses aggregated territory mapping to avoid duplicates
  app.get("/api/sales-by-region", async (req, res) => {
    try {
      const { start_date, end_date, categories } = req.query;
      
      let sql = `
        SELECT 
          ttm.region AS name,
          SUM(ps.amount) as total_amount
        FROM raw.opportunities o
        INNER JOIN raw.productsale ps ON ps.opportunity_id = o.id
        INNER JOIN raw.product p ON ps.product_id = p.id
        LEFT JOIN mart.sku_category_mapping scm ON p.id = scm.product_id
        LEFT JOIN raw.users u ON o.assigned_user_id = u.id
        LEFT JOIN raw.teams t ON u.team_id = t.id
        LEFT JOIN (
          SELECT team_name, 
                 (array_agg(region))[1] as region,
                 (array_agg(territory))[1] as territory
          FROM mart.territory_teams_mapping
          GROUP BY team_name
        ) ttm ON t.name = ttm.team_name
        WHERE ps.deleted = false AND ttm.region IS NOT NULL
          AND o.deleted = false
          AND o.sales_stage IN ('Shipment expectation', 'Order send', 'Closed Won')
      `;
      const params: any[] = [];
      let paramIndex = 1;

      // Date filter via opportunities_audit
      if (start_date && end_date) {
        sql += ` AND o.id IN (
          SELECT parent_id FROM raw.opportunities_audit 
          WHERE after_value_string = 'Shipment expectation'
            AND date_created >= $${paramIndex}
            AND date_created <= $${paramIndex + 1}
        )`;
        params.push(start_date, end_date);
        paramIndex += 2;
      }

      if (categories) {
        const categoryList = (categories as string).split(",");
        const expandedCategories = expandCategories(categoryList);
        sql += ` AND scm.category_name = ANY($${paramIndex})`;
        params.push(expandedCategories);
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

  // Sales by territory for bar chart
  // Uses opportunities_audit for date filtering
  // Uses aggregated territory mapping to avoid duplicates
  app.get("/api/sales-by-territory", async (req, res) => {
    try {
      const { start_date, end_date, regions, categories } = req.query;
      
      let sql = `
        SELECT 
          ttm.territory AS name,
          SUM(ps.amount) as total_amount
        FROM raw.opportunities o
        INNER JOIN raw.productsale ps ON ps.opportunity_id = o.id
        INNER JOIN raw.product p ON ps.product_id = p.id
        LEFT JOIN mart.sku_category_mapping scm ON p.id = scm.product_id
        LEFT JOIN raw.users u ON o.assigned_user_id = u.id
        LEFT JOIN raw.teams t ON u.team_id = t.id
        LEFT JOIN (
          SELECT team_name, 
                 (array_agg(region))[1] as region,
                 (array_agg(territory))[1] as territory
          FROM mart.territory_teams_mapping
          GROUP BY team_name
        ) ttm ON t.name = ttm.team_name
        WHERE ps.deleted = false AND ttm.territory IS NOT NULL
          AND o.deleted = false
          AND o.sales_stage IN ('Shipment expectation', 'Order send', 'Closed Won')
      `;
      const params: any[] = [];
      let paramIndex = 1;

      // Date filter via opportunities_audit
      if (start_date && end_date) {
        sql += ` AND o.id IN (
          SELECT parent_id FROM raw.opportunities_audit 
          WHERE after_value_string = 'Shipment expectation'
            AND date_created >= $${paramIndex}
            AND date_created <= $${paramIndex + 1}
        )`;
        params.push(start_date, end_date);
        paramIndex += 2;
      }

      if (regions) {
        const regionList = (regions as string).split(",");
        sql += ` AND ttm.region = ANY($${paramIndex})`;
        params.push(regionList);
        paramIndex++;
      }

      if (categories) {
        const categoryList = (categories as string).split(",");
        const expandedCategories = expandCategories(categoryList);
        sql += ` AND scm.category_name = ANY($${paramIndex})`;
        params.push(expandedCategories);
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
