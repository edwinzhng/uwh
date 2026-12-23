import { type Href, Link } from "expo-router";
import { type ReactElement, type ReactNode, useState } from "react";
import { Pressable, View } from "react-native";
import { Text } from "./text";
import { useTheme } from "./theme";
import { corners, geometry, practiceColors, space } from "./tokens";

export type ScheduleDateLayout = "rail" | "inline" | "badge" | "agenda";

export const EventSummary = ({
	title,
	weekday,
	day,
	month,
	dateLabel,
	time,
	arrival,
	venue,
	href,
	dateLayout = "rail",
	compact = true,
	status,
	actions,
	footer,
	children,
}: {
	title: string;
	weekday: string;
	day: string;
	month: string;
	dateLabel: string;
	time: string;
	arrival?: string;
	venue: string;
	href: Href;
	dateLayout?: ScheduleDateLayout;
	compact?: boolean;
	status?: ReactNode;
	actions?: ReactNode;
	footer?: ReactNode;
	children?: ReactNode;
}): ReactElement => {
	const theme = useTheme();
	const [focused, setFocused] = useState(false);
	const [hovered, setHovered] = useState(false);
	const rail = dateLayout === "rail" || dateLayout === "badge";
	return (
		<View
			style={{
				flexDirection: "row",
				alignItems: "stretch",
				gap: space.xs,
				minWidth: 0,
			}}
		>
			{rail ? (
				<View
					style={{
						flexShrink: 0,
						paddingEnd: dateLayout === "rail" ? space.xs : 0,
						borderEndWidth: dateLayout === "rail" ? geometry.border : 0,
						borderEndColor: practiceColors[theme.mode].line,
					}}
				>
					<View
						style={{
							minWidth: geometry.touch,
							padding: space.xxs,
						}}
					>
						{dateLayout === "rail" ? (
							<Text variant="overline" tone="secondary" align="center">
								{weekday.toUpperCase()}
							</Text>
						) : undefined}
						<Text
							variant={dateLayout === "rail" ? "number" : "h4"}
							align="center"
						>
							{day}
						</Text>
						<Text variant="overline" tone="secondary" align="center">
							{month.toUpperCase()}
						</Text>
					</View>
				</View>
			) : undefined}
			<View style={{ flex: 1, minWidth: 0, gap: space.xxs }}>
				<View
					style={{ flexDirection: "row", alignItems: "center", gap: space.xs }}
				>
					<View style={{ flex: 1, minWidth: 0 }}>
						<Link href={href} asChild>
							<Pressable
								accessibilityRole="link"
								accessibilityLabel={`${title}, ${dateLabel}, ${arrival ? `${arrival}, ` : ""}${time}, ${venue}. Open event details`}
								onHoverIn={(): void => setHovered(true)}
								onHoverOut={(): void => setHovered(false)}
								onFocus={(): void => setFocused(true)}
								onBlur={(): void => setFocused(false)}
								style={({ pressed }) => ({
									alignSelf: "stretch",
									minWidth: 0,
									minHeight: geometry.touch,
									justifyContent: "center",
									borderRadius: corners.item,
									backgroundColor:
										pressed || hovered ? theme.background.hover : "transparent",
									outlineColor: theme.focus,
									outlineWidth: focused ? geometry.focus : 0,
									outlineOffset: geometry.focus,
								})}
							>
								{dateLayout === "inline" || dateLayout === "agenda" ? (
									<Text variant="overline" tone="secondary" lines={1}>
										{weekday} {day} {month}
									</Text>
								) : undefined}
								<Text
									variant={compact ? "small" : "h4"}
									weight="semibold"
									lines={2}
								>
									{title}
								</Text>
								<Text variant="caption" tone="secondary" lines={2}>
									{venue}
								</Text>
								{arrival ? (
									<Text variant="caption" weight="medium">
										{arrival}
									</Text>
								) : undefined}
							</Pressable>
						</Link>
					</View>
					{actions}
					{footer}
				</View>
				{status ? (
					<View
						style={{
							flexDirection: "row",
							alignItems: "center",
							flexWrap: "wrap",
							gap: space.xxs,
						}}
					>
						{status}
					</View>
				) : undefined}
				<View
					style={{
						borderTopWidth: geometry.border,
						borderTopColor: theme.border,
						paddingTop: space.xs,
					}}
				>
					{children}
				</View>
			</View>
		</View>
	);
};
