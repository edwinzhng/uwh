import type { Account } from "./app-types";

export const homeCards = [
	{ id: "practice", label: "My next practice" },
	{ id: "countdown", label: "Countdown" },
	{ id: "announcement", label: "Announcements" },
	{ id: "shoutouts", label: "Shoutouts" },
	{ id: "season", label: "My season" },
	{ id: "fitness", label: "Fitness tests" },
	{ id: "messages", label: "Recent chats" },
	{ id: "club_stats", label: "Club stats" },
	{ id: "practice_progress", label: "Practices done" },
	{ id: "next_coaching", label: "Next coaching practice" },
	{ id: "coach_tasks", label: "Needs attention" },
	{ id: "coach_tools", label: "Coaching tools" },
] as const;
export type HomeCardId = (typeof homeCards)[number]["id"];
export type HomeLayout = {
	order: HomeCardId[];
	hidden: HomeCardId[];
	revision: number;
};
export type HomeWorkspace = "personal" | "coaching";
export const availableHomeCards = (
	account: Pick<Account, "admin" | "coachPrograms">,
	view: HomeWorkspace,
): HomeCardId[] => {
	const personal: HomeCardId[] = [
		"practice",
		"countdown",
		"announcement",
		"shoutouts",
		"season",
		"fitness",
		"messages",
	];
	const coach = account.coachPrograms.length > 0;
	const staff = coach || account.admin;
	return view === "coaching" && coach
		? [
				...personal,
				"next_coaching",
				"practice_progress",
				"club_stats",
				"coach_tasks",
				"coach_tools",
			]
		: [...personal, ...(staff ? ["club_stats" as const] : [])];
};
const coachHomeCards: readonly HomeCardId[] = [
	"club_stats",
	"practice_progress",
	"next_coaching",
	"coach_tasks",
	"coach_tools",
];
export const homeCardRole = (
	id: HomeCardId,
	account: Pick<Account, "coachPrograms">,
): "coach" | "admin" | undefined =>
	coachHomeCards.includes(id)
		? account.coachPrograms.length > 0
			? "coach"
			: "admin"
		: undefined;
export const resolveHomeLayout = (
	available: readonly HomeCardId[],
	saved?: HomeLayout | null,
): HomeLayout => ({
	order: available
		.filter((id) => !saved?.order.includes(id))
		.reduce<HomeCardId[]>(
			(order, id) => {
				const previous = available
					.slice(0, available.indexOf(id))
					.reverse()
					.find((entry) => order.includes(entry));
				const position = previous ? order.indexOf(previous) + 1 : 0;
				return [...order.slice(0, position), id, ...order.slice(position)];
			},
			(saved?.order ?? []).filter((id) => available.includes(id)),
		),
	hidden: (saved?.hidden ?? []).filter((id) => available.includes(id)),
	revision: saved?.revision ?? 0,
});
export const homeLayoutError = (
	order: readonly string[],
	hidden: readonly string[],
): string | undefined => {
	const allowed = new Set<string>(homeCards.map((card) => card.id));
	return order.length > homeCards.length ||
		hidden.length > homeCards.length ||
		new Set(order).size !== order.length ||
		new Set(hidden).size !== hidden.length ||
		order.some((id) => !allowed.has(id)) ||
		hidden.some((id) => !order.includes(id))
		? "Review your home cards and try again."
		: undefined;
};

export type HomeCardHeights = Partial<Record<HomeCardId, number>>;

const measuredHeight = (height: number | undefined): height is number => {
	"worklet";
	return height !== undefined && Number.isFinite(height) && height > 0;
};

export const homeCardDropTarget = (
	order: readonly HomeCardId[],
	heights: HomeCardHeights,
	dragged: HomeCardId,
	distance: number,
): HomeCardId | undefined => {
	"worklet";
	if (Math.abs(distance) < 8 || !Number.isFinite(distance)) return undefined;
	const centers: HomeCardHeights = {};
	let top = 0;
	for (const id of order) {
		const height = heights[id];
		if (!measuredHeight(height)) return undefined;
		centers[id] = top + height / 2;
		top += height;
	}
	const start = centers[dragged];
	if (start === undefined) return undefined;
	const destination = start + distance;
	let target = dragged;
	let nearest = Math.abs(distance);
	for (const id of order) {
		const center = centers[id];
		if (center === undefined) continue;
		const delta = Math.abs(destination - center);
		if (delta < nearest) {
			target = id;
			nearest = delta;
		}
	}
	return target === dragged ? undefined : target;
};

export const homeCardOffsets = (
	order: readonly HomeCardId[],
	heights: HomeCardHeights,
	dragged: HomeCardId,
	target?: HomeCardId,
): Partial<Record<HomeCardId, number>> => {
	"worklet";
	const height = heights[dragged];
	if (!target || !measuredHeight(height) || target === dragged) return {};
	const from = order.indexOf(dragged);
	const to = order.indexOf(target);
	if (from < 0 || to < 0) return {};
	const down = from < to;
	const crossed = down ? order.slice(from + 1, to + 1) : order.slice(to, from);
	const offsets: Partial<Record<HomeCardId, number>> = {};
	let distance = 0;
	for (const id of crossed) {
		const size = heights[id];
		if (!measuredHeight(size)) return {};
		distance += size;
		offsets[id] = down ? -height : height;
	}
	offsets[dragged] = down ? distance : -distance;
	return offsets;
};
