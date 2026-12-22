import type { ReactElement, ReactNode } from "react";

export const CardMaterialProvider = ({
	children,
}: {
	children: ReactNode;
}): ReactElement => <>{children}</>;
