import { afterAll } from "bun:test";

export const restoreFetchAfterSuite = (): void => {
	const original = Object.getOwnPropertyDescriptor(globalThis, "fetch");
	afterAll((): void => {
		if (original) Object.defineProperty(globalThis, "fetch", original);
	});
};
