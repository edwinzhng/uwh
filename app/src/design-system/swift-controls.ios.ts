import { loadNativeComponent } from "../platform/load-native-component";
import { nativeFeatureAvailable } from "../platform/native-feature";

export const swiftControls = loadNativeComponent(
	nativeFeatureAvailable("ExpoUI"),
	() => {
		const ui: typeof import("@expo/ui/swift-ui") = require("@expo/ui/swift-ui");
		const modifiers: typeof import("@expo/ui/swift-ui/modifiers") = require("@expo/ui/swift-ui/modifiers");
		return { ui, modifiers };
	},
);
