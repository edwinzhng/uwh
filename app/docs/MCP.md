# Connect an MCP agent to UWH Club

## Release

Deploy the Convex schema and functions together, then publish the web app with its Vercel rewrites. The connector targets app.calgaryuwh.com. The web consent screen is restricted to that origin and to signed-in club members. No native build is required.

Check that [discovery](https://app.calgaryuwh.com/.well-known/oauth-authorization-server) returns JSON, that an unauthenticated MCP POST returns 401 with a resource metadata challenge, and that the web consent page loads. Test a connection, list inventory, stage a change, reject it and disconnect before relying on the connector.

## Connect

1. Sign in to UWH Club on the web with your club account.
2. Add `https://app.calgaryuwh.com/mcp` to your agent as a remote MCP server. Use OAuth with dynamic client registration, public client authentication (`none`) and S256 PKCE. Only HTTPS and local loopback HTTP callbacks are supported.
3. If your agent needs a manual client ID, register its exact `redirect_uris` via JSON POST to `/oauth/register` with `token_endpoint_auth_method` set to `none`. Use the returned `client_id` without a secret. [Claude](https://claude.ai/settings/connectors) can still use `uwh-claude` with `https://claude.ai/api/mcp/auth_callback`.
4. Connect, verify the callback origin, account and club, then select **Connect agent** only if you trust that destination.

One connection per member lasts up to 30 days. Reconnecting replaces it and rejects outstanding proposals. Use [Manage connection](https://app.calgaryuwh.com/mcp-connect) to disconnect or review changes. Disconnecting blocks future access. Information already shared with the agent can remain in your conversations.

## Admin inventory

Try “List our current inventory. Compare it to my spreadsheet, flag ambiguous matches and propose an update for the first 25 items. Show me the review link.”

Only one batch may be pending. Quantities are total stock, including items on loan. Approve or reject the whole batch in UWH Club. Each item uses the same save action as the equipment editor. If any item fails, the entire batch rolls back. If another admin changed a row or new loans make a quantity invalid, reject the batch and ask the agent to fetch fresh inventory. The app records the administrator, original and proposed rows, decision and time. The inventory batch tool supports up to 500 inventory rows. Loan actions use the separate app operations below.

## App operations

- Players, coaches and administrators can request app operations. The signed-in member reviews each request on the web. Approval runs the normal Convex handler with the reviewing member’s identity and current permissions. Changing roles or linked profiles can require reconnecting.
- Try “Find my notification settings and turn off message alerts” or “Show Thursday’s lineup and draft a message for my team.” The agent should give you the review link for each request. Opening a link never approves a request.
- Admin connections also have direct inventory, schedule and aggregate attendance reads. Attendance counts exclude missing response rows and individual practice parts. Other reads require approval. Data shared with the agent may include private member information.
- Use `find_operations` and `describe_operation` to discover functions and input fields. Supply `operation` and `parameters` to `request_operation`. Use `operation_result` with the returned ID after approval. All pending requests expire in 24 hours. Results are available for ten minutes. Request bodies are limited to 32,768 characters and results to 120,000. Choose smaller pages when needed.
- Sign-in, account deletion, device and push registration, media uploads, third-party account linking, calendar token creation and accepting legal terms stay in the app. The connector does not provide arbitrary backend access.
- Review new operations in `scripts/mcp-functions.txt` and `scripts/mcp-actions.txt`. Run `bun scripts/mcp-catalog.ts` and `bunx biome check --write convex/mcp_catalog.json` to update the catalog. Run `bun test tests/mcp.test.ts` for isolated OAuth and permission checks.
