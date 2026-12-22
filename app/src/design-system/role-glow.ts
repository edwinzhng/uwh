import { rainbowPalette } from "./rainbow-palette";
export type RoleTone = "coach" | "admin";
export const rolePalette = (
	role: RoleTone,
): { accent: string; light: string; dark: string } =>
	rainbowPalette[role === "coach" ? "blue" : "orange"];
export const roleGlow = (
	role: RoleTone,
	mode: "light" | "dark",
	inset = false,
): string => {
	const color = rolePalette(role).accent;
	const opacity = mode === "dark" ? "1F" : "16";
	return `${inset ? "inset " : ""}0 0 ${inset ? 18 : 28}px ${color}${opacity}`;
};
