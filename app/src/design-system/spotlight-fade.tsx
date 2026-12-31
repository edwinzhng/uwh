import { type ReactElement, type ReactNode, useEffect } from "react";
import Animated, {
	Easing,
	ReduceMotion,
	useAnimatedStyle,
	useSharedValue,
	withTiming,
} from "react-native-reanimated";
import { motion } from "./tokens";

const dimmedOpacity = 0.28;

export const SpotlightFade = ({
	dimmed,
	children,
}: {
	dimmed: boolean;
	children: ReactNode;
}): ReactElement => {
	const opacity = useSharedValue(dimmed ? dimmedOpacity : 1);
	useEffect((): void => {
		opacity.set(
			withTiming(dimmed ? dimmedOpacity : 1, {
				duration: motion.duration.slow,
				easing: Easing.bezier(...motion.easing.out),
				reduceMotion: ReduceMotion.Never,
			}),
		);
	}, [dimmed, opacity]);
	const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));
	return <Animated.View style={style}>{children}</Animated.View>;
};
