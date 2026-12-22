import type { ReactElement, ReactNode } from "react";
import { Pressable, View } from "react-native";
import { GestureDetector } from "react-native-gesture-handler";
import Animated from "react-native-reanimated";
import type { HomeCardId } from "../domain/home-layout";
import { Button } from "./button";
import { GlassBackdrop } from "./glass-backdrop";
import { HomeCardEditPreview } from "./home-card-edit-preview";
import { Icon } from "./icon";
import { IconButton } from "./icon-button-base";
import { Row } from "./row";
import { Text } from "./text";
import { corners, geometry, space } from "./tokens";
import { type HomeCardReorder, useHomeCardDrag } from "./use-home-card-reorder";
import { useNativeGlass } from "./use-native-glass";

type Props = {
	label: string;
	editing: boolean;
	busy: boolean;
	canMoveUp: boolean;
	canMoveDown: boolean;
	onEdit: () => void;
	onRemove: () => void;
	onMove: (direction: -1 | 1) => void;
	id: HomeCardId;
	reorder: HomeCardReorder;
	onDrop: (target: HomeCardId) => void;
	children: ReactNode;
};
export const HomeCardFrame = (props: Props): ReactElement =>
	props.editing ? (
		<EditingHomeCard {...props} />
	) : (
		<Pressable
			accessible={false}
			style={{ paddingBottom: space.sm }}
			onLongPress={props.onEdit}
			delayLongPress={550}
		>
			{props.children}
		</Pressable>
	);

const EditingHomeCard = ({
	label,
	busy,
	canMoveDown,
	canMoveUp,
	onRemove,
	onMove,
	id,
	reorder,
	onDrop,
	children,
}: Props): ReactElement => {
	const glass = useNativeGlass();
	const enabled = !busy && (canMoveUp || canMoveDown);
	const { pan, style, measure } = useHomeCardDrag(reorder, id, enabled, onDrop);
	return (
		<Animated.View
			onLayout={(event): void => measure(event.nativeEvent.layout.height)}
			style={[{ paddingBottom: space.sm }, style]}
		>
			<View style={{ paddingHorizontal: space.xs, paddingBottom: space.xxs }}>
				<Row justify="between" gap="xs">
					<Button
						label={`Remove ${label}`}
						icon="trash"
						variant="secondary"
						round
						isDisabled={busy}
						onPress={onRemove}
					/>
					<Text variant="small" tone="secondary">
						{label}
					</Text>
					<Row gap="none">
						{glass ? (
							<GlassBackdrop material="floating" radius={corners.pill} />
						) : undefined}
						<IconButton
							label={`Move ${label} up`}
							icon="arrowUp"
							isDisabled={busy || !canMoveUp}
							onPress={(): void => onMove(-1)}
						/>
						<IconButton
							label={`Move ${label} down`}
							icon="arrowDown"
							isDisabled={busy || !canMoveDown}
							onPress={(): void => onMove(1)}
						/>
						<GestureDetector gesture={pan}>
							<View
								collapsable={false}
								aria-hidden
								style={{
									width: geometry.touch,
									height: geometry.touch,
									alignItems: "center",
									justifyContent: "center",
									cursor: enabled ? "pointer" : "auto",
								}}
							>
								<Icon name="menu" tone="secondary" />
							</View>
						</GestureDetector>
					</Row>
				</Row>
			</View>
			<HomeCardEditPreview>{children}</HomeCardEditPreview>
		</Animated.View>
	);
};
