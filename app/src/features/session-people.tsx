import { memo, type ReactElement, useContext } from "react";
import { useApp } from "../demo/app-state";
import {
	ContentRow,
	Divider,
	EmptyState,
	RoleScope,
	Row,
	Stack,
	Surface,
	Text,
} from "../design-system";
import {
	canCoach,
	canOverrideRsvp,
	canRegister,
	eventResponse,
} from "../domain/app-rules";
import type { ClubEvent } from "../domain/app-types";
import { effectiveAttendance } from "../domain/effective-attendance";
import { participatesInPart } from "../domain/practice-parts";
import { AttendanceControl } from "./attendance-control";
import { AttendanceFlagBadge } from "./attendance-flag-badge";
import { AttendanceFlagContext } from "./attendance-flag-context";
import { AttendanceFlagControl } from "./attendance-flag-control";
import { AttendanceFlagProvider } from "./attendance-flag-provider";
import { ShoutoutEditor } from "./shoutout-editor";
import { StaffResponseControl } from "./staff-response-control";
import { useEventNow } from "./use-event-now";

export const SessionPeopleContent = memo(
	({ event, partId }: { event: ClubEvent; partId?: string }): ReactElement => {
		const { data, account } = useApp();
		const now = useEventNow(event);
		const flags = useContext(AttendanceFlagContext);
		const staff = canOverrideRsvp(account);
		const additions = new Set(
			flags?.flags
				.filter((flag) => flag.kind === "addition")
				.map((flag) => flag.personId),
		);
		const members = data.members
			.filter((member) => canRegister(member, event))
			.map((member) => {
				const response = eventResponse(data, event.id, member.id);
				const attendance = effectiveAttendance(event, response, partId, now);
				const attending =
					attendance === "present" ||
					attendance === "late" ||
					(attendance !== "absent" &&
						response.response === "going" &&
						participatesInPart(response, partId)) ||
					additions.has(member.id);
				return { member, attendance, attending };
			});
		const expected = members.filter((row) => row.attending);
		const going = expected.length;
		const others = members.filter((row) => !row.attending);
		const groups = [
			{ id: "going", label: `${going} going`, members: expected },
			{ id: "others", label: "Not going", members: others },
		];
		return (
			<Stack gap="xl">
				{groups
					.filter((group) => group.members.length > 0)
					.map((group) => (
						<Stack key={group.id} gap="sm">
							<Text variant="label" tone="secondary">
								{group.label}
							</Text>
							<Surface>
								<Stack gap="sm">
									{group.members.map(({ member, attendance }, index) => {
										return (
											<Stack key={member.id} gap="sm">
												{index > 0 ? <Divider /> : undefined}
												<ContentRow
													title={member.name}
													titleLines={1}
													identity={member.name}
													identityId={member.id}
													compactIdentity
													metadata={
														<AttendanceFlagBadge personId={member.id} />
													}
													controlLayout={staff ? "responsive" : "inline"}
													headerAction={
														staff && group.id === "going" ? (
															<RoleScope tone="coach">
																<AttendanceFlagControl
																	personId={member.id}
																	name={member.name}
																	partId={partId}
																	disabled={event.cancelled}
																/>
															</RoleScope>
														) : undefined
													}
													control={
														<Row gap="xs" wrap>
															{staff ? (
																<RoleScope
																	tone={account.admin ? "admin" : "coach"}
																>
																	<StaffResponseControl
																		event={event}
																		personId={member.id}
																		name={member.name}
																	/>
																</RoleScope>
															) : undefined}
															{canCoach(account, event.program) ? (
																<RoleScope tone="coach">
																	<AttendanceControl
																		eventId={event.id}
																		personId={member.id}
																		name={member.name}
																		value={attendance}
																		partId={partId}
																		disabled={event.cancelled}
																		onLateAddition={
																			group.id === "others" && flags
																				? (): void =>
																						flags.set(
																							member.id,
																							"addition",
																							partId,
																						)
																				: undefined
																		}
																		onAbsent={
																			additions.has(member.id) && flags
																				? (): void => flags.set(member.id)
																				: undefined
																		}
																	/>
																</RoleScope>
															) : undefined}
															{group.id === "going" ? (
																<ShoutoutEditor
																	personId={member.id}
																	event={event}
																	label="Shoutout"
																	compact
																/>
															) : undefined}
														</Row>
													}
												/>
											</Stack>
										);
									})}
								</Stack>
							</Surface>
						</Stack>
					))}
				{!members.length ? (
					<EmptyState title="No eligible players" />
				) : undefined}
			</Stack>
		);
	},
);

export const SessionPeople = ({
	event,
	partId,
}: {
	event: ClubEvent;
	partId?: string;
}): ReactElement => (
	<AttendanceFlagProvider eventId={event.id}>
		<SessionPeopleContent event={event} partId={partId} />
	</AttendanceFlagProvider>
);
