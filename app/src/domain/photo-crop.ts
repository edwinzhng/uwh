export type PhotoSource = { uri: string; width: number; height: number };
export type PhotoCrop = { x: number; y: number; zoom: number };
export type CropRectangle = {
	originX: number;
	originY: number;
	width: number;
	height: number;
};
export const defaultPhotoCrop: PhotoCrop = { x: 0.5, y: 0.5, zoom: 1 };
export const clampPhotoCrop = (crop: PhotoCrop): PhotoCrop => {
	"worklet";
	return {
		x: Math.min(1, Math.max(0, crop.x)),
		y: Math.min(1, Math.max(0, crop.y)),
		zoom: Math.min(3, Math.max(1, crop.zoom)),
	};
};
export const photoCropRectangle = (
	source: Pick<PhotoSource, "width" | "height">,
	input: PhotoCrop,
): CropRectangle => {
	if (
		![source.width, source.height, input.x, input.y, input.zoom].every(
			Number.isFinite,
		) ||
		source.width < 1 ||
		source.height < 1
	)
		throw new Error("This photo could not be opened. Choose another photo.");
	const crop = clampPhotoCrop(input);
	const side = Math.max(
		1,
		Math.floor(Math.min(source.width, source.height) / crop.zoom),
	);
	return {
		originX: Math.round((source.width - side) * crop.x),
		originY: Math.round((source.height - side) * crop.y),
		width: side,
		height: side,
	};
};
export const movePhotoCrop = (
	source: Pick<PhotoSource, "width" | "height">,
	crop: PhotoCrop,
	dx: number,
	dy: number,
	viewport: number,
): PhotoCrop => {
	"worklet";
	if (viewport <= 0 || !Number.isFinite(dx) || !Number.isFinite(dy))
		return crop;
	const side = Math.min(source.width, source.height) / crop.zoom;
	const horizontal = ((source.width - side) * viewport) / side;
	const vertical = ((source.height - side) * viewport) / side;
	return clampPhotoCrop({
		...crop,
		x: horizontal > 0 ? crop.x - dx / horizontal : crop.x,
		y: vertical > 0 ? crop.y - dy / vertical : crop.y,
	});
};

export const zoomPhotoCrop = (
	source: Pick<PhotoSource, "width" | "height">,
	crop: PhotoCrop,
	zoom: number,
	focusX = 0.5,
	focusY = 0.5,
): PhotoCrop => {
	"worklet";
	if (
		!Number.isFinite(zoom) ||
		!Number.isFinite(focusX) ||
		!Number.isFinite(focusY)
	)
		return crop;
	const next = clampPhotoCrop({ ...crop, zoom });
	const size = Math.min(source.width, source.height);
	const previous = size / crop.zoom;
	const side = size / next.zoom;
	return clampPhotoCrop({
		zoom: next.zoom,
		x:
			source.width > side
				? ((source.width - previous) * crop.x + (previous - side) * focusX) /
					(source.width - side)
				: 0.5,
		y:
			source.height > side
				? ((source.height - previous) * crop.y + (previous - side) * focusY) /
					(source.height - side)
				: 0.5,
	});
};
