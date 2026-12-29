import {createHash} from "node:crypto";
import {spawnSync} from "node:child_process";
import {
    mkdirSync,
    mkdtempSync,
    readFileSync,
    realpathSync,
    rmSync,
    writeFileSync
} from "node:fs";
import {tmpdir} from "node:os";
import {dirname, isAbsolute, join, relative, resolve, sep} from "node:path";
import {fileURLToPath} from "node:url";
import {compareResults} from "./codegauge-compare.mjs";
import {resolvePullRequestCandidate} from "./review-lib.mjs";

const CODEGAUGE_PROFILE = "typescript-oxc-istanbul-v2";
const COMMAND_TIMEOUT_MS = 15 * 60 * 1000;
const COMMAND_MAX_BUFFER = 32 * 1024 * 1024;
const PILOT_RESULT_SCHEMA = "codegauge-pr-result/v1";

function isRecord(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeWorktreePath(worktreeRoot, inputPath) {
    if (typeof inputPath !== "string" || inputPath.length === 0) {
        throw new Error("coverage_path_invalid");
    }

    const portablePath = inputPath.replace(/\\/g, "/");
    if (/^[A-Za-z]:\//.test(portablePath) && !isAbsolute(portablePath)) {
        throw new Error("coverage_path_outside_worktree");
    }
    let canonicalRoot;
    try {
        canonicalRoot = realpathSync(resolve(worktreeRoot));
    } catch {
        throw new Error("coverage_path_invalid");
    }
    let absolutePath = isAbsolute(portablePath)
        ? resolve(portablePath) : resolve(canonicalRoot, portablePath);
    let canonicalizedPath = false;
    try {
        absolutePath = realpathSync(absolutePath);
        canonicalizedPath = true;
    } catch {
        // Keep the unresolved path for declared sources that are not present in a revision.
    }

    let relativePath = relative(canonicalRoot, absolutePath);
    if (relativePath === ".." || relativePath.startsWith(`..${sep}`)
        || isAbsolute(relativePath)) {
        if (canonicalizedPath) {
            throw new Error("coverage_path_outside_worktree");
        }
        const lexicalRoot = resolve(worktreeRoot);
        const lexicalPath = isAbsolute(portablePath)
            ? resolve(portablePath) : resolve(lexicalRoot, portablePath);
        const lexicalRelativePath = relative(lexicalRoot, lexicalPath);
        if (lexicalRelativePath === ".."
            || lexicalRelativePath.startsWith(`..${sep}`)
            || isAbsolute(lexicalRelativePath)) {
            throw new Error("coverage_path_outside_worktree");
        }
        relativePath = lexicalRelativePath;
    }
    if (!relativePath) {
        throw new Error("coverage_path_invalid");
    }
    if (relativePath === ".." || relativePath.startsWith(`..${sep}`)
        || isAbsolute(relativePath)) {
        throw new Error("coverage_path_outside_worktree");
    }
    return relativePath.split(sep).join("/");
}

export function normalizeIstanbulReport(report, worktreeRoot) {
    if (!isRecord(report) || typeof worktreeRoot !== "string"
        || worktreeRoot.length === 0) {
        throw new Error("coverage_report_invalid");
    }

    const normalizedReport = Object.create(null);
    for (const [reportKey, fileCoverage] of Object.entries(report)) {
        if (!isRecord(fileCoverage)) {
            throw new Error("coverage_report_invalid");
        }
        const keyPath = normalizeWorktreePath(worktreeRoot, reportKey);
        const embeddedPath = normalizeWorktreePath(worktreeRoot, fileCoverage.path);
        if (keyPath !== embeddedPath) {
            throw new Error("coverage_path_mismatch");
        }
        if (Object.hasOwn(normalizedReport, keyPath)) {
            throw new Error("coverage_path_collision");
        }
        normalizedReport[keyPath] = {...fileCoverage, path: embeddedPath};
    }
    return normalizedReport;
}

function isCodeGaugeResult(value) {
    return isRecord(value)
        && value.schema === "codegauge-result/v2"
        && isRecord(value.tool)
        && value.tool.name === "codegauge"
        && typeof value.tool.version === "string"
        && typeof value.profile === "string"
        && isRecord(value.analysis)
        && ["COMPLETE", "PARTIAL"].includes(value.analysis.status)
        && Array.isArray(value.symbols)
        && isRecord(value.provenance);
}

function insufficientCodeGaugeResult(reason, result) {
    return {
        status: "INSUFFICIENT_EVIDENCE",
        ...(result ? {result} : {}),
        reasons: [reason]
    };
}

function parseCodeGaugeOutput(stdout) {
    const output = stdout.trim();
    try {
        return JSON.parse(output);
    } catch {
        for (let index = output.indexOf("{"); index !== -1;
             index = output.indexOf("{", index + 1)) {
            const prefix = output.slice(0, index).trim();
            try {
                const document = JSON.parse(output.slice(index));
                if (isRecord(document) && document.schema === "codegauge-error/v1"
                    && typeof document.message === "string"
                    && prefix === document.message) {
                    return document;
                }
            } catch {
                // Continue until the structured error document begins.
            }
        }
    }
    return undefined;
}

export function readCodeGaugeResult(stdout, exitCode) {
    const document = parseCodeGaugeOutput(stdout);
    if (!isRecord(document)) {
        return insufficientCodeGaugeResult("codegauge_output_invalid");
    }

    if (isRecord(document) && document.schema === "codegauge-error/v1") {
        return insufficientCodeGaugeResult("codegauge_failed", document);
    }
    if (!isCodeGaugeResult(document)) {
        return insufficientCodeGaugeResult("codegauge_result_invalid");
    }
    if (document.analysis.status === "PARTIAL" && exitCode === 6) {
        return insufficientCodeGaugeResult("codegauge_incomplete", document);
    }
    if (exitCode !== 0) {
        return insufficientCodeGaugeResult("codegauge_failed", document);
    }
    if (document.analysis.status !== "COMPLETE") {
        return insufficientCodeGaugeResult("codegauge_incomplete", document);
    }
    return {status: "COMPLETE", result: document, reasons: []};
}

function pilotFailure(reason) {
    return new Error(reason);
}

function commandConfiguration(command) {
    if (!isRecord(command) || typeof command.command !== "string"
        || command.command.length === 0 || !Array.isArray(command.args)
        || command.args.some((argument) => typeof argument !== "string")) {
        throw pilotFailure("configuration_invalid");
    }
    return {command: command.command, args: command.args};
}

function validateConfiguration(configuration) {
    if (!isRecord(configuration)
        || configuration.profile !== CODEGAUGE_PROFILE
        || !Array.isArray(configuration.setup)
        || !isRecord(configuration.coverage)
        || !Array.isArray(configuration.coverage.sources)
        || configuration.coverage.sources.length === 0
        || configuration.coverage.sources.some((source) =>
            typeof source !== "string" || source.length === 0)
        || typeof configuration.coverage.report !== "string"
        || typeof configuration.coverage.normalizedReport !== "string") {
        throw pilotFailure("configuration_invalid");
    }

    return {
        profile: configuration.profile,
        setup: configuration.setup.map(commandConfiguration),
        coverage: {
            ...commandConfiguration(configuration.coverage),
            report: configuration.coverage.report,
            normalizedReport: configuration.coverage.normalizedReport,
            sources: configuration.coverage.sources
        }
    };
}

function childEnvironment() {
    const environment = {...process.env};
    delete environment.GH_TOKEN;
    delete environment.GITHUB_TOKEN;
    return environment;
}

function spawnCommand(command, args, cwd) {
    return spawnSync(command, args, {
        cwd,
        encoding: "utf8",
        env: childEnvironment(),
        shell: false,
        timeout: COMMAND_TIMEOUT_MS,
        maxBuffer: COMMAND_MAX_BUFFER
    });
}

function runRequiredCommand(command, args, cwd, reason) {
    const result = spawnCommand(command, args, cwd);
    if (result.error || result.status !== 0) {
        throw pilotFailure(reason);
    }
    return result.stdout ?? "";
}

function runGit(repository, args, reason) {
    const result = spawnCommand("git", args, repository);
    if (result.error || result.status !== 0) {
        throw pilotFailure(reason);
    }
}

function sha256(value) {
    return createHash("sha256").update(value).digest("hex");
}

function assertUniquePaths(paths) {
    if (new Set(paths).size !== paths.length) {
        throw pilotFailure("coverage_source_collision");
    }
}

function analyzeWorktree(worktree, configuration, codeGaugeBin) {
    for (const command of configuration.setup) {
        runRequiredCommand(command.command, command.args, worktree,
            "setup_command_failed");
    }
    runRequiredCommand(configuration.coverage.command,
        configuration.coverage.args, worktree, "coverage_command_failed");

    const reportPath = normalizeWorktreePath(worktree,
        configuration.coverage.report);
    const normalizedReport = normalizeWorktreePath(worktree,
        configuration.coverage.normalizedReport);
    if (reportPath === normalizedReport) {
        throw pilotFailure("coverage_report_paths_conflict");
    }
    const sources = configuration.coverage.sources.map((source) =>
        normalizeWorktreePath(worktree, source));
    assertUniquePaths(sources);

    let report;
    try {
        report = JSON.parse(readFileSync(resolve(worktree, reportPath), "utf8"));
    } catch {
        throw pilotFailure("coverage_report_invalid");
    }
    const normalizedCoverage = normalizeIstanbulReport(report, worktree);
    const normalizedReportPath = resolve(worktree, normalizedReport);
    mkdirSync(dirname(normalizedReportPath), {recursive: true});
    writeFileSync(normalizedReportPath,
        JSON.stringify(normalizedCoverage), "utf8");

    const args = ["analyze", "--profile", configuration.profile];
    args.push("--input", `coverage=${normalizedReport}`);
    for (const source of sources) {
        args.push("--input", `source=${source}`);
    }
    args.push("--format", "json");

    const commandResult = spawnCommand(codeGaugeBin, args, worktree);
    if (commandResult.error) {
        throw pilotFailure("codegauge_command_failed");
    }
    const codeGaugeResult = readCodeGaugeResult(commandResult.stdout ?? "",
        commandResult.status);
    if (codeGaugeResult.result?.schema === "codegauge-result/v2"
        && codeGaugeResult.result.profile !== configuration.profile) {
        return {
            ...codeGaugeResult,
            status: "INSUFFICIENT_EVIDENCE",
            reasons: [...codeGaugeResult.reasons, "codegauge_profile_incompatible"]
        };
    }
    return codeGaugeResult;
}

function comparableResult(result) {
    return result?.result
        && (result.status === "COMPLETE"
            || (result.status === "INSUFFICIENT_EVIDENCE"
                && result.reasons.length > 0
                && result.reasons.every(
                    (reason) => reason === "codegauge_incomplete")));
}

function resultSnapshot(result) {
    if (!result?.result) {
        return undefined;
    }
    return result.result;
}

function errorReason(error) {
    if (error instanceof Error && /^[a-z0-9_]+$/.test(error.message)) {
        return error.message;
    }
    return "pilot_failed";
}

function makePilotResult({
                             status,
                             prUrl,
                             baseSha,
                             headSha,
                             configuration,
                             configurationHash,
                             baseResult,
                             candidateResult,
                             comparison,
                             reasons
                         }) {
    const finalReasons = [
        ...reasons,
        ...(baseResult?.reasons ?? []),
        ...(candidateResult?.reasons ?? []),
        ...(comparison?.reasons ?? [])
    ];
    return {
        schema: PILOT_RESULT_SCHEMA,
        status,
        pullRequest: {
            url: prUrl,
            ...(baseSha ? {baseSha} : {}),
            ...(headSha ? {headSha} : {})
        },
        profile: configuration?.profile,
        ...(configurationHash ? {configurationHash} : {}),
        base: comparison?.base ?? resultSnapshot(baseResult),
        candidate: comparison?.candidate ?? resultSnapshot(candidateResult),
        matches: comparison?.matches ?? [],
        regressions: comparison?.regressions ?? [],
        reasons: [...new Set(finalReasons)]
    };
}

export async function runPilot(options, dependencies = {}) {
    const reasons = [];
    const configuration = options?.config;
    const configurationHash = isRecord(configuration)
        ? sha256(JSON.stringify(configuration)) : undefined;
    let validatedConfiguration;
    let baseSha;
    let headSha;
    let temporaryDirectory;
    let baseResult;
    let candidateResult;
    let comparison;
    let status = "INSUFFICIENT_EVIDENCE";
    const worktrees = [];
    const repository = typeof options?.cwd === "string"
        ? resolve(options.cwd) : process.cwd();
    const prUrl = options?.prUrl;

    try {
        validatedConfiguration = validateConfiguration(configuration);
        if (typeof prUrl !== "string" || prUrl.length === 0) {
            throw pilotFailure("pull_request_url_required");
        }
        if (typeof options.codeGaugeBin !== "string"
            || options.codeGaugeBin.length === 0) {
            throw pilotFailure("codegauge_binary_missing");
        }

        const {expectedBaseSha, expectedHeadSha, expectedVersion} = options;
        if ((expectedBaseSha === undefined) !== (expectedHeadSha === undefined)) {
            throw pilotFailure("review_commit_pair_required");
        }

        const resolveCandidate = dependencies.resolveCandidate
            ?? resolvePullRequestCandidate;
        const resolved = await resolveCandidate(repository, prUrl);
        const candidate = resolved?.candidate ?? resolved;
        if (!isRecord(candidate)
            || !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(candidate.baseSha)
            || !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(candidate.headSha)) {
            throw pilotFailure("pull_request_commit_oid_invalid");
        }
        baseSha = candidate.baseSha;
        headSha = candidate.headSha;

        if (expectedBaseSha !== undefined
            && (expectedBaseSha !== baseSha || expectedHeadSha !== headSha)) {
            throw pilotFailure("review_commit_mismatch");
        }

        if (expectedVersion !== undefined) {
            const version = runRequiredCommand(options.codeGaugeBin, ["version"],
                repository, "codegauge_version_unavailable");
            if (version.trim() !== `codegauge ${expectedVersion}`) {
                throw pilotFailure("codegauge_version_mismatch");
            }
        }

        const createTempDirectory = dependencies.createTempDirectory
            ?? (() => mkdtempSync(join(tmpdir(), "codegauge-pr-")));
        temporaryDirectory = createTempDirectory();
        for (const [name, sha] of [["base", baseSha], ["candidate", headSha]]) {
            const worktree = join(temporaryDirectory, name);
            runGit(repository, ["worktree", "add", "--detach", worktree, sha],
                "worktree_add_failed");
            worktrees.push(worktree);
        }

        baseResult = analyzeWorktree(worktrees[0], validatedConfiguration,
            options.codeGaugeBin);
        candidateResult = analyzeWorktree(worktrees[1], validatedConfiguration,
            options.codeGaugeBin);

        if (expectedVersion !== undefined && [baseResult, candidateResult]
            .some(
                ({result}) => result && result.tool?.version !== expectedVersion)) {
            throw pilotFailure("codegauge_version_mismatch");
        }

        if (comparableResult(baseResult) && comparableResult(candidateResult)) {
            comparison = compareResults(baseResult.result, candidateResult.result);
            status = comparison.status;
        } else {
            if (!baseResult?.result) {
                reasons.push("base_analysis_unavailable");
            }
            if (!candidateResult?.result) {
                reasons.push("candidate_analysis_unavailable");
            }
            if (baseResult?.result || candidateResult?.result) {
                reasons.push("codegauge_analysis_incomplete");
            }
        }
    } catch (error) {
        reasons.push(errorReason(error));
    } finally {
        for (const worktree of [...worktrees].reverse()) {
            try {
                if (dependencies.removeWorktree) {
                    await dependencies.removeWorktree(repository, worktree);
                } else {
                    runGit(repository, ["worktree", "remove", "--force", worktree],
                        "worktree_cleanup_failed");
                }
            } catch {
                reasons.push("worktree_cleanup_failed");
            }
        }
        if (temporaryDirectory) {
            try {
                rmSync(temporaryDirectory, {recursive: true, force: true});
            } catch {
                reasons.push("worktree_cleanup_failed");
            }
        }
    }

    if (status === "NO_REGRESSION"
        && reasons.includes("worktree_cleanup_failed")) {
        status = "INSUFFICIENT_EVIDENCE";
    }

    return makePilotResult({
        status,
        prUrl,
        baseSha,
        headSha,
        configuration: validatedConfiguration ?? configuration,
        configurationHash,
        baseResult,
        candidateResult,
        comparison,
        reasons
    });
}

function parseCommandLine(args) {
    if (args[0] !== "compare") {
        throw pilotFailure("usage: compare --cwd PATH --pr-url URL --config PATH");
    }

    const options = {};
    const knownOptions = new Map([
        ["--cwd", "cwd"],
        ["--pr-url", "prUrl"],
        ["--config", "configPath"],
        ["--base-sha", "expectedBaseSha"],
        ["--head-sha", "expectedHeadSha"],
        ["--expected-version", "expectedVersion"]
    ]);
    for (let index = 1; index < args.length; index += 2) {
        const key = knownOptions.get(args[index]);
        const value = args[index + 1];
        if (!key || !value || value.startsWith("--") || options[key]) {
            throw pilotFailure("command_arguments_invalid");
        }
        options[key] = value;
    }
    if (!options.cwd || !options.prUrl || !options.configPath) {
        throw pilotFailure("command_arguments_invalid");
    }
    return options;
}

export async function main(args = process.argv.slice(2),
                           environment = process.env) {
    let result;
    try {
        const options = parseCommandLine(args);
        let configuration;
        try {
            configuration = JSON.parse(
                readFileSync(resolve(options.configPath), "utf8"));
        } catch {
            throw pilotFailure("configuration_invalid");
        }
        result = await runPilot({
            cwd: options.cwd,
            prUrl: options.prUrl,
            config: configuration,
            expectedBaseSha: options.expectedBaseSha,
            expectedHeadSha: options.expectedHeadSha,
            expectedVersion: options.expectedVersion,
            codeGaugeBin: environment.CODEGAUGE_BIN
        });
    } catch (error) {
        result = {
            schema: PILOT_RESULT_SCHEMA,
            status: "INSUFFICIENT_EVIDENCE",
            reasons: [errorReason(error)]
        };
    }
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    return result;
}

function isMainModule() {
    if (!process.argv[1]) {
        return false;
    }
    try {
        return realpathSync(resolve(process.argv[1]))
            === realpathSync(fileURLToPath(import.meta.url));
    } catch {
        return false;
    }
}

if (isMainModule()) {
    await main();
}