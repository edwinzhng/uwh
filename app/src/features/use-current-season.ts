import { useApp } from "../demo/app-state";
import type { Season } from "../domain/app-types";
import { useClubToday } from "./use-club-today";

export const useCurrentSeason = (): Season | undefined => {
	const { data } = useApp();
	const today = useClubToday();
	return data.seasons.find(
		(season) => season.start <= today && season.end >= today,
	);
};
