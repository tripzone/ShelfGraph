# ShelfGraph

## Deploying

Every deploy is **commit → push → deploy**, never deploy alone, so GitHub always matches the live site (https://shelfgraph-app.web.app).

1. Commit all changes with a descriptive message (what changed, not just "deploy"). Scan the diff for secrets first; keep build artifacts (`dist`, `functions/lib`, `*.tsbuildinfo`) out.
2. `git push origin master`
3. `npm run build`, then `firebase deploy` — or `firebase deploy --only hosting` when only the web app changed (no `functions/`, `firestore.rules`, or `storage.rules` changes).
