import type { ClubEvent } from "./app-types";
import { clockTime, formatTime, timeMinutes } from "./clock-time";
import { eventTimeRange } from "./event-card-presentation";
import { practiceEvent } from "./event-types";

type Arrival = Pick<ClubEvent, "start" | "arrivalMinutes">;
export const arrivalChoices = [0, 5, 10, 15, 20, 25, 30, 45, 60] as const;

export const arrivalError = (
	event: Arrival & Pick<ClubEvent, "kind">,
): string | undefined => {
	const minutes = event.arrivalMinutes ?? 0;
	if (!arrivalChoices.some((choice) => choice === minutes))
		return "Choose a listed arrival time.";
	if (!minutes) return undefined;
	if (!practiceEvent(event))
		return "Early arrival is only available for practices.";
	if (timeMinutes(event.start) < minutes)
		return "Arrival must be on the same day as practice.";
	return undefined;
};

export const arrivalTime = ({ start, arrivalMinutes }: Arrival): string =>
	arrivalMinutes ? clockTime(timeMinutes(start) - arrivalMinutes) : start;

export const arrivalLabel = (event: Arrival): string | undefined => {
	if (
		!event.arrivalMinutes ||
		!(timeMinutes(event.start) >= event.arrivalMinutes)
	)
		return undefined;
	return `Arrive by ${formatTime(arrivalTime(event))}`;
};

export const practiceTimeLabel = (
	event: Arrival & Pick<ClubEvent, "end">,
): string =>
	[arrivalLabel(event), eventTimeRange(event.start, event.end)]
		.filter(Boolean)
		.join(" · ");
