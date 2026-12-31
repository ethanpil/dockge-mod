# Changelog

Changes in dockge-mod compared with [Dockge](https://github.com/louislam/dockge). dockge-mod is based on Dockge commit [`f809ae1`](https://github.com/louislam/dockge/commit/f809ae192b571944ad773e9866d3e67064ae8043) and stays compatible with the data, the stacks directory, the environment variables, and the agents of Dockge 1.5.0 and later.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Each release is a git tag named after the image version. From October 2026 the version holds the build date, for example `1.5.0-mod-2026-10-01`; the first two releases used the commit hash. The commit history has the full detail.

## [Unreleased]

## [1.5.0-mod-2026-12-31] - 2026-12-31

### Fixed

- The Console page sends every key to the shell. The arrow keys recall earlier commands, and Tab, Ctrl+R, and full-screen programs work. ([eaec56f], [ab4768d])
- Shift+Insert and the paste command of the browser work in a terminal. A paste of more than one line waits for Enter when the shell supports it. ([eaec56f], [fc205f5])
- Columns line up in the terminals. ([0da215f])

## [1.5.0-mod-2026-12-03] - 2026-12-03

### Added

- Start, stop, and restart buttons for each service in the container table. Each asks you to confirm. They replace the actions menu that only stacks with more than one service had. ([ed8ff70])
- The container table shows each service's restart policy under its state, with a tooltip that says what happens after a reboot. ([ed8ff70])

### Changed

- The delete dialog of a stack says that it deletes the stack folder and the data in it, and lists what is kept. You type the stack name to confirm. ([ede450f])

## [1.5.0-mod-2026-12-02] - 2026-12-02

### Added

- A console switch under **Settings** > **Security**. Turning it on asks for your password. `DOCKGE_ENABLE_CONSOLE=true` still works. ([0b4b3bc])
- Registry logins under **Settings** > **Registry logins**, for private images such as ghcr.io. Pulls and update checks use them. A fine-grained GitHub token gets a warning, because ghcr.io refuses its pulls. ([987c4fc], [cd459e7])
- A failed pull or update check names the registry that refused access and points to the registry logins. ([987c4fc])
- Network details on the Resources page: subnet, gateway, the containers on each network with their IP addresses, and the stacks that use it. ([97aa1a8])
- A network map that shows which stacks share each network. ([97aa1a8])
- A shared proxy network setting: new stacks join that network as an external network. ([97aa1a8])

## [1.5.0-mod-2026-12-01] - 2026-12-01

### Security

- Git runs as the user who owns a stack's checkout, also for **Pull & Redeploy**, so that user's git config can no longer run commands as root. Git does not run where `.git` is a symlink. ([de815c2])

### Changed

- The console and container shells keep running after the last tab closes, as in Dockge; the next visit joins them. ([2c9d193])

### Fixed

- Prune removed volumes and images that a stopped stack still needs: images from override files, and stacks whose names compose changes, such as `_db`. External networks of stopped stacks are kept too. ([e86eaff])
- **Prune untagged** kept images that lost their tag to a newer pull. ([e86eaff])
- A refused override file left the compose and `.env` files changed, and a dangling symlink was written through. ([a643dde])
- SSH git remotes failed: the image had no ssh client, and `core.sshCommand` was ignored. ([de815c2])
- Text typed in the console before a reconnect was sent with the next command. ([2c9d193])
- The unsaved-changes dialog could block all navigation after two presses of Escape. ([926c445])
- Text typed during a deploy or save looked saved and could be lost. ([926c445])
- Stacks on Dockge agents had no port links, and upstream master agents had no per-service actions. ([93a9406])
- A Dockge 1.5.0 server kept showing old container states of a dockge-mod agent after an error. ([93a9406])
- The update badge stayed after a pull when a check had failed before it. ([391b4c6])

## [1.5.0-mod-2026-10-01] - 2026-10-01

### Changed

- A new look for the whole interface: a cleaner dark and light theme, the IBM Plex Sans font, more space, and one style for panels, tables, and buttons.
- The stack page has the title and status on one line and the actions grouped below it. **Down** is a button of its own, **Update** shows the count of images with an update, and each container has **Logs** and **Shell** buttons.
- The stack list filters by status with one click, and each filter shows its count. Edit mode puts the form and the files side by side on a wide screen.
- Shorter, clearer labels, tooltips, and messages on every page. The prune buttons on the Resources page explain themselves in a tooltip.

### Fixed

- The logo had a light box behind it in dark mode.
- A few server messages showed their internal name, for example `successAdded`.

## [1.5.0-mod-2026-09-30-4] - 2026-09-30

### Changed

- Internal cleanup with no change in behavior: the stack page is split up (backups panel, one poll loop, one request guard), the image checks and the socket time limits share their code, and the backend comments are shorter.

## [1.5.0-mod-2026-09-30-3] - 2026-09-30

### Security

- Update socket.io to 4.8.4 and engine.io to 6.6.11. engine.io 6.6.9 could crash the server during a transport upgrade. ([bc22502])

### Changed

- The image is based on Debian 13 (trixie) with its latest updates on amd64 and arm64, and Debian 12 on armv7, which has no Debian 13 Node.js image. It no longer contains npm, curl, gnupg, or unzip, and it takes the docker CLI, compose, and buildx from the official `docker:29-cli` image. The install-only packages of the sqlite3 driver are removed, and tsx 4.23 brings a current esbuild. A Trivy scan finds 291 vulnerabilities instead of 582, and none critical instead of 16; the rest have no fix yet. The password reset command is now `tsx extra/reset-password.ts`. ([d37663b])

## [1.5.0-mod-2026-09-30-2] - 2026-09-30

### Fixed

- **Pull & Redeploy** in a checkout owned by another user left root-owned files, and the owner's own git commands then failed. The files now go back to the owner after each pull. ([98cb6c2])

## [1.5.0-mod-2026-09-30] - 2026-09-30

### Changed

- New logo: a cargo ship, in the interface, the favicon, and the app icons.
- Image version tags hold the build date, for example `1.5.0-mod-2026-10-01`, so they sort by release.

## [1.5.0-mod-38b177a] - 2026-09-29

### Security

- Port links and `x-dockge` URLs are links only when they are http or https. The port text can come from an agent. ([8707181])
- `git status` for the branch badge runs as the owner of the checkout, and **Pull & Redeploy** runs without repository hooks. Repository config (filter drivers, hooks) could run commands as root when a stack page was opened. ([b10d053])
- One address could lock out every login. Each refused attempt used up the global login limit before the per-address limit was checked. ([3a8a440])
- The SSL key passphrase is no longer written to the debug log. ([3a8a440])

### Fixed

- Terminals keep their size after a reconnect, and the Logs panel keeps streaming. Shells on an agent survive a short drop of the link to the agent. ([9a9f155], [5f93947])
- The bulk-action confirmation could not be clicked. ([9a9f155])
- The container table showed old rows as current when `docker compose ps` failed. ([9a9f155])
- Removing many unused resources reported a timeout while it still ran. ([9a9f155])
- A request to an offline agent waited for the full time limit (5 minutes per stack in a bulk action) instead of failing at once. ([5f93947])
- A container that crashed within a minute of a restart or a redeploy sent no alert. ([5f93947])
- The memory and load tiles waited for `docker system df`, which now refreshes in the background every 10 minutes. ([5f93947])
- Docker Hub images that a compose file names by digest (`docker.io/library/postgres@sha256:...`) were offered for removal after the stack went down. ([45e0a42])
- Image update check ([e67d554]):
  - A pull during a running check brought the update badge back.
  - A `docker login` with a credential store made every Docker Hub image fail. Public images are now read anonymously.
  - Images named with the default port (`registry:443/...`) always failed.
  - Edits to compose files made outside dockge-mod were not checked.
- The image update check could use up the Docker Hub pull limit. After one registry timeout, every other Docker Hub image went to `docker buildx imagetools inspect`, which counts as a pull. The check now only uses HEAD requests, and stops asking a registry for the rest of the check after HTTP 429 or a network error. ([51973af])
- The update badge now clears when **Update** pulls the new image, instead of at the next six-hour check. ([4c4e9e5])
- A stack stopped outside dockge-mod (for example with `docker compose down`) kept its old status in the list. ([4c4e9e5])
- A deploy sent while another operation ran changed the files and then failed. It now fails before it saves. ([4c4e9e5])
- Containers with their own stop signal, such as nginx and postgres, sent a false "container exited" alert when stopped. ([4c4e9e5])
- A late answer to a deploy, save, or delete no longer takes you back to a stack page you left. Switching quickly between stacks no longer leaves `docker compose logs -f` processes running. ([54725af])
- The "Compose your first stack" link never showed in an empty stack list. ([54725af])
- **Add Agent failed on a database created by Dockge 1.5.0.** Upstream added an agent name column by editing an old migration, so the column does not exist there. Agent names are now optional, and agents without a name show their host. ([21ff72a])
- Container statuses were wrong between dockge-mod and Dockge 1.5.0 servers in both directions. The status answer uses the 1.5.0 format again, and the container details go in a new field. ([21ff72a])
- The per-service start, stop, and restart actions are hidden for Dockge 1.5.0 agents, which do not have them. They locked the stack page for five minutes. ([21ff72a])
- The healthcheck failed when `DOCKGE_HOSTNAME` is a wildcard or an IPv6 address. ([21ff72a])
- A user with 2FA set in the database got no login token. 2FA cannot be set up in Dockge or dockge-mod, so the login now gives a clear error. ([3a8a440])

### Changed

- Discard asks first when there are unsaved changes. **Pull & Redeploy** and the bulk stop, restart, and update actions ask first. ([54725af])
- The stack page shows a loading state and a Retry button. The Resources tables show "Loading" while they load. ([54725af])

### Removed

- The `docker buildx imagetools` fallback of the image update check. Private images whose credentials are in a credential helper are not supported. ([51973af])

## [1.5.0-mod-c056412] - 2026-09-01

First release. Differences from Dockge:

### Added

- Override file editor. Docker Compose merges the override file with the compose file.
- Git checkouts as stacks, with the branch in the stack list and a **Pull & Redeploy** button.
- Image update check every six hours, with a badge on stacks that have newer images.
- Notifications to a webhook, ntfy, or Apprise for new image versions, containers that exit with an error, and unhealthy containers.
- Backups of stack files. Each save and git pull keeps a copy; the last 20 per stack can be restored.
- **Resources** page for images, volumes, and networks. Removing unused items shows the list first and keeps everything that belongs to a stack.
- Per-service logs, a **Validate** button, and a **Merged config** view.
- `.env` editor with a row per variable, and a **Global .env** page.
- **Health** page for the tools and directories the server needs.
- Host load, memory, and Docker disk usage on the home page.
- Bulk actions and a status filter in the stack list.
- Resizable panels.
- Test suite, CI, and a multi-arch image that includes the frontend build.

### Changed

- New theme and stack page layout.
- Docker queries time out after 30 seconds. Compose operations are stopped after 60 minutes.
- The login limit is per address, with a higher limit for all addresses together.
- The image builds its own base layer, with git and the buildx plugin.

### Fixed

- A late terminal exit event could remove a newer terminal with the same name.
- Many smaller fixes to the interface, the terminal, and compose operations.

### Security

- A stack name cannot point outside the stacks directory.
- A service name or shell name cannot add a flag to a docker command.

### Removed

- The check for a new Dockge version on GitHub.

[Unreleased]: https://github.com/ethanpil/dockge-mod/compare/1.5.0-mod-2026-12-31...HEAD
[1.5.0-mod-2026-12-31]: https://github.com/ethanpil/dockge-mod/releases/tag/1.5.0-mod-2026-12-31
[1.5.0-mod-2026-12-03]: https://github.com/ethanpil/dockge-mod/releases/tag/1.5.0-mod-2026-12-03
[1.5.0-mod-2026-12-02]: https://github.com/ethanpil/dockge-mod/releases/tag/1.5.0-mod-2026-12-02
[1.5.0-mod-2026-12-01]: https://github.com/ethanpil/dockge-mod/releases/tag/1.5.0-mod-2026-12-01
[1.5.0-mod-2026-10-01]: https://github.com/ethanpil/dockge-mod/releases/tag/1.5.0-mod-2026-10-01
[1.5.0-mod-2026-09-30-4]: https://github.com/ethanpil/dockge-mod/releases/tag/1.5.0-mod-2026-09-30-4
[1.5.0-mod-2026-09-30-3]: https://github.com/ethanpil/dockge-mod/releases/tag/1.5.0-mod-2026-09-30-3
[1.5.0-mod-2026-09-30-2]: https://github.com/ethanpil/dockge-mod/releases/tag/1.5.0-mod-2026-09-30-2
[1.5.0-mod-2026-09-30]: https://github.com/ethanpil/dockge-mod/releases/tag/1.5.0-mod-2026-09-30
[1.5.0-mod-38b177a]: https://github.com/ethanpil/dockge-mod/releases/tag/1.5.0-mod-38b177a
[1.5.0-mod-c056412]: https://github.com/ethanpil/dockge-mod/releases/tag/1.5.0-mod-c056412
[9a9f155]: https://github.com/ethanpil/dockge-mod/commit/9a9f155
[5f93947]: https://github.com/ethanpil/dockge-mod/commit/5f93947
[45e0a42]: https://github.com/ethanpil/dockge-mod/commit/45e0a42
[b10d053]: https://github.com/ethanpil/dockge-mod/commit/b10d053
[e67d554]: https://github.com/ethanpil/dockge-mod/commit/e67d554
[54725af]: https://github.com/ethanpil/dockge-mod/commit/54725af
[4c4e9e5]: https://github.com/ethanpil/dockge-mod/commit/4c4e9e5
[3a8a440]: https://github.com/ethanpil/dockge-mod/commit/3a8a440
[51973af]: https://github.com/ethanpil/dockge-mod/commit/51973af
[21ff72a]: https://github.com/ethanpil/dockge-mod/commit/21ff72a
[8707181]: https://github.com/ethanpil/dockge-mod/commit/8707181
[98cb6c2]: https://github.com/ethanpil/dockge-mod/commit/98cb6c2
[bc22502]: https://github.com/ethanpil/dockge-mod/commit/bc22502
[d37663b]: https://github.com/ethanpil/dockge-mod/commit/d37663b
[de815c2]: https://github.com/ethanpil/dockge-mod/commit/de815c2
[e86eaff]: https://github.com/ethanpil/dockge-mod/commit/e86eaff
[a643dde]: https://github.com/ethanpil/dockge-mod/commit/a643dde
[2c9d193]: https://github.com/ethanpil/dockge-mod/commit/2c9d193
[926c445]: https://github.com/ethanpil/dockge-mod/commit/926c445
[93a9406]: https://github.com/ethanpil/dockge-mod/commit/93a9406
[391b4c6]: https://github.com/ethanpil/dockge-mod/commit/391b4c6
[97aa1a8]: https://github.com/ethanpil/dockge-mod/commit/97aa1a8
[987c4fc]: https://github.com/ethanpil/dockge-mod/commit/987c4fc
[0da215f]: https://github.com/ethanpil/dockge-mod/commit/0da215f
[fc205f5]: https://github.com/ethanpil/dockge-mod/commit/fc205f5
[ab4768d]: https://github.com/ethanpil/dockge-mod/commit/ab4768d
[eaec56f]: https://github.com/ethanpil/dockge-mod/commit/eaec56f
[ed8ff70]: https://github.com/ethanpil/dockge-mod/commit/ed8ff70
[ede450f]: https://github.com/ethanpil/dockge-mod/commit/ede450f
[0b4b3bc]: https://github.com/ethanpil/dockge-mod/commit/0b4b3bc
[cd459e7]: https://github.com/ethanpil/dockge-mod/commit/cd459e7
