import { useMutation } from "convex/react";
import { useSetAtom } from "jotai";
import type { ReactElement } from "react";
import { api } from "../../convex/_generated/api";
import { useApp } from "../demo/app-state";
import { previewSessionPerformanceCommand } from "../demo/session-performance-state";
import { SessionPerformanceEditor } from "./session-performance-editor";

type Props = {
	personId: string;
	eventId?: string;
	kind: "self";
	onClose: () => void;
};
const LiveTask = (props: Props): ReactElement => (
	<SessionPerformanceEditor
		personId={props.personId}
		initialEventId={props.eventId}
		kind={props.kind}
		onClose={props.onClose}
		save={useMutation(api.session_performance.save)}
	/>
);
const PreviewTask = (props: Props): ReactElement => {
	const save = useSetAtom(previewSessionPerformanceCommand);
	return (
		<SessionPerformanceEditor
			personId={props.personId}
			initialEventId={props.eventId}
			kind={props.kind}
			onClose={props.onClose}
			save={async (command): Promise<string> => save(command)}
		/>
	);
};
export const SessionPerformanceTask = (props: Props): ReactElement =>
	useApp().source === "convex" ? (
		<LiveTask
			personId={props.personId}
			eventId={props.eventId}
			kind={props.kind}
			onClose={props.onClose}
		/>
	) : (
		<PreviewTask
			personId={props.personId}
			eventId={props.eventId}
			kind={props.kind}
			onClose={props.onClose}
		/>
	);
