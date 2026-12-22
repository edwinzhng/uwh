import { Platform } from "react-native";
import { loadNativeComponent } from "../platform/load-native-component";
import { nativeFeatureAvailable } from "../platform/native-feature";

export const NativeSegments = loadNativeComponent(
	Platform.OS !== "web" && nativeFeatureAvailable("ExpoUI"),
	() => {
		const segments: typeof import("@expo/ui/community/segmented-control") = require("@expo/ui/community/segmented-control");
		return segments.SegmentedControl;
	},
);
