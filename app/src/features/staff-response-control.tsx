import type { ReactElement } from "react";
import { useApp } from "../demo/app-state";
import { Stack, Text } from "../design-system";
import { eventResponse } from "../domain/app-rules";
import type { ClubEvent } from "../domain/app-types";
import { eventAtCapacity } from "../domain/response-index";
import { QuickResponseButtons } from "./quick-response-buttons";
import { useFormTask } from "./use-form-task";

export const StaffResponseControl = ({
	event,
	personId,
	name,
}: {
	event: ClubEvent;
	personId: string;
	name: string;
}): ReactElement => {
	const { data, dispatch } = useApp();
	const task = useFormTask();
	const current = eventResponse(data, event.id, personId);
	const full = eventAtCapacity(data.responses, event.id, event.capacity);
	const respond = (going: boolean): void => {
		if (event.cancelled || task.busy) return;
		if (
			(going &&
				(current.response === "going" || current.response === "waiting")) ||
			(!going && current.response === "unavailable")
		)
			return;
		void task.submit(
			() => undefined,
			async (): Promise<void> => {
				const saved = await dispatch({
					type: "respond",
					eventId: event.id,
					personId,
					response: going ? "going" : "unavailable",
				});
				if (!saved) throw new Error("Couldn’t save RSVP. Try again.");
			},
		);
	};
	return (
		<Stack gap="xxs">
			<QuickResponseButtons
				name={name}
				response={current.response}
				full={full}
				disabled={event.cancelled || task.busy}
				onRespond={respond}
			/>
			{task.error ? (
				<Text variant="caption" tone="danger">
					{task.error}
				</Text>
			) : undefined}
		</Stack>
	);
};
