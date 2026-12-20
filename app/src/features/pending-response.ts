import { atom, type WritableAtom } from "jotai";
import type { EventResponse } from "../domain/app-types";

const responses = atom<ReadonlyMap<string, EventResponse>>(new Map());
export const pendingResponse = (
	key: string,
): WritableAtom<
	EventResponse | undefined,
	[reply: EventResponse, save: () => Promise<boolean>],
	Promise<void>
> =>
	atom(
		(get) => get(responses).get(key),
		async (
			get,
			set,
			reply: EventResponse,
			save: () => Promise<boolean>,
		): Promise<void> => {
			if (get(responses).has(key)) return;
			set(responses, (current) => new Map(current).set(key, reply));
			try {
				if (!(await save()))
					throw new Error("Could not save your response. Try again.");
			} finally {
				set(responses, (current) => {
					const next = new Map(current);
					next.delete(key);
					return next;
				});
			}
		},
	);
