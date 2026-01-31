import React from "react";
import { StyleSheet, View, ViewStyle, Dimensions } from "react-native";
import Animated, { FadeInUp } from "react-native-reanimated";

import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";

interface ChartCardProps {
  title: string;
  children: React.ReactNode;
  delay?: number;
  style?: ViewStyle;
}

export function ChartCard({ title, children, delay = 0, style }: ChartCardProps) {
  const { theme } = useTheme();

  return (
    <Animated.View
      entering={FadeInUp.delay(delay).duration(400)}
      style={[
        styles.card,
        {
          backgroundColor: theme.cardBackground,
          borderColor: theme.border,
        },
        style,
      ]}
    >
      <ThemedText type="h4" style={styles.title}>
        {title}
      </ThemedText>
      <View style={styles.chartContainer}>{children}</View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.xs,
    borderWidth: 1,
  },
  title: {
    marginBottom: Spacing.lg,
  },
  chartContainer: {
    alignItems: "center",
  },
});
