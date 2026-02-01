import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  View,
  Modal,
  Pressable,
  ScrollView,
  Platform,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as Haptics from "expo-haptics";

import { ThemedText } from "@/components/ThemedText";
import { Button } from "@/components/Button";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";
import {
  Region,
  Territory,
  ProductCategory,
  DashboardFilters,
} from "@/lib/supabase";

interface FilterModalProps {
  visible: boolean;
  onClose: () => void;
  filters: DashboardFilters;
  onApply: (filters: DashboardFilters) => void;
  regions: Region[];
  territories: Territory[];
  categories: ProductCategory[];
}

export function FilterModal({
  visible,
  onClose,
  filters,
  onApply,
  regions,
  territories,
  categories,
}: FilterModalProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();

  const [localFilters, setLocalFilters] = useState<DashboardFilters>(filters);
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);

  useEffect(() => {
    setLocalFilters(filters);
  }, [filters, visible]);

  const filteredTerritories = localFilters.selectedRegions.length > 0
    ? territories.filter((t) => localFilters.selectedRegions.includes(t.region))
    : territories;

  const handleApply = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    onApply(localFilters);
    onClose();
  };

  const handleReset = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const startOfYear = new Date(2026, 0, 1);
    const endOfJan = new Date(2026, 0, 31);
    setLocalFilters({
      startDate: startOfYear,
      endDate: endOfJan,
      selectedRegions: [],
      selectedTerritories: [],
      selectedCategories: [],
    });
  };

  const toggleRegion = (name: string) => {
    Haptics.selectionAsync();
    setLocalFilters((prev) => ({
      ...prev,
      selectedRegions: prev.selectedRegions.includes(name)
        ? prev.selectedRegions.filter((r) => r !== name)
        : [...prev.selectedRegions, name],
      selectedTerritories: prev.selectedRegions.includes(name)
        ? prev.selectedTerritories.filter((t) => {
            const territory = territories.find((ter) => ter.name === t);
            return territory?.region !== name;
          })
        : prev.selectedTerritories,
    }));
  };

  const toggleTerritory = (name: string) => {
    Haptics.selectionAsync();
    setLocalFilters((prev) => ({
      ...prev,
      selectedTerritories: prev.selectedTerritories.includes(name)
        ? prev.selectedTerritories.filter((t) => t !== name)
        : [...prev.selectedTerritories, name],
    }));
  };

  const toggleCategory = (name: string) => {
    Haptics.selectionAsync();
    setLocalFilters((prev) => ({
      ...prev,
      selectedCategories: prev.selectedCategories.includes(name)
        ? prev.selectedCategories.filter((c) => c !== name)
        : [...prev.selectedCategories, name],
    }));
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString("ru-RU", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  };

  const topCategories = categories.slice(0, 20);

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View
          style={[
            styles.container,
            {
              backgroundColor: theme.backgroundRoot,
              paddingBottom: insets.bottom + Spacing.lg,
            },
          ]}
        >
          <View style={styles.handle} />

          <View style={styles.header}>
            <ThemedText type="h4">Фильтры</ThemedText>
            <Pressable onPress={onClose} hitSlop={12}>
              <Feather name="x" size={24} color={theme.text} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.content}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.section}>
              <ThemedText
                type="small"
                style={[styles.sectionTitle, { color: theme.textSecondary }]}
              >
                ПЕРИОД
              </ThemedText>
              <View style={styles.dateRow}>
                <Pressable
                  style={[styles.dateButton, { backgroundColor: theme.backgroundSecondary }]}
                  onPress={() => setShowStartPicker(true)}
                >
                  <Feather name="calendar" size={16} color={theme.textSecondary} />
                  <ThemedText style={styles.dateText}>
                    {formatDate(localFilters.startDate)}
                  </ThemedText>
                </Pressable>
                <ThemedText style={{ color: theme.textSecondary }}>—</ThemedText>
                <Pressable
                  style={[styles.dateButton, { backgroundColor: theme.backgroundSecondary }]}
                  onPress={() => setShowEndPicker(true)}
                >
                  <Feather name="calendar" size={16} color={theme.textSecondary} />
                  <ThemedText style={styles.dateText}>
                    {formatDate(localFilters.endDate)}
                  </ThemedText>
                </Pressable>
              </View>
            </View>

            {showStartPicker ? (
              <DateTimePicker
                value={localFilters.startDate}
                mode="date"
                display={Platform.OS === "ios" ? "spinner" : "default"}
                onChange={(_, date) => {
                  setShowStartPicker(Platform.OS === "ios");
                  if (date) {
                    setLocalFilters((prev) => ({ ...prev, startDate: date }));
                  }
                }}
              />
            ) : null}

            {showEndPicker ? (
              <DateTimePicker
                value={localFilters.endDate}
                mode="date"
                display={Platform.OS === "ios" ? "spinner" : "default"}
                onChange={(_, date) => {
                  setShowEndPicker(Platform.OS === "ios");
                  if (date) {
                    setLocalFilters((prev) => ({ ...prev, endDate: date }));
                  }
                }}
              />
            ) : null}

            <View style={styles.section}>
              <ThemedText
                type="small"
                style={[styles.sectionTitle, { color: theme.textSecondary }]}
              >
                РЕГИОНЫ
              </ThemedText>
              <View style={styles.chipWrap}>
                {regions.map((region) => (
                  <Pressable
                    key={region.id}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: localFilters.selectedRegions.includes(region.name)
                          ? theme.primary
                          : theme.backgroundSecondary,
                      },
                    ]}
                    onPress={() => toggleRegion(region.name)}
                  >
                    <ThemedText
                      type="small"
                      style={{
                        color: localFilters.selectedRegions.includes(region.name)
                          ? "#fff"
                          : theme.text,
                      }}
                    >
                      {region.name}
                    </ThemedText>
                  </Pressable>
                ))}
              </View>
            </View>

            {filteredTerritories.length > 0 ? (
              <View style={styles.section}>
                <ThemedText
                  type="small"
                  style={[styles.sectionTitle, { color: theme.textSecondary }]}
                >
                  ТЕРРИТОРИИ ({filteredTerritories.length})
                </ThemedText>
                <ScrollView
                  style={styles.scrollableChips}
                  nestedScrollEnabled
                  showsVerticalScrollIndicator
                >
                  <View style={styles.chipWrap}>
                    {filteredTerritories.slice(0, 30).map((territory) => (
                      <Pressable
                        key={territory.id}
                        style={[
                          styles.chip,
                          {
                            backgroundColor: localFilters.selectedTerritories.includes(territory.name)
                              ? theme.primary
                              : theme.backgroundSecondary,
                          },
                        ]}
                        onPress={() => toggleTerritory(territory.name)}
                      >
                        <ThemedText
                          type="small"
                          style={{
                            color: localFilters.selectedTerritories.includes(territory.name)
                              ? "#fff"
                              : theme.text,
                          }}
                        >
                          {territory.name}
                        </ThemedText>
                      </Pressable>
                    ))}
                  </View>
                </ScrollView>
              </View>
            ) : null}

            <View style={styles.section}>
              <ThemedText
                type="small"
                style={[styles.sectionTitle, { color: theme.textSecondary }]}
              >
                КАТЕГОРИИ ТОВАРОВ (топ {topCategories.length})
              </ThemedText>
              <View style={styles.chipWrap}>
                {topCategories.map((category) => (
                  <Pressable
                    key={category.id}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: localFilters.selectedCategories.includes(category.name)
                          ? theme.accent
                          : theme.backgroundSecondary,
                      },
                    ]}
                    onPress={() => toggleCategory(category.name)}
                  >
                    <ThemedText
                      type="small"
                      numberOfLines={1}
                      style={{
                        color: localFilters.selectedCategories.includes(category.name)
                          ? "#fff"
                          : theme.text,
                      }}
                    >
                      {category.name}
                    </ThemedText>
                  </Pressable>
                ))}
              </View>
            </View>
          </ScrollView>

          <View style={styles.actions}>
            <Pressable
              style={[styles.resetButton, { borderColor: theme.border }]}
              onPress={handleReset}
            >
              <ThemedText style={{ color: theme.textSecondary }}>
                Сбросить
              </ThemedText>
            </Pressable>
            <View style={{ flex: 1 }}>
              <Button onPress={handleApply}>Применить</Button>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  container: {
    borderTopLeftRadius: BorderRadius.lg,
    borderTopRightRadius: BorderRadius.lg,
    maxHeight: "85%",
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: "#D1D5DB",
    borderRadius: 2,
    alignSelf: "center",
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  content: {
    paddingHorizontal: Spacing.lg,
  },
  section: {
    marginBottom: Spacing.xl,
  },
  sectionTitle: {
    marginBottom: Spacing.sm,
    fontWeight: "600",
    letterSpacing: 0.5,
  },
  dateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
  },
  dateButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: BorderRadius.xs,
  },
  dateText: {
    flex: 1,
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.sm,
  },
  scrollableChips: {
    maxHeight: 120,
  },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
  },
  actions: {
    flexDirection: "row",
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
  },
  resetButton: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    justifyContent: "center",
  },
});
