import React, { useEffect } from "react";
import { StyleSheet, View, Dimensions } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  interpolate,
} from "react-native-reanimated";

import { useTheme } from "@/hooks/useTheme";
import { Spacing, BorderRadius } from "@/constants/theme";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

function SkeletonBox({
  width,
  height,
  style,
}: {
  width: number | string;
  height: number;
  style?: any;
}) {
  const { theme } = useTheme();
  const shimmerValue = useSharedValue(0);

  useEffect(() => {
    shimmerValue.value = withRepeat(
      withTiming(1, { duration: 1200 }),
      -1,
      false
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: interpolate(shimmerValue.value, [0, 0.5, 1], [0.3, 0.6, 0.3]),
  }));

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          backgroundColor: theme.backgroundSecondary,
          borderRadius: BorderRadius.xs,
        },
        animatedStyle,
        style,
      ]}
    />
  );
}

export function LoadingState() {
  const { theme } = useTheme();
  const cardWidth = SCREEN_WIDTH - Spacing.lg * 2;

  return (
    <View style={styles.container}>
      <View style={styles.metricsRow}>
        <SkeletonBox width={(cardWidth - Spacing.md * 2) / 3} height={100} />
        <SkeletonBox width={(cardWidth - Spacing.md * 2) / 3} height={100} />
        <SkeletonBox width={(cardWidth - Spacing.md * 2) / 3} height={100} />
      </View>

      <SkeletonBox width="100%" height={240} style={styles.chartSkeleton} />
      <SkeletonBox width="100%" height={200} style={styles.chartSkeleton} />
      <SkeletonBox width="100%" height={200} style={styles.chartSkeleton} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing.lg,
  },
  metricsRow: {
    flexDirection: "row",
    gap: Spacing.md,
    marginBottom: Spacing.lg,
  },
  chartSkeleton: {
    marginBottom: Spacing.lg,
  },
});
