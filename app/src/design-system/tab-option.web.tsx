import type { ReactElement } from "react";
import { roleGlow } from "./role-glow";
import { useRoleTone } from "./role-scope";
import { RoleTabMarker } from "./role-tab-marker";
import { useRoleTabTreatment } from "./role-tab-treatment";
import { tabAppearance, useTabAppearance } from "./tab-appearance";
import type { TabOptionProps } from "./tab-option";
import { useTheme } from "./theme";
import { control, font, geometry, space } from "./tokens";
export const TabOption = ({
	label,
	roleTone: explicitRole,
	selected,
	indicatorReady = false,
	disabled,
	onPress,
	onFocus,
}: TabOptionProps): ReactElement => {
	const theme = useTheme();
	const appearance = useTabAppearance();
	const styles = tabAppearance(appearance, theme);
	const treatment = useRoleTabTreatment();
	const roleTone = useRoleTone(explicitRole);
	return (
		<button
			type="button"
			role="tab"
			aria-selected={selected}
			aria-label={label}
			aria-description={
				roleTone
					? `${roleTone === "coach" ? "Coach" : "Admin"} access`
					: undefined
			}
			disabled={disabled}
			tabIndex={selected ? 0 : -1}
			onClick={(event): void => onPress(event.detail === 0)}
			onFocus={onFocus}
			onKeyDown={(event): void => {
				if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
					return;
				const tabs = Array.from(
					event.currentTarget
						.closest('[role="tablist"]')
						?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ??
						[],
				);
				const index = tabs.indexOf(event.currentTarget);
				const next =
					event.key === "Home"
						? tabs.at(0)
						: event.key === "End"
							? tabs.at(-1)
							: tabs.at(
									(index +
										(event.key === "ArrowRight" ? 1 : -1) +
										tabs.length) %
										tabs.length,
								);
				event.preventDefault();
				next?.focus({ preventScroll: true });
				next?.click();
			}}
			style={{
				minWidth: geometry.touch,
				minHeight: geometry.touch,
				position: "relative",
				display: "flex",
				alignItems: "center",
				gap: space.xs,
				padding: `0 ${styles.optionPadding}px`,
				border:
					appearance === "outline"
						? `${geometry.border}px solid ${selected ? theme.controlBorder : theme.border}`
						: 0,
				whiteSpace: "nowrap",
				background:
					selected && !indicatorReady && appearance !== "underline"
						? styles.selected
						: "transparent",
				borderRadius: styles.radius,
				boxShadow:
					roleTone && treatment === "glow"
						? roleGlow(roleTone, theme.mode, true)
						: undefined,
				opacity: disabled ? geometry.disabledOpacity : 1,
				cursor: "pointer",
				fontFamily: font.medium,
				fontSize: control.typography.fontSize,
				color: selected ? theme.text.primary : theme.text.secondary,
			}}
		>
			{roleTone && treatment === "dot" ? (
				<RoleTabMarker tone={roleTone} treatment="dot" />
			) : undefined}
			{label}
			{roleTone && (treatment === "underline" || treatment === "label") ? (
				<RoleTabMarker tone={roleTone} treatment={treatment} />
			) : undefined}
		</button>
	);
};
