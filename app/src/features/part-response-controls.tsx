import { type ReactElement, useState } from "react";
import { EventResponseRow, List, Text } from "../design-system";
import type { ClubEvent, EventResponse } from "../domain/app-types";
import { eventTimeRange } from "../domain/event-card-presentation";
import { changedPartResponse, partResponse } from "../domain/schedule-agenda";
import { QuickResponseButtons } from "./quick-response-buttons";
import { SeriesResponseControl } from "./series-response-control";

export const PartResponseControls = ({
	event,
	current,
	name,
	disabled,
	full,
	partId,
	hideLabel = false,
	firstDivider = true,
	compactRows = false,
	getCurrent,
	onRespond,
}: {
	event: ClubEvent;
	current: EventResponse;
	name: string;
	disabled: boolean;
	full: boolean;
	partId?: string;
	hideLabel?: boolean;
	firstDivider?: boolean;
	compactRows?: boolean;
	getCurrent: () => EventResponse;
	onRespond: (
		response: "going" | "unavailable" | "unanswered",
		partIds?: string[],
		declinedPartIds?: string[],
	) => Promise<void>;
}): ReactElement => {
	const [absence, setAbsence] = useState(false);
	const parts = event.parts?.filter(
		(part) => partId === undefined || part.id === partId,
	);
	return (
		<>
			<List>
				{parts?.map((part, index) => {
					const response = partResponse(current, part.id);
					const buttons = (
						<QuickResponseButtons
							key={part.id}
							name={`${name} · ${part.title}`}
							response={response}
							full={full}
							disabled={disabled}
							onRespond={(going): void => {
								const latest = getCurrent();
								const saved = partResponse(latest, part.id);
								if (
									disabled ||
									(going && (saved === "going" || saved === "waiting")) ||
									(!going && saved === "unavailable")
								)
									return;
								const next = changedPartResponse(event, latest, part.id, going);
								if (latest.seriesExpected && next.response === "unavailable")
									setAbsence(true);
								else
									void onRespond(
										next.response,
										next.partIds,
										next.declinedPartIds,
									);
							}}
						/>
					);
					return partId !== undefined && hideLabel ? (
						buttons
					) : (
						<EventResponseRow
							key={part.id}
							compact={compactRows}
							label={part.title}
							divider={index > 0 || firstDivider}
							description={eventTimeRange(part.start, part.end)}
							tone={
								response === "going"
									? "success"
									: response === "unavailable"
										? "danger"
										: response === "waiting"
											? "warning"
											: "neutral"
							}
						>
							{buttons}
						</EventResponseRow>
					);
				})}
			</List>
			{absence ? (
				<SeriesResponseControl
					event={event}
					personId={current.personId}
					unavailable={current.response === "unavailable"}
					dialogOnly
					onClose={(): void => setAbsence(false)}
				/>
			) : undefined}
			{current.response === "waiting" ? (
				<Text variant="caption" tone="warning">
					Section choices are confirmed when a space becomes available.
				</Text>
			) : undefined}
		</>
	);
};
