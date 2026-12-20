const compactTime = (time: string): { clock: string; period: string } => {
	const [hour, minute] = time.split(":");
	const hours = Number(hour);
	return {
		clock: `${hours % 12 || 12}${minute === "00" ? "" : `:${minute}`}`,
		period: hours < 12 ? "am" : "pm",
	};
};

export const eventTimeRange = (start: string, end: string): string => {
	const from = compactTime(start);
	const to = compactTime(end);
	return `${from.clock}${from.period === to.period ? "" : from.period}–${to.clock}${to.period}`;
};

const dateFormatter = (
	options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat =>
	new Intl.DateTimeFormat("en-US", { ...options, timeZone: "UTC" });
const weekday = dateFormatter({ weekday: "short" });
const day = dateFormatter({ day: "numeric" });
const month = dateFormatter({ month: "short" });
export const eventDateParts = (
	date: string,
): {
	weekday: string;
	day: string;
	month: string;
} => {
	const value = new Date(`${date}T12:00:00Z`);
	return {
		weekday: weekday.format(value),
		day: day.format(value),
		month: month.format(value),
	};
};
