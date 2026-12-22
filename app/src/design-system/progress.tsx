import { LinearGradient } from "expo-linear-gradient";
import { type ReactElement, useEffect } from "react";
import { View } from "react-native";
import Animated, {
	Easing,
	ReduceMotion,
	useAnimatedStyle,
	useSharedValue,
	withTiming,
} from "react-native-reanimated";
import { type ProgressProps, progressLayout } from "./progress-layout";
import { useTheme } from "./theme";
import { corners, motion, progressColors } from "./tokens";
import { useMotion } from "./use-motion";

export const Progress = (props: ProgressProps): ReactElement => {
	const { label, value, max } = props;
	const { fraction, height, track, fill } = progressLayout(useTheme(), props);
	const canAnimate = useMotion();
	const percent = fraction * 100;
	const progress = useSharedValue(percent);
	useEffect((): void => {
		progress.set(
			withTiming(percent, {
				duration: canAnimate ? motion.duration.slow : motion.duration.instant,
				easing: Easing.bezier(...motion.easing.out),
				reduceMotion: ReduceMotion.System,
			}),
		);
	}, [canAnimate, percent, progress]);
	const progressStyle = useAnimatedStyle(() => ({
		width: `${progress.get()}%`,
	}));
	return (
		<View
			accessibilityRole="progressbar"
			accessibilityLabel={label}
			accessibilityValue={{ min: 0, max, now: value }}
			style={{
				height,
				backgroundColor: track,
				borderRadius: corners.pill,
				overflow: "hidden",
			}}
		>
			<Animated.View
				style={[
					{
						height: "100%",
						backgroundColor: fill,
						borderRadius: corners.pill,
						overflow: "hidden",
					},
					progressStyle,
				]}
			>
				{fill ? undefined : (
					<LinearGradient
						colors={progressColors}
						start={{ x: 0, y: 0 }}
						end={{ x: 1, y: 0 }}
						style={{ flex: 1 }}
					/>
				)}
			</Animated.View>
		</View>
	);
};
