import type { ReactElement } from "react";
import { View } from "react-native";
import type { PhotoCropInputProps } from "./photo-crop-input";

export const cropHint = "Drag to move · Pinch to zoom";

export const PhotoCropFrame = ({
	children,
	crop,
	isDisabled,
	adjust,
}: PhotoCropInputProps): ReactElement => (
	<View
		accessible
		accessibilityRole="adjustable"
		accessibilityLabel="Adjust photo"
		accessibilityHint={cropHint}
		accessibilityState={{ disabled: isDisabled }}
		accessibilityValue={{
			min: 100,
			max: 300,
			now: Math.round(crop.zoom * 100),
			text: `${Math.round(crop.zoom * 100)}%`,
		}}
		accessibilityActions={[
			{ name: "increment", label: "Zoom in" },
			{ name: "decrement", label: "Zoom out" },
			{ name: "left", label: "Move left" },
			{ name: "right", label: "Move right" },
			{ name: "up", label: "Move up" },
			{ name: "down", label: "Move down" },
			{ name: "reset", label: "Reset crop" },
		]}
		onAccessibilityAction={(event): void =>
			adjust(event.nativeEvent.actionName)
		}
	>
		{children}
	</View>
);
