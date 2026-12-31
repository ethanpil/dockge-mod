<p align="center"><img src="frontend/public/icon.svg" width="120" alt="dockge-mod logo"></p>

# dockge-mod

dockge-mod is a web interface for managing Docker Compose stacks. It's a drop-in replacement for [Dockge](https://github.com/louislam/dockge) by Louis Lam that adds features such as update checks, private registries, and backups, and lets you switch back without a migration.

<img width="1550" height="819" alt="The dockge-mod stack page" src="https://github.com/user-attachments/assets/b30646a2-6c8f-472b-b47f-f89338af6b2c" />

Your compose files stay on disk as plain files, so `docker compose` still works from the command line. dockge-mod does everything that Dockge does, and adds the following:

- **Stacks:** override files, git checkouts, an `.env` editor, a global `.env` file, file backups, validation, bulk actions, and a status filter.
- **Services:** start, stop, and restart buttons, logs, and the restart policy of each service.
- **Images:** update checks every six hours, and logins for private registries.
- **Resources:** lists of images, volumes, and networks, a network map, and a cleanup that shows what it removes.
- **Server:** notifications, a health page, host statistics, and a switch for the host console.

The [changelog](CHANGELOG.md) lists every change since the fork.

## Installation

### Prerequisites

- Linux on amd64, arm64, or armv7.
- Docker 20 or later, with Docker Compose.

Podman with `podman-docker` runs the Dockge features. The event watcher, the image checks, and the **Resources** page are tested only on Docker.

### Install dockge-mod

1. Create a folder for your stacks and a folder for dockge-mod:

   ```bash
   mkdir -p /opt/stacks /opt/dockge-mod
   ```

2. Save the following as `/opt/dockge-mod/compose.yaml`:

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
         - /opt/stacks:/opt/stacks
       environment:
         - DOCKGE_STACKS_DIR=/opt/stacks
   ```

   If you change the stacks folder, use an absolute path, and use the same path on both sides of the colon. Otherwise, relative bind mounts in your stacks break.

3. Start dockge-mod:

   ```bash
   cd /opt/dockge-mod && docker compose up -d
   ```

4. Open `http://HOST:5001`, where `HOST` is the address of your server, and create your admin account.

Next, [deploy your first stack](#tutorial-deploy-your-first-stack).

### Switch from Dockge

1. In the Dockge folder, run `docker compose down`.
2. Back up the `data` folder.
3. In the compose file, change the `image` line to `ethanpil/dockge-mod:latest`.
4. Run `docker compose up -d`.

Your account, settings, agents, and stacks carry over. To go back, change the `image` line again. For what changes, see [Compatibility with Dockge](#compatibility-with-dockge).

### Upgrade

```bash
cd /opt/dockge-mod && docker compose pull && docker compose up -d
```

[Docker Hub](https://hub.docker.com/r/ethanpil/dockge-mod) has two tags for each release: `latest`, and a fixed version with the build date, such as `1.5.0-mod-2026-10-01`. A second release on the same day ends in `-2`. To see the version that you run, go to **Settings** > **About**.

### Build the image from source

```bash
git clone https://github.com/ethanpil/dockge-mod.git
cd dockge-mod && docker build --target release -f docker/Dockerfile -t dockge-mod:local .
```

Then set `image: dockge-mod:local` in your compose file. The host doesn't need Node.js.

## Usage

### Tutorial: Deploy your first stack

1. On the home page, click **Compose**.
2. Enter `hello` as the stack name.
3. Replace the content of the compose editor with the following:

   ```yaml
   services:
     web:
       image: nginx:alpine
       restart: unless-stopped
       ports:
         - 8080:80
   ```

4. Click **Deploy**. dockge-mod saves the file as `/opt/stacks/hello/compose.yaml`, pulls the image, and starts the container.
5. Open `http://HOST:8080`. The nginx welcome page appears.

To remove the stack, click **Delete** and type its name to confirm.

### How-to guides

#### Add stacks that are already on disk

1. Put each stack in its own folder in the stacks folder.
2. In the top-right menu, click **Scan stacks folder**.

#### Edit a stack

1. Open the stack and click **Edit**.
2. Change the compose or `.env` content. To edit the raw `.env` file instead of one row per variable, click **Text**.
3. Optional: To check the content without saving it, click **Validate**.
4. To apply the change, click **Deploy**. To write the files without deploying, click **Save**.

To see the result of `docker compose config` for the files on disk, click **Merged config**.

#### Start, stop, or restart one service

In the container table, click the button next to the state of the service, and then confirm. The other services keep running.

The restart policy below the state shows whether the service starts again after a reboot. To change it, edit `restart` in the compose file.

#### Delete a stack

> **Warning:** This permanently deletes the stack's folder, including any data that the stack keeps there, such as `./data`. It also deletes the stack's file backups.

1. Back up any data that you need from the stack folder.
2. Open the stack and click **Delete**.
3. Type the stack name to confirm.

Named volumes, images, and bind mounts outside the stack folder are kept.

#### Add local changes with an override file

Use an override file when the main compose file comes from somewhere else, such as a git repository.

1. Open the stack and click **Edit**.
2. Below the compose editor, click **Create override**.
3. Enter your changes and click **Deploy**.

If you empty the override editor and save, dockge-mod deletes the override file.

#### Update images

Stacks with a newer image show a badge. To pull the new images and recreate the containers, open the stack and click **Update**. To check for updates now, go to the **Resources** page and click **Check now**.

#### Log in to a private registry

1. Create a token at the registry. For ghcr.io, create a GitHub personal access token (classic) with the `read:packages` scope. ghcr.io refuses pulls with a fine-grained token (`github_pat_...`).
2. Go to **Settings** > **Registry logins** and click **Add login**.
3. Enter the registry, such as `ghcr.io`, your user name, and the token.
4. Click **Log in**.

Each agent keeps its own logins. To choose an agent, use the list at the top of the page. For where dockge-mod stores logins, see [Registry logins](#registry-logins).

#### Deploy from git

1. On the host, clone the repository into the stacks folder:

   ```bash
   cd /opt/stacks && git clone https://github.com/you/your-app.git your-app
   ```

2. In the top-right menu, click **Scan stacks folder**.
3. To get new commits and deploy them, open the stack and click **Pull & redeploy**.

The stack shows its branch or commit, and a dot when tracked files have changes.

For a private repository over SSH, mount a key and a `known_hosts` file into the container, for example `- /root/.ssh:/root/.ssh:ro`. If a user other than root owns the checkout, give that user a key that it can read:

```bash
git config core.sshCommand "ssh -i /path/to/key -o UserKnownHostsFile=/path/to/known_hosts"
```

#### Restore stack files

1. Open the stack and click **Backups**.
2. Restore a copy. This writes the files but doesn't change the containers.
3. To apply the files, click **Deploy**.

#### Remove unused images, volumes, and networks

1. On the **Resources** page, click a prune button.
2. Read the list. It can include images of other programs on the same host.
3. Confirm. dockge-mod removes only the items in the list.

For what it keeps, see [How cleanup works](#how-cleanup-works).

#### See which stacks share a network

On the **Resources** page, see the **Network map** panel. For the subnet, gateway, stacks, and container IP addresses of one network, click the network. A stopped container has no address.

#### Connect new stacks to a proxy network

Go to **Settings** > **General** and enter the network name in **Shared proxy network**. The network must exist on the server that runs the stack.

#### Get notifications

Go to **Settings** > **Notifications** and add a webhook, ntfy, or Apprise target. Each server sends its own notifications, so set them up on each agent too. For the format, see [Notification requests](#notification-requests).

#### Turn on the console

The console is a shell in the dockge-mod container, and it's off by default. Because the container has the Docker socket, treat the console as root access to the host.

1. Go to **Settings** > **Security** and turn on **Enable the console**.
2. Confirm with your password.

Each agent has its own switch. If `DOCKGE_ENABLE_CONSOLE` is `true`, the console is always on. To control it from the page, remove the variable.

#### Manage several hosts

1. Install dockge-mod or Dockge on each host.
2. On the home page of your main server, click **Add agent**.
3. Enter the URL, user name, and password of the other server.

The main server must be able to reach each agent. The agents don't need to reach the main server.

<a id="reverse-proxy"></a>

#### Use a reverse proxy

The interface uses a WebSocket. Your proxy must forward the `Upgrade` and `Connection` headers and the original `Host` header. For nginx:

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

#### Back up dockge-mod

Stop the container and copy the `data` folder. If you copy it while dockge-mod runs, include `dockge.db-wal` and `dockge.db-shm`.

#### Reset your password

```bash
cd /opt/dockge-mod && docker compose exec dockge-mod tsx extra/reset-password.ts
```

### Reference

#### Environment variables

All variables are optional.

| Name | Default | Purpose |
| --- | --- | --- |
| `DOCKGE_STACKS_DIR` | `/opt/stacks` | The stacks folder. |
| `DOCKGE_DATA_DIR` | `./data/` (`/app/data` in the image) | The folder for the database and registry logins. |
| `DOCKGE_PORT` | `5001` | The HTTP port. |
| `DOCKGE_HOSTNAME` | All addresses | The address to listen on, for example `127.0.0.1`. |
| `DOCKGE_SSL_KEY`, `DOCKGE_SSL_CERT` | None | Paths to a TLS key and certificate, to serve HTTPS without a proxy. |
| `DOCKGE_SSL_KEY_PASSPHRASE` | None | The passphrase of the TLS key. |
| `DOCKGE_ENABLE_CONSOLE` | `false` | `true` turns on the [console](#turn-on-the-console). |
| `PUID`, `PGID` | None | The user ID and group ID that own the stack files that dockge-mod writes, for example `1000`. Set both. Dockge 1.5.0 ignores them. |
| `TZ` | Detected | The server time zone, for example `America/Los_Angeles`. |
| `DOCKER_CONFIG` | See [Registry logins](#registry-logins) | The folder that holds the registry logins. |
| `GIT_SSH_COMMAND` | `ssh -o BatchMode=yes` | The SSH command that git uses. By default, git fails instead of asking for input. |
| `NODE_EXTRA_CA_CERTS` | None | A certificate authority file, for registries with a private certificate. |
| `DOCKGE_HIDE_LOG` | None | Log lines to hide, as `level_module`, for example `debug_server,info_monitor`. |
| `UPTIME_KUMA_WS_ORIGIN_CHECK` | None | `bypass` turns off the WebSocket origin check. Use it only if your proxy changes the `Host` header and you can't fix the proxy. |
| `SQL_LOG` | None | `1` logs each database query, for debugging. |

#### Command-line options

These options apply when you run the server outside the image with `npm start`. An option overrides its variable, and has the same default.

| Option | Variable |
| --- | --- |
| `--stacksDir PATH` | `DOCKGE_STACKS_DIR` |
| `--dataDir PATH` | `DOCKGE_DATA_DIR` |
| `--port NUMBER` | `DOCKGE_PORT` |
| `--hostname ADDRESS` | `DOCKGE_HOSTNAME` |
| `--sslKey PATH`, `--sslCert PATH` | `DOCKGE_SSL_KEY`, `DOCKGE_SSL_CERT` |
| `--sslKeyPassphrase TEXT` | `DOCKGE_SSL_KEY_PASSPHRASE` |
| `--enableConsole` | `DOCKGE_ENABLE_CONSOLE=true` |

#### Files

`STACKS` is the stacks folder, `DATA` is the data folder, and `NAME` is the stack name.

| Path | Content |
| --- | --- |
| `STACKS/NAME/compose.yaml` | A stack. `compose.yml`, `docker-compose.yaml`, and `docker-compose.yml` also work. |
| `STACKS/NAME/compose.override.yaml` | Local changes to the compose file. dockge-mod uses the first that exists: `compose.override.yml`, `compose.override.yaml`, `docker-compose.override.yml`, `docker-compose.override.yaml`. |
| `STACKS/NAME/.env` | Variables for one stack. |
| `STACKS/global.env` | Variables for every stack. To edit it, go to **Settings** > **Global .env**. |
| `DATA/dockge.db` | The SQLite database: your account, settings, agents, and stack file backups. |
| `DATA/docker/config.json` | Registry logins, by default. |

#### Registry logins

dockge-mod uses the first of these folders:

1. The folder in `DOCKER_CONFIG`, if you set it.
2. `/root/.docker`, if it exists in the container. To share the logins of the host, mount `- /root/.docker:/root/.docker:ro`, and run `docker login` on the host.
3. `DATA/docker`.

Docker stores the tokens unencrypted. Credential helpers (`credsStore` and `credHelpers`) don't work, because the image doesn't include the helper programs.

#### Notification requests

Each target receives a POST request:

| Type | Body |
| --- | --- |
| Webhook | JSON: `{"event", "title", "message", "time"}` |
| ntfy | The message as text, with `Title` and `Tags` headers |
| Apprise | JSON: `{"title", "body", "type": "info"}` |

The events are `image_update`, `container_exited`, `container_unhealthy`, and `test`. dockge-mod sends at most one message per container and event every five minutes. A container that you stop doesn't count as exited.

### Explanation

#### Compatibility with Dockge

Compatibility with Dockge is the main goal of this project. dockge-mod is based on Dockge commit [`f809ae1`](https://github.com/louislam/dockge/commit/f809ae192b571944ad773e9866d3e67064ae8043) and works with databases and agents from Dockge 1.5.0.

- **Database:** dockge-mod keeps its own data in tables that start with `mod_`, with a separate migration ledger. It never changes the Dockge tables or the Dockge ledger.
- **Files and variables:** The stacks folder has the same layout, and the variables have the same names and defaults.
- **Agents:** dockge-mod and Dockge can manage each other as agents. One exception: a Dockge server built from upstream master after 1.5.0 shows no containers of a dockge-mod agent, because dockge-mod answers in the 1.5.0 format.

On a Dockge agent, features that only dockge-mod has are hidden or time out after 30 seconds.

When you go back to Dockge, you lose no data, but note the following:

- Dockge ignores the `mod_` tables. dockge-mod uses them again if you return.
- Dockge doesn't show override files, but `docker compose` still applies them.
- Dockge 1.5.0 doesn't use `global.env`, so variables that exist only there are missing on the next deploy.
- Dockge doesn't read `DATA/docker/config.json`. Pulls of private images fail until you log in the Dockge way.
- Dockge ignores the console switch and uses only `DOCKGE_ENABLE_CONSOLE`.

If Dockge 1.5.0 created your database, agents show their host name and you can't rename them, because the database has no column for the name.

#### Background work and time limits

- dockge-mod watches `docker events`. While the home page is open, it also reads `docker system df` every 10 minutes.
- An update check sends one HEAD request per image, which doesn't count against the Docker Hub pull limit.
- Docker queries stop after 30 seconds, and compose operations after 60 minutes. The interface stops waiting after 5 minutes, but the operation continues and its result still shows. Dockge has no limits.

#### Stack file backups

Each save and git pull first copies the compose, `.env`, and override files to the database. dockge-mod keeps the last 20 copies per stack, and deletes them with the stack.

#### How cleanup works

The **Resources** page never runs `docker prune` commands. It builds its own list, and keeps the following:

- Anything that a container uses, running or stopped.
- Images, volumes, and networks of any stack on the server, running or not.
- Images that a compose file names.
- Named volumes, and anonymous volumes that a stack created.
- The `bridge`, `host`, and `none` networks.

If dockge-mod can't read a compose file or inspect every container, it removes nothing.

#### Security

- The container runs as root with the Docker socket, which gives it root access to the host. Don't expose dockge-mod to the internet without a reverse proxy with TLS, and ideally a second login in front.
- Anyone who can write to the stacks folder can get root access to the host, for example with a privileged compose file. Give write access only to people you trust.
- Git runs as the user who owns the checkout, so that the git config of another user can't run commands as root. Git doesn't run if `.git` or `.git/config` is a symlink.
- The `data` folder holds your password hash, registry tokens, agent passwords in plain text, and copies of `.env` files. Protect the folder and its backups.
- There is one user account.

## Troubleshooting and help

- **A stack is missing from the list.** Check that its file is at `STACKS/NAME/compose.yaml`, and that the stacks path is the same inside and outside the container. Then click **Scan stacks folder** in the top-right menu.
- **The page stays disconnected behind a proxy.** If the log shows `Origin ... does not match host`, the proxy changes the `Host` header. See [Use a reverse proxy](#use-a-reverse-proxy).
- **A pull fails with "denied" or "unauthorized".** The image is private, or your token can't read it. See [Log in to a private registry](#log-in-to-a-private-registry).

For other problems, go to **Settings** > **Health** to check the tools and folders, and read the server log:

```bash
cd /opt/dockge-mod && docker compose logs dockge-mod
```

To report a bug or suggest a feature, open an [issue](https://github.com/ethanpil/dockge-mod/issues). Report problems here first, even if they might come from Dockge. To report a vulnerability, follow [SECURITY.md](SECURITY.md).

## Contributing

This is a personal fork, so pull requests might not be accepted. Issues are always welcome, including corrections to the machine-translated texts of the new features.

You need Node.js 22.14 or later, and Docker for the stack features.

1. Install the dependencies and start the development servers:

   ```bash
   npm ci
   npm run dev
   ```

2. Open `http://localhost:5000`. The backend runs on port 5001 and keeps its data in `./data/`.
3. Before you send a change, run the checks:

   ```bash
   npm test
   npm run lint
   npm run check-ts
   ```

To build the production frontend into `frontend-dist/`, run `npm run build:frontend`.

## Credits

The logo is the "cargo ship" icon by Flat Icon Design, from [SVG Repo](https://www.svgrepo.com/), in the public domain. This fork was developed with help from Claude.

## License

MIT, the same as Dockge. The original code is copyright Louis Lam. See [LICENSE](LICENSE).
