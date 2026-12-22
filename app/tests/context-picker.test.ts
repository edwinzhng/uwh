import { expect, test } from "bun:test";
import { invokeMenuAction } from "../src/design-system/context-menu-policy";
import { nativeMenuActions } from "../src/design-system/native-menu-actions";
import {
	pickerMenuGroups,
	pickerPresentation,
} from "../src/design-system/picker-menu";
import { profileMenuGroups } from "../src/design-system/profile-menu";

test("short choices stay anchored while search and paging stay available", (): void => {
	for (const searchable of [false, true]) {
		expect(pickerPresentation({ count: 5, searchable, hasFooter: false })).toBe(
			"menu",
		);
		expect(pickerPresentation({ count: 5, searchable, hasFooter: true })).toBe(
			"sheet",
		);
		expect(pickerPresentation({ count: 0, searchable, hasFooter: false })).toBe(
			"sheet",
		);
	}
	expect(
		pickerPresentation({ count: 21, searchable: false, hasFooter: false }),
	).toBe("sheet");
	expect(
		pickerPresentation({ count: 18, searchable: false, hasFooter: false }),
	).toBe("menu");
	expect(
		pickerPresentation({ count: 18, searchable: true, hasFooter: false }),
	).toBe("sheet");
});
test("choice menus preserve disabled, selected, reselect and clear actions", (): void => {
	const changes: (string | undefined)[] = [];
	const groups = pickerMenuGroups(
		{
			label: "Player",
			value: "one:1",
			options: [
				{ label: "Alex", value: "one:1", person: { name: "Alex" } },
				{ label: "Sam", value: "two", isDisabled: true },
				{ label: "Casey", value: "three" },
			],
			onValueChange: (value): void => {
				changes.push(value);
			},
		},
		true,
	);
	const actions = nativeMenuActions(groups).at(0)?.subactions;
	expect(actions?.at(0)?.state).toBe("on");
	expect(actions?.at(1)?.attributes?.disabled).toBe(true);
	expect(invokeMenuAction(groups, "options:two")).toBe(false);
	expect(invokeMenuAction(groups, "options:three", true)).toBe(false);
	expect(invokeMenuAction(groups, "options:one:1")).toBe(true);
	invokeMenuAction(groups, "options:three");
	invokeMenuAction(groups, "reset:clear");
	expect(changes).toEqual(["one:1", "three", undefined]);
});
test("profile menu only offers the supplied people, roles and account actions", (): void => {
	const calls: string[] = [];
	const choose = (name: string): void => {
		calls.push(name);
	};
	const props = {
		value: "me",
		options: [{ id: "me", name: "A", relationship: "You" as const }],
		onValueChange: choose,
	};
	expect(profileMenuGroups(props)).toEqual([]);
	const groups = profileMenuGroups({
		...props,
		options: [
			...props.options,
			{ id: "child", name: "B", relationship: "Child" },
		],
		views: { value: "personal", onValueChange: choose },
		account: {
			onSettings: () => choose("settings"),
			onSignOut: () => choose("signOut"),
		},
	});
	expect(invokeMenuAction(groups, "profiles:unknown")).toBe(false);
	expect(invokeMenuAction(groups, "account:profile")).toBe(false);
	for (const id of [
		"profiles:me",
		"profiles:child",
		"views:coaching",
		"account:settings",
		"account:signOut",
	])
		invokeMenuAction(groups, id);
	expect(calls).toEqual(["child", "coaching", "settings", "signOut"]);
});
