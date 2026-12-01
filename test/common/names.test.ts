import { describe, expect, it } from "vitest";
import { isComposeServiceName, isNetworkName, isShellName, normalizeProjectName } from "../../common/util-common";

describe("isComposeServiceName", () => {
    it.each([
        [ "web", true ],
        [ "db-1", true ],
        [ "my_service.v2", true ],
        [ "1abc", true ],
        [ "_cache", true ],
        [ ".internal", true ],
        [ "", false ],
        [ "-d", false ],
        [ "--project-directory=/", false ],
        [ "web db", false ],
        [ "web;rm", false ],
        [ "../web", false ],
    ])("%j is %s", (name, ok) => {
        expect(isComposeServiceName(name)).toBe(ok);
    });
});

describe("isShellName", () => {
    it.each([
        [ "sh", true ],
        [ "bash", true ],
        [ "/bin/bash", true ],
        [ "/usr/local/bin/fish", true ],
        [ "", false ],
        [ "-c", false ],
        [ "--privileged", false ],
        [ "sh -c id", false ],
        [ "bash;id", false ],
    ])("%j is %s", (shell, ok) => {
        expect(isShellName(shell)).toBe(ok);
    });
});

describe("normalizeProjectName", () => {
    it.each([
        [ "web", "web" ],
        [ "My.App", "myapp" ],
        [ "_db", "db" ],
        [ "-_x-1", "x-1" ],
        [ " Name ", "name" ],
    ])("%j is %j", (name, project) => {
        expect(normalizeProjectName(name)).toBe(project);
    });
});

describe("isNetworkName", () => {
    it.each([
        [ "nginx-proxy-manager_default", true ],
        [ "proxy.net", true ],
        [ "", false ],
        [ "-x", false ],
        [ "a b", false ],
        [ "a:b", false ],
    ])("%j is %s", (name, ok) => {
        expect(isNetworkName(name)).toBe(ok);
    });
});
