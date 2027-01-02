import type { ReactElement } from "react";
import { useApp } from "../demo/app-state";
import { EmptyState, List, ListItem, RoleScope } from "../design-system";
import {
	canOverrideRsvp,
	canRegister,
	eventResponse,
} from "../domain/app-rules";
import type { ClubEvent } from "../domain/app-types";
import { StaffResponseControl } from "./staff-response-control";

export const TournamentPeople = ({
	event,
}: {
	event: ClubEvent;
}): ReactElement => {
	const { data, account } = useApp();
	const staff = canOverrideRsvp(account);
	const members = data.members.filter((member) => canRegister(member, event));
	return (
		<List>
			{members.map((member) => {
				const response = eventResponse(data, event.id, member.id).response;
				const availability =
					response === "going"
						? "Interested"
						: response === "unavailable"
							? "Not interested"
							: "Not responded";
				const assignment = event.tournamentRoster?.find(
					(entry) => entry.personId === member.id,
				);
				return (
					<ListItem
						key={member.id}
						title={member.name}
						description={`${availability} · ${assignment ? assignment.team : "Not assigned"}`}
						trailing={
							staff ? (
								<RoleScope tone={account.admin ? "admin" : "coach"}>
									<StaffResponseControl
										event={event}
										personId={member.id}
										name={member.name}
									/>
								</RoleScope>
							) : undefined
						}
					/>
				);
			})}
			{!members.length ? <EmptyState title="No eligible players" /> : undefined}
		</List>
	);
};
