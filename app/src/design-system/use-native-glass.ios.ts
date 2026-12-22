import { loadNativeComponent } from "../platform/load-native-component";
import { nativeFeatureAvailable } from "../platform/native-feature";
import { useReduceTransparency } from "./material-accessibility";

type Glass = typeof import("expo-glass-effect");
const NativeGlass = loadNativeComponent(
	nativeFeatureAvailable("ExpoGlassEffect"),
	() => {
		const glass: Glass = require("expo-glass-effect");
		return glass.isGlassEffectAPIAvailable() && glass.isLiquidGlassAvailable()
			? glass.GlassView
			: undefined;
	},
);

export const useNativeGlass = (): Glass["GlassView"] | undefined =>
	useReduceTransparency() ? undefined : NativeGlass;
