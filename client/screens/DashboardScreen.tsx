import React, { useState } from "react";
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
import Svg, { Path, Circle, Line } from "react-native-svg";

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
  fetchSalesSummary,
  fetchPlanSummary,
  fetchDailySales,
  fetchSalesByRegion,
  fetchSalesByTerritory,
  DashboardFilters,
  formatCurrency,
  formatPercent,
} from "@/lib/supabase";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CHART_WIDTH = SCREEN_WIDTH - Spacing.lg * 4;
const CHART_HEIGHT = 180;

export default function DashboardScreen() {
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const { theme } = useTheme();

  const now = new Date();
  const startOfYear = new Date(2026, 0, 1);
  const endOfJan = new Date(2026, 0, 31);

  const [filters, setFilters] = useState<DashboardFilters>({
    startDate: startOfYear,
    endDate: endOfJan,
    selectedRegions: [],
    selectedTerritories: [],
    selectedCategories: [],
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
    data: salesSummary,
    isLoading: isLoadingSales,
    refetch: refetchSales,
  } = useQuery({
    queryKey: ["/api/sales-summary", filters],
    queryFn: () => fetchSalesSummary(filters),
  });

  const {
    data: planSummary,
    isLoading: isLoadingPlan,
    refetch: refetchPlan,
  } = useQuery({
    queryKey: ["/api/plan-summary", filters],
    queryFn: () => fetchPlanSummary(filters),
  });

  const { data: dailySales = [], refetch: refetchDaily } = useQuery({
    queryKey: ["/api/sales-daily", filters],
    queryFn: () => fetchDailySales(filters),
  });

  const { data: salesByRegion = [], refetch: refetchByRegion } = useQuery({
    queryKey: ["/api/sales-by-region", filters],
    queryFn: () => fetchSalesByRegion(filters),
  });

  const { data: salesByTerritory = [], refetch: refetchByTerritory } = useQuery({
    queryKey: ["/api/sales-by-territory", filters],
    queryFn: () => fetchSalesByTerritory(filters),
  });

  const isLoading = isLoadingSales || isLoadingPlan;

  const onRefresh = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await Promise.all([
      refetchSales(),
      refetchPlan(),
      refetchDaily(),
      refetchByRegion(),
      refetchByTerritory(),
    ]);
  };

  const totalFact = salesSummary?.total_fact || 0;
  const totalPlan = planSummary?.total_plan || 0;
  const completionPercent = totalPlan > 0 ? (totalFact / totalPlan) * 100 : 0;
  const isPositive = completionPercent >= 100;

  const hasData = totalFact > 0 || totalPlan > 0;

  const renderLineChart = () => {
    if (dailySales.length === 0) return null;

    const maxValue = Math.max(...dailySales.map((d) => d.amount), 1);
    const dailyPlan = totalPlan > 0 && dailySales.length > 0 ? totalPlan / dailySales.length : 0;
    const maxValueWithPlan = Math.max(maxValue, dailyPlan);
    
    const padding = 40;
    const chartW = CHART_WIDTH - padding * 2;
    const chartH = CHART_HEIGHT - 40;

    const getX = (i: number) =>
      padding + (i / Math.max(dailySales.length - 1, 1)) * chartW;
    const getY = (val: number) => chartH - (val / maxValueWithPlan) * (chartH - 20) + 10;

    const factPath = dailySales
      .map((d, i) => `${i === 0 ? "M" : "L"} ${getX(i)} ${getY(d.amount)}`)
      .join(" ");

    const planPath = dailySales
      .map((_, i) => `${i === 0 ? "M" : "L"} ${getX(i)} ${getY(dailyPlan)}`)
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
        {totalPlan > 0 ? (
          <Path
            d={planPath}
            stroke={theme.textSecondary}
            strokeWidth={2}
            fill="none"
            strokeDasharray="5,5"
          />
        ) : null}
        <Path
          d={factPath}
          stroke={BrandColors.accent}
          strokeWidth={3}
          fill="none"
        />
        {dailySales.length <= 15
          ? dailySales.map((d, i) => (
              <Circle
                key={i}
                cx={getX(i)}
                cy={getY(d.amount)}
                r={4}
                fill={BrandColors.accent}
              />
            ))
          : null}
      </Svg>
    );
  };

  const renderPieChart = () => {
    if (salesByRegion.length === 0) return null;

    const total = salesByRegion.reduce((sum, r) => sum + r.amount, 0);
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
    const slices = salesByRegion.map((region, i) => {
      const percent = total > 0 ? (region.amount / total) * 100 : 0;
      const startAngle = cumulativePercent * 3.6 - 90;
      cumulativePercent += percent;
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

      const largeArc = percent > 50 ? 1 : 0;

      const d = `M ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} L ${x3} ${y3} A ${innerRadius} ${innerRadius} 0 ${largeArc} 0 ${x4} ${y4} Z`;

      return { d, color: colors[i % colors.length], name: region.name, percent, amount: region.amount };
    });

    return (
      <View style={styles.pieContainer}>
        <Svg width={size} height={size}>
          {slices.map((slice, i) => (
            <Path key={i} d={slice.d} fill={slice.color} />
          ))}
        </Svg>
        <View style={styles.pieLegend}>
          {slices.slice(0, 6).map((slice, i) => (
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
    if (salesByTerritory.length === 0) return null;

    const maxAmount = Math.max(...salesByTerritory.map((t) => t.amount), 1);

    return (
      <View style={styles.barChartContainer}>
        {salesByTerritory.slice(0, 5).map((territory, i) => {
          const barWidth = (territory.amount / maxAmount) * 100;
          return (
            <View key={i} style={styles.barRow}>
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
    filters.selectedRegions.length +
    filters.selectedTerritories.length +
    filters.selectedCategories.length;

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
                title="% Исп."
                value={formatPercent(completionPercent)}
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
                {totalPlan > 0 ? (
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
                ) : null}
              </View>
            </ChartCard>

            <ChartCard title="Продажи по регионам" delay={400}>
              {renderPieChart()}
            </ChartCard>

            <ChartCard title="Топ территорий" delay={500}>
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
