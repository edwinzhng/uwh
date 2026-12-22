import { useLocalSearchParams } from "expo-router";
import type { ReactElement } from "react";
import { HomeWorkspace } from "../backend/home-workspace";
import { useApp } from "../demo/app-state";
import { HomeCardTreatmentContext, homeCardTreatment } from "../design-system";
import { canCoach } from "../domain/app-rules";

import { HomeDashboard } from "./home-dashboard";
import { useClubNow } from "./use-club-now";

const HomeContent = (): ReactElement => {
	const { account } = useApp();
	const params = useLocalSearchParams<{ reviewCards?: string }>();
	const treatment =
		process.env.EXPO_PUBLIC_REVIEW_MODE === "true" && params.reviewCards
			? homeCardTreatment(params.reviewCards)
			: undefined;
	const workspace = canCoach(account) ? "coaching" : "personal";

	const now = useClubNow();
	return (
		<HomeCardTreatmentContext value={treatment}>
			<HomeDashboard now={now} view={workspace} />
		</HomeCardTreatmentContext>
	);
};

export const HomeScreen = (): ReactElement => (
	<HomeWorkspace>
		<HomeContent />
	</HomeWorkspace>
);
