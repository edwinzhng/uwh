import { makeFunctionReference } from "convex/server";
import type { Value } from "convex/values";
import { mcpLimits } from "../src/domain/mcp-oauth";
import type { MutationCtx } from "./_generated/server";
import catalog from "./mcp_catalog.json";

type Operation = { kind: string; fields: object };
const operations = new Map<string, Operation>(Object.entries(catalog));
export const describeOperation = (name: string): Operation | undefined =>
	operations.get(name);
export const findOperations = (search: string): string[] =>
	Array.from(operations.keys()).filter((name) =>
		name.toLowerCase().includes(search.toLowerCase()),
	);
export const executeOperation = async (
	ctx: MutationCtx,
	name: string,
	input: string,
): Promise<string> => {
	const operation = describeOperation(name);
	if (!operation) throw Error("Unknown operation.");
	const args: Record<string, Value> = JSON.parse(input);
	const path = name.replace(".", ":");
	const result: unknown =
		operation.kind === "query"
			? await ctx.runQuery(makeFunctionReference<"query">(path), args)
			: operation.kind === "action"
				? await ctx.runMutation(
						makeFunctionReference<"mutation">("club:apply"),
						{ action: { ...args, type: name.slice(5) } },
					)
				: await ctx.runMutation(makeFunctionReference<"mutation">(path), args);
	return packOperationResult(result);
};
export const packOperationResult = (result: unknown): string => {
	const output = JSON.stringify(
		result ?? null,
		(key, value: unknown): unknown =>
			/token|secret|password|invitecode|privatekey|subscriptionurl/i.test(key)
				? undefined
				: value,
	);
	if (output.length > mcpLimits.resultCharacters)
		throw Error("Result too large. Request a smaller page.");
	return output;
};
