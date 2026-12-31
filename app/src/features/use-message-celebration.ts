import { useCallback, useEffect, useRef, useState } from "react";
import {
	type PendingCelebration,
	pendingCelebration,
} from "../domain/message-celebration";
import type { ThreadMessage } from "../domain/messaging";

export const useMessageCelebration = (
	messages: ThreadMessage[],
	readThrough: number,
	latestVisible: boolean,
): { active?: PendingCelebration; finish: () => void } => {
	const seenThrough = useRef(readThrough);
	const [active, setActive] = useState<PendingCelebration>();
	useEffect((): void => {
		if (!latestVisible) return;
		const next = pendingCelebration(messages, seenThrough.current);
		seenThrough.current = Math.max(
			seenThrough.current,
			messages.at(0)?.createdAt ?? 0,
		);
		if (next) setActive(next);
	}, [messages, latestVisible]);
	const finish = useCallback((): void => setActive(undefined), []);
	return { active, finish };
};
