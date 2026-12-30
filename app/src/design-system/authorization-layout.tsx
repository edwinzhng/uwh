import type { ReactElement, ReactNode } from "react";
import { useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AuthBrand } from "./auth-brand";
import { PaginationScrollView as ScrollView } from "./pagination-scroll-view";
import { useTheme } from "./theme";
import { corners, geometry, space } from "./tokens";

export const AuthorizationLayout = ({
	children,
}: {
	children: ReactNode;
}): ReactElement => {
	const theme = useTheme();
	const { width } = useWindowDimensions();
	const narrow = width < 480;
	return (
		<SafeAreaView style={{ flex: 1, backgroundColor: theme.background.canvas }}>
			<ScrollView
				keyboardShouldPersistTaps="handled"
				contentContainerStyle={{
					flexGrow: 1,
					justifyContent: "center",
					alignItems: "center",
					paddingHorizontal: space.md,
					paddingVertical: narrow ? space.lg : space.xxl,
					gap: space.lg,
				}}
			>
				<AuthBrand compact />
				<View
					style={{
						minWidth: 0,
						width: "100%",
						maxWidth: 448,
						paddingHorizontal: narrow ? space.lg : space.xl,
						paddingVertical: space.lg,
						backgroundColor: theme.background.card,
						borderColor: theme.border,
						borderWidth: geometry.border,
						borderRadius: corners.control,
						gap: space.lg,
					}}
				>
					{children}
				</View>
			</ScrollView>
		</SafeAreaView>
	);
};
