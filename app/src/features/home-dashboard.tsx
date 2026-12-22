import { useMutation, useQuery } from "convex/react";
import { atom, useAtom } from "jotai";
import { type ReactElement, useRef, useState } from "react";
import { api } from "../../convex/_generated/api";
import { useApp } from "../demo/app-state";
import {
	Button,
	Checkbox,
	Dialog,
	HomeCardFrame,
	List,
	RoleScope,
	Row,
	Stack,
	TabContent,
	Text,
	ToolbarGroup,
	usePageLoading,
} from "../design-system";
import {
	availableHomeCards,
	type HomeCardId,
	type HomeLayout,
	type HomeWorkspace,
	homeCardDropTarget,
	homeCardRole,
	homeCards,
	resolveHomeLayout,
} from "../domain/home-layout";
import { homeNextPractice, homePendingResponse } from "../domain/home-summary";
import { ClubShell } from "./club-shell";
import { CoachTools } from "./coach-dashboard";
import { CoachHomeCards } from "./coach-home-cards";
import { CoachingHomeTasks } from "./coaching-home-tasks";
import { HomeAnnouncement } from "./home-announcement";
import { HomeAttendance } from "./home-attendance";
import { HomeCountdown } from "./home-countdown";
import { HomeFitness } from "./home-fitness";
import { HomeHighlights } from "./home-highlights";
import { HomeMessages } from "./home-messages";
import { HomePractice } from "./home-practice";
import { useFormTask } from "./use-form-task";

const previewLayouts = atom<Record<string, HomeLayout>>({});
const cardIds = (ids: string[]): HomeCardId[] =>
	ids.flatMap((id) => {
		const card = homeCards.find((entry) => entry.id === id);
		return card ? [card.id] : [];
	});
const AddCards = ({
	hidden,
	onAdd,
	onClose,
}: {
	hidden: HomeCardId[];
	onAdd: (id: HomeCardId) => void;
	onClose: () => void;
}): ReactElement => (
	<Dialog
		title="Add cards"
		isOpen
		onOpenChange={(open): void => {
			if (!open) onClose();
		}}
	>
		<List>
			{hidden.length ? (
				hidden.map((id) => (
					<Checkbox
						key={id}
						label={homeCards.find((card) => card.id === id)?.label ?? id}
						checked={false}
						onChange={(): void => onAdd(id)}
					/>
				))
			) : (
				<Text variant="small" tone="secondary">
					All available cards are on your home page.
				</Text>
			)}
		</List>
	</Dialog>
);
const Dashboard = ({
	now,
	view,
	saved,
	loading,
	save,
}: {
	now: number;
	view: HomeWorkspace;
	saved?: HomeLayout;
	loading?: boolean;
	save: (value: HomeLayout) => Promise<void>;
}): ReactElement => {
	const { data, account } = useApp();
	const [draft, setDraft] = useState<HomeLayout>();
	const [adding, setAdding] = useState(false);
	const heights = useRef<Partial<Record<HomeCardId, number>>>({});
	const task = useFormTask();
	const layout = resolveHomeLayout(availableHomeCards(account, view), saved);
	const practice = homeNextPractice(data, account, now);
	const pending = practice && homePendingResponse(data, account, now, practice);
	const renderCard = (id: HomeCardId): ReactElement => {
		switch (id) {
			case "practice":
				return (
					<HomePractice event={practice} responseNeeded={Boolean(pending)} />
				);
			case "countdown":
				return <HomeCountdown />;
			case "announcement":
				return <HomeAnnouncement />;
			case "shoutouts":
				return <HomeHighlights />;
			case "season":
				return <HomeAttendance now={now} />;
			case "fitness":
				return <HomeFitness />;
			case "messages":
				return <HomeMessages />;
			case "club_stats":
			case "practice_progress":
			case "next_coaching":
				return <CoachHomeCards now={now} card={id} />;
			case "coach_tasks":
				return <CoachingHomeTasks />;
			case "coach_tools":
				return <CoachTools />;
		}
	};
	const visible = (draft ?? layout).order.filter(
		(id) => !(draft ?? layout).hidden.includes(id),
	);
	const begin = (): void => {
		if (!loading && !draft) setDraft(layout);
	};
	const moveTo = (id: HomeCardId, targetId: HomeCardId): void =>
		setDraft((current) => {
			if (!current || id === targetId) return current;
			const target = current.order.indexOf(targetId);
			const order = current.order.filter((entry) => entry !== id);
			order.splice(target, 0, id);
			return { ...current, order };
		});
	const pair = draft
		? -1
		: visible.findIndex(
				(id, index) =>
					(id === "season" && visible.at(index + 1) === "fitness") ||
					(id === "fitness" && visible.at(index + 1) === "season"),
			);
	const frame = (id: HomeCardId, index: number): ReactElement => (
		<HomeCardFrame
			key={id}
			label={homeCards.find((card) => card.id === id)?.label ?? id}
			editing={Boolean(draft)}
			busy={task.busy}
			canMoveUp={index > 0}
			canMoveDown={index < visible.length - 1}
			onEdit={begin}
			onRemove={(): void =>
				setDraft((current) =>
					current ? { ...current, hidden: [...current.hidden, id] } : current,
				)
			}
			onMove={(direction): void => {
				const target = visible.at(index + direction);
				if (target) moveTo(id, target);
			}}
			onHeight={(height): void => {
				heights.current[id] = height;
			}}
			onDragEnd={(distance): void => {
				const target = homeCardDropTarget(
					visible,
					heights.current,
					id,
					distance,
				);
				if (target) moveTo(id, target);
			}}
		>
			<RoleScope tone={homeCardRole(id, account)}>{renderCard(id)}</RoleScope>
		</HomeCardFrame>
	);
	const finish = async (): Promise<void> => {
		if (
			draft &&
			(await task.submit(
				() => undefined,
				() => save(draft),
			))
		)
			setDraft(undefined);
	};
	return (
		<ClubShell
			title="Home"
			contentLoading={loading}
			toolbarLeading={
				draft ? undefined : (
					<ToolbarGroup label="Home actions">
						<Button
							label="Edit home"
							variant="ghost"
							prefix="edit"
							compact
							isDisabled={loading}
							onPress={begin}
						/>
					</ToolbarGroup>
				)
			}
		>
			<TabContent value={view}>
				<Stack gap="xs">
					{draft ? (
						<Row wrap justify="end" gap="xs">
							<Button
								variant="ghost"
								compact
								label="Cancel"
								isDisabled={task.busy}
								onPress={(): void => {
									setDraft(undefined);
									task.clear();
								}}
							/>
							<Button
								variant="ghost"
								compact
								label="Add cards"
								isDisabled={task.busy}
								onPress={(): void => setAdding(true)}
							/>
							<Button
								label="Done"
								isLoading={task.busy}
								onPress={(): void => {
									void finish();
								}}
							/>
						</Row>
					) : undefined}
					{draft ? (
						<Text variant="small" tone="secondary">
							Drag to reorder
						</Text>
					) : undefined}
					{task.error ? (
						<Text variant="small" tone="danger">
							{task.error}
						</Text>
					) : undefined}
					{loading ? (
						<Text variant="small" tone="secondary">
							Loading home…
						</Text>
					) : (
						<Stack gap="none">
							{visible.map((id, index) => {
								if (index === pair)
									return (
										<Row key="metrics" gap="sm" align="start">
											{visible.slice(index, index + 2).map((metric, offset) => (
												<Stack key={metric} grow>
													{frame(metric, index + offset)}
												</Stack>
											))}
										</Row>
									);
								return pair >= 0 && index === pair + 1
									? undefined
									: frame(id, index);
							})}
						</Stack>
					)}
					{draft && visible.length === 0 ? (
						<Text variant="small" tone="secondary">
							No cards shown. Choose Add cards to restore them.
						</Text>
					) : undefined}
					{adding && draft ? (
						<AddCards
							hidden={draft.hidden}
							onAdd={(id): void =>
								setDraft((current) =>
									current
										? {
												...current,
												hidden: current.hidden.filter((entry) => entry !== id),
											}
										: current,
								)
							}
							onClose={(): void => setAdding(false)}
						/>
					) : undefined}
				</Stack>
			</TabContent>
		</ClubShell>
	);
};
const LiveDashboard = ({
	now,
	view,
}: {
	now: number;
	view: HomeWorkspace;
}): ReactElement => {
	const value = useQuery(api.home_layout.read, { view });
	usePageLoading(value === undefined);
	const save = useMutation(api.home_layout.save);
	const saved = value
		? {
				order: cardIds(value.order),
				hidden: cardIds(value.hidden),
				revision: value.revision,
			}
		: undefined;
	return (
		<Dashboard
			now={now}
			view={view}
			saved={saved}
			loading={value === undefined}
			save={async (layout): Promise<void> => {
				await save({ ...layout, view });
			}}
		/>
	);
};
const PreviewDashboard = ({
	now,
	view,
}: {
	now: number;
	view: HomeWorkspace;
}): ReactElement => {
	const { account } = useApp();
	const [layouts, setLayouts] = useAtom(previewLayouts);
	const key = `${account.id}:${view}`;
	return (
		<Dashboard
			now={now}
			view={view}
			saved={layouts[key]}
			save={async (layout): Promise<void> => {
				setLayouts((current) => ({
					...current,
					[key]: { ...layout, revision: layout.revision + 1 },
				}));
			}}
		/>
	);
};
export const HomeDashboard = ({
	now,
	view,
}: {
	now: number;
	view: HomeWorkspace;
}): ReactElement => {
	const { source } = useApp();
	return source === "convex" ? (
		<LiveDashboard key={view} now={now} view={view} />
	) : (
		<PreviewDashboard key={view} now={now} view={view} />
	);
};
