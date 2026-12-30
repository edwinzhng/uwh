import type { ReactElement } from "react";
import { Row } from "./row";
import { Text } from "./text";
import { UwhMark } from "./uwh-mark";

export const AuthBrand = ({
	compact = false,
}: {
	compact?: boolean;
}): ReactElement => (
	<Row justify="center" gap="xs">
		<UwhMark size={compact ? 32 : 40} />
		<Text variant={compact ? "h4" : "h1"} lines={1}>
			UWH Club
		</Text>
	</Row>
);
