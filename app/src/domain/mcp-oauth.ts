export const issuer = "https://app.calgaryuwh.com";
export const reviewUrl = `${issuer}/mcp-connect`;
export const mcpLimits = {
	grantDays: 30,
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
export const validClient = (params: URLSearchParams): boolean =>
	Array.from(params.keys()).every((key) => params.getAll(key).length === 1) &&
	params.get("client_id") === clientId &&
	(!params.has("resource") || params.get("resource") === resource) &&
	(!params.has("scope") || params.get("scope") === scope);
export const authorization = (
	params: URLSearchParams,
): { challenge: string; state: string } | undefined => {
	const challenge = params.get("code_challenge") ?? "";
	const state = params.get("state") ?? "";
	return validClient(params) &&
		params.get("redirect_uri") === callback &&
		params.get("response_type") === "code" &&
		params.get("code_challenge_method") === "S256" &&
		validHash(challenge) &&
		state.length > 0 &&
		state.length <= 2048
		? { challenge, state }
		: undefined;
};
