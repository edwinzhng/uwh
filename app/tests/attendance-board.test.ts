import { expect, test } from "bun:test";
import {
	attendanceBoardLabels,
	attendanceBoardSection,
} from "../src/domain/attendance-board";

test("manage attendance groups waitlisted players with Going and keeps unanswered separate", (): void => {
	expect(attendanceBoardSection("going")).toBe("going");
	expect(attendanceBoardSection("waiting")).toBe("going");
	expect(attendanceBoardSection("unanswered")).toBe("unanswered");
	expect(attendanceBoardSection("unavailable")).toBe("unavailable");
	expect(attendanceBoardLabels.unanswered).toBe("No reply");
});
