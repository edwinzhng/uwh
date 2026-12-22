import { memo, type ReactElement } from "react";
import { Image, StyleSheet } from "react-native";
import type { MaterialLayersProps } from "./material-layers-props";
import { space } from "./tokens";

export const MaterialLayers = memo(
	({ images, variation }: MaterialLayersProps): ReactElement => {
		const scaleX = variation > 0.5 ? -1.16 : 1.16;
		const scaleY = variation > 0.25 && variation < 0.75 ? -1.16 : 1.16;
		const opacity = 1 - Math.abs(1 - variation * 2);
		return (
			<>
				<Image
					source={images[0]}
					resizeMode="stretch"
					fadeDuration={0}
					style={[
						styles.image,
						{
							transform: [
								{ scaleX },
								{ scaleY },
								{ translateX: (variation - 1) * space.xs },
							],
						},
					]}
				/>
				<Image
					source={images[1]}
					resizeMode="stretch"
					fadeDuration={0}
					style={[
						styles.image,
						{
							opacity,
							transform: [
								{ scaleX },
								{ scaleY },
								{ translateY: variation * space.xs },
							],
						},
					]}
				/>
			</>
		);
	},
);
const styles = StyleSheet.create({
	image: {
		position: "absolute",
		top: 0,
		left: 0,
		width: "100%",
		height: "100%",
	},
});
