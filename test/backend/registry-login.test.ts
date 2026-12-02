import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import { refusedRegistry, RegistryLogins } from "../../backend/registry-login";

describe("refusedRegistry", () => {
    it.each([
        [ "Error response from daemon: Head \"https://ghcr.io/v2/me/app/manifests/latest\": unauthorized", "ghcr.io" ],
        [ "app Error Head \"https://registry.example.com:5000/v2/app/manifests/1\": denied: access forbidden", "registry.example.com:5000" ],
        [ "Error response from daemon: pull access denied for me/private, repository does not exist or may require 'docker login'", "docker.io" ],
        [ "\x1b[31merror\x1b[0m unauthorized: authentication required", "" ],
        [ " ✘ Image ghcr.io/ethanpil/simplephin:latest Error error from registry: denied\ndenied   0.8s\nError response from daemon: error from registry: denied", "ghcr.io" ],
        [ " ✘ Image me/private:1 Error unauthorized", "docker.io" ],
        [ "Error response from daemon: error from registry: denied", "" ],
    ])("finds the registry in %s", (output, registry) => {
        expect(refusedRegistry(output)).toBe(registry);
    });

    it("ignores other failures", () => {
        expect(refusedRegistry("Error response from daemon: manifest for nginx:nope not found")).toBeNull();
        expect(refusedRegistry("port is already allocated")).toBeNull();
        expect(refusedRegistry("OCI runtime create failed: exec: \"/entrypoint.sh\": permission denied: unknown")).toBeNull();
        expect(refusedRegistry("#5 0.4 curl: (22) The requested URL returned error: 401 Unauthorized")).toBeNull();
        expect(refusedRegistry("Get \"https://ghcr.io/v2/me/app/manifests/1\": dial tcp: i/o timeout")).toBeNull();
    });
});

describe("RegistryLogins.normalizeRegistry", () => {
    it.each([
        [ "ghcr.io", "ghcr.io" ],
        [ " https://ghcr.io/ ", "ghcr.io" ],
        [ "http://registry.local:5000", "registry.local:5000" ],
    ])("turns %s into %s", (input, host) => {
        expect(RegistryLogins.normalizeRegistry(input)).toBe(host);
    });

    it.each([ "", "-h", "--config=/tmp", "ghcr.io/path", "a b", 5 ])("refuses %s", (input) => {
        expect(() => RegistryLogins.normalizeRegistry(input)).toThrow();
    });
});

describe("RegistryLogins config", () => {
    let dir : string;
    let saved : string | undefined;

    beforeEach(() => {
        saved = process.env.DOCKER_CONFIG;
        dir = fs.mkdtempSync(path.join(os.tmpdir(), "dockge-login-"));
    });

    afterEach(() => {
        vi.restoreAllMocks();
        if (saved === undefined) {
            delete process.env.DOCKER_CONFIG;
        } else {
            process.env.DOCKER_CONFIG = saved;
        }
        fs.rmSync(dir, {
            recursive: true,
            force: true,
        });
    });

    it("lists logins without their secrets", async () => {
        process.env.DOCKER_CONFIG = dir;
        fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify({
            auths: {
                "ghcr.io": { auth: Buffer.from("me:secret-token").toString("base64") },
                "https://index.docker.io/v1/": {},
            },
            credsStore: "desktop",
            credHelpers: { "123.dkr.ecr.us-east-1.amazonaws.com": "ecr-login" },
        }));

        const logins = await RegistryLogins.list();
        expect(logins).toEqual([
            { registry: "123.dkr.ecr.us-east-1.amazonaws.com",
                username: "",
                helper: "ecr-login" },
            { registry: "ghcr.io",
                username: "me" },
            { registry: "https://index.docker.io/v1/",
                username: "",
                helper: "desktop" },
        ]);
        expect(JSON.stringify(logins)).not.toContain("secret");
    });

    it("warns about a fine-grained GitHub token on ghcr.io only", async () => {
        process.env.DOCKER_CONFIG = dir;
        fs.writeFileSync(path.join(dir, "config.json"), JSON.stringify({
            auths: {
                "ghcr.io": { auth: Buffer.from("me:github_pat_abc").toString("base64") },
                "registry.example.com": { auth: Buffer.from("me:github_pat_abc").toString("base64") },
            },
        }));

        const logins = await RegistryLogins.list();
        expect(logins[0]).toEqual({
            registry: "ghcr.io",
            username: "me",
            warning: "registryLoginFineGrained",
        });
        expect(logins[1].warning).toBeUndefined();
        expect(JSON.stringify(logins)).not.toContain("github_pat_abc");
        expect(RegistryLogins.loginWarning("ghcr.io", "ghp_classic")).toBeNull();
    });

    it("gives no logins without a config file", async () => {
        process.env.DOCKER_CONFIG = dir;
        expect(await RegistryLogins.list()).toEqual([]);
    });

    it("refuses to log out of a registry that has no login", async () => {
        process.env.DOCKER_CONFIG = dir;
        await expect(RegistryLogins.logout("ghcr.io")).rejects.toThrow("No login");
    });

    it("keeps DOCKER_CONFIG when the user set it", () => {
        process.env.DOCKER_CONFIG = dir;
        RegistryLogins.setup(path.join(dir, "data"));
        expect(RegistryLogins.source).toBe("env");
        expect(process.env.DOCKER_CONFIG).toBe(dir);
    });

    it("keeps an existing ~/.docker folder", () => {
        delete process.env.DOCKER_CONFIG;
        fs.mkdirSync(path.join(dir, ".docker"));
        vi.spyOn(os, "homedir").mockReturnValue(dir);
        RegistryLogins.setup(path.join(dir, "data"));
        expect(RegistryLogins.source).toBe("home");
        expect(process.env.DOCKER_CONFIG).toBeUndefined();
    });

    it("uses the data dir when there is no ~/.docker folder", () => {
        delete process.env.DOCKER_CONFIG;
        vi.spyOn(os, "homedir").mockReturnValue(dir);
        RegistryLogins.setup(path.join(dir, "data"));
        expect(RegistryLogins.source).toBe("data");
        expect(process.env.DOCKER_CONFIG).toBe(path.resolve(dir, "data", "docker"));
        expect(fs.statSync(path.join(dir, "data", "docker")).isDirectory()).toBe(true);
    });
});
