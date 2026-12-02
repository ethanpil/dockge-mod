<p align="center"><img src="frontend/public/icon.svg" width="120" alt="dockge-mod logo"></p>

# dockge-mod

dockge-mod is a web interface for your Docker Compose stacks. It's a drop-in replacement for [Dockge](https://github.com/louislam/dockge) by Louis Lam, with a reworked interface and new features. You can switch an existing Dockge installation to dockge-mod, and back, without a migration.

Your compose files stay on disk as plain files, so you can keep using `docker compose` from the command line whenever you like. The [changelog](CHANGELOG.md) details all of the changes to codebase after the initial fork of [Dockge](https://github.com/louislam/dockge).

<img width="1550" height="819" alt="The dockge-mod stack page" src="https://github.com/user-attachments/assets/b30646a2-6c8f-472b-b47f-f89338af6b2c" />

## What you get

Everything Dockge does, plus:

- **Override files.** Create and edit `compose.override.yaml` next to `compose.yaml`. A settings page holds the default content.
- **Git checkouts as stacks.** The stack list shows the branch and uncommitted changes. **Pull & redeploy** runs `git pull`, then deploys.
- **Image update checks.** Every six hours, the server asks the registries for new image versions and marks stacks that have them.
- **Private registries.** Save logins for registries such as ghcr.io (GitHub Container Registry) from the settings.
- **Notifications** to a webhook, ntfy, or Apprise when a new image version appears, a container exits with an error, or a container turns unhealthy.
- **Backups of stack files.** Each save and git pull keeps a copy of the compose, `.env`, and override files. You can restore any of the last 20 copies per stack.
- **Resources page.** List and remove images, volumes, and networks. Before it removes unused items, it shows you the exact list, and it never touches what a stack needs. Each network shows its subnet, its containers with their IP addresses, and its stacks. A network map shows which stacks share a network.
- **Shared proxy network.** Name one network in the settings, and new stacks join it.
- **Per-service logs, Validate, and Merged config** (`docker compose config`) on the stack page.
- **`.env` editor** with a row per variable, plus a global `.env` for all stacks.
- **Console switch.** Turn the host console on or off under **Settings** > **Security**.
- **Bulk actions** and a status filter in the stack list.
- **Health page** that checks Docker, Compose, Git, and write access to the folders.
- **Host statistics** on the home page: load, memory, and Docker disk use.

## Installation

### What you need

- Linux with Docker 20 or later, on amd64, arm64, or armv7.
- Podman with `podman-docker` runs the Dockge features. The new features (event watcher, image checks, Resources page) are only tested on Docker.

The image is [`ethanpil/dockge-mod`](https://hub.docker.com/r/ethanpil/dockge-mod) on Docker Hub. Each release has two tags: `latest`, and a fixed version with the build date, such as `1.5.0-mod-2026-10-01`. A second release on the same day adds `-2`. **Settings** > **About** shows the version you run.

### Install

1. Create a folder for your stacks and one for dockge-mod:

   ```bash
   mkdir -p /opt/stacks /opt/dockge-mod
   ```

2. Save this as `/opt/dockge-mod/compose.yaml`:

   ```yaml
   services:
     dockge-mod:
       image: ethanpil/dockge-mod:latest
       restart: unless-stopped
       ports:
         - 5001:5001
       volumes:
         - /var/run/docker.sock:/var/run/docker.sock
         - ./data:/app/data
         # The stacks folder. Use an absolute path, and the same path on both sides.
         - /opt/stacks:/opt/stacks
       environment:
         - DOCKGE_STACKS_DIR=/opt/stacks
   ```

   Keep the stacks path the same on both sides of the colon (`/opt/stacks:/opt/stacks`). Docker Compose resolves relative paths in your stacks against the host path. A different path inside the container breaks bind mounts.

3. Start it:

   ```bash
   cd /opt/dockge-mod && docker compose up -d
   ```

4. Open `http://<your-host>:5001` and create your admin account.

### Switch from Dockge

1. Stop Dockge: run `docker compose down` in its folder.
2. Back up its `data` folder.
3. Change the `image` line to `ethanpil/dockge-mod:latest`.
4. Run `docker compose up -d`.

Your users, settings, agents, and stacks carry over. To go back, change the `image` line again. [Compatibility with Dockge](#compatibility-with-dockge) explains what changes.

### Upgrade

```bash
cd /opt/dockge-mod && docker compose pull && docker compose up -d
```

### Build the image yourself

```bash
git clone https://github.com/ethanpil/dockge-mod.git
cd dockge-mod && docker build --target release -f docker/Dockerfile -t dockge-mod:local .
```

Then use `image: dockge-mod:local`. You don't need Node.js on the host.

### Environment variables

All variables are optional.

| Name | Default | What it does |
| --- | --- | --- |
| `DOCKGE_STACKS_DIR` | `/opt/stacks` | The stacks folder. |
| `DOCKGE_DATA_DIR` | `./data/` (`/app/data` in the image) | The folder for the database, settings, and registry logins. |
| `DOCKGE_PORT` | `5001` | The HTTP port. |
| `DOCKGE_HOSTNAME` | all addresses | The address to listen on, for example `127.0.0.1`. |
| `DOCKGE_SSL_KEY`, `DOCKGE_SSL_CERT` | none | Paths to a TLS (HTTPS) key and certificate, to serve HTTPS without a proxy. |
| `DOCKGE_SSL_KEY_PASSPHRASE` | none | The passphrase of the TLS key. |
| `DOCKGE_ENABLE_CONSOLE` | `false` | `true` turns on the host console. You can also turn it on under **Settings** > **Security**. |
| `PUID`, `PGID` | none | Give the stack files that dockge-mod writes to this user and group ID, for example `1000`. Set both, or neither. |
| `TZ` | detected | The server time zone, for example `America/Los_Angeles`. |
| `DOCKER_CONFIG` | see [Private registries](#private-registries) | The folder that holds the registry logins. |
| `GIT_SSH_COMMAND` | `ssh -o BatchMode=yes` | The SSH command that git uses, for example to pick a key. |
| `NODE_EXTRA_CA_CERTS` | none | A CA (certificate authority) file, for registries with a private certificate. |
| `DOCKGE_HIDE_LOG` | none | Log lines to hide, as `level_module`, for example `debug_server,info_monitor`. |
| `UPTIME_KUMA_WS_ORIGIN_CHECK` | none | `bypass` turns off the WebSocket origin check. Use it only if your proxy changes the `Host` header and you can't fix the proxy. |
| `SQL_LOG` | none | `1` logs each database query. For debugging only. |

`PUID` and `PGID` come from upstream Dockge master. Dockge 1.5.0 ignores them.

### Command-line options

When you run the server outside the image (`npm start`), each setting above also works as an option. An option wins over its variable.

| Option | Same as |
| --- | --- |
| `--stacksDir <path>` | `DOCKGE_STACKS_DIR` |
| `--dataDir <path>` | `DOCKGE_DATA_DIR` |
| `--port <number>` | `DOCKGE_PORT` |
| `--hostname <address>` | `DOCKGE_HOSTNAME` |
| `--sslKey <path>`, `--sslCert <path>` | `DOCKGE_SSL_KEY`, `DOCKGE_SSL_CERT` |
| `--sslKeyPassphrase <text>` | `DOCKGE_SSL_KEY_PASSPHRASE` |
| `--enableConsole` | `DOCKGE_ENABLE_CONSOLE=true` |

### Files

| Path | What it holds |
| --- | --- |
| `<stacks>/<name>/compose.yaml` | A stack. `compose.yml`, `docker-compose.yaml`, and `docker-compose.yml` work too. |
| `<stacks>/<name>/compose.override.yaml` | Local changes on top of the compose file. See [Override files](#override-files). |
| `<stacks>/<name>/.env` | Variables for one stack. |
| `<stacks>/global.env` | Variables for every stack. Edit it under **Settings** > **Global .env**. |
| `<data>/dockge.db` | The SQLite database: your account, settings, agents, and stack file backups. |
| `<data>/docker/config.json` | Registry logins, unless `DOCKER_CONFIG` or a mounted `/root/.docker` takes over. |

## Usage

### Add a stack

Click **Compose** on the home page, give the stack a name, paste or write the compose file, and click **Deploy**. dockge-mod saves it as `<stacks>/<name>/compose.yaml`.

Already have stacks on disk? Put each one in its own folder under the stacks folder, then click **Scan stacks folder** in the top-right menu.

### Edit a stack

Click **Edit**, change the compose or `.env` content, then click **Deploy** (or **Save** to write without deploying). **Validate** checks the editor content without saving. **Merged config** shows what `docker compose config` makes of the files on disk.

Drag the bar under a panel to resize it, and double-click it to reset. In edit mode, the `.env` panel shows one row per variable. Click **Text** to edit the raw file.

### Override files

Use an override file when the main compose file comes from somewhere else, such as a git repository, and you want local changes. In edit mode, click **Create override** below the compose editor. dockge-mod uses the first of these that exists: `compose.override.yml`, `compose.override.yaml`, `docker-compose.override.yml`, `docker-compose.override.yaml`.

### Update images

Every six hours the server compares each local image with its registry. Stacks with a newer image show a badge. Click **Update** to pull the new images and recreate the stack. The **Resources** page shows the last check of each image and has a **Check now** button.

The check sends one HEAD request per image, which doesn't count against the Docker Hub pull limit.

### Private registries

To pull private images, for example from ghcr.io:

1. Create a token. For ghcr.io, use a GitHub personal access token (classic) with the `read:packages` scope. A fine-grained token (`github_pat_...`) can log in, but ghcr.io refuses its pulls.
2. Go to **Settings** > **Registry logins** and click **Add login**.
3. Enter the registry (`ghcr.io`), your user name, and the token, then click **Log in**.

dockge-mod runs `docker login`, so the registry checks the login before it's saved. Pulls and update checks both use it. Each agent keeps its own logins: pick the agent at the top of the page.

Where the logins go:

1. The folder in `DOCKER_CONFIG`, if you set it.
2. Otherwise `/root/.docker`, if it exists in the container, for example mounted from the host with `- /root/.docker:/root/.docker:ro`. You can't change a read-only mount from the page; run `docker login` on the host instead.
3. Otherwise `<data>/docker`, which survives a recreated container.

Docker stores the tokens unencrypted, so backups of the data folder contain them. If a pull fails because a registry refused access, the error names the registry and points you to this page.

Credential helpers (`credsStore` / `credHelpers` in `config.json`) don't work, because the helper programs aren't in the image. Public images on such a registry still get checked.

### Deploy from git

If a stack folder is a git checkout, the stack shows its branch (or commit) and a dot when tracked files have changes. Click **Pull & redeploy** to run `git pull` and deploy.

To set one up, clone the repository into the stacks folder on the host:

```bash
cd /opt/stacks && git clone https://github.com/you/your-app.git your-app
```

For a private repository over SSH, mount a key and a `known_hosts` file, for example `- /root/.ssh:/root/.ssh:ro`. Git runs with `ssh -o BatchMode=yes`, so it fails instead of asking for input. Set `GIT_SSH_COMMAND`, or `core.sshCommand` in the repository, to change that.

Git runs as the user who owns the stack folder, `.git`, or `.git/config`, so a repository's config can't run commands as root. When that user isn't root, it needs its own access to the remote, for example a deploy key it can read:

```bash
git config core.sshCommand "ssh -i /path/to/key -o UserKnownHostsFile=/path/to/known_hosts"
```

That user's home folder is a private folder in `/tmp`. Git won't run in a stack whose `.git` or `.git/config` is a symlink.

### Restore stack files

Each save and git pull stores the previous compose, `.env`, and override files in the database. dockge-mod keeps the last 20 per stack and deletes them with the stack. Open a stack and click **Backups** to restore one. Restoring writes the files; click **Deploy** to apply them.

### Remove unused images, volumes, and networks

The **Resources** page never runs `docker ... prune`. It builds a list, shows it to you, and removes only those items. It keeps:

- Anything a container uses, running or stopped.
- Images, networks, and volumes of any stack on this server, running or not.
- Images named in a compose file, including by digest or from a build.
- Named volumes. Only anonymous volumes can go, and it keeps those that a stack created, even after `docker compose down`.
- The `bridge`, `host`, and `none` networks.

Images of other programs on the same host can show up in the list, so read it before you confirm. If dockge-mod can't read a compose file or inspect every container, it refuses to remove anything.

### Networks

On the **Resources** page, click a network to see its subnet and gateway, its containers with their IP addresses, and the stacks that use it. A stopped container has no address, because Docker gives it one only when it starts. The **Network map** lists each network that stacks use, with shared networks first. Both need a dockge-mod agent; a Dockge agent shows the plain list.

To have new stacks join your reverse proxy's network, enter its name under **Settings** > **General** > **Shared proxy network**. The network must exist on the server where the stack runs.

### Notifications

Add targets under **Settings** > **Notifications**. Each target gets a POST request:

| Type | Body |
| --- | --- |
| Webhook | JSON: `{"event", "title", "message", "time"}` |
| ntfy | The message as text, with `Title` and `Tags` headers |
| Apprise | JSON: `{"title", "body", "type": "info"}` |

The events are `image_update`, `container_exited`, `container_unhealthy`, and `test`. You get at most one message per container and event every five minutes. A container that you stop doesn't count as exited. Notifications belong to one server, so set them up on each agent too.

### Console

The console is a shell inside the dockge-mod container. It's off by default. To turn it on, go to **Settings** > **Security**, switch on **Enable the console**, and confirm with your password. Or set `DOCKGE_ENABLE_CONSOLE=true`; the switch then shows as on, and you remove the variable to control it from the page.

The container has the Docker socket, so treat the console as root on the host. The switch applies to one server; each agent has its own.

### Manage several hosts

Install dockge-mod (or Dockge) on each host. On your main server, click **Add agent** on the home page and enter the URL, user name, and password of the other server. Only the main server needs to reach the agent, not the other way around. As in Dockge, the main server stores the agent password in its database in plain text.

### Put it behind a reverse proxy

The interface uses a WebSocket, so your proxy must forward the `Upgrade` and `Connection` headers and the original `Host` header. For nginx:

```nginx
location / {
    proxy_pass http://127.0.0.1:5001;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
}
```

Caddy and Traefik work without extra settings.

### Back up

Stop the container and copy the `data` folder. The database is SQLite in WAL (write-ahead log) mode. If you copy it while it runs, include `dockge.db-wal` and `dockge.db-shm`.

### Reset your password

```bash
docker compose exec dockge-mod tsx extra/reset-password.ts
```

## Compatibility with Dockge

Staying compatible with Dockge is the main goal of this project. dockge-mod is based on Dockge commit [`f809ae1`](https://github.com/louislam/dockge/commit/f809ae192b571944ad773e9866d3e67064ae8043) and works with databases and agents from the Dockge **1.5.0** release.

- **Database.** dockge-mod keeps its own data in tables that start with `mod_`, with a separate migration ledger (`mod_knex_migrations`). It never changes the Dockge tables or the Dockge migration ledger.
- **Stacks folder.** Same layout. Override files, `.env` files, and `.git` folders are standard Docker Compose and git files that Dockge ignores or leaves alone.
- **Environment variables.** Same names and defaults, with the `DOCKGE_` prefix.
- **Agents.** A dockge-mod server can manage Dockge agents, and a Dockge server can manage dockge-mod agents. One exception: a Dockge server built from upstream master after 1.5.0 shows no containers of a dockge-mod agent. Its container status answer has a different format from 1.5.0, and dockge-mod answers in the 1.5.0 format.

### Going back to Dockge

Change the image back. You lose nothing, but:

- The `mod_` tables stay in the database. Dockge ignores them, and dockge-mod uses them again if you return.
- Dockge doesn't show override files, but `docker compose` still applies them.
- Dockge 1.5.0 doesn't use `global.env`. Variables that exist only there are missing on the next deploy.
- Friendly agent names need a database column that Dockge 1.5.0 doesn't create. On a database that Dockge 1.5.0 created, agents show their host name, and you can't rename them.
- Dockge doesn't read the registry logins in `data/docker/config.json`. Running containers keep working, but pulls of private images fail until you run `docker login` the Dockge way.
- The console switch is a dockge-mod setting. In Dockge, the console is on only with `DOCKGE_ENABLE_CONSOLE=true`.

### Differences in behavior

- **Override files on save.** An empty override editor deletes the override file when you save.
- **Backups hold secrets.** The stack file backups keep copies of `.env` files in the database, so `dockge.db` is more sensitive than with Dockge.
- **Time limits.** Docker queries (status, stats, inspect) stop after 30 seconds. A compose operation (up, pull, down) stops after 60 minutes. The interface stops waiting for an answer after 5 minutes, but the operation keeps running and its result still shows. Dockge has no limits.
- **Dockge agents.** Features that only dockge-mod has (Resources page, backups, image checks, service logs, per-service start and stop) are hidden or time out after 30 seconds on a Dockge agent.
- **Background work.** dockge-mod watches `docker events`, checks registries every six hours, and reads `docker system df` every 10 minutes while the home page is open.

## Security

- The container runs as root and has the Docker socket, which means root access to the host. Don't expose dockge-mod to the internet without a reverse proxy with TLS, and ideally an extra login layer in front.
- There is one user account.
- Anyone who can write to the stacks folder can get root on the host, for example with a privileged compose file or with the config of a git checkout that **Pull & redeploy** runs. Give write access there only to people you trust.
- `data/dockge.db` holds the password hash, the agent passwords, and the `.env` backups, and `data/docker/config.json` holds registry tokens. Protect the `data` folder and its backups.

To report a vulnerability, follow [SECURITY.md](SECURITY.md).

## Troubleshooting and help

- **A stack is missing from the list.** The stack must be at `<stacks>/<name>/compose.yaml` (or one of the other names in [Files](#files)), and the stacks path must be the same inside and outside the container. After you move files, click **Scan stacks folder** in the top-right menu.
- **The page loads but stays disconnected behind a proxy.** The log shows `Origin ... does not match host`. Your proxy doesn't forward the WebSocket headers or changes the `Host` header. Fix the proxy as shown in [Put it behind a reverse proxy](#put-it-behind-a-reverse-proxy). As a last resort, set `UPTIME_KUMA_WS_ORIGIN_CHECK=bypass`.
- **A pull fails with "denied" or "unauthorized".** The image is private, or your token can't read it. Add or fix the login under **Settings** > **Registry logins**. For ghcr.io, use a classic token.
- **Something else fails.** **Settings** > **Health** checks the tools and the folders. Read the server log with `docker compose logs dockge-mod`.

Found a bug or have an idea? Open an [issue](https://github.com/ethanpil/dockge-mod/issues). Report problems here first, even if they may come from Dockge; they'll be passed upstream when that's the case.

## Contributing

You need Node.js 22.14 or later, and Docker for the stack features. Install the dependencies once, then start the dev servers:

```bash
npm ci
npm run dev
```

`npm run dev` starts the frontend on port 5000 and the backend on port 5001, with its data in `./data/`. Open `http://localhost:5000`.

Before you send a change, run:

```bash
npm test
npm run lint
npm run check-ts
```

`npm run build:frontend` writes the production frontend to `frontend-dist/`.

This is a personal fork, so pull requests may not be accepted. Issues are always welcome.

### Translations

The interface has all the languages of Dockge. Texts for the new features are machine translated. If a translation is wrong, open an issue with the key and the correct text.

## Credits

The logo is the "cargo ship" icon by Flat Icon Design, from [SVG Repo](https://www.svgrepo.com/), in the public domain. This fork was developed with help from Claude.

## License

MIT, the same as Dockge. The original code is copyright Louis Lam. See [LICENSE](LICENSE).
