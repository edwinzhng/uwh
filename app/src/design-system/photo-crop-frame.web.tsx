import { type ReactElement, useEffect, useRef } from "react";
import type { PhotoCropInputProps } from "./photo-crop-input";
import { geometry } from "./tokens";

export const cropHint = "Drag to move · Pinch or scroll to zoom";
const keys: Record<string, string> = {
	ArrowLeft: "left",
	ArrowRight: "right",
	ArrowUp: "up",
	ArrowDown: "down",
	"+": "increment",
	"=": "increment",
	"-": "decrement",
	Home: "reset",
};

export const PhotoCropFrame = ({
	children,
	crop,
	isDisabled,
	adjust,
}: PhotoCropInputProps): ReactElement => {
	const frame = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const element = frame.current;
		if (!element || isDisabled) return;
		const wheel = (event: WheelEvent): void => {
			if (!event.deltaY || event.metaKey) return;
			event.preventDefault();
			const box = element.getBoundingClientRect();
			adjust(
				event.deltaY < 0 ? "increment" : "decrement",
				(event.clientX - box.left) / box.width,
				(event.clientY - box.top) / box.height,
			);
		};
		element.addEventListener("wheel", wheel, { passive: false });
		return (): void => element.removeEventListener("wheel", wheel);
	}, [adjust, isDisabled]);
	return (
		<div
			ref={frame}
			role="slider"
			aria-label="Adjust photo"
			aria-description="Use arrow keys to move, plus or minus to zoom, and Home to reset."
			aria-valuemin={100}
			aria-valuemax={300}
			aria-valuenow={Math.round(crop.zoom * 100)}
			aria-valuetext={`${Math.round(crop.zoom * 100)}%`}
			aria-disabled={isDisabled}
			tabIndex={isDisabled ? -1 : 0}
			style={{
				width: "100%",
				maxWidth: geometry.messageImage,
				alignSelf: "center",
				borderRadius: "50%",
				touchAction: "none",
				userSelect: "none",
				cursor: isDisabled ? "auto" : "grab",
			}}
			onKeyDown={(event): void => {
				const action = keys[event.key];
				if (
					!action ||
					isDisabled ||
					event.metaKey ||
					event.ctrlKey ||
					event.altKey
				)
					return;
				event.preventDefault();
				adjust(action);
			}}
		>
			{children}
		</div>
	);
};
