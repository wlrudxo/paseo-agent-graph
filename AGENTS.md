# Working on Agent Graph

`index.client.tsx` connects the Paseo panel to the graph in `client/`. `index.server.ts` registers settings and archive actions. Shared settings, actions and profiles live in `shared/`; archive checks live in `server/archive.ts`.

For a change on one host, start in the graph's gear panel. **Save** writes the `display` document to Paseo host settings (`shared/settings.ts`). Saved panel values take precedence over installation overrides in `shared/profile.js`, which re-exports the public defaults from `shared/default-profile.js`. When overriding an object, spread its defaults before changing individual keys. Node positions and camera settings share a host-specific browser storage key.

| Request | Where to change it |
| --- | --- |
| Role names or title rules | Gear → Roles. The agent role label takes precedence. For unlabeled agents, Top matches the exact title, Delegating matches a title fragment, and Task is the fallback. For installation defaults, override `displayDefaults`. Classification is in `client/presentation.js`. |
| Provider colors | Gear → Model colors. For installation defaults, use `displayDefaults`. |
| UI wording | Override `ui` in the local profile. Change public English wording in the default profile. |
| Layout forces | Gear → Layout. Shipped force defaults are in `client/settings-panel.js`; simulation behavior is in `client/physics.js`. |
| Archive protection | Set `protectedId` or `protectedTitle` in the local profile. Review `server/archive.ts` for protection and child relocation. |

Keep personal names, role conventions, IDs and paths in a private installation profile. Use English and synthetic examples in shared code and screenshots.

Run `npm ci`, `npm run typecheck` and `npm test` in the checkout. For a local path installation, reload with `paseo plugin reload agent-graph` and verify `paseo plugin ls agent-graph` reports `running`.
