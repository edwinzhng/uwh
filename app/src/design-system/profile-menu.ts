import type { PersonPickerProps } from "./person-picker-props";
import type { MenuAction, MenuGroup } from "./picker-props";

export const profileMenuGroups = ({
	value,
	options,
	onValueChange,
	views,
	account,
}: PersonPickerProps): MenuGroup[] => {
	const groups: MenuGroup[] = [];
	if (options.length > 1)
		groups.push({
			id: "profiles",
			label: "Acting as",
			exclusive: true,
			items: options.map((option) => ({
				id: option.id,
				label: option.name,
				icon: "user",
				checked: option.id === value,
				onSelect: (): void => {
					if (option.id !== value) onValueChange(option.id);
				},
			})),
		});
	if (views)
		groups.push({
			id: "views",
			label: "View as",
			exclusive: true,
			items: [
				{
					id: "personal",
					label: "Player",
					icon: "user",
					checked: views.value === "personal",
					onSelect: (): void => views.onValueChange("personal"),
				},
				{
					id: "coaching",
					label: "Coach",
					icon: "users",
					checked: views.value === "coaching",
					onSelect: (): void => views.onValueChange("coaching"),
				},
			],
		});
	if (account) {
		const items: MenuAction[] = [];
		if (account.onProfile)
			items.push({
				id: "profile",
				label: "View profile",
				icon: "user",
				onSelect: account.onProfile,
			});
		items.push({
			id: "settings",
			label: "Settings",
			icon: "gear",
			onSelect: account.onSettings,
		});
		if (account.onSignOut)
			items.push({
				id: "signOut",
				label: "Sign out",
				icon: "signOut",
				tone: "danger",
				onSelect: account.onSignOut,
			});
		groups.push({
			id: "account",
			label: options.length === 1 ? options.at(0)?.name : undefined,
			items,
		});
	}
	return groups;
};
