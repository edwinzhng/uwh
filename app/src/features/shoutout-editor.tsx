import { type ReactElement, useState } from "react";
import { useApp } from "../demo/app-state";
import { Button, GlassPanel } from "../design-system";
import { memberName } from "../domain/app-rules";
import type { ClubEvent } from "../domain/app-types";
import { ShoutoutForm } from "./shoutout-form";
export const ShoutoutEditor = ({
	personId,
	event,
	compact = false,
	floating = false,
	label = "Give shoutout",
}: {
	personId?: string;
	event?: ClubEvent;
	compact?: boolean;
	floating?: boolean;
	label?: string;
}): ReactElement => {
	const { data } = useApp();
	const [open, setOpen] = useState<boolean>();
	const trigger = (
		<Button
			label={label}
			accessibilityLabel={
				personId
					? `Shoutout for ${memberName(data, personId)}${event ? ` · ${event.title}` : ""}`
					: label
			}
			prefix="plus"
			variant={floating ? "ghost" : "secondary"}
			compact={compact}
			round={floating}
			onPress={(): void => setOpen(true)}
		/>
	);
	return (
		<>
			{floating ? (
				<GlassPanel padding="xs" shape="pill" interactive>
					{trigger}
				</GlassPanel>
			) : (
				trigger
			)}
			{open !== undefined ? (
				<ShoutoutForm
					key={JSON.stringify([event?.id, personId])}
					personId={personId}
					event={event}
					open={open}
					setOpen={setOpen}
				/>
			) : undefined}
		</>
	);
};
