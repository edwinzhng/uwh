import { atom, useAtom } from "jotai";
import { useApp } from "../demo/app-state";
import { defaultSeasonId } from "../domain/seasons";
import { useCurrentSeason } from "./use-current-season";

const selectedSeason = atom<string>();
export const useSeason = (): [string, (value: string) => void] => {
	const { data } = useApp();
	const [selected, select] = useAtom(selectedSeason);
	const current = useCurrentSeason();
	const season =
		data.seasons.find((season) => season.id === selected) ??
		current ??
		data.seasons.at(-1);
	return [season?.id ?? defaultSeasonId, select];
};
