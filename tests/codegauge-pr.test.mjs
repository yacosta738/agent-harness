import assert from "node:assert/strict";
import {after, test} from "node:test";
import {
    chmodSync,
    existsSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    symlinkSync,
    writeFileSync
} from "node:fs";
import {execFileSync} from "node:child_process";
import {tmpdir} from "node:os";
import {join, resolve} from "node:path";
import {
    normalizeIstanbulReport,
    readCodeGaugeResult,
    runPilot
} from "../adapters/opencode/scripts/codegauge-pr.mjs";

const worktreeRoot = mkdtempSync(join(tmpdir(), "codegauge-pr-test-"));
const externalDirectory = mkdtempSync(join(tmpdir(), "codegauge-pr-outside-"));

after(() => rmSync(worktreeRoot, {recursive: true, force: true}));
after(() => rmSync(externalDirectory, {recursive: true, force: true}));

test("normalizes Istanbul paths and rejects external or colliding paths",
    () => {
        const absoluteSource = resolve(worktreeRoot, "packages/demo/src/a.ts");
        const report = {
            [absoluteSource]: {path: absoluteSource, statementMap: {}, s: {}}
        };

        const normalized = normalizeIstanbulReport(report, worktreeRoot);

        assert.deepEqual(Object.keys(normalized), ["packages/demo/src/a.ts"]);
        assert.equal(normalized["packages/demo/src/a.ts"].path,
            "packages/demo/src/a.ts");
        assert.equal(report[absoluteSource].path, absoluteSource);

        const outsideSource = resolve(worktreeRoot, "../outside.ts");
        assert.throws(() => normalizeIstanbulReport({
            [outsideSource]: {path: outsideSource}
        }, worktreeRoot), /coverage_path_outside_worktree/);

        assert.throws(() => normalizeIstanbulReport({
            [absoluteSource]: {path: absoluteSource},
            "packages/demo/src/a.ts": {path: "packages/demo/src/a.ts"}
        }, worktreeRoot), /coverage_path_collision/);

        const externalSource = join(externalDirectory, "outside.ts");
        const worktreeLink = join(worktreeRoot, "external.ts");
        writeFileSync(externalSource, "export {};");
        symlinkSync(externalSource, worktreeLink);
        assert.throws(() => normalizeIstanbulReport({
            [worktreeLink]: {path: worktreeLink}
        }, worktreeRoot), /coverage_path_outside_worktree/);
    });

test("keeps structured partial output at exit 6 and rejects failed output",
    () => {
        const partialResult = {
            schema: "codegauge-result/v2",
            tool: {name: "codegauge", version: "0.3.0"},
            profile: "typescript-oxc-istanbul-v2",
            analysis: {
                status: "PARTIAL",
                symbols: 0,
                evidence: {expected: 1, measured: 0, omitted: 1, excluded: 0}
            },
            summary: {},
            symbols: [],
            provenance: {
                provider: "typescript-oxc-istanbul",
                semantics: ["typescript-oxc-mccabe-v1", "istanbul-statement"],
                inputs: [{role: "coverage", path: "coverage/codegauge-coverage.json"}]
            }
        };
        const partial = readCodeGaugeResult(JSON.stringify(partialResult), 6);

        assert.equal(partial.status, "INSUFFICIENT_EVIDENCE");
        assert.equal(partial.result.analysis.status, "PARTIAL");
        assert.ok(partial.reasons.includes("codegauge_incomplete"));

        const invalidJson = readCodeGaugeResult("not-json", 0);
        const errorDocument = {
            schema: "codegauge-error/v1",
            tool: {name: "codegauge", version: "0.3.0"},
            code: "INVALID_INPUT",
            message: "invalid TypeScript Istanbul input",
            details: {path: "coverage.json", sha256: "f".repeat(64)}
        };
        const structuredError = readCodeGaugeResult(JSON.stringify(errorDocument),
            5);

        assert.equal(invalidJson.status, "INSUFFICIENT_EVIDENCE");
        assert.ok(invalidJson.reasons.includes("codegauge_output_invalid"));
        assert.equal(structuredError.status, "INSUFFICIENT_EVIDENCE");
        assert.ok(structuredError.reasons.includes("codegauge_failed"));
        assert.deepEqual(structuredError.result, errorDocument);
    });

test("preserves structured CodeGauge errors after their matching CLI message",
    () => {
        const errorDocument = {
            schema: "codegauge-error/v1",
            tool: {name: "codegauge", version: "0.3.0"},
            code: "INVALID_INPUT",
            message: "invalid TypeScript Istanbul input",
            details: {path: "coverage.json", sha256: "f".repeat(64)}
        };
        const stdout = `${errorDocument.message}\n${JSON.stringify(
            errorDocument)}`;

        const result = readCodeGaugeResult(stdout, 5);

        assert.equal(result.status, "INSUFFICIENT_EVIDENCE");
        assert.ok(result.reasons.includes("codegauge_failed"));
        assert.deepEqual(result.result, errorDocument);

        const unexpectedPrefix = readCodeGaugeResult(
            `debug output\n${JSON.stringify(errorDocument)}`, 5);
        assert.equal(unexpectedPrefix.status, "INSUFFICIENT_EVIDENCE");
        assert.ok(unexpectedPrefix.reasons.includes("codegauge_output_invalid"));
    });

test("accepts a complete CodeGauge result only with exit code zero", () => {
    const document = {
        schema: "codegauge-result/v2",
        tool: {name: "codegauge", version: "0.3.0"},
        profile: "typescript-oxc-istanbul-v2",
        analysis: {
            status: "COMPLETE",
            symbols: 0,
            evidence: {expected: 0, measured: 0, omitted: 0, excluded: 0}
        },
        summary: {},
        symbols: [],
        provenance: {
            provider: "typescript-oxc-istanbul",
            semantics: ["typescript-oxc-mccabe-v1", "istanbul-statement"],
            inputs: [{role: "coverage", path: "coverage/codegauge-coverage.json"}]
        }
    };

    assert.equal(readCodeGaugeResult(JSON.stringify(document), 0).status,
        "COMPLETE");
    assert.equal(readCodeGaugeResult(JSON.stringify(document), 1).status,
        "INSUFFICIENT_EVIDENCE");
    document.tool.name = "other-tool";
    assert.equal(readCodeGaugeResult(JSON.stringify(document), 0).status,
        "INSUFFICIENT_EVIDENCE");
});

function runGit(repository, args) {
    return execFileSync("git", args, {cwd: repository, encoding: "utf8"}).trim();
}

function createRepository(directory, headSource) {
    const repository = join(directory, "repository");
    mkdirSync(repository, {recursive: true});
    runGit(repository, ["init", "-q", "-b", "main"]);
    runGit(repository, ["config", "user.name", "CodeGauge Test"]);
    runGit(repository,
        ["config", "user.email", "codegauge-test@example.invalid"]);
    const hooksPath = join(directory, "empty-hooks");
    mkdirSync(hooksPath);
    runGit(repository, ["config", "core.hooksPath", hooksPath]);
    mkdirSync(join(repository, "src"));
    writeFileSync(join(repository, "src/a.ts"), "export function render() {}\n");
    runGit(repository, ["add", "src/a.ts"]);
    runGit(repository, ["commit", "-q", "-m", "base"]);
    const baseSha = runGit(repository, ["rev-parse", "HEAD"]);

    writeFileSync(join(repository, "src/a.ts"), headSource);
    runGit(repository, ["add", "src/a.ts"]);
    runGit(repository, ["commit", "-q", "-m", "head"]);

    return {
        repository,
        baseSha,
        headSha: runGit(repository, ["rev-parse", "HEAD"])
    };
}

function createPilotConfig() {
    const coverageScript = [
        "const fs = require('node:fs');",
        "const path = require('node:path');",
        "if (fs.readFileSync('src/a.ts', 'utf8').includes('FAIL_COVERAGE')) process.exit(23);",
        "const source = path.resolve('src/a.ts');",
        "fs.mkdirSync('coverage', {recursive: true});",
        "fs.writeFileSync('coverage/coverage-final.json', JSON.stringify({[source]: {path: source, statementMap: {}, s: {}}}));"
    ].join("");

    return {
        profile: "typescript-oxc-istanbul-v2",
        setup: [{command: process.execPath, args: ["-e", ""]}],
        coverage: {
            command: process.execPath,
            args: ["-e", coverageScript],
            report: "coverage/coverage-final.json",
            normalizedReport: "coverage/codegauge-coverage.json",
            sources: ["src/a.ts"]
        }
    };
}

function createCodeGaugeBinary(directory, logPath, profileOverride = null) {
    const binary = join(directory, "codegauge-fixture");
    const script = `#!/usr/bin/env node
import {appendFileSync} from "node:fs";
const args = process.argv.slice(2);
if (args.length === 1 && args[0] === "version") {
  process.stdout.write("codegauge 0.3.0\\n");
  process.exit(0);
}
appendFileSync(${JSON.stringify(logPath)}, JSON.stringify(args) + "\\n");
const inputs = [];
for (let index = 0; index < args.length; index += 1) {
  if (args[index] === "--input") inputs.push(args[index + 1]);
}
const inputRecords = inputs.map((input) => {
  const separator = input.indexOf("=");
  return {role: input.slice(0, separator), path: input.slice(separator + 1), sha256: "${"f".repeat(
        64)}"};
});
const result = {
  schema: "codegauge-result/v2",
  tool: {name: "codegauge", version: "0.3.0"},
  profile: ${JSON.stringify(profileOverride)} ?? args[args.indexOf("--profile") + 1],
  analysis: {status: "COMPLETE", symbols: 1, evidence: {expected: 1, measured: 1, omitted: 0, excluded: 0, omissions: []}},
  summary: {inputs},
  symbols: [{symbol: {id: "typescript:src/a.ts#render@1-10", language: "typescript", kind: "function", class_vm: "src/a.ts", name: "render", descriptor: "1-10"}, complexity: {value: 1, metric: "cyclomatic", semantics: "typescript-oxc-mccabe-v1", provider: "typescript-oxc-istanbul"}, coverage: {ratio: 1, covered: 1, missed: 0, metric: "statement", semantics: "istanbul-statement", provider: "typescript-oxc-istanbul"}, metrics: {crap: 4}}],
  provenance: {provider: "typescript-oxc-istanbul", semantics: ["typescript-oxc-mccabe-v1", "istanbul-statement"], input: {path: "coverage/codegauge-coverage.json", sha256: "${"f".repeat(
        64)}"}, inputs: inputRecords, analysis_timestamp: "2026-01-01T00:00:00Z"}
};
process.stdout.write(JSON.stringify(result));
`;
    writeFileSync(binary, script);
    chmodSync(binary, 0o755);
    return binary;
}

function createCodeGaugeErrorBinary(directory, errorDocument) {
    const binary = join(directory, "codegauge-error-fixture");
    const script = `#!/usr/bin/env node
process.stdout.write(${JSON.stringify(JSON.stringify(errorDocument))});
process.exitCode = 5;
`;
    writeFileSync(binary, script);
    chmodSync(binary, 0o755);
    return binary;
}

function createPilotDependencies(baseSha, headSha, runDirectory) {
    return {
        resolveCandidate: async () => ({baseSha, headSha}),
        createTempDirectory: () => {
            mkdirSync(runDirectory);
            return runDirectory;
        }
    };
}

test("runs both pinned worktrees with matching inputs and cleans them",
    async () => {
        const directory = join(worktreeRoot, "success");
        mkdirSync(directory);
        const fixture = createRepository(directory,
            "export function render() { return 1; }\n");
        const runDirectory = join(directory, "worktrees");
        const logPath = join(directory, "codegauge-arguments.jsonl");
        const codeGaugeBin = createCodeGaugeBinary(directory, logPath);

        const result = await runPilot({
            cwd: fixture.repository,
            prUrl: "https://github.com/yacosta738/ascii-progress-bar/pull/49",
            config: createPilotConfig(),
            codeGaugeBin
        }, createPilotDependencies(fixture.baseSha, fixture.headSha,
            runDirectory));

        assert.equal(result.status, "NO_REGRESSION", JSON.stringify(result));
        assert.equal(result.pullRequest.baseSha, fixture.baseSha);
        assert.equal(result.pullRequest.headSha, fixture.headSha);
        assert.equal(result.base.profile, "typescript-oxc-istanbul-v2");
        assert.equal(result.base.provenance.inputs[0].path,
            "coverage/codegauge-coverage.json");
        assert.deepEqual(result.base.summary.inputs, [
            "coverage=coverage/codegauge-coverage.json",
            "source=src/a.ts"
        ]);
        assert.equal(typeof result.configurationHash, "string");
        const invocations = readFileSync(logPath, "utf8").trim().split("\n")
            .map((line) => JSON.parse(line));
        assert.equal(invocations.length, 2);
        assert.deepEqual(invocations[0], invocations[1]);
        assert.ok(!existsSync(runDirectory));
        assert.ok(!runGit(fixture.repository, ["worktree", "list", "--porcelain"])
            .includes(runDirectory));
    });

test(
    "binds an optional 4R comparison to its reviewed commits and binary version",
    async () => {
        const directory = join(worktreeRoot, "review-binding");
        mkdirSync(directory);
        const fixture = createRepository(directory,
            "export function render() { return 1; }\n");
        const logPath = join(directory, "analyze.jsonl");
        const runDirectory = join(directory, "worktrees");
        const options = {
            cwd: fixture.repository,
            prUrl: "https://github.com/yacosta738/ascii-progress-bar/pull/49",
            config: createPilotConfig(),
            codeGaugeBin: createCodeGaugeBinary(directory, logPath),
            expectedVersion: "0.3.0",
            expectedBaseSha: fixture.baseSha,
            expectedHeadSha: fixture.headSha
        };
        const dependencies = createPilotDependencies(fixture.baseSha,
            fixture.headSha, runDirectory);
        for (const [overrides, reason] of [
            [{expectedHeadSha: undefined}, "review_commit_pair_required"],
            [{expectedHeadSha: "f".repeat(40)}, "review_commit_mismatch"],
            [{expectedVersion: "0.4.0"}, "codegauge_version_mismatch"]
        ]) {
            const result = await runPilot({...options, ...overrides}, dependencies);
            assert.equal(result.status, "INSUFFICIENT_EVIDENCE",
                JSON.stringify(result));
            assert.ok(result.reasons.includes(reason), JSON.stringify(result));
            assert.ok(!existsSync(runDirectory));
            assert.ok(!existsSync(logPath));
        }
        const result = await runPilot(options, dependencies);
        assert.equal(result.status, "NO_REGRESSION", JSON.stringify(result));
        assert.equal(result.base.tool.version, "0.3.0");
        assert.equal(result.candidate.tool.version, "0.3.0");
        assert.ok(!existsSync(runDirectory));
    });

test("preserves structured CodeGauge errors in both pilot results",
    async () => {
        const directory = join(worktreeRoot, "structured-error");
        mkdirSync(directory);
        const fixture = createRepository(directory,
            "export function render() { return 1; }\n");
        const errorDocument = {
            schema: "codegauge-error/v1",
            tool: {name: "codegauge", version: "0.3.0"},
            code: "INVALID_INPUT",
            message: "invalid TypeScript Istanbul input",
            details: {path: "coverage.json", sha256: "f".repeat(64)}
        };
        const codeGaugeBin = createCodeGaugeErrorBinary(directory, errorDocument);
        const result = await runPilot({
            cwd: fixture.repository,
            prUrl: "https://github.com/yacosta738/ascii-progress-bar/pull/49",
            config: createPilotConfig(),
            codeGaugeBin
        }, createPilotDependencies(fixture.baseSha, fixture.headSha,
            join(directory, "worktrees")));

        assert.equal(result.status, "INSUFFICIENT_EVIDENCE");
        assert.deepEqual(result.base, errorDocument);
        assert.deepEqual(result.candidate, errorDocument);
        assert.ok(!result.reasons.includes("codegauge_profile_incompatible"));
    });

test("cleans both worktrees when coverage fails", async () => {
    const directory = join(worktreeRoot, "failure");
    mkdirSync(directory);
    const fixture = createRepository(directory,
        "export function render() { return 1; }\n// FAIL_COVERAGE\n");
    const runDirectory = join(directory, "worktrees");
    const logPath = join(directory, "codegauge-arguments.jsonl");
    const codeGaugeBin = createCodeGaugeBinary(directory, logPath);

    const result = await runPilot({
        cwd: fixture.repository,
        prUrl: "https://github.com/yacosta738/ascii-progress-bar/pull/49",
        config: createPilotConfig(),
        codeGaugeBin
    }, createPilotDependencies(fixture.baseSha, fixture.headSha, runDirectory));

    assert.equal(result.status, "INSUFFICIENT_EVIDENCE");
    assert.ok(result.reasons.includes("coverage_command_failed"),
        JSON.stringify(result));
    assert.ok(!existsSync(runDirectory));
    assert.ok(!runGit(fixture.repository, ["worktree", "list", "--porcelain"])
        .includes(runDirectory));
});

test("does not report no regression when worktree cleanup fails", async () => {
    const directory = join(worktreeRoot, "cleanup-failure");
    mkdirSync(directory);
    const fixture = createRepository(directory,
        "export function render() { return 1; }\n");
    const runDirectory = join(directory, "worktrees");
    const logPath = join(directory, "codegauge-arguments.jsonl");
    const codeGaugeBin = createCodeGaugeBinary(directory, logPath);
    const dependencies = createPilotDependencies(fixture.baseSha, fixture.headSha,
        runDirectory);
    dependencies.removeWorktree = () => {
        throw new Error("cleanup failed");
    };

    const result = await runPilot({
        cwd: fixture.repository,
        prUrl: "https://github.com/yacosta738/ascii-progress-bar/pull/49",
        config: createPilotConfig(),
        codeGaugeBin
    }, dependencies);

    assert.equal(result.status, "INSUFFICIENT_EVIDENCE");
    assert.ok(result.reasons.includes("worktree_cleanup_failed"));
    assert.ok(!existsSync(runDirectory));
});

test("rejects CodeGauge output that does not match the configured profile",
    async () => {
        const directory = join(worktreeRoot, "wrong-profile");
        mkdirSync(directory);
        const fixture = createRepository(directory,
            "export function render() { return 1; }\n");
        const runDirectory = join(directory, "worktrees");
        const logPath = join(directory, "codegauge-arguments.jsonl");
        const codeGaugeBin = createCodeGaugeBinary(directory, logPath,
            "jvm-jacoco-v1");

        const result = await runPilot({
            cwd: fixture.repository,
            prUrl: "https://github.com/yacosta738/ascii-progress-bar/pull/49",
            config: createPilotConfig(),
            codeGaugeBin
        }, createPilotDependencies(fixture.baseSha, fixture.headSha,
            runDirectory));

        assert.equal(result.status, "INSUFFICIENT_EVIDENCE");
        assert.ok(result.reasons.includes("codegauge_profile_incompatible"));
        assert.ok(!existsSync(runDirectory));
    });