export const issuer = "https://app.calgaryuwh.com";
export const connectionPath = "/mcp-connect";
export const reviewUrl = `${issuer}${connectionPath}`;
export const mcpLimits = {
	legacyGrantDays: 30,
	accessSeconds: 3600,
	codeSeconds: 90,
	requestHours: 24,
	resultMinutes: 10,
	batchItems: 25,
	inventoryItems: 500,
	scheduleEvents: 30,
	attendanceRecords: 500,
	requestCharacters: 32768,
	resultCharacters: 120000,
} as const;
export const resource = `${issuer}/mcp`;
export const callback = "https://claude.ai/api/mcp/auth_callback";
export const clientId = "uwh-claude";
export const scope = "club";
export const validHash = (value: string): boolean =>
	/^[A-Za-z0-9_-]{43}$/.test(value);
const encode = (bytes: Uint8Array): string =>
	btoa(String.fromCharCode(...bytes))
		.replaceAll("+", "-")
		.replaceAll("/", "_")
		.replaceAll("=", "");
export const randomSecret = (): string =>
	encode(crypto.getRandomValues(new Uint8Array(32)));
export const digest = async (value: string): Promise<string> =>
	encode(
		new Uint8Array(
			await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)),
		),
	);
const isLoopback = (hostname: string): boolean =>
	["127.0.0.1", "[::1]", "localhost"].includes(hostname);
export const connectionTarget = (
	redirect: string,
): { local: boolean; host: string; origin: string } => {
	const { hostname, host, origin } = new URL(redirect);
	return { local: isLoopback(hostname), host, origin };
};
export const validRedirect = (uri: string): boolean => {
	if (uri.length > 1024 || /[\s\\#]/.test(uri) || !/^https?:\/\//.test(uri))
		return false;
	const parse = (): URL | undefined => {
		try {
			return new URL(uri);
		} catch {
			return undefined;
		}
	};
	const url = parse();
	if (!url) return false;
	return (
		!url.username &&
		!url.password &&
		!url.searchParams.has("code") &&
		!url.searchParams.has("state") &&
		!url.searchParams.has("error") &&
		(url.protocol === "https:" ||
			(url.protocol === "http:" && isLoopback(url.hostname)))
	);
};
export const validClient = (params: URLSearchParams): boolean =>
	Array.from(params.keys()).every((key) => params.getAll(key).length === 1) &&
	(params.get("client_id") === clientId ||
		validHash(params.get("client_id") ?? "")) &&
	(!params.has("resource") || params.get("resource") === resource) &&
	(!params.has("scope") || params.get("scope") === scope);
export const authorization = (
	params: URLSearchParams,
):
	| { challenge: string; state: string; client: string; redirect: string }
	| undefined => {
	const client = params.get("client_id") ?? "";
	const redirect = params.get("redirect_uri") ?? "";
	const challenge = params.get("code_challenge") ?? "";
	const state = params.get("state") ?? "";
	return validClient(params) &&
		(client === clientId ? redirect === callback : validRedirect(redirect)) &&
		params.get("response_type") === "code" &&
		params.get("code_challenge_method") === "S256" &&
		validHash(challenge) &&
		state.length > 0 &&
		state.length <= 2048
		? { challenge, state, client, redirect }
		: undefined;
};
