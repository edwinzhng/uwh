import { useLocalSearchParams, useRouter } from "expo-router";
import { type ReactElement, useState } from "react";
import { useApp } from "../demo/app-state";
import {
	Button,
	Disclosure,
	EmptyState,
	List,
	RoleScope,
	Row,
	SegmentedControl,
	Stack,
	Text,
} from "../design-system";
import {
	canOverrideRsvp,
	canRegister,
	eventResponse,
} from "../domain/app-rules";
import type { ClubEvent, EventResponse } from "../domain/app-types";
import type { AttendanceBoardSection } from "../domain/attendance-board";
import {
	attendanceBoardLabels,
	attendanceBoardSection,
	attendanceBoardSections,
} from "../domain/attendance-board";
import type { Response } from "../domain/club";
import {
	changedPartResponse,
	changedPartUnanswered,
	partResponse,
} from "../domain/schedule-agenda";
import { ClubShell } from "./club-shell";
import { ManageAttendanceRow } from "./manage-attendance-row";
import { useFormTask } from "./use-form-task";

const boardResponse = (
	response: EventResponse,
	partId?: string,
): EventResponse["response"] =>
	partId ? partResponse(response, partId) : response.response;

const movePayload = (
	event: ClubEvent,
	current: EventResponse,
	target: AttendanceBoardSection,
	partId?: string,
): {
	response: Response;
	partIds?: string[];
	declinedPartIds?: string[];
} => {
	if (!partId)
		return {
			response: target,
		};
	const next =
		target === "unanswered"
			? changedPartUnanswered(event, current, partId)
			: changedPartResponse(event, current, partId, target === "going");
	return {
		response: next.response,
		partIds: next.partIds,
		declinedPartIds: next.declinedPartIds.length
			? next.declinedPartIds
			: undefined,
	};
};

export const ManageAttendanceScreen = (): ReactElement => {
	const { event: eventId, id: legacyId } = useLocalSearchParams<{
		id?: string;
		event?: string;
	}>();
	const id = eventId ?? legacyId;
	const { data, account, dispatch } = useApp();
	const router = useRouter();
	const event = data.events.find((entry) => entry.id === id);
	const staff = canOverrideRsvp(account);
	const [part, setPart] = useState("all");
	const task = useFormTask();
	const partId = event?.parts?.some((entry) => entry.id === part)
		? part
		: undefined;
	const members = event
		? data.members
				.filter((member) => canRegister(member, event))
				.slice()
				.sort((left, right) => left.name.localeCompare(right.name))
		: [];
	const grouped = attendanceBoardSections.map((section) => ({
		section,
		members: members.filter(
			(member) =>
				event &&
				attendanceBoardSection(
					boardResponse(eventResponse(data, event.id, member.id), partId),
				) === section,
		),
	}));
	const move = (personId: string, target: AttendanceBoardSection): void => {
		if (!event || event.cancelled || task.busy) return;
		void task.submit(
			() => undefined,
			async (): Promise<void> => {
				const saved = await dispatch({
					type: "respond",
					eventId: event.id,
					personId,
					...movePayload(
						event,
						eventResponse(data, event.id, personId),
						target,
						partId,
					),
				});
				if (!saved) throw new Error("Couldn’t save RSVP. Try again.");
			},
		);
	};
	return (
		<ClubShell
			roleTone={staff ? (account.admin ? "admin" : "coach") : undefined}
			title="Manage attendance"
			subtitle={event?.title}
			back={
				<Row>
					<Button
						label="Event"
						prefix="arrowLeft"
						variant="ghost"
						onPress={(): void =>
							event
								? router.navigate({
										pathname: "/session",
										params: { event: event.id, tab: "people" },
									})
								: router.navigate("/schedule")
						}
					/>
				</Row>
			}
		>
			{!event ? (
				<EmptyState title="Event unavailable" />
			) : !staff ? (
				<EmptyState title="Coaches and admins manage attendance." />
			) : (
				<RoleScope tone={account.admin ? "admin" : "coach"}>
					<Stack>
						{event.parts?.length ? (
							<SegmentedControl
								label="Practice part"
								value={partId ?? "all"}
								onValueChange={setPart}
								options={[
									{ value: "all", label: "All" },
									...event.parts.map((entry) => ({
										value: entry.id,
										label: entry.title,
									})),
								]}
							/>
						) : undefined}
						{task.error ? (
							<Text variant="small" tone="danger">
								{task.error}
							</Text>
						) : undefined}
						{grouped.map((group) => (
							<Disclosure
								key={group.section}
								title={attendanceBoardLabels[group.section]}
								count={group.members.length}
								defaultOpen
							>
								{group.members.length ? (
									<List separators="full">
										{group.members.map((member) => (
											<ManageAttendanceRow
												key={member.id}
												member={member}
												section={group.section}
												disabled={event.cancelled || task.busy}
												onMove={(target): void => move(member.id, target)}
											/>
										))}
									</List>
								) : (
									<EmptyState title="None" />
								)}
							</Disclosure>
						))}
					</Stack>
				</RoleScope>
			)}
		</ClubShell>
	);
};
