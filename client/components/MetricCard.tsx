import React from "react";
import { StyleSheet, View, ViewStyle } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  FadeIn,
} from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";

import { ThemedText } from "@/components/ThemedText";
import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius, Typography } from "@/constants/theme";

interface MetricCardProps {
  title: string;
  value: string;
  subtitle?: string;
  type?: "default" | "success" | "warning";
  icon?: keyof typeof Feather.glyphMap;
  delay?: number;
  style?: ViewStyle;
}

export function MetricCard({
  title,
  value,
  subtitle,
  type = "default",
  icon,
  delay = 0,
  style,
}: MetricCardProps) {
  const { theme } = useTheme();

  const getBackgroundColor = () => {
    switch (type) {
      case "success":
        return theme.successBackground;
      case "warning":
        return theme.warningBackground;
      default:
        return theme.cardBackground;
    }
  };

  const getAccentColor = () => {
    switch (type) {
      case "success":
        return theme.success;
      case "warning":
        return theme.warning;
      default:
        return theme.primary;
    }
  };

  return (
    <Animated.View
      entering={FadeIn.delay(delay).duration(400)}
      style={[
        styles.card,
        {
          backgroundColor: getBackgroundColor(),
          borderColor: type === "default" ? theme.border : "transparent",
          borderWidth: type === "default" ? 1 : 0,
        },
        style,
      ]}
    >
      <View style={styles.header}>
        <ThemedText
          type="small"
          style={[styles.title, { color: theme.textSecondary }]}
        >
          {title}
        </ThemedText>
        {icon ? (
          <Feather name={icon} size={18} color={getAccentColor()} />
        ) : null}
      </View>

      <ThemedText
        style={[
          styles.value,
          { color: type === "default" ? theme.text : getAccentColor() },
        ]}
      >
        {value}
      </ThemedText>

      {subtitle ? (
        <ThemedText
          type="small"
          style={[styles.subtitle, { color: theme.textSecondary }]}
        >
          {subtitle}
        </ThemedText>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Spacing.lg,
    borderRadius: BorderRadius.xs,
    minWidth: 100,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: Spacing.xs,
  },
  title: {
    textTransform: "uppercase",
    letterSpacing: 0.5,
    fontWeight: "500",
  },
  value: {
    ...Typography.h2,
    fontWeight: "700",
  },
  subtitle: {
    marginTop: Spacing.xs,
  },
});
