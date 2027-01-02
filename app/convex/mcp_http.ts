import type { HttpRouter } from "convex/server";
import type { Equipment } from "../src/domain/app-types";
import { maxEquipmentQuantity } from "../src/domain/equipment";
import {
	digest,
	issuer,
	mcpLimits,
	randomSecret,
	resource,
	reviewUrl,
	scope,
	validClient,
	validHash,
	validRedirect,
} from "../src/domain/mcp-oauth";
import { internal } from "./_generated/api";
import { httpAction } from "./_generated/server";
import { describeOperation, findOperations } from "./mcp_operations";

const headers = {
	"Cache-Control": "no-store",
	"X-Content-Type-Options": "nosniff",
};
const json = (body: unknown, status = 200): Response =>
	Response.json(body, { headers, status });
const unauthorized = (): Response =>
	new Response(null, {
		status: 401,
		headers: {
			...headers,
			"WWW-Authenticate":
				'Bearer resource_metadata="' +
				issuer +
				'/.well-known/oauth-protected-resource/mcp", scope="' +
				scope +
				'"',
		},
	});
const metadata = httpAction(async () =>
	json({
		resource,
		authorization_servers: [issuer],
		scopes_supported: [scope],
		bearer_methods_supported: ["header"],
	}),
);
const discovery = httpAction(async () =>
	json({
		issuer,
		authorization_endpoint: reviewUrl,
		registration_endpoint: `${issuer}/oauth/register`,
		token_endpoint: `${issuer}/oauth/token`,
		response_types_supported: ["code"],
		grant_types_supported: ["authorization_code", "refresh_token"],
		token_endpoint_auth_methods_supported: ["none"],
		code_challenge_methods_supported: ["S256"],
		scopes_supported: [scope],
	}),
);
const register = httpAction(async (ctx, req) => {
	if (!req.headers.get("content-type")?.startsWith("application/json"))
		return json({ error: "invalid_client_metadata" }, 400);
	const raw = await req.text();
	if (raw.length > 8192) return json({ error: "invalid_client_metadata" }, 400);
	const body: unknown = await Promise.resolve()
		.then(() => JSON.parse(raw))
		.catch(() => undefined);
	if (
		!record(body) ||
		(body.token_endpoint_auth_method !== undefined &&
			body.token_endpoint_auth_method !== "none")
	)
		return json({ error: "invalid_client_metadata" }, 400);
	const redirects = body.redirect_uris;
	if (
		!Array.isArray(redirects) ||
		!redirects.length ||
		redirects.length > 8 ||
		!redirects.every((uri) => typeof uri === "string" && validRedirect(uri))
	)
		return json({ error: "invalid_redirect_uri" }, 400);
	const client = randomSecret();
	if (
		!(await ctx.runMutation(internal.mcp.registerClient, { client, redirects }))
	)
		return json({ error: "temporarily_unavailable" }, 429);
	return json(
		{
			client_id: client,
			redirect_uris: redirects,
			token_endpoint_auth_method: "none",
			grant_types: ["authorization_code", "refresh_token"],
			response_types: ["code"],
			scope,
		},
		201,
	);
});
const token = httpAction(async (ctx, req) => {
	if (
		!req.headers
			.get("content-type")
			?.startsWith("application/x-www-form-urlencoded")
	)
		return json({ error: "invalid_request" }, 400);
	const body = await req.text();
	if (body.length > 8192) return json({ error: "invalid_request" }, 400);
	const params = new URLSearchParams(body);
	if (!validClient(params)) return json({ error: "invalid_client" }, 400);
	const code = params.get("grant_type") === "authorization_code";
	const verifier = params.get("code_verifier") ?? "";
	const credential = params.get(code ? "code" : "refresh_token") ?? "";
	if (
		!validHash(credential) ||
		(code
			? !params.get("redirect_uri") ||
				!/^[-A-Za-z0-9._~]{43,128}$/.test(verifier)
			: params.get("grant_type") !== "refresh_token")
	)
		return json({ error: "invalid_grant" }, 400);
	const access = randomSecret();
	const refresh = randomSecret();
	const ok = await ctx.runMutation(internal.mcp.exchange, {
		client: params.get("client_id") ?? "",
		redirect: code ? (params.get("redirect_uri") ?? "") : undefined,
		hash: await digest(credential),
		challenge: code ? await digest(verifier) : undefined,
		access: await digest(access),
		refresh: await digest(refresh),
	});
	return ok
		? json({
				access_token: access,
				refresh_token: refresh,
				token_type: "Bearer",
				expires_in: mcpLimits.accessSeconds,
				scope,
			})
		: json({ error: "invalid_grant" }, 400);
});
const string = { type: "string" };
const object = (properties: Record<string, unknown>): object => ({
	type: "object",
	properties,
	additionalProperties: false,
	required: Object.keys(properties),
});
const memberTools = [
	{
		name: "find_operations",
		description:
			"Find UWH Club operations by partial name. Empty search lists all. Availability depends on your signed-in permissions.",
		inputSchema: object({ search: string }),
	},
	{
		name: "describe_operation",
		description:
			"Get operation parameters. A trailing ? marks an optional field. Arrays show one example shape. Omit the ? when calling.",
		inputSchema: object({ operation: string }),
	},
	{
		name: "request_operation",
		description:
			"Request a read or change as the signed-in user. Describe the operation first. Most requests return a review URL and wait for approval. An administrator's attendance import preview, history and commit run immediately. Never claim completion while pending. Only one request can be pending.",
		inputSchema: object({ operation: string, parameters: { type: "object" } }),
	},
	{
		name: "operation_result",
		description: `Fetch an approved request result within ${mcpLimits.resultMinutes} minutes of approval. Use the id from request_operation.`,
		inputSchema: object({ id: string }),
	},
];
const adminTools = [
	{
		name: "list_inventory",
		description: "List equipment including item IDs and total quantities.",
		inputSchema: object({}),
	},
	{
		name: "list_schedule",
		description: `List up to ${mcpLimits.scheduleEvents} events starting on or after a YYYY-MM-DD club date.`,
		inputSchema: object({ from: string }),
	},
	{
		name: "attendance_counts",
		description:
			"Count existing event-level responses and attendance separately. Excludes missing records and per-part details.",
		inputSchema: object({ eventId: string }),
	},
	{
		name: "propose_inventory",
		description: `Queue up to ${mcpLimits.batchItems} items for admin review. Use an empty id for new items, exact existing id for edits, absolute total quantity and empty size if unspecified. Return the review link. Never claim the changes are applied.`,
		inputSchema: object({
			items: {
				type: "array",
				minItems: 1,
				maxItems: mcpLimits.batchItems,
				items: object({
					id: string,
					name: string,
					size: string,
					condition: { type: "string", enum: ["ready", "repair"] },
					quantity: {
						type: "integer",
						minimum: 1,
						maximum: maxEquipmentQuantity,
					},
				}),
			},
		}),
	},
];
const record = (x: unknown): x is Record<string, unknown> =>
	!!x && typeof x === "object" && !Array.isArray(x);
const item = (x: unknown): x is Equipment =>
	record(x) &&
	typeof x.id === "string" &&
	typeof x.name === "string" &&
	typeof x.size === "string" &&
	typeof x.quantity === "number" &&
	(x.condition === "ready" || x.condition === "repair");
const mcp = httpAction(async (ctx, req) => {
	const origin = req.headers.get("origin");

	const bearer = req.headers
		.get("authorization")
		?.match(/^Bearer ([\w-]{43})$/i)
		?.at(1);
	if (!bearer) return unauthorized();
	const access = await digest(bearer);
	const actor = await ctx.runQuery(internal.mcp.authenticated, { access });
	if (!actor) return unauthorized();
	if (origin && origin !== issuer && origin !== actor.origin)
		return json({ error: "Forbidden" }, 403);
	const tools = actor.admin ? [...memberTools, ...adminTools] : memberTools;
	if (req.method !== "POST")
		return new Response(null, { status: 405, headers: { Allow: "POST" } });
	if (!req.headers.get("content-type")?.startsWith("application/json"))
		return json({ error: "Expected JSON" }, 415);
	const raw = await req.text();
	if (raw.length > mcpLimits.requestCharacters)
		return json({ error: "Request too large" }, 413);
	const parse = (): unknown => JSON.parse(raw);
	const rpc: unknown = await Promise.resolve()
		.then(parse)
		.catch(() => undefined);
	if (!record(rpc) || rpc.jsonrpc !== "2.0" || typeof rpc.method !== "string")
		return json(
			{
				jsonrpc: "2.0",
				id: null,
				error: { code: -32600, message: "Invalid request" },
			},
			400,
		);
	const { id, method, params } = rpc;
	if (id === undefined && method.startsWith("notifications/"))
		return new Response(null, { status: 202, headers });
	if (typeof id !== "number" && typeof id !== "string")
		return json({ error: "Invalid id" }, 400);
	const result = (value: unknown): Response =>
		json({ jsonrpc: "2.0", id, result: value });
	const error = (code: number, message: string): Response =>
		json({ jsonrpc: "2.0", id, error: { code, message } });
	if (method === "initialize") {
		const version = record(params) ? params.protocolVersion : undefined;
		return result({
			protocolVersion:
				typeof version === "string" &&
				["2025-03-26", "2025-06-18", "2025-11-25"].includes(version)
					? version
					: "2025-11-25",
			capabilities: { tools: {} },
			serverInfo: { name: "uwh-club", version: "1.0.0" },
		});
	}
	if (method === "ping") return result({});
	if (method === "tools/list") return result({ tools });
	if (method !== "tools/call") return error(-32601, "Unknown method");
	if (
		!record(params) ||
		!tools.some((t) => t.name === params.name) ||
		typeof params.name !== "string"
	)
		return error(-32602, "Unknown tool");
	const args = params.arguments ?? {};
	if (!record(args)) return error(-32602, "Invalid arguments");
	const { name } = params;
	const value =
		name === "list_schedule"
			? args.from
			: name === "attendance_counts"
				? args.eventId
				: "";
	if (typeof value !== "string") return error(-32602, "Missing argument");
	try {
		const reply = (text: string): Response =>
			result({ content: [{ type: "text", text }] });
		if (name === "find_operations" && typeof args.search === "string")
			return reply(JSON.stringify(findOperations(args.search)));
		if (name === "operation_result" && typeof args.id === "string")
			return reply(
				await ctx.runQuery(internal.mcp.operationResult, {
					access,
					id: args.id,
				}),
			);
		if (name === "describe_operation" || name === "request_operation") {
			if (typeof args.operation !== "string")
				return error(-32602, "Missing operation");
			const op = describeOperation(args.operation);
			if (!op) return error(-32602, "Unknown operation");
			if (name === "describe_operation") return reply(JSON.stringify(op));
			const parameters = args.parameters;
			if (
				!record(parameters) ||
				Object.keys(parameters).some(
					(k) =>
						!Object.hasOwn(op.fields, k) && !Object.hasOwn(op.fields, `${k}?`),
				) ||
				Object.keys(op.fields).some(
					(k) => !k.endsWith("?") && !Object.hasOwn(parameters, k),
				)
			)
				return error(
					-32602,
					"Check required and unknown parameters with describe_operation",
				);
			if (args.operation === "club.current" && !parameters.screen)
				return error(-32602, "Choose a screen");
			return reply(
				await ctx.runMutation(internal.mcp.requestOperation, {
					access,
					name: args.operation,
					input: JSON.stringify(parameters),
				}),
			);
		}
		if (name === "propose_inventory") {
			const items = args.items;
			if (
				!Array.isArray(items) ||
				!items.length ||
				items.length > mcpLimits.batchItems ||
				!items.every(item)
			)
				return error(-32602, "Invalid items");
			const text = await ctx.runMutation(internal.mcp.propose, {
				access,
				items,
				nonce: randomSecret(),
			});
			return reply(text);
		}
		const text = await ctx.runQuery(internal.mcp.read, { access, name, value });
		return reply(text);
	} catch {
		return result({
			isError: true,
			content: [
				{
					type: "text",
					text: "Request failed. Check access, IDs, duplicates, quantities and active loans.",
				},
			],
		});
	}
});
export const registerMcp = (http: HttpRouter): void => {
	for (const path of [
		"/.well-known/oauth-protected-resource",
		"/.well-known/oauth-protected-resource/mcp",
	])
		http.route({ path, method: "GET", handler: metadata });
	http.route({
		path: "/.well-known/oauth-authorization-server",
		method: "GET",
		handler: discovery,
	});
	http.route({ path: "/oauth/register", method: "POST", handler: register });
	http.route({ path: "/oauth/token", method: "POST", handler: token });
	http.route({ path: "/mcp", method: "POST", handler: mcp });
	http.route({ path: "/mcp", method: "GET", handler: mcp });
};
