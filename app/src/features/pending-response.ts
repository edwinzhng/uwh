import { atom, type WritableAtom } from "jotai";
import type { EventResponse } from "../domain/app-types";

type Request = { reply: EventResponse; save: () => Promise<boolean> };
const responses = atom<ReadonlyMap<string, Request>>(new Map());
const sameChoice = (a: EventResponse, b: EventResponse): boolean =>
	a.response === b.response &&
	JSON.stringify(a.partIds) === JSON.stringify(b.partIds) &&
	JSON.stringify(a.declinedPartIds) === JSON.stringify(b.declinedPartIds);

export const pendingResponse = (
	key: string,
): WritableAtom<
	EventResponse | undefined,
	[reply: EventResponse, save: Request["save"]],
	Promise<void>
> =>
	atom(
		(get) => get(responses).get(key)?.reply,
		async (
			get,
			set,
			reply: EventResponse,
			save: Request["save"],
		): Promise<void> => {
			const active = get(responses).get(key);
			if (active && sameChoice(active.reply, reply)) return;
			const request = { reply, save };
			set(responses, (current) => new Map(current).set(key, request));
			if (active) return;
			try {
				let current = request;
				while (true) {
					if (!(await current.save()))
						throw new Error("Could not save your response. Try again.");
					const latest = get(responses).get(key);
					if (
						!latest ||
						latest === current ||
						sameChoice(latest.reply, current.reply)
					)
						return;
					current = latest;
				}
			} finally {
				set(responses, (current) => {
					const next = new Map(current);
					next.delete(key);
					return next;
				});
			}
		},
	);
