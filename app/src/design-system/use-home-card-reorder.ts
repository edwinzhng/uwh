import { useCallback, useLayoutEffect, useMemo, useRef } from "react";
import type { ViewStyle } from "react-native";
import { Gesture } from "react-native-gesture-handler";
import {
	cancelAnimation,
	ReduceMotion,
	type SharedValue,
	useAnimatedReaction,
	useAnimatedStyle,
	useSharedValue,
	withSpring,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import {
	type HomeCardHeights,
	type HomeCardId,
	homeCardDropTarget,
	homeCardOffsets,
} from "../domain/home-layout";
import { motion, space } from "./tokens";
import { useMotion } from "./use-motion";

type Preview = {
	id: HomeCardId;
	target?: HomeCardId;
	offsets: Partial<Record<HomeCardId, number>>;
	committed?: boolean;
};

export type HomeCardReorder = {
	order: readonly HomeCardId[];
	heights: SharedValue<HomeCardHeights>;
	preview: SharedValue<Preview | undefined>;
};

export const useHomeCardReorder = (
	order: readonly HomeCardId[],
): HomeCardReorder => {
	const heights = useSharedValue<HomeCardHeights>({});
	const preview = useSharedValue<Preview | undefined>(undefined);
	const previous = useRef(order);
	useLayoutEffect(() => {
		const before = previous.current;
		previous.current = order;
		preview.modify((drag): Preview | undefined => {
			"worklet";
			return drag?.target &&
				!drag.committed &&
				order.length === before.length &&
				order.indexOf(drag.id) === before.indexOf(drag.target)
				? { ...drag, committed: true }
				: undefined;
		});
	}, [order, preview]);
	return useMemo(
		() => ({ order, heights, preview }),
		[order, heights, preview],
	);
};

export const useHomeCardDrag = (
	{ order, heights, preview }: HomeCardReorder,
	id: HomeCardId,
	enabled: boolean,
	onDrop: (target: HomeCardId) => void,
): {
	pan: ReturnType<typeof Gesture.Pan>;
	style: ReturnType<typeof useAnimatedStyle<ViewStyle>>;
	measure: (height: number) => void;
} => {
	const animate = useMotion();
	const startY = useSharedValue(0);
	const y = useSharedValue(0);
	const latest = useRef({ enabled, order, onDrop });
	latest.current = { enabled, order, onDrop };
	const finish = useCallback(
		(target: HomeCardId): void => {
			if (latest.current.enabled && latest.current.order === order)
				latest.current.onDrop(target);
		},
		[order],
	);
	const measure = useCallback(
		(height: number): void => {
			heights.modify((sizes): HomeCardHeights => {
				"worklet";
				return { ...sizes, [id]: height };
			});
		},
		[heights, id],
	);

	useAnimatedReaction(
		() => preview.get(),
		(drag, prior) => {
			if (drag?.id === id && !drag.committed) return;
			const shift = drag?.offsets[id] ?? 0;
			if (!shift && !prior?.offsets[id] && prior?.id !== id && !y.get()) return;
			if (drag?.committed && shift && !prior?.committed) y.set(y.get() - shift);
			const target = drag?.committed ? 0 : shift;
			y.set(
				animate
					? withSpring(target, {
							...motion.settle,
							reduceMotion: ReduceMotion.System,
						})
					: target,
			);
		},
	);

	const update = useCallback(
		(absoluteY: number): HomeCardId | undefined => {
			"worklet";
			const drag = preview.get();
			if (drag?.id !== id || drag.committed) return undefined;
			const distance = absoluteY - startY.get();
			y.set(distance);
			const sizes = heights.get();
			const target = homeCardDropTarget(order, sizes, id, distance);
			if (target !== drag.target)
				preview.set({
					id,
					target,
					offsets: homeCardOffsets(order, sizes, id, target),
				});
			return target;
		},
		[heights, id, order, preview, startY, y],
	);
	const pan = useMemo(
		() =>
			Gesture.Pan()
				.enabled(enabled)
				.maxPointers(1)
				.activeOffsetY([-space.xs, space.xs])
				.activeCursor("grabbing")
				.onBegin((event): void => {
					startY.set(event.absoluteY);
				})
				.onStart((event): void => {
					cancelAnimation(y);
					preview.set({ id, offsets: {} });
					update(event.absoluteY);
				})
				.onUpdate((event): void => {
					update(event.absoluteY);
				})
				.onFinalize((event, success): void => {
					const drag = preview.get();
					if (drag?.id !== id || drag.committed) return;
					const target = success ? update(event.absoluteY) : undefined;
					if (target) scheduleOnRN(finish, target);
					else preview.set(undefined);
				}),
		[enabled, finish, id, preview, startY, update, y],
	);
	const style = useAnimatedStyle<ViewStyle>(() => {
		const drag = preview.get();
		const active = drag?.id === id && !drag.committed;
		return {
			transform: [{ translateY: y.get() }],
			zIndex: active ? 10 : 0,
			opacity: active ? 0.9 : 1,
		};
	});
	return { pan, style, measure };
};
