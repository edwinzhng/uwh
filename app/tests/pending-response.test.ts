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

test("a change on another screen stays selected while saves are serialized", async (): Promise<void> => {
	const store = createStore(),
		home = pendingResponse("player"),
		schedule = pendingResponse("player");
	const waiting = Promise.withResolvers<boolean>();
	const next = Promise.withResolvers<boolean>();
	const final = { ...reply, partIds: undefined, declinedPartIds: [] };
	const writes: string[] = [];
	const run = store.set(home, reply, () => {
		writes.push("training");
		return waiting.promise;
	});
	await store.set(
		schedule,
		{
			...reply,
			response: "unavailable",
			partIds: undefined,
			declinedPartIds: ["training", "hockey"],
		},
		async () => {
			writes.push("neither");
			return true;
		},
	);
	await store.set(home, final, () => {
		writes.push("both");
		return next.promise;
	});
	expect(writes).toEqual(["training"]);
	expect(store.get(schedule)).toEqual(final);
	waiting.resolve(true);
	await Promise.resolve();
	expect(writes).toEqual(["training", "both"]);
	expect(store.get(home)).toEqual(final);
	next.resolve(true);
	await run;
	expect(store.get(schedule)).toBeUndefined();
});
test("quickly returning to the in-flight RSVP avoids a redundant write", async (): Promise<void> => {
	const store = createStore(),
		request = pendingResponse("player");
	const waiting = Promise.withResolvers<boolean>();
	const saving = store.set(request, reply, () => waiting.promise);
	const extra = async (): Promise<boolean> => {
		throw new Error("Redundant save");
	};
	await store.set(
		request,
		{ ...reply, partIds: undefined, declinedPartIds: [] },
		extra,
	);
	await store.set(request, { ...reply }, extra);
	waiting.resolve(true);
	await saving;
	expect(store.get(request)).toBeUndefined();
});
test("a failed follow-up clears the preview and permits a retry", async (): Promise<void> => {
	const store = createStore(),
		request = pendingResponse("player");
	const waiting = Promise.withResolvers<boolean>();
	const saving = store.set(request, reply, () => waiting.promise);
	await store.set(
		request,
		{ ...reply, partIds: undefined, declinedPartIds: [] },
		async () => false,
	);
	waiting.resolve(true);
	await expect(saving).rejects.toThrow("Could not save");
	expect(store.get(request)).toBeUndefined();
	await store.set(request, reply, async () => true);
	expect(store.get(request)).toBeUndefined();
});
