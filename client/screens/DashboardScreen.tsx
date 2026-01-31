import React, { useState, useMemo } from "react";
import {
  StyleSheet,
  View,
  ScrollView,
  Pressable,
  Dimensions,
  RefreshControl,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { Feather } from "@expo/vector-icons";
import { useQuery } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import Svg, { G, Path, Circle, Line, Text as SvgText, Rect } from "react-native-svg";

import { ThemedText } from "@/components/ThemedText";
import { MetricCard } from "@/components/MetricCard";
import { ChartCard } from "@/components/ChartCard";
import { FilterModal } from "@/components/FilterModal";
import { EmptyState } from "@/components/EmptyState";
import { LoadingState } from "@/components/LoadingState";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius, Shadows, BrandColors } from "@/constants/theme";
import {
  fetchRegions,
  fetchTerritories,
  fetchCategories,
  fetchSalesFact,
  fetchSalesPlan,
  DashboardFilters,
  formatCurrency,
  SalesFact,
  SalesPlan,
  Territory,
  ProductCategory,
} from "@/lib/supabase";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CHART_WIDTH = SCREEN_WIDTH - Spacing.lg * 4;
const CHART_HEIGHT = 180;

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const { theme } = useTheme();

  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [filters, setFilters] = useState<DashboardFilters>({
    startDate: startOfMonth,
    endDate: now,
    regionId: null,
    territoryIds: [],
    categoryIds: [],
  });
  const [showFilters, setShowFilters] = useState(false);

  const { data: regions = [] } = useQuery({
    queryKey: ["/api/regions"],
    queryFn: fetchRegions,
  });

  const { data: territories = [] } = useQuery({
    queryKey: ["/api/territories"],
    queryFn: () => fetchTerritories(),
  });

  const { data: categories = [] } = useQuery({
    queryKey: ["/api/categories"],
    queryFn: fetchCategories,
  });

  const {
    data: salesFact = [],
    isLoading: isLoadingFact,
    refetch: refetchFact,
  } = useQuery({
    queryKey: ["/api/sales-fact", filters],
    queryFn: () => fetchSalesFact(filters),
  });

  const {
    data: salesPlan = [],
    isLoading: isLoadingPlan,
    refetch: refetchPlan,
  } = useQuery({
    queryKey: ["/api/sales-plan", filters],
    queryFn: () => fetchSalesPlan(filters),
  });

  const isLoading = isLoadingFact || isLoadingPlan;

  const onRefresh = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await Promise.all([refetchFact(), refetchPlan()]);
  };

  const totalFact = useMemo(
    () => salesFact.reduce((sum, s) => sum + (s.amount_rub || 0), 0),
    [salesFact]
  );

  const totalPlan = useMemo(
    () => salesPlan.reduce((sum, s) => sum + (s.plan_amount_rub || 0), 0),
    [salesPlan]
  );

  const completionPercent = totalPlan > 0 ? (totalFact / totalPlan) * 100 : 0;
  const isPositive = completionPercent >= 100;

  const dailyData = useMemo(() => {
    const grouped: Record<string, { fact: number; plan: number }> = {};

    salesFact.forEach((s) => {
      const date = s.date.split("T")[0];
      if (!grouped[date]) grouped[date] = { fact: 0, plan: 0 };
      grouped[date].fact += s.amount_rub || 0;
    });

    const monthDays = new Set<string>();
    const start = new Date(filters.startDate);
    const end = new Date(filters.endDate);
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      monthDays.add(d.toISOString().split("T")[0]);
    }

    const dailyPlanAmount =
      totalPlan > 0 && monthDays.size > 0 ? totalPlan / monthDays.size : 0;

    monthDays.forEach((date) => {
      if (!grouped[date]) grouped[date] = { fact: 0, plan: 0 };
      grouped[date].plan = dailyPlanAmount;
    });

    return Object.entries(grouped)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, values]) => ({ date, ...values }));
  }, [salesFact, totalPlan, filters]);

  const categoryData = useMemo(() => {
    const grouped: Record<number, number> = {};
    salesFact.forEach((s) => {
      grouped[s.category_id] = (grouped[s.category_id] || 0) + (s.amount_rub || 0);
    });

    return Object.entries(grouped)
      .map(([catId, amount]) => {
        const category = categories.find((c) => c.id === Number(catId));
        return {
          id: Number(catId),
          name: category?.name || `Категория ${catId}`,
          amount,
          percent: totalFact > 0 ? (amount / totalFact) * 100 : 0,
        };
      })
      .sort((a, b) => b.amount - a.amount);
  }, [salesFact, categories, totalFact]);

  const territoryRanking = useMemo(() => {
    const grouped: Record<number, number> = {};
    salesFact.forEach((s) => {
      grouped[s.territory_id] = (grouped[s.territory_id] || 0) + (s.amount_rub || 0);
    });

    return Object.entries(grouped)
      .map(([terId, amount]) => {
        const territory = territories.find((t) => t.id === Number(terId));
        return {
          id: Number(terId),
          name: territory?.name || `Территория ${terId}`,
          amount,
        };
      })
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);
  }, [salesFact, territories]);

  const hasData = salesFact.length > 0 || salesPlan.length > 0;

  const renderLineChart = () => {
    if (dailyData.length === 0) return null;

    const maxValue = Math.max(
      ...dailyData.map((d) => Math.max(d.fact, d.plan)),
      1
    );
    const padding = 40;
    const chartW = CHART_WIDTH - padding * 2;
    const chartH = CHART_HEIGHT - 40;

    const getX = (i: number) =>
      padding + (i / Math.max(dailyData.length - 1, 1)) * chartW;
    const getY = (val: number) => chartH - (val / maxValue) * (chartH - 20) + 10;

    const factPath = dailyData
      .map((d, i) => `${i === 0 ? "M" : "L"} ${getX(i)} ${getY(d.fact)}`)
      .join(" ");

    const planPath = dailyData
      .map((d, i) => `${i === 0 ? "M" : "L"} ${getX(i)} ${getY(d.plan)}`)
      .join(" ");

    return (
      <Svg width={CHART_WIDTH} height={CHART_HEIGHT}>
        <Line
          x1={padding}
          y1={chartH}
          x2={CHART_WIDTH - padding}
          y2={chartH}
          stroke={theme.border}
          strokeWidth={1}
        />
        <Path
          d={planPath}
          stroke={theme.textSecondary}
          strokeWidth={2}
          fill="none"
          strokeDasharray="5,5"
        />
        <Path
          d={factPath}
          stroke={BrandColors.accent}
          strokeWidth={3}
          fill="none"
        />
        {dailyData.length <= 10
          ? dailyData.map((d, i) => (
              <Circle
                key={i}
                cx={getX(i)}
                cy={getY(d.fact)}
                r={4}
                fill={BrandColors.accent}
              />
            ))
          : null}
        <View style={styles.legendRow}>
          <View style={styles.legendItem}>
            <View
              style={[styles.legendDot, { backgroundColor: BrandColors.accent }]}
            />
            <ThemedText type="small" style={{ color: theme.textSecondary }}>
              Факт
            </ThemedText>
          </View>
          <View style={styles.legendItem}>
            <View
              style={[
                styles.legendDot,
                {
                  backgroundColor: theme.textSecondary,
                  borderStyle: "dashed",
                },
              ]}
            />
            <ThemedText type="small" style={{ color: theme.textSecondary }}>
              План
            </ThemedText>
          </View>
        </View>
      </Svg>
    );
  };

  const renderPieChart = () => {
    if (categoryData.length === 0) return null;

    const size = 160;
    const cx = size / 2;
    const cy = size / 2;
    const radius = 60;
    const innerRadius = 35;

    const colors = [
      BrandColors.primary,
      BrandColors.accent,
      BrandColors.success,
      "#F59E0B",
      "#8B5CF6",
      "#EC4899",
    ];

    let cumulativePercent = 0;
    const slices = categoryData.map((cat, i) => {
      const startAngle = cumulativePercent * 3.6 - 90;
      cumulativePercent += cat.percent;
      const endAngle = cumulativePercent * 3.6 - 90;

      const startRad = (startAngle * Math.PI) / 180;
      const endRad = (endAngle * Math.PI) / 180;

      const x1 = cx + radius * Math.cos(startRad);
      const y1 = cy + radius * Math.sin(startRad);
      const x2 = cx + radius * Math.cos(endRad);
      const y2 = cy + radius * Math.sin(endRad);
      const x3 = cx + innerRadius * Math.cos(endRad);
      const y3 = cy + innerRadius * Math.sin(endRad);
      const x4 = cx + innerRadius * Math.cos(startRad);
      const y4 = cy + innerRadius * Math.sin(startRad);

      const largeArc = cat.percent > 50 ? 1 : 0;

      const d = `M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} L ${x3} ${y3} A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${x4} ${y4} Z`;

      return { d, color: colors[i % colors.length], ...cat };
    });

    return (
      <View style={styles.pieContainer}>
        <Svg width={size} height={size}>
          {slices.map((slice, i) => (
            <Path key={i} d={slice.d} fill={slice.color} />
          ))}
        </Svg>
        <View style={styles.pieLegend}>
          {slices.slice(0, 5).map((slice, i) => (
            <View key={i} style={styles.pieLegendItem}>
              <View
                style={[styles.legendDot, { backgroundColor: slice.color }]}
              />
              <ThemedText
                type="small"
                numberOfLines={1}
                style={[styles.pieLegendText, { color: theme.text }]}
              >
                {slice.name}
              </ThemedText>
              <ThemedText
                type="small"
                style={{ color: theme.textSecondary, marginLeft: "auto" }}
              >
                {slice.percent.toFixed(0)}%
              </ThemedText>
            </View>
          ))}
        </View>
      </View>
    );
  };

  const renderBarChart = () => {
    if (territoryRanking.length === 0) return null;

    const maxAmount = Math.max(...territoryRanking.map((t) => t.amount), 1);
    const barHeight = 28;
    const gap = 8;

    return (
      <View style={styles.barChartContainer}>
        {territoryRanking.map((territory, i) => {
          const barWidth = (territory.amount / maxAmount) * 100;
          return (
            <View key={territory.id} style={styles.barRow}>
              <ThemedText
                type="small"
                numberOfLines={1}
                style={[styles.barLabel, { color: theme.textSecondary }]}
              >
                {territory.name}
              </ThemedText>
              <View style={styles.barWrapper}>
                <View
                  style={[
                    styles.bar,
                    {
                      width: `${barWidth}%`,
                      backgroundColor:
                        i === 0 ? BrandColors.success : BrandColors.accent,
                    },
                  ]}
                />
                <ThemedText
                  type="small"
                  style={[styles.barValue, { color: theme.text }]}
                >
                  {formatCurrency(territory.amount)}
                </ThemedText>
              </View>
            </View>
          );
        })}
      </View>
    );
  };

  const openFilters = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setShowFilters(true);
  };

  const activeFiltersCount =
    (filters.regionId ? 1 : 0) +
    filters.territoryIds.length +
    filters.categoryIds.length;

  return (
    <View style={[styles.container, { backgroundColor: theme.backgroundRoot }]}>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: headerHeight + Spacing.lg,
            paddingBottom: insets.bottom + 80,
          },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={false} onRefresh={onRefresh} />
        }
      >
        {isLoading ? (
          <LoadingState />
        ) : !hasData ? (
          <EmptyState
            title="Нет данных"
            message="Нет данных за выбранный период. Попробуйте изменить фильтры."
          />
        ) : (
          <>
            <View style={styles.metricsContainer}>
              <MetricCard
                title="Факт"
                value={formatCurrency(totalFact)}
                icon="trending-up"
                delay={0}
                style={styles.metricCard}
              />
              <MetricCard
                title="План"
                value={formatCurrency(totalPlan)}
                icon="target"
                delay={100}
                style={styles.metricCard}
              />
              <MetricCard
                title="% Исполнения"
                value={`${completionPercent.toFixed(0)}%`}
                type={isPositive ? "success" : "warning"}
                icon={isPositive ? "check-circle" : "alert-circle"}
                delay={200}
                style={styles.metricCard}
              />
            </View>

            <ChartCard title="Динамика продаж" delay={300}>
              {renderLineChart()}
              <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                  <View
                    style={[
                      styles.legendDot,
                      { backgroundColor: BrandColors.accent },
                    ]}
                  />
                  <ThemedText
                    type="small"
                    style={{ color: theme.textSecondary }}
                  >
                    Факт
                  </ThemedText>
                </View>
                <View style={styles.legendItem}>
                  <View
                    style={[
                      styles.legendDot,
                      { backgroundColor: theme.textSecondary },
                    ]}
                  />
                  <ThemedText
                    type="small"
                    style={{ color: theme.textSecondary }}
                  >
                    План
                  </ThemedText>
                </View>
              </View>
            </ChartCard>

            <ChartCard title="Структура продаж" delay={400}>
              {renderPieChart()}
            </ChartCard>

            <ChartCard title="Рейтинг территорий" delay={500}>
              {renderBarChart()}
            </ChartCard>
          </>
        )}
      </ScrollView>

      <Pressable
        style={[
          styles.fab,
          {
            backgroundColor: theme.primary,
            bottom: insets.bottom + Spacing.lg,
          },
          Shadows.medium,
        ]}
        onPress={openFilters}
        testID="button-filters"
      >
        <Feather name="sliders" size={22} color="#fff" />
        {activeFiltersCount > 0 ? (
          <View style={styles.fabBadge}>
            <ThemedText style={styles.fabBadgeText}>
              {activeFiltersCount}
            </ThemedText>
          </View>
        ) : null}
      </Pressable>

      <FilterModal
        visible={showFilters}
        onClose={() => setShowFilters(false)}
        filters={filters}
        onApply={setFilters}
        regions={regions}
        territories={territories}
        categories={categories}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.lg,
  },
  metricsContainer: {
    flexDirection: "row",
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  metricCard: {
    flex: 1,
  },
  legendRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: Spacing.xl,
    marginTop: Spacing.md,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.xs,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  pieContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.lg,
  },
  pieLegend: {
    flex: 1,
    gap: Spacing.xs,
  },
  pieLegendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  pieLegendText: {
    flex: 1,
  },
  barChartContainer: {
    width: "100%",
    gap: Spacing.sm,
  },
  barRow: {
    gap: Spacing.xs,
  },
  barLabel: {
    fontSize: 12,
  },
  barWrapper: {
    flexDirection: "row",
    alignItems: "center",
    height: 28,
    backgroundColor: "rgba(59, 130, 246, 0.1)",
    borderRadius: BorderRadius.xs,
    overflow: "hidden",
  },
  bar: {
    height: "100%",
    borderRadius: BorderRadius.xs,
    minWidth: 4,
  },
  barValue: {
    marginLeft: Spacing.sm,
    fontSize: 12,
    fontWeight: "600",
  },
  fab: {
    position: "absolute",
    right: Spacing.lg,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  fabBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    backgroundColor: BrandColors.warning,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  fabBadgeText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "700",
  },
});
