import type { EventResponse } from "./app-types";

type Index = Map<string, Map<string, EventResponse>>;
const indexes = new WeakMap<readonly EventResponse[], Index>();
const responseIndex = (responses: readonly EventResponse[]): Index => {
	const existing = indexes.get(responses);
	if (existing) return existing;
	const index: Index = new Map();
	for (const response of responses) {
		const people =
			index.get(response.eventId) ?? new Map<string, EventResponse>();
		if (!people.has(response.personId)) people.set(response.personId, response);
		index.set(response.eventId, people);
	}
	indexes.set(responses, index);
	return index;
};
export const indexedEventResponse = (
	responses: readonly EventResponse[],
	eventId: string,
	personId: string,
): EventResponse | undefined =>
	responseIndex(responses).get(eventId)?.get(personId);
export const attendingCount = (
	responses: readonly EventResponse[],
	eventId: string,
): number => {
	const people = responseIndex(responses).get(eventId);
	if (!people) return 0;
	let count = 0;
	for (const person of people.values()) {
		if (person.response === "going") count++;
	}
	return count;
};
export const eventAtCapacity = (
	responses: readonly EventResponse[],
	eventId: string,
	capacity?: number,
): boolean => {
	if (capacity === undefined) return false;
	if (capacity <= 0) return true;
	const people = responseIndex(responses).get(eventId);
	if (!people || people.size < capacity) return false;
	let reserved = 0;
	for (const person of people.values()) {
		if (person.response === "going" || person.seriesExpected) reserved++;
		if (reserved >= capacity) return true;
	}
	return false;
};
