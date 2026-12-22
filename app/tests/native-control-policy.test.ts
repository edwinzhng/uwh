import { expect, test } from "bun:test";
import {
	buttonGlassStyle,
	nativeSegmentIndex,
} from "../src/design-system/native-control-policy";

test("glass keeps RSVP selection and primary contrast without stacking toolbar effects", (): void => {
	for (const action of ["rsvp-yes", "rsvp-no"] as const) {
		expect(buttonGlassStyle(action, "compact", false, true)).toBe("tinted");
		expect(buttonGlassStyle(action, "compact", false, false)).toBe("neutral");
	}
	expect(buttonGlassStyle("solid", "standard", false)).toBe("tinted");
	expect(buttonGlassStyle("danger", "standard", false)).toBe("tinted");
	expect(buttonGlassStyle("secondary", "standard", false)).toBe("neutral");
	expect(
		buttonGlassStyle("secondary", "standard", false, true),
	).toBeUndefined();
	expect(buttonGlassStyle("secondary", "inline", false)).toBeUndefined();
	expect(buttonGlassStyle("solid", "standard", true)).toBeUndefined();
	expect(buttonGlassStyle("ghost", "standard", false)).toBeUndefined();
});

test("short enabled text choices use the matching segment and retain the custom control for unsupported states", (): void => {
	const balanced = { value: "auto", label: "Balanced" };
	const manual = { value: "manual", label: "Manual" };
	const options = [balanced, manual];
	expect(nativeSegmentIndex(options, "auto", 1)).toBe(0);
	expect(nativeSegmentIndex(options, "manual", 1)).toBe(1);
	expect(nativeSegmentIndex(options, "other", 1)).toBeUndefined();
	expect(nativeSegmentIndex(options, "manual", 1.5)).toBeUndefined();
	expect(
		nativeSegmentIndex([...options, ...options], "auto", 1),
	).toBeUndefined();
	for (const extra of [
		{ count: 0 },
		{ isDisabled: true },
		{ icon: "plus" },
		{ label: "Long practice name" },
	]) {
		expect(
			nativeSegmentIndex([{ ...balanced, ...extra }, manual], "manual", 1),
		).toBeUndefined();
	}
});
