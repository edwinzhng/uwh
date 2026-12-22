import { expect, test } from "bun:test";
import {
	edgeFadeLocations,
	headerBackdropInsets,
	messageFadeLocations,
} from "../src/design-system/edge-fade";

test("toolbar blur covers the safe area and fades entirely inside the bar", (): void => {
	for (const bar of [44, 60, 88])
		for (const safe of [0, 20, 59]) {
			const tail = 16;
			for (const edge of ["top", "bottom"] as const) {
				const { top, bottom } = headerBackdropInsets(safe, edge);
				const height = bar - top - bottom;
				const [start, middle, end] = edgeFadeLocations(height, tail, edge);
				expect(height).toBe(bar + safe);
				if (edge === "top") {
					expect(top + middle * height).toBeCloseTo(bar - tail);
					expect(top + end * height).toBe(bar);
				} else {
					expect(top + start * height).toBe(0);
					expect(top + middle * height).toBeCloseTo(tail);
				}
			}
		}
});
test("message fades remain confined to their own viewport through keyboard resizing and short layouts", (): void => {
	for (const height of [0, 8, 24, 100, 500, 900]) {
		const stops = messageFadeLocations(height, 12);
		expect(stops.at(0)).toBe(0);
		expect(stops.at(-1)).toBe(1);
		expect(
			stops.every(
				(value, index) =>
					value >= 0 &&
					value <= 1 &&
					(index === 0 || value >= (stops.at(index - 1) ?? 0)),
			),
		).toBe(true);
		if (height >= 24) expect((stops.at(1) ?? 0) * height).toBeCloseTo(12);
	}
});
