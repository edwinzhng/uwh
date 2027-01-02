import type { ReactElement } from "react";
import { View } from "react-native";
import { Row } from "./row";
import { useTheme } from "./theme";
import { radius, space } from "./tokens";

export const StepDots = ({
	steps,
}: {
	steps: readonly {
		id: string;
		label: string;
		done: boolean;
	}[];
}): ReactElement => {
	const theme = useTheme();
	return (
		<Row gap="xxs">
			{steps.map((step) => (
				<View
					key={step.id}
					accessibilityLabel={`${step.label}${step.done ? ", done" : ""}`}
					style={{
						width: space.xs,
						height: space.xs,
						borderRadius: radius.round,
						backgroundColor: step.done ? theme.text.secondary : "transparent",
						borderWidth: 1,
						borderColor: theme.text.secondary,
						opacity: step.done ? 1 : 0.45,
					}}
				/>
			))}
		</Row>
	);
};
