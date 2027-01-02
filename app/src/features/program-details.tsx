import type { ReactElement } from "react";
import { api } from "../../convex/_generated/api";
import type { ScheduleEntry } from "../../convex/pages";
import { useApp } from "../demo/app-state";
import {
	EmptyState,
	List,
	ListItem,
	NumberBadge,
	SectionHeading,
	Stack,
	Surface,
	Text,
} from "../design-system";
import type { ClubProgram } from "../domain/programs";
import { agendaEvents } from "../domain/schedule-agenda";
import { DataPage } from "./data-page";
import { ProgramCoachingRoster } from "./program-coaching-roster";
import { AgendaEntries } from "./schedule-entries";
import { useClubNow } from "./use-club-now";

export const ProgramDetails = ({
	program,
}: {
	program: ClubProgram;
}): ReactElement => {
	const { data, account, source } = useApp();
	const now = useClubNow();
	const members = data.members
		.filter(
			(member) =>
				!member.archived &&
				!member.mergedInto &&
				member.programs.includes(program.id),
		)
		.sort((a, b) => a.name.localeCompare(b.name));
	const preview: ScheduleEntry[] =
		source === "convex"
			? []
			: agendaEvents(data.events, now, program.id).upcoming.map((event) => ({
					event,
					responses: data.responses.filter(
						(response) => response.eventId === event.id,
					),
				}));
	return (
		<Stack gap="section">
			{!program.archived &&
			program.status !== "completed" &&
			(account.admin || account.coachPrograms.length > 0) ? (
				<ProgramCoachingRoster program={program} />
			) : undefined}
			{program.description ? (
				<Surface>
					<Text variant="small">{program.description}</Text>
				</Surface>
			) : undefined}
			<Stack gap="heading">
				<SectionHeading>Upcoming events</SectionHeading>
				<DataPage
					config={{
						query: api.schedule_agenda.upcoming,
						args: { programId: program.id, now },
						preview,
						size: 10,
					}}
				>
					{(entries): ReactElement =>
						entries.length ? (
							<Stack gap="sm">
								{account.admin &&
								entries.some(
									({ event }) =>
										event.programRsvpManaged === false &&
										event.signup === "closed" &&
										!event.cancelled,
								) ? (
									<Text variant="small" tone="secondary">
										Some practices are closed to RSVPs and use individual
										deadlines.
									</Text>
								) : undefined}
								<AgendaEntries entries={entries} />
							</Stack>
						) : (
							<EmptyState title="No upcoming events" />
						)
					}
				</DataPage>
			</Stack>
			<Stack gap="heading">
				<SectionHeading badge={<NumberBadge count={members.length} />}>
					Members
				</SectionHeading>
				<Surface>
					{members.length ? (
						<List>
							{members.map((member) => (
								<ListItem
									key={member.id}
									title={member.name}
									avatar={member.name}
									avatarId={member.id}
									showChevron={false}
								/>
							))}
						</List>
					) : (
						<EmptyState title="No members" />
					)}
				</Surface>
			</Stack>
		</Stack>
	);
};
