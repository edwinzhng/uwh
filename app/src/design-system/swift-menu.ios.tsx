import type { ModifierConfig } from "@expo/ui/swift-ui/modifiers";
import type { ReactElement } from "react";
import { invokeMenuAction } from "./context-menu-policy";
import type { MenuGroup } from "./picker-props";
import { swiftControls } from "./swift-controls.ios";
import { symbols } from "./swift-symbols.ios";

export const SwiftMenu = ({
	trigger,
	label,
	groups,
	isDisabled,
	modifiers,
}: {
	trigger: ReactElement;
	label: string;
	groups: readonly MenuGroup[];
	isDisabled?: boolean;
	modifiers?: ModifierConfig[];
}): ReactElement | undefined => {
	if (!swiftControls) return undefined;
	const {
		ui: { Menu, Section, Button, Toggle },
		modifiers: m,
	} = swiftControls;
	return (
		<Menu
			label={trigger}
			modifiers={[
				m.menuStyle("button"),
				m.menuIndicator("hidden"),
				...(modifiers ?? [m.buttonStyle("plain"), m.accessibilityLabel(label)]),
			]}
		>
			{groups
				.filter((group) => group.items.length > 0)
				.map((group) => (
					<Section key={group.id} title={group.label}>
						{group.items.map((item) => {
							const select = (): void => {
								invokeMenuAction(groups, `${group.id}:${item.id}`, isDisabled);
							};
							const props = {
								label: item.label,
								systemImage: item.icon ? symbols[item.icon] : undefined,
								modifiers: [m.disabled(Boolean(isDisabled || item.isDisabled))],
							};
							return item.checked !== undefined ? (
								<Toggle
									key={item.id}
									{...props}
									isOn={item.checked}
									onIsOnChange={select}
								/>
							) : (
								<Button
									key={item.id}
									{...props}
									role={item.tone === "danger" ? "destructive" : undefined}
									onPress={select}
								/>
							);
						})}
					</Section>
				))}
		</Menu>
	);
};
