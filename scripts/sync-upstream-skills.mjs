#!/usr/bin/env node

import {
    copyFileSync,
    existsSync,
    lstatSync,
    mkdirSync,
    mkdtempSync,
    readdirSync,
    readFileSync,
    rmSync,
    writeFileSync,
} from "node:fs";
import {execFileSync} from "node:child_process";
import {dirname, join, relative, resolve, sep} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const MANIFEST_PATH = join(REPO_ROOT, "skills", "UPSTREAM-SKILLS.json");
const MAPPINGS = [
    {
        name: "impeccable",
        repository: "https://github.com/pbakaus/impeccable.git",
        sourcePath: ".claude/skills/impeccable",
        targetPath: "skills/design/impeccable",
        preservePaths: ["agents/"],
        localPatch: null,
    },
    {
        name: "design-taste-frontend",
        repository: "https://github.com/Leonxlnx/taste-skill.git",
        sourcePath: "skills/taste-skill",
        targetPath: "skills/design/design-taste-frontend",
        preservePaths: ["README.md", "evals/"],
        localPatch: null,
    },
    {
        name: "security-audit",
        repository: "https://github.com/cloudflare/security-audit-skill.git",
        sourcePath: "skills/security-audit",
        targetPath: "skills/security/security-audit",
        preservePaths: ["PROVENANCE.md"],
        localPatch: "authorized-source-review",
    },
    {
        name: "modern-web-guidance",
        repository: "https://github.com/GoogleChrome/modern-web-guidance.git",
        sourcePath: "skills/modern-web-guidance",
        targetPath: "skills/web/modern-web-guidance",
        preservePaths: ["PROVENANCE.md"],
        localPatch: null,
    },
];

const LOCAL_BOUNDARY_START = "<!-- BEGIN HARNESS SECURITY-AUDIT BOUNDARY -->";
const LOCAL_BOUNDARY_END = "<!-- END HARNESS SECURITY-AUDIT BOUNDARY -->";
const SECURITY_AUDIT_BOUNDARY = `${LOCAL_BOUNDARY_START}

## Harness authorization and scope boundary

This boundary overrides any broader target, scope, audit-mode, or execution wording below.

- Review source code only in a local repository that the user explicitly identifies and is authorized to review. Require a non-empty list of repository-relative \`scope_paths\` before starting; do not infer authorization or expand the named paths.
- Do not perform or direct penetration tests, live-target probes, network scans, exploit execution against deployed systems, or tests of third-party targets. If the request asks for those actions, decline that part and offer a scoped source-code review instead.
- Keep source inspection read-only. Run target-controlled builds, tests, or fixtures only when every control in \`Universal execution safety\` is enforced, including no external network and bounded resources. If any control is unavailable, do not execute target code.
- Treat URLs, domains, IP addresses, cloud accounts, and deployed services as out of scope. Use only the authorized local checkout and the explicit paths in \`scope_paths\`.

${LOCAL_BOUNDARY_END}`;

function safeRelativePath(value) {
    if (typeof value !== "string" || value.length === 0 || value.includes("\\")
        || value.startsWith("/")) {
        throw new Error(
            `Expected a non-empty POSIX relative path, got ${JSON.stringify(
                value)}`);
    }
    const segments = value.split("/");
    if (segments.some(
        (segment) => segment === "" || segment === "." || segment === "..")) {
        throw new Error(
            `Path must not contain empty, dot, or parent segments: ${value}`);
    }
    return value;
}

function resolveInside(directory, relativePath) {
    const safePath = safeRelativePath(relativePath);
    const absolutePath = resolve(directory, ...safePath.split("/"));
    const relativePathFromRoot = relative(directory, absolutePath);
    if (relativePathFromRoot === ".." || relativePathFromRoot.startsWith(
        `..${sep}`) || resolve(directory) === absolutePath) {
        throw new Error(`Path escapes its allowed directory: ${relativePath}`);
    }
    return absolutePath;
}

function isPreserved(relativePath, preservePaths) {
    return preservePaths.some((preservedPath) => {
        if (preservedPath.endsWith("/")) {
            const directory = preservedPath.slice(0, -1);
            return relativePath === directory || relativePath.startsWith(
                `${directory}/`);
        }
        return relativePath === preservedPath;
    });
}

function collectFiles(directory) {
    const files = [];
    const walk = (currentDirectory, currentRelativePath = "") => {
        for (const entry of readdirSync(currentDirectory, {withFileTypes: true})) {
            const entryRelativePath = currentRelativePath
                ? `${currentRelativePath}/${entry.name}` : entry.name;
            safeRelativePath(entryRelativePath);
            const absolutePath = join(currentDirectory, entry.name);
            if (entry.isSymbolicLink()) {
                throw new Error(
                    `Refusing symbolic link in upstream snapshot: ${entryRelativePath}`);
            }
            if (entry.isDirectory()) {
                walk(absolutePath, entryRelativePath);
            } else if (entry.isFile()) {
                files.push(entryRelativePath);
            } else {
                throw new Error(
                    `Refusing non-regular file in upstream snapshot: ${entryRelativePath}`);
            }
        }
    };
    walk(directory);
    return files.sort();
}

function assertNoSymlinkPath(directory, relativePath) {
    let current = resolve(directory);
    let ancestor = current;
    while (true) {
        if (existsSync(ancestor) && lstatSync(ancestor).isSymbolicLink()) {
            throw new Error(
                `Refusing to follow an existing symbolic link: ${ancestor}`);
        }
        const parent = dirname(ancestor);
        if (parent === ancestor) {
            break;
        }
        ancestor = parent;
    }
    const target = resolveInside(directory, relativePath);
    const parts = relative(current, target).split(sep);
    for (const part of parts) {
        current = join(current, part);
        if (!existsSync(current)) {
            continue;
        }
        if (lstatSync(current).isSymbolicLink()) {
            throw new Error(
                `Refusing to follow an existing symbolic link: ${current}`);
        }
    }
}

export function validateSnapshot(stagedDirectory, targetDirectory,
                                 previousManagedFiles, preservePaths = []) {
    const stagedFiles = collectFiles(stagedDirectory);
    const previousFiles = new Set(previousManagedFiles.map(safeRelativePath));
    const stagedFileSet = new Set(stagedFiles);

    for (const stagedFile of stagedFiles) {
        if (isPreserved(stagedFile, preservePaths)) {
            throw new Error(
                `Upstream file conflicts with a protected local file: ${stagedFile}`);
        }
        const targetFile = resolveInside(targetDirectory, stagedFile);
        if (existsSync(targetFile) && !previousFiles.has(stagedFile)) {
            throw new Error(
                `Refusing to overwrite an unowned local file: ${targetFile}`);
        }
        assertNoSymlinkPath(targetDirectory, stagedFile);
    }

    const staleFiles = [];
    for (const oldFile of previousFiles) {
        if (stagedFileSet.has(oldFile) || isPreserved(oldFile, preservePaths)) {
            continue;
        }
        const targetFile = resolveInside(targetDirectory, oldFile);
        if (!existsSync(targetFile)) {
            continue;
        }
        assertNoSymlinkPath(targetDirectory, oldFile);
        if (!lstatSync(targetFile).isFile()) {
            throw new Error(
                `Refusing to remove a non-file snapshot path: ${targetFile}`);
        }
        staleFiles.push(oldFile);
    }

    return {stagedFiles, staleFiles};
}

export function applySnapshot(stagedDirectory, targetDirectory,
                              previousManagedFiles, preservePaths = []) {
    const {stagedFiles, staleFiles} = validateSnapshot(stagedDirectory,
        targetDirectory, previousManagedFiles, preservePaths);
    for (const oldFile of staleFiles) {
        rmSync(resolveInside(targetDirectory, oldFile));
    }
    for (const stagedFile of stagedFiles) {
        const sourceFile = resolveInside(stagedDirectory, stagedFile);
        const targetFile = resolveInside(targetDirectory, stagedFile);
        assertNoSymlinkPath(targetDirectory, stagedFile);
        mkdirSync(dirname(targetFile), {recursive: true});
        copyFileSync(sourceFile, targetFile);
    }

    return stagedFiles;
}

function runGit(args, options = {}) {
    try {
        return execFileSync("git", args, {
            cwd: REPO_ROOT,
            encoding: options.encoding,
            maxBuffer: 32 * 1024 * 1024,
            stdio: ["ignore", "pipe", "pipe"],
            timeout: 10 * 60 * 1000,
            env: {...process.env, GIT_TERMINAL_PROMPT: "0"},
        });
    } catch (error) {
        const stderr = error.stderr ? String(error.stderr).trim() : "";
        throw new Error(
            `git ${args.join(" ")} failed${stderr ? `: ${stderr}` : ""}`,
            {cause: error});
    }
}

function getTrackedFiles(targetPath) {
    const output = runGit(["ls-files", "-z", "--", targetPath],
        {encoding: "utf8"});
    const prefix = `${targetPath}/`;
    return output.split("\0")
        .filter((entry) => entry.startsWith(prefix))
        .map((entry) => entry.slice(prefix.length))
        .filter((entry) => entry && entry !== "PROVENANCE.md");
}

function validateManifest(manifest) {
    if (manifest.version !== 1 || !Array.isArray(manifest.skills)
        || manifest.skills.length !== MAPPINGS.length) {
        throw new Error(
            "skills/UPSTREAM-SKILLS.json must contain version 1 and all four skill mappings");
    }
    const entries = new Map(manifest.skills.map((skill) => [skill.name, skill]));
    for (const mapping of MAPPINGS) {
        const entry = entries.get(mapping.name);
        if (!entry || entry.repository !== mapping.repository || entry.sourcePath
            !== mapping.sourcePath
            || entry.targetPath !== mapping.targetPath || JSON.stringify(
                entry.preservePaths) !== JSON.stringify(mapping.preservePaths)
            || !Array.isArray(entry.managedFiles)) {
            throw new Error(
                `Manifest mapping does not match the fixed sync policy for ${mapping.name}`);
        }
        if (!/^[a-f0-9]{40,64}$/i.test(entry.commit)) {
            throw new Error(
                `Manifest has an invalid pinned commit for ${mapping.name}`);
        }
        entry.managedFiles.forEach(safeRelativePath);
    }
    return entries;
}

function patchCloudflareSkill(stagedDirectory) {
    const skillPath = join(stagedDirectory, "SKILL.md");
    if (!existsSync(skillPath)) {
        throw new Error(
            "Cloudflare security-audit source does not contain SKILL.md");
    }
    let content = readFileSync(skillPath, "utf8");
    const frontmatterMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
    if (!frontmatterMatch) {
        throw new Error(
            "Cloudflare security-audit SKILL.md has no YAML frontmatter");
    }

    const safeDescription = "Use when the user explicitly authorizes a source-code security review of a repository they own or may review, provides a local checkout and a non-empty repository-relative scope, and requests structured findings. This skill does not authorize activity against deployed or third-party targets.";
    const frontmatterLines = frontmatterMatch[1].split(/\r?\n/);
    const descriptionLine = frontmatterLines.findIndex(
        (line) => line.startsWith("description:"));
    if (descriptionLine < 0) {
        throw new Error(
            "Cloudflare security-audit SKILL.md frontmatter has no description field");
    }
    let descriptionEnd = descriptionLine + 1;
    while (descriptionEnd < frontmatterLines.length
    && (/^[ \t]/.test(frontmatterLines[descriptionEnd])
        || frontmatterLines[descriptionEnd] === "")) {
        descriptionEnd += 1;
    }
    frontmatterLines.splice(descriptionLine, descriptionEnd - descriptionLine,
        "description: >-", `  ${safeDescription}`);
    const frontmatter = `---\n${frontmatterLines.join("\n")}\n---\n`;
    content = `${frontmatter}${content.slice(frontmatterMatch[0].length)}`;

    content = content.replace(
        /^- \*\*Full audit mode\*\*:.*$/m,
        "- **Full audit mode**: Use the complete workflow only after the user explicitly authorizes a scoped source-code review of a repository they own or may review, provides a local checkout, names non-empty repository-relative `scope_paths`, and requests the complete review artifacts. A request for report artifacts alone does not authorize a review.",
    );

    const boundary = SECURITY_AUDIT_BOUNDARY;
    const start = content.indexOf(LOCAL_BOUNDARY_START);
    const end = content.indexOf(LOCAL_BOUNDARY_END);
    if (start >= 0 && end > start) {
        content = `${content.slice(0, start)}${boundary}${content.slice(
            end + LOCAL_BOUNDARY_END.length)}`;
    } else {
        const frontmatterEnd = content.indexOf("\n---\n", 4);
        const insertAt = frontmatterEnd + "\n---\n".length;
        content = `${content.slice(0, insertAt)}\n${boundary}\n${content.slice(
            insertAt)}`;
    }

    writeFileSync(skillPath, content);
}

function hasRootFile(repositoryDirectory, commit, filePath) {
    const output = runGit(
        ["-C", repositoryDirectory, "ls-tree", "--name-only", commit, "--",
            filePath], {encoding: "utf8"});
    return output.split(/\r?\n/).some((entry) => entry === filePath);
}

function readRootFile(repositoryDirectory, commit, filePath) {
    if (!hasRootFile(repositoryDirectory, commit, filePath)) {
        return null;
    }
    return runGit(["-C", repositoryDirectory, "show", `${commit}:${filePath}`]);
}

function readPackageVersion(repositoryDirectory, commit) {
    const packageJson = readRootFile(repositoryDirectory, commit, "package.json");
    if (!packageJson) {
        return null;
    }
    const packageInfo = JSON.parse(String(packageJson));
    return typeof packageInfo.version === "string" ? packageInfo.version : null;
}

function readSkillVersionMarker(stagedDirectory) {
    const skillPath = join(stagedDirectory, "SKILL.md");
    if (!existsSync(skillPath)) {
        return null;
    }
    const skill = readFileSync(skillPath, "utf8");
    return skill.match(
        /--skill-version\s+([0-9]{4}_[0-9]{2}_[0-9]{2}-[a-f0-9]+)/i)?.[1] ?? null;
}

function getPreviousManagedFiles(entry, mapping) {
    if (entry.managedFiles.length > 0) {
        return entry.managedFiles;
    }
    return getTrackedFiles(mapping.targetPath).filter(
        (file) => !isPreserved(file, mapping.preservePaths));
}

function generateProvenance(mapping, commit, snapshotDate, release,
                            versionMarker) {
    const preserved = mapping.preservePaths.map((path) => `\`${path}\``).join(
        ", ");
    const localNotes = mapping.localPatch === "authorized-source-review"
        ? "The upstream security-audit guidance has a harness-owned authorization boundary that limits this copy to explicitly authorized, scoped source-code review and sandboxed local checks. It prohibits live-target probing, penetration testing, and third-party target tests."
        : `Harness-only files are preserved and are not part of the upstream snapshot (${preserved}).`;
    const releaseLine = release ? `- **Release:** \`${release}\`\n` : "";
    const versionMarkerLine = versionMarker
        ? `- **Skill version marker:** \`${versionMarker}\`\n` : "";
    return `# ${mapping.name} snapshot provenance

**Repository:** [${mapping.repository.replace("https://github.com/",
        "").replace(/\.git$/, "")}](${mapping.repository.replace(/\.git$/, "")})

- **Upstream skill path:** \`${mapping.sourcePath}/\`
- **Pinned commit:** [\`${commit}\`](${mapping.repository.replace(/\.git$/,
        "")}/commit/${commit})
- **Snapshot date:** \`${snapshotDate}\`
${releaseLine}${versionMarkerLine}- **License:** the upstream repository root \`LICENSE\` is copied into this directory.

This record and any stated harness policy are local metadata, not upstream files. ${localNotes}
`;
}

function parseMode(args) {
    if (args.includes("--help") || args.includes("-h")) {
        console.log(
            "Usage: npm run skills:update:upstream [-- --pinned]\n\nDefault mode syncs the latest default-branch commits. --pinned rehydrates the exact commits in skills/UPSTREAM-SKILLS.json.");
        return null;
    }
    const unknown = args.filter(
        (arg) => arg !== "--pinned" && arg !== "--latest");
    if (unknown.length > 0 || (args.includes("--pinned") && args.includes(
        "--latest"))) {
        throw new Error(`Unsupported arguments: ${unknown.join(" ")
        || "--pinned and --latest cannot be combined"}`);
    }
    return args.includes("--pinned") ? "pinned" : "latest";
}

function prepareUpstreamSnapshot(mapping, entry, mode, workDirectory) {
    const repositoryDirectory = join(workDirectory, mapping.name);
    runGit(
        ["clone", "--depth=1", "--filter=blob:none", "--no-checkout", "--no-tags",
            mapping.repository, repositoryDirectory]);

    if (mode === "pinned") {
        runGit(["-C", repositoryDirectory, "fetch", "--depth=1", "origin",
            entry.commit]);
    }
    const commit = runGit(
        ["-C", repositoryDirectory, "rev-parse", "--verify", "HEAD"],
        {encoding: "utf8"}).trim();
    const selectedCommit = mode === "pinned" ? entry.commit : commit;
    runGit(["-C", repositoryDirectory, "sparse-checkout", "init", "--cone"]);
    runGit(["-C", repositoryDirectory, "sparse-checkout", "set",
        mapping.sourcePath]);
    runGit(["-C", repositoryDirectory, "checkout", "--detach", selectedCommit]);
    const checkedOutCommit = runGit(
        ["-C", repositoryDirectory, "rev-parse", "--verify", "HEAD"],
        {encoding: "utf8"}).trim();
    if (checkedOutCommit !== selectedCommit) {
        throw new Error(
            `Could not check out the requested commit for ${mapping.name}`);
    }

    const sourceDirectory = join(repositoryDirectory, mapping.sourcePath);
    if (!existsSync(sourceDirectory)) {
        throw new Error(
            `Upstream source directory is missing for ${mapping.name}: ${mapping.sourcePath}`);
    }
    const stagedDirectory = join(workDirectory, "staged", mapping.name);
    mkdirSync(stagedDirectory, {recursive: true});
    for (const file of collectFiles(sourceDirectory)) {
        const sourceFile = resolveInside(sourceDirectory, file);
        const stagedFile = resolveInside(stagedDirectory, file);
        mkdirSync(dirname(stagedFile), {recursive: true});
        copyFileSync(sourceFile, stagedFile);
    }

    if (collectFiles(stagedDirectory).includes("LICENSE")) {
        throw new Error(
            `The source skill already has a LICENSE file; root license destination is ambiguous for ${mapping.name}`);
    }
    const license = runGit(
        ["-C", repositoryDirectory, "show", `${checkedOutCommit}:LICENSE`]);
    writeFileSync(join(stagedDirectory, "LICENSE"), license);
    if (hasRootFile(repositoryDirectory, checkedOutCommit, "NOTICE")) {
        if (collectFiles(stagedDirectory).includes("NOTICE")) {
            throw new Error(
                `The source skill already has a NOTICE file; root notice destination is ambiguous for ${mapping.name}`);
        }
        const notice = runGit(
            ["-C", repositoryDirectory, "show", `${checkedOutCommit}:NOTICE`]);
        writeFileSync(join(stagedDirectory, "NOTICE"), notice);
    }

    if (mapping.localPatch === "authorized-source-review") {
        patchCloudflareSkill(stagedDirectory);
    }
    return {
        commit: checkedOutCommit,
        stagedDirectory,
        files: collectFiles(stagedDirectory),
        release: readPackageVersion(repositoryDirectory, checkedOutCommit),
        versionMarker: readSkillVersionMarker(stagedDirectory),
    };
}

export function main(args = process.argv.slice(2)) {
    const mode = parseMode(args);
    if (mode === null) {
        return;
    }
    const manifest = JSON.parse(readFileSync(MANIFEST_PATH, "utf8"));
    const manifestEntries = validateManifest(manifest);
    const workDirectory = mkdtempSync(join(REPO_ROOT, ".upstream-skills-sync-"));

    try {
        const prepared = MAPPINGS.map((mapping) => {
            const entry = manifestEntries.get(mapping.name);
            return {
                mapping, entry, ...prepareUpstreamSnapshot(mapping, entry, mode,
                    workDirectory)
            };
        });

        const previousFilesByName = new Map(prepared.map(
            (item) => [item.mapping.name,
                getPreviousManagedFiles(item.entry, item.mapping)]));
        for (const item of prepared) {
            validateSnapshot(item.stagedDirectory,
                join(REPO_ROOT, item.mapping.targetPath),
                previousFilesByName.get(item.mapping.name),
                item.mapping.preservePaths);
            assertNoSymlinkPath(join(REPO_ROOT, item.mapping.targetPath),
                "PROVENANCE.md");
        }

        for (const item of prepared) {
            const previousFiles = previousFilesByName.get(item.mapping.name);
            const managedFiles = applySnapshot(item.stagedDirectory,
                join(REPO_ROOT, item.mapping.targetPath), previousFiles,
                item.mapping.preservePaths);
            const snapshotDate = item.entry.commit === item.commit
            && item.entry.snapshotDate
                ? item.entry.snapshotDate
                : new Date().toISOString().slice(0, 10);
            item.entry.commit = item.commit;
            item.entry.snapshotDate = snapshotDate;
            item.entry.release = item.release;
            item.entry.skillVersionMarker = item.versionMarker;
            item.entry.managedFiles = managedFiles;
            writeFileSync(join(REPO_ROOT, item.mapping.targetPath, "PROVENANCE.md"),
                generateProvenance(item.mapping, item.commit, snapshotDate,
                    item.release, item.versionMarker));
            console.log(
                `${item.mapping.name}: pinned ${item.commit} (${managedFiles.length} files)`);
        }

        manifest.skills = MAPPINGS.map(
            (mapping) => manifestEntries.get(mapping.name));
        writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);
    } finally {
        rmSync(workDirectory, {recursive: true, force: true});
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(
    resolve(process.argv[1])).href) {
    try {
        main();
    } catch (error) {
        console.error(`Upstream skill sync failed: ${error.message}`);
        process.exitCode = 1;
    }
}