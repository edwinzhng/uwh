import { type ReactElement, useContext, useState } from "react";
import {
	Text as NativeText,
	Platform,
	View,
	type ViewStyle,
} from "react-native";
import { ActionTarget } from "./action-target";
import { Badge } from "./badge";
import { buttonColors } from "./button-colors";
import { activateButton } from "./button-feedback";
import type { ButtonProps } from "./button-props";
import { ButtonSpinner } from "./button-spinner";
import { FloatingControlContext } from "./floating-control-context";
import { useButtonHaptics } from "./haptics";
import { Icon } from "./icon";
import { buttonGlassStyle } from "./native-control-policy";
import { roleGlow } from "./role-glow";
import { useRoleTone } from "./role-scope";
import { useTheme } from "./theme";
import { control, corners, font, geometry, space, typography } from "./tokens";
import { ToolbarHighlight } from "./toolbar-highlight";
import { useControlSize } from "./use-control-size";
import { useMotion } from "./use-motion";
import { useNativeGlass } from "./use-native-glass";

export const ButtonControl = ({
	label,
	count,
	density = "standard",
	roleTone: explicitRole,
	validationError,
	onInvalid,
	leading,
	accessibilityLabel,
	onPress,
	prefix,
	icon,
	variant = "solid",
	isDisabled = false,
	isLoading = false,
	isSelected,
	testID,
	compact = density === "compact",
	round = false,
}: ButtonProps): ReactElement => {
	const theme = useTheme();
	const roleTone = useRoleTone(explicitRole);
	const inToolbar = useContext(FloatingControlContext);
	const floating = inToolbar && variant === "ghost";
	const Glass = useNativeGlass();
	const motion = useMotion();
	const [attempted, setAttempted] = useState(false);
	const haptic = useButtonHaptics();
	const defaultSize = useControlSize();
	const controlSize =
		compact && defaultSize < geometry.touch
			? geometry.compactControl
			: defaultSize;
	const [pressed, setPressed] = useState(false);
	const [focused, setFocused] = useState(false);
	const [hovered, setHovered] = useState(false);
	const blocked = isDisabled || isLoading;
	const interaction = isDisabled
		? "disabled"
		: isLoading
			? "rest"
			: pressed
				? "pressed"
				: hovered
					? "hover"
					: "rest";
	const colors = buttonColors(
		theme,
		variant,
		floating && (interaction === "hover" || interaction === "pressed")
			? "rest"
			: interaction,
		Boolean(isSelected),
	);
	const glyph = icon ?? prefix;
	const filter = density === "filter";
	const inline = density === "inline";
	const ripple = Platform.OS === "android" && motion && !blocked && !inline;
	const faceSize = inline
		? typography.h4.lineHeight
		: filter || density === "compact"
			? geometry.compactControl
			: controlSize;
	const textStyle = filter || inline ? typography.small : control.typography;
	const glassStyle =
		Glass && buttonGlassStyle(variant, density, inToolbar, isSelected);
	const glass = Glass && glassStyle !== undefined && !isDisabled;
	const filled = glassStyle === "tinted";
	const Face = glass ? Glass : View;
	const surface = glass
		? {
				glassEffectStyle: "regular" as const,
				isInteractive: motion && !blocked,
				colorScheme: theme.mode,
				tintColor: filled ? colors.background : undefined,
			}
		: undefined;
	const faceStyle: ViewStyle = {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: control.gap,
		minHeight: faceSize,
		minWidth: icon ? controlSize : undefined,
		alignSelf: icon ? "center" : "stretch",
		paddingHorizontal: icon
			? count === undefined
				? space.none
				: space.xs
			: filter
				? space.md
				: compact
					? space.xs
					: control.paddingX,
		paddingVertical: inline
			? 0
			: compact || filter
				? space.xxs
				: control.paddingY,
		borderRadius:
			glassStyle || floating
				? corners.pill
				: round
					? faceSize / 2
					: corners.button,
		boxShadow:
			roleTone && !blocked ? roleGlow(roleTone, theme.mode) : undefined,
		borderWidth: geometry.border,
		borderColor: glass ? "transparent" : colors.border,
		outlineWidth: focused ? geometry.focus : 0,
		outlineOffset: geometry.focus,
		outlineColor: theme.focus,
		backgroundColor: glass && !filled ? "transparent" : colors.background,
	};
	return (
		<>
			<ActionTarget
				testID={testID}
				android_ripple={ripple ? { foreground: true } : undefined}
				hitSlop={
					inline
						? { top: space.xxs, bottom: space.xxs, left: 0, right: 0 }
						: undefined
				}
				accessibilityRole="button"
				aria-pressed={isSelected}
				accessibilityLabel={accessibilityLabel ?? label}
				accessibilityHint={validationError}
				accessibilityState={{
					disabled: blocked,
					busy: isLoading,
					selected: isSelected,
				}}
				style={{
					borderRadius: ripple ? faceStyle.borderRadius : undefined,
					overflow: ripple ? "hidden" : undefined,
					alignSelf: icon ? "center" : undefined,
					minHeight:
						inline && controlSize < geometry.touch ? faceSize : controlSize,
					minWidth: icon || compact ? controlSize : undefined,
					maxWidth: "100%",
					justifyContent: "center",
					alignItems: "center",
				}}
				disabled={blocked}
				onPress={(): void => {
					if (blocked) return;
					setPressed(false);
					setAttempted(false);
					activateButton(
						{ isDisabled, isLoading, validationError },
						onPress,
						haptic,
						(message): void => {
							if (onInvalid) onInvalid(message);
							else setAttempted(true);
						},
					);
				}}
				onPressIn={(): void => setPressed(!blocked)}
				onPressOut={(): void => setPressed(false)}
				onFocus={(): void => setFocused(true)}
				onBlur={(): void => {
					setFocused(false);
					setPressed(false);
				}}
				onHoverIn={(): void => setHovered(true)}
				onHoverOut={(): void => setHovered(false)}
			>
				<Face {...surface} style={faceStyle}>
					{floating ? (
						<ToolbarHighlight active={!blocked && (hovered || pressed)} />
					) : undefined}
					{leading}
					{isLoading ? (
						<ButtonSpinner color={colors.foreground} />
					) : glyph ? (
						<Icon
							name={glyph}
							size={icon && icon !== "close" && icon !== "trash" ? "md" : "sm"}
							color={colors.foreground}
						/>
					) : undefined}
					{icon ? undefined : (
						<NativeText
							style={{
								fontFamily: font.medium,
								fontSize: textStyle.fontSize,
								lineHeight: textStyle.lineHeight,
								textAlign: "center",
								textAlignVertical: "center",
								includeFontPadding: false,
								color: colors.foreground,
								flexShrink: 1,
							}}
						>
							{label}
						</NativeText>
					)}
					{count !== undefined ? (
						<Badge label={String(count)} compact />
					) : undefined}
				</Face>
			</ActionTarget>
			{attempted && validationError && !blocked ? (
				<NativeText
					accessibilityRole="alert"
					style={{
						color: theme.danger.foreground,
						fontFamily: font.regular,
						fontSize: typography.body.fontSize,
						lineHeight: typography.body.lineHeight,
					}}
				>
					{validationError}
				</NativeText>
			) : undefined}
		</>
	);
};
