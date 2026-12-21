import { expect, test } from "bun:test";
import {
	fitnessHistory,
	fitnessHistoryLimit,
	fitnessTrend,
} from "../src/domain/personal-fitness";

test("personal history and comparison charts use the same newest results in display order", () => {
	const rows = Array.from({ length: fitnessHistoryLimit + 1 }, (_, index) => ({
		sessionId: String(index),
		date: "2026-12-01",
		value: index,
		notes: "private",
	}));
	const history = fitnessHistory(rows);
	const trend = fitnessTrend(rows);
	expect(history.limited).toBe(true);
	expect(trend.limited).toBe(true);
	expect(history.history).toEqual(rows.slice(0, -1));
	expect(trend.points).toEqual(
		history.history.map(({ date, value }) => ({ date, value })).reverse(),
	);
	expect(fitnessHistory(history.history).limited).toBe(false);
	expect(fitnessTrend(history.history).limited).toBe(false);
});
