export const dateFormatter = (
	locale: string,
	options: Intl.DateTimeFormatOptions,
): ((timeZone: string) => Intl.DateTimeFormat) => {
	const byZone = new Map<string, Intl.DateTimeFormat>();
	return (timeZone: string): Intl.DateTimeFormat => {
		const cached = byZone.get(timeZone);
		if (cached) return cached;
		const formatter = new Intl.DateTimeFormat(locale, { ...options, timeZone });
		if (byZone.size >= 16) byZone.clear();
		byZone.set(timeZone, formatter);
		return formatter;
	};
};
const fullDate = dateFormatter("en-US", {
	month: "short",
	day: "numeric",
	year: "numeric",
});
const time = dateFormatter("en-US", { hour: "numeric", minute: "2-digit" });
const monthOnly = dateFormatter("en", { month: "short" });
const monthYear = dateFormatter("en", { month: "short", year: "numeric" });
const monthShortYear = dateFormatter("en", { month: "short", year: "2-digit" });
export const displayMonth = (
	month: string,
	year?: "numeric" | "2-digit",
): string => {
	const format =
		year === "numeric"
			? monthYear
			: year === "2-digit"
				? monthShortYear
				: monthOnly;
	return format("UTC").format(new Date(`${month}-01T12:00:00Z`));
};
export const displayDate = (
	value: string | number | Date,
	timeZone = "UTC",
): string => {
	const calendarDate =
		typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
	const date =
		value instanceof Date
			? value
			: new Date(calendarDate ? `${value}T12:00:00Z` : value);
	if (!Number.isFinite(date.getTime())) return "—";
	return fullDate(calendarDate ? "UTC" : timeZone).format(date);
};

export const displayDateTime = (value: number, timeZone?: string): string =>
	`${displayDate(value, timeZone)} · ${time(timeZone ?? "UTC").format(value)}`;
