import { Platform } from "react-native";
import { loadNativeComponent } from "../platform/load-native-component";
import { nativeFeatureAvailable } from "../platform/native-feature";

export const NativeMenuView = loadNativeComponent(
	Platform.OS !== "ios" && nativeFeatureAvailable("ExpoUI"),
	() => {
		const menu: typeof import("@expo/ui/community/menu") = require("@expo/ui/community/menu");
		return menu.MenuView;
	},
);
