import { expect, test } from "bun:test";
import { createStore } from "jotai";
import type { EventResponse } from "../src/domain/app-types";
import { partResponse } from "../src/domain/schedule-agenda";
import { pendingResponse } from "../src/features/pending-response";

const reply: EventResponse = {
	eventId: "practice",
	personId: "one",
	attendance: "unmarked",
	response: "going",
	partIds: ["training"],
	declinedPartIds: ["hockey"],
};
test("pending replies appear immediately across controls and block a second write until confirmation", async (): Promise<void> => {
	const store = createStore(),
		first = pendingResponse("one"),
		second = pendingResponse("one"),
		other = pendingResponse("two");
	const result = Promise.withResolvers<boolean>();
	const saving = store.set(first, reply, () => result.promise);
	const shown = store.get(second);
	if (!shown) throw new Error("No pending response");
	expect(partResponse(shown, "training")).toBe("going");
	expect(partResponse(shown, "hockey")).toBe("unavailable");
	expect(store.get(other)).toBeUndefined();
	await store.set(second, reply, async () => {
		throw new Error("Duplicate save");
	});
	expect(store.get(first)).toEqual(reply);
	result.resolve(true);
	await saving;
	expect(store.get(second)).toBeUndefined();
});
test("a rejected response clears the local choice and permits retry", async (): Promise<void> => {
	const store = createStore(),
		request = pendingResponse("one");
	await expect(store.set(request, reply, async () => false)).rejects.toThrow(
		"Could not save",
	);
	expect(store.get(request)).toBeUndefined();
	await expect(
		store.set(request, reply, async () => {
			throw new Error("Offline");
		}),
	).rejects.toThrow("Offline");
	expect(store.get(request)).toBeUndefined();
	await store.set(request, reply, async () => true);
	expect(store.get(request)).toBeUndefined();
});
