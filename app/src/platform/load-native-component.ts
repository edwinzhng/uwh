export const loadNativeComponent = <Component>(
	available: boolean,
	load: () => Component,
): Component | undefined => {
	if (!available) return undefined;
	try {
		return load();
	} catch {
		return undefined;
	}
};
