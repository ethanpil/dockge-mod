import childProcessAsync from "promisify-child-process";
import fs from "fs";
import fsAsync from "fs/promises";
import os from "os";
import path from "path";
import { DOCKER_SPAWN_OPTIONS, errorMessage, stderrOf, ValidationError } from "./util-server";
import { DOCKER_HUB_CONFIG_KEY, DOCKER_HUB_HOST, DockerConfig, HOST_REGEX, parseImageRef } from "./registry";
import { log } from "./log";

/** Where the docker login file comes from */
export type DockerConfigSource = "env" | "home" | "data";

/** One saved login, without its secret */
export interface RegistryLoginInfo {
    /** The key in config.json, e.g. ghcr.io */
    registry : string;
    /** The user name, or "" if a credential helper holds the login */
    username : string;
    /** The credential helper that holds the login, if any */
    helper? : string;
    /** A warning key, e.g. for a token that can log in but not pull */
    warning? : string;
}

/** Spellings of Docker Hub that docker login stores under DOCKER_HUB_CONFIG_KEY */
const DOCKER_HUB_NAMES = new Set([ "docker.io", "index.docker.io", "registry-1.docker.io", DOCKER_HUB_CONFIG_KEY ]);

/**
 * Registry logins made from the UI. docker compose and the update checker
 * read the logins from $DOCKER_CONFIG/config.json, so the server points
 * DOCKER_CONFIG at a folder in the data dir, which survives a recreated
 * container. A ~/.docker folder that already exists (e.g. mounted from the
 * host) or a DOCKER_CONFIG set by the user keeps its place.
 */
export class RegistryLogins {

    static source : DockerConfigSource = "home";

    /**
     * Pick the folder of the docker login file. Call once at startup, before
     * any docker command runs. Child processes inherit the variable.
     * @param dataDir The data dir of the server
     */
    static setup(dataDir : string) {
        if (process.env.DOCKER_CONFIG) {
            RegistryLogins.source = "env";
        } else if (fs.existsSync(path.join(os.homedir(), ".docker"))) {
            // Mounted from the host, or made by an earlier docker login
            RegistryLogins.source = "home";
        } else {
            const dir = path.resolve(dataDir, "docker");
            fs.mkdirSync(dir, {
                recursive: true,
                mode: 0o700,
            });
            process.env.DOCKER_CONFIG = dir;
            RegistryLogins.source = "data";
        }
        log.info("server", "Docker logins: " + RegistryLogins.configDir());
    }

    /**
     * The folder that holds config.json.
     * @returns The path
     */
    static configDir() : string {
        return process.env.DOCKER_CONFIG || path.join(os.homedir(), ".docker");
    }

    /**
     * Read config.json. A missing file means no logins.
     * @returns The configuration
     */
    static async readConfig() : Promise<DockerConfig> {
        try {
            return JSON.parse(await fsAsync.readFile(path.join(RegistryLogins.configDir(), "config.json"), "utf-8"));
        } catch (e) {
            if ((e as NodeJS.ErrnoException)?.code === "ENOENT") {
                return {};
            }
            // JSON errors quote part of the file, which may be a credential
            throw new Error("Cannot read the docker login file " + path.join(RegistryLogins.configDir(), "config.json"));
        }
    }

    /**
     * True if docker login can write the folder. A read-only mount cannot.
     * @returns True if writable
     */
    static async writable() : Promise<boolean> {
        const dir = RegistryLogins.configDir();
        try {
            await fsAsync.access(dir, fs.constants.W_OK);
        } catch (e) {
            // docker login makes a missing folder, if the parent is writable
            if ((e as NodeJS.ErrnoException)?.code !== "ENOENT") {
                return false;
            }
            try {
                await fsAsync.access(path.dirname(dir), fs.constants.W_OK);
            } catch (e2) {
                return false;
            }
        }
        return true;
    }

    /**
     * The saved logins, without secrets.
     * @returns The logins, sorted by registry
     */
    static async list() : Promise<RegistryLoginInfo[]> {
        const config = await RegistryLogins.readConfig();
        const logins = new Map<string, RegistryLoginInfo>();

        for (const [ registry, entry ] of Object.entries(config.auths ?? {})) {
            let username = typeof entry?.username === "string" ? entry.username : "";
            let password = typeof entry?.password === "string" ? entry.password : "";
            if (username === "" && typeof entry?.auth === "string") {
                const text = Buffer.from(entry.auth, "base64").toString("utf-8");
                const colon = text.indexOf(":");
                username = colon > 0 ? text.slice(0, colon) : "";
                password = colon > 0 ? text.slice(colon + 1) : "";
            }
            const info : RegistryLoginInfo = {
                registry,
                username,
            };
            const warning = RegistryLogins.loginWarning(registry, password);
            if (warning !== null) {
                info.warning = warning;
            }
            if (username === "" && config.credsStore) {
                info.helper = config.credsStore;
            }
            logins.set(registry, info);
        }

        for (const [ registry, helper ] of Object.entries(config.credHelpers ?? {})) {
            logins.set(registry, {
                registry,
                username: "",
                helper,
            });
        }

        return [ ...logins.values() ].sort((a, b) => a.registry.localeCompare(b.registry));
    }

    /**
     * The registry host from what the user typed, e.g. https://ghcr.io/ gives ghcr.io.
     * @param input The registry from the client
     * @returns The host, with a port if given
     */
    static normalizeRegistry(input : unknown) : string {
        if (typeof input !== "string") {
            throw new ValidationError("Registry must be a string");
        }
        const host = input.trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
        if (!HOST_REGEX.test(host)) {
            throw new ValidationError("The registry name is not correct");
        }
        return host;
    }

    /**
     * Log in with docker login. Docker checks the login with the registry
     * before it saves it. The token goes over stdin, so it is never in a
     * process list.
     * @param registryInput The registry, e.g. ghcr.io
     * @param username The user name
     * @param token The password or access token
     * @returns A warning key when the login works but pulls will not, else null
     */
    static async login(registryInput : unknown, username : unknown, token : unknown) : Promise<string | null> {
        const registry = RegistryLogins.normalizeRegistry(registryInput);
        if (typeof username !== "string" || username.trim() === "" || username.length > 256 || /[\r\n]/.test(username)) {
            throw new ValidationError("Enter a user name");
        }
        if (typeof token !== "string" || token.trim() === "" || token.length > 10000) {
            throw new ValidationError("Enter a password or token");
        }

        const args = [ "login", "--username=" + username.trim(), "--password-stdin" ];
        // Docker Hub is the default server, and is stored under its own key
        if (!DOCKER_HUB_NAMES.has(registry)) {
            args.push("--", registry);
        }
        await RegistryLogins.run(args, token.trim());
        return RegistryLogins.loginWarning(registry, token.trim());
    }

    /**
     * A warning for a login that docker accepts but that cannot pull.
     * ghcr.io takes a fine-grained GitHub token at login, then refuses
     * its pulls. The login is still saved, in case GitHub adds support.
     * @param registry The registry host
     * @param token The token
     * @returns The warning key, or null
     */
    static loginWarning(registry : string, token : string) : string | null {
        if (registry.toLowerCase() === "ghcr.io" && token.startsWith("github_pat_")) {
            return "registryLoginFineGrained";
        }
        return null;
    }

    /**
     * Remove a saved login.
     * @param registry The key in config.json, as listed
     */
    static async logout(registry : unknown) {
        if (typeof registry !== "string") {
            throw new ValidationError("Registry must be a string");
        }
        const logins = await RegistryLogins.list();
        if (!logins.some((login) => login.registry === registry)) {
            throw new ValidationError("No login is saved for " + registry);
        }

        const args = [ "logout" ];
        if (!DOCKER_HUB_NAMES.has(registry)) {
            args.push("--", registry);
        }
        await RegistryLogins.run(args);
    }

    /**
     * Run a docker command, and give its error output on failure.
     * @param args The arguments
     * @param input Text for stdin
     */
    private static async run(args : string[], input? : string) {
        try {
            const child = childProcessAsync.spawn("docker", args, DOCKER_SPAWN_OPTIONS);
            child.stdin?.end(input ?? "");
            await child;
        } catch (e) {
            const message = stderrOf(e) ?? errorMessage(e);
            // Keep the reason, drop docker's note about unencrypted storage
            const reason = message.split("\n").filter((line) => !/^(WARNING! Your credentials|Configure a credential helper|https:\/\/docs\.docker\.com\/)|^$/i.test(line.trim())).join("\n").trim();
            throw new Error(reason || message);
        }
    }
}

/**
 * The registry that refused a pull, from docker or docker compose output.
 * @param output The terminal output of a failed command
 * @returns The registry host, "" if the output names no host, or null if
 * the failure was not a refused login
 */
export function refusedRegistry(output : string) : string | null {
    // Drop terminal colors and cursor moves
    // eslint-disable-next-line no-control-regex
    const text = output.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "");
    // Head "https://ghcr.io/v2/me/app/manifests/1": unauthorized
    const url = /https:\/\/([^/"\s]+)\/v2\/\S*\s*(unauthorized|denied|forbidden)/i.exec(text);
    if (url) {
        return url[1];
    }
    // Compose: "Image ghcr.io/me/app:1 Error error from registry: denied"
    const image = /Image\s+(\S+)\s+Error\s+(error from registry: )?(denied|unauthorized)/i.exec(text);
    if (image) {
        try {
            const registry = parseImageRef(image[1]).registry;
            return registry === DOCKER_HUB_HOST ? "docker.io" : registry;
        } catch (e) {
            return "";
        }
    }
    // "pull access denied for user/app" is Docker Hub
    if (/pull access denied for /i.test(text)) {
        return "docker.io";
    }
    // Registry answers without a URL. "permission denied: unknown" is a
    // container start error, not a registry, so plain "denied" is not enough.
    if (!/unauthorized: |authentication required|no basic auth credentials|denied: requested access|error from registry: (denied|unauthorized)/i.test(text)) {
        return null;
    }
    return "";
}
