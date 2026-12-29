import assert from "node:assert/strict";
import {
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    writeFileSync
} from "node:fs";
import {join, resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {afterEach, test} from "node:test";
import {applySnapshot} from "../scripts/sync-upstream-skills.mjs";

const REPO_ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const temporaryDirectories = [];

function makeTempDirectory() {
    const directory = mkdtempSync(join(REPO_ROOT, ".upstream-skill-sync-test-"));
    temporaryDirectories.push(directory);
    return directory;
}

afterEach(() => {
    for (const directory of temporaryDirectories.splice(0)) {
        rmSync(directory, {recursive: true, force: true});
    }
});

test("snapshot updates remove only owned stale files and preserve local files",
    () => {
        const fixture = makeTempDirectory();
        const staged = join(fixture, "staged");
        const target = join(fixture, "target");
        const outside = join(fixture, "outside.txt");
        mkdirSync(staged, {recursive: true});
        mkdirSync(join(target, "agents"), {recursive: true});
        writeFileSync(join(staged, "SKILL.md"), "upstream-v2");
        writeFileSync(join(target, "SKILL.md"), "upstream-v1");
        writeFileSync(join(target, "old-reference.md"), "stale upstream file");
        writeFileSync(join(target, "README.md"), "harness-owned file");
        writeFileSync(join(target, "agents", "local.toml"), "local agent");
        writeFileSync(outside, "outside target");

        const managedFiles = applySnapshot(staged, target,
            ["SKILL.md", "old-reference.md"], ["README.md", "agents/"]);

        assert.deepEqual(managedFiles, ["SKILL.md"]);
        assert.equal(readFileSync(join(target, "SKILL.md"), "utf8"),
            "upstream-v2");
        assert.equal(readFileSync(join(target, "README.md"), "utf8"),
            "harness-owned file");
        assert.equal(readFileSync(join(target, "agents", "local.toml"), "utf8"),
            "local agent");
        assert.equal(readFileSync(outside, "utf8"), "outside target");
    });

test(
    "snapshot refuses an upstream path that escapes or collides with a local-only file",
    () => {
        const fixture = makeTempDirectory();
        const staged = join(fixture, "staged");
        const target = join(fixture, "target");
        mkdirSync(staged, {recursive: true});
        mkdirSync(target, {recursive: true});
        writeFileSync(join(staged, "README.md"), "upstream file");
        writeFileSync(join(target, "README.md"), "local file");

        assert.throws(() => applySnapshot(staged, target, [], ["README.md"]),
            /protected local file/);
        assert.throws(() => applySnapshot(staged, target, ["../outside.txt"]),
            /parent segments/);
        assert.equal(readFileSync(join(target, "README.md"), "utf8"),
            "local file");
    });

test(
    "Cloudflare provenance and skill source retain the required local authorization boundary",
    () => {
        const securitySkill = readFileSync(
            join(REPO_ROOT, "skills/security/security-audit/SKILL.md"), "utf8");
        const provenance = readFileSync(
            join(REPO_ROOT, "skills/security/security-audit/PROVENANCE.md"),
            "utf8");
        assert.match(securitySkill,
            /explicitly authorizes a source-code security review/);
        assert.match(securitySkill, /non-empty list of repository-relative/);
        assert.match(securitySkill, /Do not perform or direct penetration tests/);
        assert.doesNotMatch(securitySkill,
            /asks to audit or pen-test a codebase/i);
        assert.match(securitySkill, /no external network/);
        assert.match(provenance, /harness-owned authorization boundary/i);
    });