export type CelebrationKind = "gold" | "silver" | "bronze";
type Triple = readonly [number, number, number];

export type FireworkBurst = {
	x: number;
	y: number;
	start: number;
	radius: number;
	trail: number;
	spark: number;
	tint: Triple;
};

export type CelebrationScene = {
	placing: number;
	metal: Triple;
	bursts: readonly FireworkBurst[];
};

const burst = (
	x: number,
	y: number,
	start: number,
	radius: number,
	tint: Triple,
	style: "willow" | "peony",
): FireworkBurst => ({
	x,
	y,
	start,
	radius,
	tint,
	trail: style === "willow" ? 0.82 : 0.1,
	spark: style === "willow" ? 1 : 1.7,
});

const champagne: Triple = [1, 0.78, 0.52];
const golden: Triple = [1, 0.6, 0.16];
const crimson: Triple = [1, 0.12, 0.26];
const lime: Triple = [0.55, 1, 0.1];
const ice: Triple = [0.62, 0.82, 1];
const azure: Triple = [0.16, 0.46, 1];
const ember: Triple = [1, 0.4, 0.12];

export const celebrationScenes: Record<CelebrationKind, CelebrationScene> = {
	gold: {
		placing: 1,
		metal: [1, 0.6, 0.13],
		bursts: [
			burst(0.5, 0.66, 0.15, 1.05, champagne, "willow"),
			burst(0.14, 0.8, 0.75, 0.6, crimson, "peony"),
			burst(0.86, 0.74, 1.1, 0.62, lime, "peony"),
			burst(0.24, 0.42, 1.7, 0.8, golden, "willow"),
			burst(0.8, 0.88, 2.4, 0.75, champagne, "willow"),
			burst(0.88, 0.36, 2.9, 0.6, crimson, "peony"),
			burst(0.12, 0.62, 3.4, 0.6, azure, "peony"),
			burst(0.5, 0.74, 4.1, 1.15, golden, "willow"),
		],
	},
	silver: {
		placing: 2,
		metal: [0.86, 0.89, 0.93],
		bursts: [
			burst(0.5, 0.66, 0.15, 1, ice, "willow"),
			burst(0.15, 0.78, 0.9, 0.6, azure, "peony"),
			burst(0.84, 0.82, 1.6, 0.75, champagne, "willow"),
			burst(0.86, 0.4, 2.5, 0.6, azure, "peony"),
			burst(0.2, 0.52, 3.2, 0.7, ice, "willow"),
			burst(0.52, 0.76, 4.1, 1, ice, "willow"),
		],
	},
	bronze: {
		placing: 3,
		metal: [0.86, 0.38, 0.17],
		bursts: [
			burst(0.5, 0.66, 0.15, 1, ember, "willow"),
			burst(0.84, 0.78, 1, 0.6, crimson, "peony"),
			burst(0.16, 0.76, 1.8, 0.75, golden, "willow"),
			burst(0.86, 0.42, 2.8, 0.6, lime, "peony"),
			burst(0.5, 0.74, 3.9, 1, ember, "willow"),
		],
	},
};

export const maximumBursts = 8;
const streaks = 150;
const trailSteps = 40;
export const sparkStride = 6;

const scatter = (seed: number): number => {
	const value = Math.sin(seed * 12.9898) * 43758.5453;
	return value - Math.floor(value);
};

export const createSparkVertices = (): Float32Array =>
	new Float32Array(
		Array.from({ length: streaks }, (_, streak): number[] => {
			const height = 1 - (2 * (streak + 0.5)) / streaks;
			const ring = Math.sqrt(1 - height * height);
			const turn = streak * 2.399963 + scatter(streak + 1) * 0.35;
			const speed = 0.82 + scatter(streak + 201) * 0.26;
			return Array.from({ length: trailSteps }, (_, step): number[] => [
				Math.cos(turn) * ring * speed,
				height * speed,
				Math.sin(turn) * ring * speed,
				step / (trailSteps - 1),
				scatter(streak + 401),
				scatter(streak * trailSteps + step + 601),
			]).flat();
		}).flat(),
	);
