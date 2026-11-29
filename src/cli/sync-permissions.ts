// Synchronises the `permissions` table with the catalog. Run by the build, after the
// migrations (`pnpm permissions:sync`, on the compiled code): a failure fails the deployment.
import { syncPermissionCatalog } from '../features/authorization/shell/catalog-sync.js';
import { withCliDatabase } from './cli-database.js';

withCliDatabase(syncPermissionCatalog).then(
  ({ added, described, removed }) => {
    console.log(
      `permissions synchronised: ${added.length} added, ${described.length} described, ` +
        `${removed.length} removed` +
        [
          ...added.map((name) => `\n  + ${name}`),
          ...described.map((name) => `\n  ~ ${name}`),
          ...removed.map((name) => `\n  - ${name}`),
        ].join(''),
    );
  },
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  },
);
