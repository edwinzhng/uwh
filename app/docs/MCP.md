# Connect an MCP agent to UWH Club

## Release

Deploy the Convex schema and functions together, then publish the web app with its Vercel rewrites. The connector targets app.calgaryuwh.com. The web consent screen is restricted to that origin and to signed-in club members. No native build is required.

Check that [discovery](https://app.calgaryuwh.com/.well-known/oauth-authorization-server) returns JSON, that an unauthenticated MCP POST returns 401 with a resource metadata challenge, and that the web consent page loads. Test a connection, list inventory, stage a change, reject it and disconnect before relying on the connector.

## Connect

1. Sign in to UWH Club on the web with your club account.
2. Add `https://app.calgaryuwh.com/mcp` to your agent as a remote MCP server. Use OAuth with dynamic client registration, public client authentication (`none`) and S256 PKCE. Only HTTPS and local loopback HTTP callbacks are supported.
3. If your agent needs a manual client ID, register its exact `redirect_uris` via JSON POST to `/oauth/register` with `token_endpoint_auth_method` set to `none`. Use the returned `client_id` without a secret. [Claude](https://claude.ai/settings/connectors) can still use `uwh-claude` with `https://claude.ai/api/mcp/auth_callback`.
4. Connect, verify the callback origin, account and club, then select **Approve** only if you trust that destination.

You can keep one agent connected until you disconnect it. Access tokens expire after one hour. The agent uses a rotating refresh token to stay connected while your membership and permissions remain valid.

Connections approved under the 30-day limit keep their original expiry. Select **Keep connected** on [Manage connection](https://app.calgaryuwh.com/mcp-connect) before it expires to remove the deadline. If it already expired, reconnect from the agent.

Changes to your role or linked profiles can pause access. While paused, the agent cannot read data or refresh its tokens. Reconnect from the agent to approve your current permissions or select **Disconnect** to remove the connection.

Reconnecting replaces your current connection and rejects outstanding proposals. Disconnecting blocks future access. Information already shared with the agent can remain in your conversations.

## Admin inventory

Try “List our current inventory. Compare it to my spreadsheet, flag ambiguous matches and propose an update for the first 25 items. Show me the review link.”

Only one batch may be pending. Quantities are total stock, including items on loan. Approve or reject the whole batch in UWH Club. Each item uses the same save action as the equipment editor. If any item fails, the entire batch rolls back. If another admin changed a row or new loans make a quantity invalid, reject the batch and ask the agent to fetch fresh inventory. The app records the administrator, original and proposed rows, decision and time. The inventory batch tool supports up to 500 inventory rows. Loan actions use the separate app operations below.

## App operations

- Players, coaches and administrators can run app operations. `request_operation` runs immediately as the signed-in member with their current permissions and returns the result. Changing roles or linked profiles can require reconnecting.
- Try “Find my notification settings and turn off message alerts” or “Show Thursday’s lineup and draft a message for my team.”
- Admin connections also have direct inventory, schedule and aggregate attendance reads. Attendance counts exclude missing response rows and individual practice parts. Other reads use `request_operation`. Data shared with the agent may include private member information.
- Administrators can list the player pipeline, add a player, set a checkbox, set the trial start, set the note, set the last contact date, archive and unarchive with `pipeline.list`, `pipeline.add`, `pipeline.setCheck`, `pipeline.setTrialStart`, `pipeline.setNote`, `pipeline.setLastContact`, `pipeline.archive` and `pipeline.unarchive`. `lastContact` is a `YYYY-MM-DD` date. It counts as activity for Gone quiet when it is newer than other activity. When `lastContact` is given on `pipeline.setCheck`, `pipeline.setTrialStart` or `pipeline.setNote`, that write stores the date and does not bump the row's admin activity time, so an inbox backfill does not make a long-quiet player look active. These operations send no email or notifications.
- Use `find_operations` and `describe_operation` to discover functions and input fields. Supply `operation` and `parameters` to `request_operation`. `operation_result` can fetch a stored result for ten minutes. Inventory batches still expire in 24 hours. Request bodies are limited to 32,768 characters and results to 120,000. Choose smaller pages when needed.
- Sign-in, account deletion, device and push registration, media uploads, third-party account linking, calendar token creation and accepting legal terms stay in the app. The connector does not provide arbitrary backend access.
- Review new operations in `scripts/mcp-functions.txt` and `scripts/mcp-actions.txt`. Run `bun scripts/mcp-catalog.ts` and `bunx biome check --write convex/mcp_catalog.json` to update the catalog. Run `bun test tests/mcp.test.ts` for isolated OAuth and permission checks.
