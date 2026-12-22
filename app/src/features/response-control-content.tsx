import { useAtomValue, useStore } from "jotai";
import { type ReactElement, useMemo } from "react";
import { useActivePerson, useApp } from "../demo/app-state";
import { Select, Stack, Text } from "../design-system";
import { canRegister, eventResponse } from "../domain/app-rules";
import type { ClubEvent } from "../domain/app-types";
import type { Response } from "../domain/club";
import { signupState } from "../domain/event-time";
import { eventAtCapacity } from "../domain/response-index";
import { partResponse } from "../domain/schedule-agenda";
import { PartResponseControls } from "./part-response-controls";
import { pendingResponse } from "./pending-response";
import { QuickResponseButtons } from "./quick-response-buttons";
import { responseOptions } from "./response-options";
import { SectionResponsePicker } from "./section-response-picker";
import { SeriesResponseControl } from "./series-response-control";
import { useEventNow } from "./use-event-now";
import { useFormTask } from "./use-form-task";

export const ResponseControlContent = ({
	event,
	personId,
	partId,
	hideLabel = false,
	firstDivider = true,
	committed = false,
	loading = false,
	quick = false,
	compactRows = false,
}: {
	event: ClubEvent;
	personId?: string;
	partId?: string;
	hideLabel?: boolean;
	firstDivider?: boolean;
	committed?: boolean;
	loading?: boolean;
	quick?: boolean;
	compactRows?: boolean;
}): ReactElement => {
	const { data, dispatch, account, workspaceId } = useApp();
	const store = useStore();

	const activePerson = useActivePerson();
	const person =
		data.members.find((entry) => entry.id === personId) ?? activePerson;
	const task = useFormTask();
	const requestKey = JSON.stringify([
		workspaceId,
		account.id,
		event.id,
		person.id,
	]);
	const request = useMemo(() => pendingResponse(requestKey), [requestKey]);
	const pending = useAtomValue(request);
	const busy = task.busy || Boolean(pending);
	const part =
		partId === undefined
			? undefined
			: event.parts?.find((entry) => entry.id === partId);
	const confirmed = eventResponse(data, event.id, person.id);
	const current = pending ?? confirmed;
	const response = current.response;
	const visibleResponse = part ? partResponse(current, part.id) : response;
	const signup = signupState(event, useEventNow(event));
	const locked = Boolean(
		loading ||
			event.cancelled ||
			signup === "scheduled" ||
			signup === "closed" ||
			!canRegister(person, event),
	);
	const full = eventAtCapacity(data.responses, event.id, event.capacity);
	const allowChanges =
		(quick || partId !== undefined) &&
		event.kind !== "tournament" &&
		!current.seriesExpected &&
		!full &&
		current.response !== "waiting";
	const quickDisabled = locked || (busy && !allowChanges);
	const respond = async (
		value: Response,
		partIds?: string[],
		declinedPartIds?: string[],
	): Promise<void> => {
		const saving = Boolean(store.get(request));
		if (locked || (saving && !allowChanges)) return;
		const waiting =
			value === "going" &&
			full &&
			confirmed.response !== "going" &&
			!confirmed.seriesExpected;
		const submit = (): Promise<void> =>
			store.set(
				request,
				{
					...confirmed,
					response: waiting ? "waiting" : value,
					partIds,
					declinedPartIds,
				},
				() =>
					dispatch({
						type: "respond",
						eventId: event.id,
						personId: person.id,
						response: value,
						partIds,
						declinedPartIds,
					}),
			);
		if (saving) await submit();
		else await task.run(submit);
	};
	if (person.archived)
		return (
			<Text variant="small" tone="secondary">
				This profile is archived. Ask a club administrator to restore it before
				signing up.
			</Text>
		);
	if (partId !== undefined && (!part || event.kind === "tournament"))
		return (
			<Text variant="caption" tone="secondary">
				Section unavailable
			</Text>
		);
	if (
		(quick || partId !== undefined) &&
		event.parts?.length &&
		!locked &&
		event.kind !== "tournament"
	)
		return (
			<Stack gap="xxs">
				<PartResponseControls
					event={event}
					current={current}
					name={person.name}
					partId={partId}
					hideLabel={hideLabel}
					firstDivider={firstDivider}
					compactRows={compactRows}
					disabled={quickDisabled}
					getCurrent={() => store.get(request) ?? confirmed}
					full={full && response !== "going" && !current.seriesExpected}
					onRespond={respond}
				/>
				{task.error ? (
					<Text variant="caption" tone="danger">
						{task.error}
					</Text>
				) : undefined}
			</Stack>
		);
	if (current.seriesExpected && partId === undefined && (!quick || !locked))
		return (
			<SeriesResponseControl
				quick={quick}
				hideLabel={hideLabel}
				event={event}
				personId={person.id}
				unavailable={current.response === "unavailable"}
			/>
		);
	if ((quick || partId !== undefined) && event.kind !== "tournament")
		if (locked)
			return (
				<Text variant="caption" tone="secondary">
					{loading
						? "Loading"
						: event.cancelled
							? "Cancelled"
							: signup === "scheduled"
								? "Not open yet"
								: !canRegister(person, event)
									? "Not eligible for this session"
									: `${visibleResponse === "going" ? "Attending" : visibleResponse === "unavailable" ? "Not attending" : visibleResponse === "waiting" ? "Waitlisted" : "No response"} · Responses closed`}
				</Text>
			);
	if ((quick || partId !== undefined) && event.kind !== "tournament")
		return (
			<Stack gap="xxs">
				<QuickResponseButtons
					name={person.name}
					response={response}
					full={full}
					disabled={quickDisabled}
					onRespond={(going): void => {
						const latest = store.get(request) ?? confirmed;
						if (
							(going &&
								(latest.response === "going" ||
									latest.response === "waiting")) ||
							(!going && latest.response === "unavailable")
						)
							return;
						void respond(
							going ? "going" : "unavailable",
							going ? latest.partIds : undefined,
						);
					}}
				/>
				{task.error ? (
					<Text variant="caption" tone="danger">
						{task.error}
					</Text>
				) : undefined}
			</Stack>
		);
	return (
		<Stack gap="xs">
			<Select
				compact={hideLabel}
				hideLabel={hideLabel}
				label={`${person.name} · ${event.kind === "tournament" ? "Interest" : "Attendance"}`}
				value={response}
				isDisabled={locked || busy}
				options={
					event.kind === "tournament"
						? [
								{
									value: "unanswered",
									label: "Respond",
									tone: "warning",
									isDisabled: true,
								},
								{ value: "going", label: "Interested", tone: "success" },
								{
									value: "unavailable",
									label: "Not interested",
									tone: "danger",
								},
							]
						: responseOptions({ full, response })
				}
				onValueChange={(value): void => {
					if (value === "going" || value === "unavailable") void respond(value);
				}}
			/>
			{response === "going" &&
			!committed &&
			event.kind !== "tournament" &&
			event.parts?.length ? (
				<SectionResponsePicker
					name={person.name}
					parts={event.parts}
					selected={current.partIds}
					disabled={locked || busy}
					onChange={(ids): void => {
						void respond("going", ids);
					}}
				/>
			) : undefined}
			{task.error ? <Text tone="danger">{task.error}</Text> : undefined}
		</Stack>
	);
};
