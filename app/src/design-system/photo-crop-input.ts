import type { ReactElement } from "react";
import {
	defaultPhotoCrop,
	movePhotoCrop,
	type PhotoCrop,
	type PhotoSource,
	zoomPhotoCrop,
} from "../domain/photo-crop";

export type PhotoCropProps = {
	source: PhotoSource;
	crop: PhotoCrop;
	isDisabled: boolean;
	onChange: (value: PhotoCrop) => void;
};

export type PhotoCropInputProps = {
	children: ReactElement;
	crop: PhotoCrop;
	isDisabled: boolean;
	adjust: (action: string, focusX?: number, focusY?: number) => void;
};

export const adjustCrop = (
	source: PhotoSource,
	crop: PhotoCrop,
	action: string,
	focusX?: number,
	focusY?: number,
): PhotoCrop => {
	switch (action) {
		case "increment":
			return zoomPhotoCrop(source, crop, crop.zoom + 0.15, focusX, focusY);
		case "decrement":
			return zoomPhotoCrop(source, crop, crop.zoom - 0.15, focusX, focusY);
		case "left":
			return movePhotoCrop(source, crop, -5, 0, 100);
		case "right":
			return movePhotoCrop(source, crop, 5, 0, 100);
		case "up":
			return movePhotoCrop(source, crop, 0, -5, 100);
		case "down":
			return movePhotoCrop(source, crop, 0, 5, 100);
		case "reset":
			return defaultPhotoCrop;
		default:
			return crop;
	}
};
