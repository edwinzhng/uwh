import type { ReactElement } from "react";
import Svg, { Path } from "react-native-svg";
import { radixPaths } from "./radix-paths";
import { useTheme } from "./theme";
import { geometry } from "./tokens";

const outlines = {
	link: "M6 4.5l1.65-1.65a3.18 3.18 0 0 1 4.5 4.5L10.5 9M9 10.5l-1.65 1.65a3.18 3.18 0 0 1-4.5-4.5L4.5 6M5.25 9.75l4.5-4.5",
	shield: "M7.5 1 14 3.5v3q0 5-6.5 8Q1 11.5 1 6.5v-3z",
	microphone:
		"M5 3a2.5 2.5 0 0 1 5 0v4a2.5 2.5 0 0 1-5 0z M2.5 6.5V7a5 5 0 0 0 10 0v-.5M7.5 12v2.5M5 14.5h5",
	megaphone: "M1 6h4l8-4v11L5 9H1z M5 6v3M2 9l1 4h2L4 9",
	reply: "M6 2L.75 7 6 12V9c4 0 6 .7 8.25 4C14 7.5 11.5 5 6 5z",
	trophy:
		"M3.5 1.5h8V5c0 3-2 5-4 5s-4-2-4-5z M3.5 3h-3q0 5 4.2 5M11.5 3h3q0 5-4.2 5M7.5 10v3.5M4 13.5h7",
	waves:
		"M.8 4q1.67-1.6 3.35 0t3.35 0 3.35 0 3.35 0 M.8 7.5q1.67-1.6 3.35 0t3.35 0 3.35 0 3.35 0 M.8 11q1.67-1.6 3.35 0t3.35 0 3.35 0 3.35 0",
};
const icons = {
	link: "link",
	fullscreen: "enter-full-screen",
	bold: "font-bold",
	italic: "font-italic",
	video: "video",
	document: "file-text",
	payments: "id-card",
	moderation: "shield",
	equipment: "backpack",
	attendance: "clipboard",
	feedback: "pencil-2",
	crocodile: "shield",
	activity: "activity-log",
	star: "star",
	barChart: "bar-chart",
	pin: "drawing-pin",
	mapPin: "sewing-pin",
	trophy: "trophy",
	list: "list-bullet",
	microphone: "microphone",
	stop: "stop",
	checkboxChecked: "checkbox",
	more: "dots-horizontal",
	eye: "eye-open",
	eyeOff: "eye-none",
	reply: "reply",
	trash: "trash",
	image: "image",
	reaction: "face",
	smile: "face",
	archive: "archive",
	copy: "copy",
	download: "download",
	edit: "pencil-1",
	chevronDown: "chevron-down",
	arrowDown: "arrow-down",
	arrowUp: "arrow-up",
	arrowLeft: "arrow-left",
	arrowRight: "arrow-right",
	bell: "bell",
	megaphone: "megaphone",
	signOut: "exit",
	calendar: "calendar",
	scheduleTab: "calendar",
	chatTab: "chat-bubble",
	clubTab: "people",
	calendarClock: "timer",
	check: "check",
	chevron: "chevron-right",
	help: "question-mark-circled",
	clock: "clock",
	lab: "bar-chart",
	home: "home",
	layers: "layers",
	lock: "lock-closed",
	message: "chat-bubble",
	menu: "hamburger-menu",
	minus: "minus",
	moon: "moon",
	plus: "plus",
	play: "play",
	search: "magnifying-glass",
	settings: "mixer-horizontal",
	gear: "gear",
	shield: "shield",
	sun: "sun",
	monitor: "desktop",
	target: "target",
	users: "people",
	user: "person",
	waves: "waves",
	close: "cross-2",
	success: "check-circled",
	error: "exclamation-circled",
	warning: "exclamation-triangle",
	info: "info-circled",
} as const satisfies Record<
	string,
	keyof typeof radixPaths | keyof typeof outlines
>;
const isOutline = (
	glyph: keyof typeof outlines | keyof typeof radixPaths,
): glyph is keyof typeof outlines => glyph in outlines;
export type IconName = keyof typeof icons;
type Props = {
	name: IconName;
	tone?:
		| "primary"
		| "secondary"
		| "contrast"
		| "onBrand"
		| "onAccent"
		| "onDanger"
		| "success"
		| "warning"
		| "pending"
		| "danger";
	size?: "sm" | "md" | "feature";
	color?: string;
};
export const Icon = ({
	name,
	tone = "primary",
	size = "md",
	color,
}: Props): ReactElement => {
	const theme = useTheme();
	const dimension =
		size === "feature"
			? geometry.avatar
			: size === "sm"
				? geometry.iconSmall
				: geometry.icon;

	const glyph = icons[name];
	const ink =
		color ??
		(tone === "success" ||
		tone === "warning" ||
		tone === "danger" ||
		tone === "pending"
			? theme[tone].foreground
			: tone === "onBrand"
				? theme.brand.foreground
				: tone === "onAccent"
					? theme.accent.foreground
					: tone === "onDanger"
						? theme.dangerAction.foreground
						: theme.text[tone]);
	return (
		<Svg
			width={dimension}
			height={dimension}
			viewBox="0 0 15 15"
			style={{ position: "relative" }}
			aria-hidden
		>
			{isOutline(glyph) ? (
				<Path
					d={outlines[glyph]}
					stroke={ink}
					strokeWidth={1.1}
					strokeLinecap="round"
					strokeLinejoin="round"
					fill="none"
				/>
			) : (
				<Path d={radixPaths[glyph]} fill={ink} />
			)}
		</Svg>
	);
};
