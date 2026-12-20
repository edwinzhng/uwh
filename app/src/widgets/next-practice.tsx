import { Divider, HStack, Link, Spacer, Text, VStack } from "@expo/ui/swift-ui";
import {
	backgroundOverlay,
	clipShape,
	containerBackground,
	font,
	foregroundStyle,
	frame,
	lineLimit,
	minimumScaleFactor,
	padding,
	widgetURL,
} from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";
import type {
	PracticeWidgetProps,
	PracticeWidgetRow,
} from "../domain/practice-widget";

export type NextPracticeProps = PracticeWidgetProps;

const NextPractice = (
	props: NextPracticeProps,
	environment: WidgetEnvironment,
): React.JSX.Element => {
	"widget";
	const medium = environment.widgetFamily !== "systemSmall";
	const dark = environment.colorScheme === "dark";
	const ink = dark ? "#EEF2D9" : "#111811";
	const muted = dark ? "#BDCDBB" : "#394B40";
	const accent = dark ? "#90E4BF" : "#195D48";
	const surface = dark ? "#1C251C" : "#FFFFFF";
	const onSelected = dark ? "#10251C" : "#FFFFFF";
	const tones = {
		yes: {
			background: dark ? "#94EBC4" : "#17634C",
			text: onSelected,
			label: "✓ Yes",
		},
		no: {
			background: dark ? "#FFA7AF" : "#933745",
			text: onSelected,
			label: "× No",
		},
		waitlist: {
			background: dark ? "#432B18" : "#FFE9D4",
			text: dark ? "#FFE9D4" : "#432B18",
			label: "Waitlist",
		},
		needed: {
			background: dark ? "#233F32" : "#E0F1E8",
			text: accent,
			label: "Reply",
		},
	};
	const rows = props.rows || [];
	const lineup = props.lineup || [];
	const crowded =
		rows.length > 1 && (lineup.length > 0 || Boolean(props.lineupNote));
	const replyButton = (
		label: string,
		destination: string,
	): React.JSX.Element => (
		<Link
			destination={destination}
			modifiers={[
				font({ size: 13, weight: "semibold" }),
				foregroundStyle(ink),
				padding({ horizontal: 10, vertical: crowded ? 2 : 4 }),
				backgroundOverlay({ color: dark ? "#354736" : "#E4EFE8" }),
				clipShape("roundedRectangle", 8),
			]}
		>
			<Text>{label}</Text>
		</Link>
	);
	const replyRow = (row: PracticeWidgetRow): React.JSX.Element => {
		const tone = tones[row.reply] || tones.needed;
		return (
			<VStack key={row.id} spacing={crowded ? 1 : 3}>
				<Divider />
				<HStack
					spacing={5}
					modifiers={[frame({ maxWidth: 10000, alignment: "leading" })]}
				>
					<Text
						modifiers={[
							font({ size: 13, weight: "semibold" }),
							foregroundStyle(ink),
							lineLimit(1),
							minimumScaleFactor(0.8),
						]}
					>
						{row.label}
					</Text>
					{medium ? (
						<Text
							modifiers={[
								font({ size: 12 }),
								foregroundStyle(muted),
								lineLimit(1),
								minimumScaleFactor(0.8),
							]}
						>
							{row.time}
						</Text>
					) : null}
					<Spacer />
					{medium && row.yes && row.no ? (
						<HStack spacing={5}>
							{replyButton("Yes", row.yes)}
							{replyButton("No", row.no)}
						</HStack>
					) : (
						<Text
							modifiers={[
								font({ size: 12, weight: "bold" }),
								foregroundStyle(tone.text),
								lineLimit(1),
								minimumScaleFactor(0.75),
								padding({ horizontal: 6, vertical: 2 }),
								backgroundOverlay({ color: tone.background }),
								clipShape("roundedRectangle", 7),
							]}
						>
							{tone.label}
						</Text>
					)}
				</HStack>
			</VStack>
		);
	};
	const background = containerBackground(surface, "widget");
	const destination = widgetURL(props.destination || "uwh-club://");
	if (!props.day)
		return (
			<VStack
				alignment="leading"
				spacing={4}
				modifiers={[
					frame({ maxWidth: 10000, alignment: "leading" }),
					background,
					destination,
				]}
			>
				<Text
					modifiers={[
						font({ size: 11, weight: "bold" }),
						foregroundStyle(muted),
					]}
				>
					NEXT PRACTICE
				</Text>
				<Text
					modifiers={[
						font({ size: medium ? 20 : 17, weight: "bold" }),
						foregroundStyle(ink),
						lineLimit(2),
						minimumScaleFactor(0.8),
					]}
				>
					{props.title || "Open UWH Club"}
				</Text>
				{props.message ? (
					<Text modifiers={[font({ size: 14 }), foregroundStyle(muted)]}>
						{props.message}
					</Text>
				) : null}
			</VStack>
		);
	return (
		<VStack
			alignment="leading"
			spacing={crowded ? 1 : 4}
			modifiers={[
				frame({ maxWidth: 10000, maxHeight: 10000, alignment: "leading" }),
				background,
				destination,
			]}
		>
			<HStack spacing={4}>
				<Text
					modifiers={[
						font({ size: 11, weight: "bold" }),
						foregroundStyle(accent),
						lineLimit(1),
						minimumScaleFactor(0.75),
					]}
				>
					{medium ? "NEXT PRACTICE" : "NEXT"}
				</Text>
				<Spacer />
				<Text
					modifiers={[
						font({ size: 11, weight: "bold" }),
						foregroundStyle(accent),
						lineLimit(1),
					]}
				>
					{props.weekday} {props.day} {props.month}
				</Text>
			</HStack>
			<Text
				modifiers={[
					font({ size: medium ? 18 : 16, weight: "bold" }),
					foregroundStyle(ink),
					lineLimit(1),
					minimumScaleFactor(0.75),
				]}
			>
				{props.title}
			</Text>
			{props.details ? (
				<Text
					modifiers={[
						font({ size: 12 }),
						foregroundStyle(muted),
						lineLimit(1),
						minimumScaleFactor(0.8),
					]}
				>
					{props.details}
				</Text>
			) : null}
			{rows.map(replyRow)}
			{medium
				? lineup.slice(0, 2).map((line) => (
						<Text
							key={line}
							modifiers={[
								font({ size: 12, weight: "semibold" }),
								foregroundStyle(ink),
								lineLimit(1),
								minimumScaleFactor(0.8),
							]}
						>
							{line}
						</Text>
					))
				: null}
			{medium && props.lineupNote ? (
				<Text
					modifiers={[font({ size: 12 }), foregroundStyle(muted), lineLimit(1)]}
				>
					{props.lineupNote}
				</Text>
			) : null}
		</VStack>
	);
};
export default createWidget<NextPracticeProps>("NextPractice", NextPractice);
