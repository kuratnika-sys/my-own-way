# Connect a separate free Supabase project

Deployment update: a separate Free project `my-own-way` (`rvwdzzwbjvxybrezeloj`) was created. Its schema and reference geography have been applied; GitHub provider configuration remains a dashboard step described in finish-sign-in.md. No other connected project was changed. The default local demo stores its diary in the current browser; it is not account storage or a public sharing service.

## 1. Create the project and review the SQL

Create a new project on the Free plan in your own Supabase dashboard. Check the currently displayed quota and cost before creation. Do not upgrade a plan or enter a payment method for this MVP. Free projects can pause after low activity; the interface cannot guarantee availability while the project is paused.

Review `supabase/schema.sql`, then apply it using the new project's SQL Editor as administrator. This is an initial schema, not a destructive reset or a script to run against another application. The file is deliberately named schema.sql: no Supabase CLI migration history has been fabricated. For a versioned deployment, install the current Supabase CLI, inspect `supabase --help` and `supabase migration --help`, generate a migration with the CLI and put the reviewed initial SQL into it before applying to the separate project.

Generate reference-data SQL after the prepared public/data catalogs exist:

```powershell
node supabase/generate-seed.mjs
```

Review and apply the resulting `supabase/seed.sql` as administrator. It contains only reference countries and cities, never accounts or personal cards. Large imports can be split at complete INSERT statements. Source licenses remain in public/data documentation. The UI uses the static catalogs, while the database uses the same IDs to enforce city/country relationships.

## 2. Configure GitHub OAuth

Create a GitHub OAuth App. Set its authorization callback to the callback URL shown by Supabase's GitHub provider settings, usually `https://PROJECT_REF.supabase.co/auth/v1/callback`. Enter the OAuth client ID and secret only in Supabase Dashboard. Never put the client secret in this repository, VITE variables, public/runtime-config.json, or a chat message.

Enable GitHub in Supabase Auth. Add the actual local URL and eventual GitHub Pages base URL to the Auth redirect allowlist. The JavaScript client uses PKCE and redirects to the site's base path without a fragment; the library exchanges the callback code and manages its verifier. Test cancellation as well as successful login. GitHub's callback and the application's post-login redirect are different URLs.

## 3. Authorize the one owner

After the intended owner first signs in, find that user's UUID in Authentication → Users. An OAuth account alone does not authorize access to the diary. In the new project's administrative SQL Editor run:

```sql
insert into public.allowed_owners(user_id)
values ('REPLACE_WITH_THE_OWNER_AUTH_UUID'::uuid)
on conflict do nothing;
```

Only the administrator can modify this table. Do not grant all signed-in users owner rights, and do not use user-editable user_metadata for authorization.

## 4. Connect the website with public credentials

Use the project URL and public publishable key. The settings UI can save these non-secret values in the local browser; `createRepository()` then uses the configured project. Alternatively set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in `.env.local` and rebuild. No service role key or `sb_secret_` key is allowed in the browser. `.env.example` contains only empty placeholders. The SQL permissions and RLS are the security boundary, not the visibility of the public key.

The adapter also supports legacy anon JWT keys only when the JWT role is anon. It rejects privileged service-role keys in the connection form. Public/runtime-config.json is a deployment placeholder; the synchronous repository reads environment/local settings. If a deployment uses that file, the frontend must load it before calling the repository factory.

The local demo and cloud diary are separate stores. Existing prototype browser data is imported into the full site's local demo once, on the same origin, and the old storage is retained. Moving local cards to a cloud account is not automatic: export the local diary first. Local and hosted origins have separate browser storage.

## 5. Verify access before enabling a shared link

- Owner: add a first card; verify one city visit, country status, edit/version conflict, reload, and a second device.
- Other signed-in account: private SELECT must return no rows; every mutation RPC must reject access.
- Anonymous request: private table reads and mutation RPCs must be denied.
- Share: explicit publication confirmation, read-only link, unknown-token error, cursor pagination, revoke and replace. Re-check each guest request after revocation.
- Confirm no emails, owner UUIDs, access tokens, token hashes, or session metadata appear in guest responses or the build.

Public wrappers run as SECURITY INVOKER. The non-exposed app_private schema contains checked SECURITY DEFINER implementations with an empty search_path. Each owner operation checks auth.uid() against allowed_owners. Private tables have RLS with ownership predicates; direct authenticated mutation grants are closed so writes must use the transactional RPCs. Anonymous roles can call only the two shared-read RPCs. The raw share token is returned once; the database stores its SHA-256 digest. A replacement revokes the previous active link in the same transaction.

Owner load returns a consistent snapshot, while the UI paginates lists. Guest metadata contains no card text; guest cards are fetched by city in pages of at most 50. Unknown dates sort after known dates, then creation time and UUID determine the order. A guest token is a bearer capability: a recipient can forward the link, and revocation cannot delete content already read or copied.

## Verification status

The repository's demo tests check validation, idempotency, optimistic conflicts, counted deletion, migration of old prototype IDs, storage errors and rejection of secret keys. The parent integration task also runs the actual SQL in an isolated PostgreSQL-compatible PGlite database with the real pgcrypto extension, role fixtures and an auth.uid() test stub. This is a real database test of SQL and RLS; it does not verify live Supabase networking, real OAuth settings, the provider's Auth service or multi-device synchronization. Those checks require the separate project and must be completed after configuration.

Official references read for this implementation: [Supabase changelog](https://supabase.com/changelog.md), [GitHub OAuth](https://supabase.com/docs/guides/auth/social-sign-in/auth-github), [signInWithOAuth](https://supabase.com/docs/reference/javascript/auth-signinwithoauth), [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security). The reviewed changelog's recent http-extension schema change does not affect this app; it uses pgcrypto in extensions and no http extension.

## Multi-user deployment update

GitHub OAuth is enabled and the configured site/redirect URL is https://kuratnika-sys.github.io/my-own-way/ . After schema.sql, apply owner-github-identity.sql, then multi-user-github.sql. The final migration enrolls every verified GitHub identity automatically and backfills existing accounts; it supersedes the original single-account allowlist. All private data and mutations still enforce owner_id = auth.uid(), with per-owner transaction locking. An account cannot read or edit another account’s diary. Only a valid active share capability exposes the diary shared by its owner.

The redirect was verified with an independent cancelled OAuth transaction: Supabase returns to /my-own-way/ on the published origin. Completing a successful sign-in still requires the person’s own GitHub consent.

## Google sign-in update

The primary sign-in provider is now Google. Apply google-private-diaries.sql after the earlier provisioning migrations. It enrolls verified Google identities while preserving existing GitHub accounts and owner_id isolation. Configure the Google web OAuth client and Supabase provider using finish-google-sign-in.md. A provider readiness check prevents navigation to the Supabase error response while Google is disabled. No service role or Google OAuth secret is shipped to the browser.
