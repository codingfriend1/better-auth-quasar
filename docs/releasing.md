# Releasing

A checklist for publishing a new version to npm. Work through it top to bottom.

## 1. Before you start

- [ ] You're on `main`, up to date, with nothing uncommitted: `git status`
- [ ] CI passed for the latest commit on GitHub (the **Actions** tab)
- [ ] You're signed in to npm with publish rights: `pnpm whoami`

## 2. Check it locally

```bash
pnpm install
pnpm lint:check
pnpm typecheck
pnpm test          # unit tests, then the browser tests
```

Then try it by hand in the playground (`pnpm run server` and `pnpm dev`):

- [ ] Sign up with an email code, create a passkey and a backup key, save the backup code, sign out, sign in with the passkey
- [ ] Lost your passkeys: email code, backup code, approve on the admin page, enter the reset code, set up new keys
- [ ] Change email, replace a passkey, create a new backup code, download data, delete account now and on a date
- [ ] Dark mode (toggle it in the browser's dev tools or with `Dark.set(true)`)
- [ ] SSR: `pnpm dev -m ssr`, sign in, reload the account page
- [ ] The `/examples` page: every tab works
- [ ] A phone-sized window: nothing overflows

Then try the real package, the way users get it:

```bash
cd ae && pnpm pack        # builds dist/ and makes quasar-app-extension-better-auth-quasar-x.y.z.tgz
```

In a fresh Quasar app (try both `@quasar/app-vite` 2 and 3, and a JavaScript and a TypeScript app, when you can). JavaScript apps should get `src/boot/better-auth.js` and `src/stores/index.js`:

```bash
npm install /path/to/quasar-app-extension-better-auth-quasar-x.y.z.tgz
quasar ext invoke better-auth-quasar
quasar dev                # sign in once
quasar build
```

## 3. Choose the version

Follow [semantic versioning](https://semver.org):

| Change                                                                          | Bump  | Example       |
| ------------------------------------------------------------------------------- | ----- | ------------- |
| Fixes only                                                                      | patch | 1.2.0 → 1.2.1 |
| New options, components or messages; nothing existing changes                   | minor | 1.2.1 → 1.3.0 |
| Anything users must change: a renamed option, prop, slot, message key or export | major | 1.3.0 → 2.0.0 |

Changing the wording of a default message is a patch, unless it changes a `{placeholder}`.

While the version starts with `0.`, breaking changes bump the minor number instead.

## 4. Update and commit

- [ ] Bump `version` in `ae/package.json`
- [ ] Add the changes to the GitHub release notes draft (what changed, and what users need to do)
- [ ] Docs mention every new option, prop, slot and message key

```bash
git commit -am "Release v1.3.0"
git tag v1.3.0
git push && git push --tags
```

## 5. Publish

Always publish with **pnpm**, not npm: pnpm builds `dist/` first and fills in the workspace's `catalog:` versions.

```bash
cd ae
pnpm publish --dry-run   # check the file list: dist/, src/, README.md, LICENSE, package.json
pnpm publish
```

`README.md` and `LICENSE` are copied from the repository root automatically before publishing.

## 6. After publishing

- [ ] Create a GitHub release from the tag, with the notes
- [ ] In a fresh Quasar app: `quasar ext add better-auth-quasar`, then sign in once
- [ ] The npm page shows the new version and the README renders correctly
