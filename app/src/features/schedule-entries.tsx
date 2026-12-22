import type { ReactElement } from "react";
import type { ScheduleEntry } from "../../convex/pages";
import { useApp } from "../demo/app-state";
import { RoleViewWorkspace } from "./role-view-scope";
import { ScheduleEvents } from "./schedule-events";

export const AgendaEntries = ({
	entries,
	past = false,
}: {
	entries: ScheduleEntry[];
	past?: boolean;
}): ReactElement => {
	const app = useApp();
	const events = entries.map((entry) => entry.event);
	return (
		<RoleViewWorkspace
			app={{
				...app,
				data: {
					...app.data,
					events,
					responses: entries.flatMap((entry) => entry.responses),
				},
			}}
		>
			<ScheduleEvents events={events} past={past} />
		</RoleViewWorkspace>
	);
};
