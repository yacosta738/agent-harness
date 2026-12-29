import assert from "node:assert/strict";
import {test} from "node:test";
import {
    compareResults
} from "../adapters/opencode/scripts/codegauge-compare.mjs";

const digest = "a".repeat(64);

function symbol({
                    id,
                    crap,
                    name = "render",
                    kind = "method",
                    path = "src/a.ts"
                }) {
    return {
        symbol: {
            id,
            language: "typescript",
            kind,
            class_vm: path,
            name,
            descriptor: "1-10"
        },
        complexity: {
            value: 1,
            metric: "cyclomatic",
            semantics: "typescript-oxc-mccabe-v1",
            provider: "typescript-oxc-istanbul"
        },
        coverage: {
            ratio: 1,
            covered: 1,
            missed: 0,
            metric: "statement",
            semantics: "istanbul-statement",
            provider: "typescript-oxc-istanbul"
        },
        metrics: {crap}
    };
}

function resultDocument(symbols,
                        {status = "COMPLETE", inputDigest = digest} = {}) {
    const omitted = status === "PARTIAL" ? 1 : 0;
    return {
        schema: "codegauge-result/v2",
        tool: {name: "codegauge", version: "test"},
        profile: "typescript-oxc-istanbul-v2",
        analysis: {
            status,
            symbols: symbols.length,
            evidence: {
                expected: symbols.length + omitted,
                measured: symbols.length,
                omitted,
                excluded: 0,
                omissions: omitted ? [{
                    symbol_id: "typescript:src/a.ts#missing@1-10",
                    reason: "coverage-file-missing"
                }] : []
            }
        },
        summary: {},
        symbols,
        provenance: {
            provider: "typescript-oxc-istanbul",
            semantics: ["typescript-oxc-mccabe-v1", "istanbul-statement"],
            input: {path: "coverage.json", sha256: inputDigest},
            inputs: [
                {role: "coverage", path: "coverage.json", sha256: inputDigest},
                {role: "source", path: "src/a.ts", sha256: inputDigest}
            ],
            analysis_timestamp: "2026-01-01T00:00:00Z"
        }
    };
}

test("matches a callable after its byte offsets move", () => {
    const baseline = resultDocument([
        symbol({id: "typescript:src/a.ts#render@1-10", crap: 4})
    ]);
    const candidate = resultDocument([
        symbol({id: "typescript:src/a.ts#render@21-30", crap: 7})
    ], {inputDigest: "b".repeat(64)});

    assert.equal(compareResults(baseline, candidate).status, "REGRESSION");
});

test("reports no regression when all unique callables have equal CRAP", () => {
    const baseline = resultDocument([
        symbol({id: "typescript:src/a.ts#render@1-10", crap: 4})
    ]);
    const candidate = resultDocument([
        symbol({id: "typescript:src/a.ts#render@21-30", crap: 4})
    ], {inputDigest: "b".repeat(64)});

    assert.equal(compareResults(baseline, candidate).status, "NO_REGRESSION");
});

test("rejects comparison between previous and unknown-end ownership semantics",
    () => {
        const baseline = resultDocument([
            symbol({id: "typescript:src/a.ts#render@1-10", crap: 4})
        ]);
        const candidate = resultDocument([
            symbol({id: "typescript:src/a.ts#render@21-30", crap: 4})
        ]);
        baseline.provenance.semantics = [
            "typescript-oxc-mccabe-v1",
            "istanbul-statement"
        ];
        candidate.provenance.semantics = [
            "typescript-oxc-mccabe-v1",
            "istanbul-statement",
            "istanbul-unknown-end-start-ownership-v1"
        ];

        const compared = compareResults(baseline, candidate);

        assert.equal(compared.status, "INSUFFICIENT_EVIDENCE");
        assert.ok(compared.reasons.includes("semantics_incompatible"));
    });

test("compares results with matching unknown-end ownership semantics", () => {
    const baseline = resultDocument([
        symbol({id: "typescript:src/a.ts#render@1-10", crap: 4})
    ]);
    const candidate = resultDocument([
        symbol({id: "typescript:src/a.ts#render@21-30", crap: 4})
    ]);
    const semantics = [
        "typescript-oxc-mccabe-v1",
        "istanbul-statement",
        "istanbul-unknown-end-start-ownership-v1"
    ];
    baseline.provenance.semantics = semantics;
    candidate.provenance.semantics = semantics;

    const compared = compareResults(baseline, candidate);

    assert.equal(compared.status, "NO_REGRESSION");
    assert.deepEqual(compared.matches.map(({baseCrap, candidateCrap}) => [
        baseCrap,
        candidateCrap
    ]), [[4, 4]]);
});

test("does not report no regression when measurement semantics are absent",
    () => {
        const baseline = resultDocument([
            symbol({id: "old-offset", crap: 4})
        ]);
        const candidate = resultDocument([
            symbol({id: "new-offset", crap: 4})
        ]);
        delete baseline.symbols[0].complexity.semantics;
        delete candidate.symbols[0].complexity.semantics;

        const compared = compareResults(baseline, candidate);

        assert.equal(compared.status, "INSUFFICIENT_EVIDENCE");
        assert.ok(compared.reasons.includes("symbol_measurements_incompatible"));
    });

test(
    "preserves source provenance and explains incomplete and incompatible evidence",
    () => {
        const baseline = resultDocument([symbol({id: "a", crap: 4})]);
        const candidate = resultDocument([symbol({id: "b", crap: 4})], {
            inputDigest: "b".repeat(64)
        });
        candidate.profile = "other-profile";

        const compared = compareResults(baseline, candidate);

        assert.equal(compared.status, "INSUFFICIENT_EVIDENCE");
        assert.ok(compared.reasons.includes("profile_incompatible"));
        assert.equal(compared.base.provenance.inputs[0].sha256, digest);
        assert.equal(compared.candidate.provenance.inputs[0].sha256,
            "b".repeat(64));
    });

test("preserves full CodeGauge documents including callable symbols", () => {
    const baseline = resultDocument([symbol({id: "base-id", crap: 4})]);
    const candidate = resultDocument([symbol({id: "head-id", crap: 5})]);

    const compared = compareResults(baseline, candidate);

    assert.deepEqual(compared.base.symbols, baseline.symbols);
    assert.deepEqual(compared.candidate.symbols, candidate.symbols);
});

test("normalizes worktree-relative paths and ignores IDs when matching", () => {
    const baseline = resultDocument([
        symbol({id: "base-id", crap: 4, path: "packages\\demo\\src\\a.ts"})
    ]);
    const candidate = resultDocument([
        symbol({id: "head-id", crap: 4, path: "packages/demo/src/./a.ts"})
    ]);

    const compared = compareResults(baseline, candidate);

    assert.equal(compared.status, "NO_REGRESSION");
    assert.deepEqual(
        compared.matches.map(({path, kind, name}) => ({path, kind, name})), [
            {path: "packages/demo/src/a.ts", kind: "method", name: "render"}
        ]);
});

test("returns insufficient evidence for partial and ambiguous symbols", () => {
    const baseline = resultDocument([symbol({id: "base-id", crap: 4})]);
    const partial = resultDocument([symbol({id: "head-id", crap: 4})], {
        status: "PARTIAL"
    });
    const duplicate = resultDocument([
        symbol({id: "first", crap: 4}),
        symbol({id: "second", crap: 4, path: "./src/./a.ts"})
    ]);

    const partialComparison = compareResults(baseline, partial);
    const duplicateComparison = compareResults(baseline, duplicate);

    assert.equal(partialComparison.status, "INSUFFICIENT_EVIDENCE");
    assert.ok(
        partialComparison.reasons.includes("candidate_analysis_not_complete"));
    assert.equal(duplicateComparison.status, "INSUFFICIENT_EVIDENCE");
    assert.ok(
        duplicateComparison.reasons.includes("candidate_symbol_key_ambiguous"));
});

test("returns insufficient evidence for added, removed, or renamed callables",
    () => {
        const baseline = resultDocument([symbol({id: "base-id", crap: 4})]);
        const added = resultDocument([
            symbol({id: "head-id", crap: 4}),
            symbol({id: "added-id", crap: 2, name: "newMethod"})
        ]);
        const removed = resultDocument([]);
        const renamed = resultDocument([
            symbol({id: "renamed-id", crap: 4, name: "draw"})
        ]);

        for (const candidate of [added, removed, renamed]) {
            assert.equal(compareResults(baseline, candidate).status,
                "INSUFFICIENT_EVIDENCE");
        }
    });

test(
    "returns insufficient evidence for incompatible profile, tool, provider, semantics, or inputs",
    () => {
        const baseline = resultDocument([symbol({id: "base-id", crap: 4})]);
        const mutations = [
            (result) => {
                result.profile = "other-profile";
            },
            (result) => {
                result.tool.version = "other-version";
            },
            (result) => {
                result.provenance.provider = "other-provider";
            },
            (result) => {
                result.provenance.semantics = ["other-semantics"];
            },
            (result) => {
                result.provenance.inputs[0].path = "other-coverage.json";
            },
            (result) => {
                result.provenance.inputs[0].role = "source";
            }
        ];

        for (const mutate of mutations) {
            const candidate = resultDocument([symbol({id: "head-id", crap: 4})]);
            mutate(candidate);
            assert.equal(compareResults(baseline, candidate).status,
                "INSUFFICIENT_EVIDENCE");
        }
    });

test("rejects results whose schema claims CodeGauge but names another tool",
    () => {
        const baseline = resultDocument([symbol({id: "base-id", crap: 4})]);
        const candidate = resultDocument([symbol({id: "head-id", crap: 4})]);
        baseline.tool.name = "other-tool";
        candidate.tool.name = "other-tool";

        const compared = compareResults(baseline, candidate);

        assert.equal(compared.status, "INSUFFICIENT_EVIDENCE");
        assert.ok(compared.reasons.includes("tool_incompatible"));
    });

test("accepts only the pilot's configured profile", () => {
    const baseline = resultDocument([symbol({id: "base-id", crap: 4})]);
    const candidate = resultDocument([symbol({id: "head-id", crap: 4})]);
    baseline.profile = "other-profile";
    candidate.profile = "other-profile";

    const compared = compareResults(baseline, candidate);

    assert.equal(compared.status, "INSUFFICIENT_EVIDENCE");
    assert.ok(compared.reasons.includes("profile_incompatible"));
});

test("requires measured complexity and coverage values before no regression",
    () => {
        const baseline = resultDocument([symbol({id: "base-id", crap: 4})]);
        const candidate = resultDocument([symbol({id: "head-id", crap: 4})]);
        delete candidate.symbols[0].complexity.value;
        delete candidate.symbols[0].coverage.ratio;

        const compared = compareResults(baseline, candidate);

        assert.equal(compared.status, "INSUFFICIENT_EVIDENCE");
        assert.ok(compared.reasons.includes("symbol_measurements_incompatible"));
    });

test(
    "reports a proven increase while preserving uncertainty about unmatched symbols",
    () => {
        const baseline = resultDocument([
            symbol({id: "base-id", crap: 4}),
            symbol({id: "removed-id", crap: 2, name: "oldMethod"})
        ]);
        const candidate = resultDocument([
            symbol({id: "head-id", crap: 7}),
            symbol({id: "added-id", crap: 1, name: "newMethod"})
        ]);

        const compared = compareResults(baseline, candidate);

        assert.equal(compared.status, "REGRESSION");
        assert.equal(compared.regressions.length, 1);
        assert.ok(compared.reasons.includes("base_symbol_unmatched"));
        assert.ok(compared.reasons.includes("candidate_symbol_unmatched"));
    });

test("returns insufficient evidence when CRAP metrics are absent", () => {
    const baseline = resultDocument([symbol({id: "base-id", crap: 4})]);
    const candidate = resultDocument([symbol({id: "head-id", crap: 4})]);
    delete candidate.symbols[0].metrics.crap;

    const compared = compareResults(baseline, candidate);

    assert.equal(compared.status, "INSUFFICIENT_EVIDENCE");
    assert.ok(compared.reasons.includes("symbol_measurements_incompatible"));
});

test("does not report no regression for an empty callable universe", () => {
    const compared = compareResults(resultDocument([]), resultDocument([]));

    assert.equal(compared.status, "INSUFFICIENT_EVIDENCE");
});

test("rejects Windows drive-absolute symbol paths", () => {
    const baseline = resultDocument([symbol({id: "base-id", crap: 4})]);
    const candidate = resultDocument([symbol({id: "head-id", crap: 4})]);
    baseline.symbols[0].symbol.class_vm = "C:\\repo\\src\\a.ts";
    candidate.symbols[0].symbol.class_vm = "C:/repo/src/a.ts";

    const compared = compareResults(baseline, candidate);

    assert.equal(compared.status, "INSUFFICIENT_EVIDENCE");
    assert.ok(compared.reasons.includes("base_symbol_identity_invalid"));
    assert.ok(compared.reasons.includes("candidate_symbol_identity_invalid"));
});