import type { ReactElement } from "react";
import { useActivePerson, useApp } from "../demo/app-state";
import {
	Avatar,
	Badge,
	EventResponseRow,
	EventSummary,
	Row,
	Stack,
	SummaryCard,
	Surface,
	Text,
} from "../design-system";
import { canRegister, eventResponse, formatDate } from "../domain/app-rules";
import type { ClubEvent } from "../domain/app-types";
import {
	eventDateParts,
	eventTimeRange,
} from "../domain/event-card-presentation";
import { scheduleCardTone } from "../domain/event-response-presentation";
import { signupState } from "../domain/event-time";
import { householdMembers } from "../domain/home";
import { arrivalLabel } from "../domain/practice-arrival";
import { attendingCount } from "../domain/response-index";
import { venueName } from "../domain/venue";
import { EventAttendeesPreview } from "./event-attendees-preview";
import { HomePracticeLineup } from "./home-practice-lineup";
import { ResponseControl } from "./response-control";
import { useEventNow } from "./use-event-now";

export const HomePractice = ({
	event,
	responseNeeded = false,
}: {
	event?: ClubEvent;
	responseNeeded?: boolean;
}): ReactElement => {
	const { data, account } = useApp();
	const activePerson = useActivePerson();
	const now = useEventNow(event);
	if (!event)
		return (
			<SummaryCard title="Next practice" icon="calendar" compact>
				<Text tone="secondary">No upcoming practices.</Text>
			</SummaryCard>
		);
	const signup = signupState(event, now);
	const open = signup === "open" && !event.cancelled;
	const people = householdMembers(data, account).filter((person) =>
		canRegister(person, event),
	);
	const showIdentity = people.length > 1;
	const date = eventDateParts(event.date);
	const time = eventTimeRange(event.start, event.end);
	const tone = scheduleCardTone({
		response: eventResponse(data, event.id, activePerson.id).response,
		signup,
		muted: event.cancelled,
	});
	return (
		<Stack gap="xs">
			<Text variant="small" tone="secondary" weight="semibold">
				Next practice
			</Text>
			<Surface density="compact" variant="default" borderTone={tone}>
				<EventSummary
					title={event.title}
					weekday={date.weekday}
					day={date.day}
					month={date.month}
					dateLabel={formatDate(event.date)}
					time={time}
					arrival={event.cancelled ? undefined : arrivalLabel(event)}
					venue={venueName(event.venue)}
					href={{ pathname: "/session", params: { event: event.id } }}
					compact={false}
					footer={
						!event.cancelled ? (
							<EventAttendeesPreview
								event={event}
								attendanceCount={attendingCount(data.responses, event.id)}
							/>
						) : undefined
					}
					status={
						event.cancelled ? (
							<Badge label="Cancelled" kind="warning" />
						) : responseNeeded && open ? (
							<Badge label="Response needed" kind="neutral" />
						) : undefined
					}
				>
					<Stack gap="xs">
						{people.map((person) => (
							<Stack key={person.id} gap="xxs">
								{showIdentity ? (
									<Row gap="xs">
										<Avatar name={person.name} personId={person.id} compact />
										<Stack grow>
											<Text variant="small" weight="medium" lines={2}>
												{person.name}
											</Text>
										</Stack>
									</Row>
								) : undefined}
								{event.parts?.length && open ? (
									<ResponseControl
										event={event}
										personId={person.id}
										hideLabel
										quick
										compactRows
										firstDivider={false}
									/>
								) : open ? (
									<EventResponseRow label={time} compact divider={false}>
										<ResponseControl
											event={event}
											personId={person.id}
											hideLabel
											quick
										/>
									</EventResponseRow>
								) : (
									<Row justify="between" gap="xs" wrap>
										<Text variant="small" tone="secondary">
											{time}
										</Text>
										<ResponseControl
											event={event}
											personId={person.id}
											hideLabel
											quick
										/>
									</Row>
								)}
								<HomePracticeLineup event={event} personId={person.id} />
							</Stack>
						))}
					</Stack>
				</EventSummary>
			</Surface>
		</Stack>
	);
};
