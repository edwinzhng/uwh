type Field = { fieldType: Shape; optional: boolean };
type Shape =
	| { type: "object"; value: Record<string, Field> }
	| { type: "array"; value: Shape }
	| { type: "union"; value: Shape[] }
	| { type: "record"; values: Field }
	| { type: "literal"; value: string }
	| { type: "id"; tableName: string }
	| { type: "number" | "string" | "boolean" | "null" };
const describe = (v: Shape): unknown => {
	switch (v.type) {
		case "object":
			return Object.fromEntries(
				Object.entries(v.value).map(([key, field]) => [
					field.optional ? `${key}?` : key,
					describe(field.fieldType),
				]),
			);
		case "union":
			return { oneOf: v.value.map(describe) };
		case "array":
			return [describe(v.value)];
		case "record":
			return { "<key>": describe(v.values.fieldType) };
		case "literal":
			return { literal: v.value };
		case "id":
			return `id(${v.tableName})`;
		default:
			return v.type;
	}
};
const lines = async (file: string): Promise<string[]> =>
	(await Bun.file(`${import.meta.dir}/mcp-${file}.txt`).text())
		.trim()
		.split("\n");
const catalog: Record<string, { kind: string; fields: unknown }> = {};
const actions = new Set(await lines("actions"));
for (const name of await lines("functions")) {
	const [file, fn] = name.split(".");
	if (!fn || !file) throw Error(name);
	const mod = await import(`../convex/${file}.ts`);
	const f = mod[fn];
	if (!f?.isPublic || (!f.isQuery && !f.isMutation)) throw Error(name);
	const input: Shape = JSON.parse(f.exportArgs());
	if (name === "club.apply") {
		const union = input.type === "object" && input.value.action?.fieldType;
		if (!union || union.type !== "union") throw Error(name);
		for (const action of union.value) {
			const type = action.type === "object" && action.value.type?.fieldType;
			if (
				action.type !== "object" ||
				!type ||
				type.type !== "literal" ||
				!actions.delete(type.value)
			)
				throw Error("Review action permissions");
			const { type: _, ...fields } = action.value;
			catalog[`club.${type.value}`] = {
				kind: "action",
				fields: describe({ type: "object", value: fields }),
			};
		}
	} else
		catalog[name] = {
			kind: f.isQuery ? "query" : "mutation",
			fields: describe(input),
		};
}
if (actions.size) throw Error("Unknown actions");
const path = "convex/mcp_catalog.json";
const content = `${JSON.stringify(catalog, null, "\t")}\n`;
if (process.argv.includes("--check")) {
	if (JSON.stringify(await Bun.file(path).json()) !== JSON.stringify(catalog))
		throw Error("Regenerate the MCP catalog");
} else await Bun.write(path, content);
