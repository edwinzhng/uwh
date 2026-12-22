import { type ReactElement, useCallback, useMemo, useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
	useAnimatedStyle,
	useSharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { movePhotoCrop, zoomPhotoCrop } from "../domain/photo-crop";
import { cropHint, PhotoCropFrame } from "./photo-crop-frame";
import { adjustCrop, type PhotoCropProps } from "./photo-crop-input";
import { Stack } from "./stack";
import { Text } from "./text";
import { useTheme } from "./theme";
import { corners, geometry } from "./tokens";

export const PhotoCropView = ({
	source,
	crop,
	isDisabled,
	onChange,
}: PhotoCropProps): ReactElement => {
	const { width, height, uri } = source;
	const theme = useTheme();
	const [viewport, setViewport] = useState<number>(geometry.chart);
	const size = useMemo(() => ({ width, height }), [width, height]);
	const draft = useSharedValue(crop);
	const focus = useSharedValue({ x: 0, y: 0 });
	const adjust = useCallback(
		(action: string, x?: number, y?: number): void => {
			if (isDisabled) return;
			const next = adjustCrop(source, draft.get(), action, x, y);
			draft.set(next);
			onChange(next);
		},
		[draft, isDisabled, onChange, source],
	);
	const gesture = useMemo(() => {
		const commit = (): void => {
			"worklet";
			scheduleOnRN(onChange, draft.get());
		};
		const pan = Gesture.Pan()
			.enabled(!isDisabled)
			.minDistance(1)
			.maxPointers(1)
			.onChange((event): void => {
				if (event.numberOfPointers === 1)
					draft.set(
						movePhotoCrop(
							size,
							draft.get(),
							event.changeX,
							event.changeY,
							viewport,
						),
					);
			})
			.onEnd(commit);
		const pinch = Gesture.Pinch()
			.enabled(!isDisabled)
			.onStart((event): void => {
				focus.set({ x: event.focalX, y: event.focalY });
			})
			.onChange((event): void => {
				const previous = focus.get();
				const current = draft.get();
				const next = zoomPhotoCrop(
					size,
					current,
					current.zoom * event.scaleChange,
					previous.x / viewport,
					previous.y / viewport,
				);
				draft.set(
					movePhotoCrop(
						size,
						next,
						event.focalX - previous.x,
						event.focalY - previous.y,
						viewport,
					),
				);
				focus.set({ x: event.focalX, y: event.focalY });
			})
			.onEnd(commit);
		return Gesture.Simultaneous(pan, pinch);
	}, [draft, focus, isDisabled, onChange, size, viewport]);
	const scale = viewport / Math.min(width, height);
	const imageWidth = width * scale;
	const imageHeight = height * scale;
	const imageStyle = useAnimatedStyle(() => {
		const current = draft.get();
		return {
			transform: [
				{
					translateX:
						(0.5 - current.x) * (imageWidth * current.zoom - viewport),
				},
				{
					translateY:
						(0.5 - current.y) * (imageHeight * current.zoom - viewport),
				},
				{ scale: current.zoom },
			],
		};
	});
	return (
		<Stack gap="xs">
			<PhotoCropFrame crop={crop} isDisabled={isDisabled} adjust={adjust}>
				<GestureDetector gesture={gesture} touchAction="none">
					<View
						collapsable={false}
						onLayout={(event): void => {
							const measured = event.nativeEvent.layout.width;
							if (measured > 0) setViewport(measured);
						}}
						style={{
							width: "100%",
							maxWidth: geometry.messageImage,
							aspectRatio: 1,
							alignSelf: "center",
							overflow: "hidden",
							borderRadius: corners.pill,
							backgroundColor: theme.background.secondary,
						}}
					>
						<Animated.View
							pointerEvents="none"
							style={[
								{
									position: "absolute",
									width: imageWidth,
									height: imageHeight,
									left: (viewport - imageWidth) / 2,
									top: (viewport - imageHeight) / 2,
								},
								imageStyle,
							]}
						>
							<Image
								resizeMode="stretch"
								style={StyleSheet.absoluteFill}
								source={{ uri }}
								accessible={false}
							/>
						</Animated.View>
					</View>
				</GestureDetector>
			</PhotoCropFrame>
			<Text variant="caption" align="center" tone="secondary">
				{cropHint}
			</Text>
		</Stack>
	);
};
