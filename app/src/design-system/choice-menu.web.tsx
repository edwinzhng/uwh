import { Menu } from "@base-ui/react/menu";
import type { ReactElement } from "react";
import { Icon } from "./icon";
import type { MenuGroup } from "./picker-props";

export const ChoiceMenu = ({
	group,
	isDisabled,
}: {
	group: MenuGroup;
	isDisabled?: boolean;
}): ReactElement => (
	<Menu.RadioGroup
		value={group.items.find((item) => item.checked)?.id ?? null}
		onValueChange={(value): void => {
			const item = group.items.find((option) => option.id === value);
			if (item && !isDisabled && !item.isDisabled) item.onSelect();
		}}
	>
		{group.items.map((item) => (
			<Menu.RadioItem
				key={item.id}
				value={item.id}
				label={item.label}
				closeOnClick
				disabled={isDisabled || item.isDisabled}
				className="club-popup-item"
			>
				{item.icon ? <Icon name={item.icon} tone="secondary" /> : undefined}
				<span className="club-popup-item-label">{item.label}</span>
				<Menu.RadioItemIndicator className="club-popup-indicator">
					<Icon name="check" />
				</Menu.RadioItemIndicator>
			</Menu.RadioItem>
		))}
	</Menu.RadioGroup>
);
