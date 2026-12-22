import { expect, test } from "bun:test";
import { loadNativeComponent } from "../src/platform/load-native-component";

test("missing native menu modules never execute their throwing import and use the shared fallback", (): void => {
	const calls: string[] = [];
	expect(
		loadNativeComponent(false, () => {
			calls.push("loaded");
			throw new Error("Cannot find native module ExpoUI");
		}),
	).toBeUndefined();
	expect(calls).toEqual([]);
	expect(
		loadNativeComponent(true, () => {
			throw new Error("Native menu incompatible");
		}),
	).toBeUndefined();
	const component = { name: "NativeMenu" };
	expect(loadNativeComponent(true, () => component)).toBe(component);
});
