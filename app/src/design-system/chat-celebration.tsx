import { motionEffects } from "@uwhclub/design-system/tokens";
import { type ExpoWebGLRenderingContext, GLView } from "expo-gl";
import {
	type ReactElement,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { PixelRatio, StyleSheet, View } from "react-native";
import Animated, {
	Easing,
	ReduceMotion,
	useAnimatedStyle,
	useSharedValue,
	withTiming,
} from "react-native-reanimated";
import { createCelebrationRenderer } from "./celebration-renderer";
import type { CelebrationKind } from "./celebration-scene";
import { motion } from "./tokens";
import { useMotion } from "./use-motion";
import { useScreenActive } from "./use-screen-active";

const night = "#07070C";
const composerReach = 160;

export const ChatCelebration = ({
	kind,
	onFinish,
}: {
	kind: CelebrationKind;
	onFinish: () => void;
}): ReactElement => {
	const animate = useMotion();
	const active = useScreenActive();
	const still = useRef(!animate);
	const [leaving, setLeaving] = useState(false);
	const [size, setSize] = useState({ width: 0, height: 0 });
	const scale = Math.min(1, 2 / PixelRatio.get());
	const stop = useRef<(() => void) | undefined>(undefined);
	const opacity = useSharedValue(0);
	useEffect((): void => {
		if (!active) onFinish();
	}, [active, onFinish]);
	useEffect(() => {
		const leave = setTimeout(
			(): void => setLeaving(true),
			motionEffects.chatCelebration - motion.duration.extended,
		);
		const finish = setTimeout(onFinish, motionEffects.chatCelebration);
		return (): void => {
			clearTimeout(leave);
			clearTimeout(finish);
			stop.current?.();
			stop.current = undefined;
		};
	}, [onFinish]);
	useEffect((): void => {
		opacity.set(
			withTiming(leaving ? 0 : 1, {
				duration: leaving ? motion.duration.extended : motion.duration.slow,
				easing: Easing.bezier(...motion.easing.out),
				reduceMotion: ReduceMotion.Never,
			}),
		);
	}, [leaving, opacity]);
	const start = useCallback(
		(gl: ExpoWebGLRenderingContext): void => {
			try {
				const renderer = createCelebrationRenderer(
					gl,
					kind,
					Math.min(2, PixelRatio.get()),
				);
				const state = { frame: 0, began: performance.now() };
				const render = (now: number): void => {
					renderer.draw(Math.max(0, now - state.began) / 1000, still.current);
					gl.flush();
					gl.endFrameEXP();
					if (!still.current) state.frame = requestAnimationFrame(render);
				};
				stop.current = (): void => {
					cancelAnimationFrame(state.frame);
					renderer.dispose();
				};
				render(state.began);
			} catch (error) {
				console.warn("Celebration could not start.", error);
				onFinish();
			}
		},
		[kind, onFinish],
	);
	const fade = useAnimatedStyle(() => ({ opacity: opacity.get() }));
	return (
		<Animated.View
			pointerEvents="none"
			accessible={false}
			accessibilityElementsHidden
			importantForAccessibility="no-hide-descendants"
			aria-hidden
			onLayout={({ nativeEvent: { layout } }): void =>
				setSize({ width: layout.width, height: layout.height })
			}
			style={[
				StyleSheet.absoluteFill,
				{
					bottom: -composerReach,
					overflow: "hidden",
					backgroundColor: night,
				},
				fade,
			]}
		>
			{size.width > 0 && size.height > composerReach ? (
				<View
					style={{
						width: size.width * scale,
						height: size.height * scale,
						transform: [{ scale: 1 / scale }],
						transformOrigin: "top left",
					}}
				>
					<GLView
						style={StyleSheet.absoluteFill}
						msaaSamples={0}
						onContextCreate={start}
					/>
				</View>
			) : undefined}
		</Animated.View>
	);
};
