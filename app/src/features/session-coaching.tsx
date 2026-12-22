import { memo, type ReactElement } from "react";
import { useApp } from "../demo/app-state";
import { RoleScope, Row, Stack } from "../design-system";
import type { ClubEvent } from "../domain/app-types";
import { EventCoaches } from "./event-coaches";
import { SessionGuestManager } from "./session-guest-manager";
import { SessionPlanSection } from "./session-plan-section";
import { SessionPlayerFeedback } from "./session-player-feedback";
import { SessionSeriesLink } from "./session-series-link";
import { TeamPanel } from "./team-panel";

export const SessionCoaching = memo(
	({ event }: { event: ClubEvent }): ReactElement => {
		const { account } = useApp();
		return (
			<RoleScope>
				<Stack gap="section">
					<TeamPanel event={event} />
					{event.seriesId ? (
						<Row justify="between" wrap>
							{account.admin && event.seriesId ? (
								<RoleScope tone="admin">
									<SessionGuestManager event={event} />
								</RoleScope>
							) : undefined}
							{event.seriesId ? (
								<SessionSeriesLink seriesId={event.seriesId} />
							) : undefined}
						</Row>
					) : undefined}
					<EventCoaches event={event} />
					<SessionPlanSection key={event.id} event={event} />

					<SessionPlayerFeedback event={event} />
				</Stack>
			</RoleScope>
		);
	},
);
