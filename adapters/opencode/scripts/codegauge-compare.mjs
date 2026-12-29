import {posix} from "node:path";

const RESULT_SCHEMA = "codegauge-result/v2";
const PILOT_PROFILE = "typescript-oxc-istanbul-v2";

function isRecord(value) {
    return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeRelativePath(value) {
    if (typeof value !== "string" || value.length === 0) {
        return undefined;
    }

    const normalized = posix.normalize(value.replace(/\\/g, "/"));
    if (normalized === "." || posix.isAbsolute(normalized)
        || /^[A-Za-z]:\//.test(normalized) || normalized === ".."
        || normalized.startsWith("../")) {
        return undefined;
    }
    return normalized;
}

function callableKey(symbol) {
    const sourcePath = normalizeRelativePath(symbol.class_vm);
    if (!sourcePath || typeof symbol.kind !== "string" || !symbol.kind
        || typeof symbol.name !== "string" || !symbol.name) {
        return undefined;
    }
    return `${sourcePath}\0${symbol.kind}\0${symbol.name}`;
}

function resultSnapshot(result) {
    if (!isRecord(result)) {
        return undefined;
    }
    return {
        schema: result.schema,
        tool: result.tool,
        profile: result.profile,
        analysis: result.analysis,
        summary: result.summary,
        symbols: result.symbols,
        provenance: result.provenance
    };
}

function makeResult(status, base, candidate, matches, regressions, reasons) {
    return {
        status,
        profile: isRecord(base) ? base.profile : undefined,
        base: resultSnapshot(base),
        candidate: resultSnapshot(candidate),
        matches,
        regressions,
        reasons: [...new Set(reasons)]
    };
}

function normalizeSemantics(value) {
    if (!Array.isArray(value) || value.length === 0
        || value.some((entry) => typeof entry !== "string" || !entry)) {
        return undefined;
    }
    return [...new Set(value)].sort();
}

function normalizedInputs(value) {
    if (!Array.isArray(value) || value.length === 0) {
        return undefined;
    }

    const inputs = [];
    for (const input of value) {
        if (!isRecord(input) || typeof input.role !== "string" || !input.role) {
            return undefined;
        }
        const path = normalizeRelativePath(input.path);
        if (!path) {
            return undefined;
        }
        inputs.push({role: input.role, path});
    }
    inputs.sort((left, right) => `${left.role}\0${left.path}`.localeCompare(
        `${right.role}\0${right.path}`));
    if (inputs.some((input, index) => index > 0
        && input.role === inputs[index - 1].role
        && input.path === inputs[index - 1].path)) {
        return undefined;
    }
    return inputs;
}

function hasCompatibleDocument(base, candidate, reasons) {
    if (!isRecord(base) || !isRecord(candidate)) {
        reasons.push("result_document_invalid");
        return false;
    }
    if (base.schema !== RESULT_SCHEMA || candidate.schema !== RESULT_SCHEMA) {
        reasons.push("result_schema_incompatible");
    }
    if (!isRecord(base.tool) || !isRecord(candidate.tool)
        || typeof base.tool.name !== "string" || !base.tool.name
        || typeof base.tool.version !== "string" || !base.tool.version
        || base.tool.name !== "codegauge"
        || base.tool.name !== candidate.tool.name
        || base.tool.version !== candidate.tool.version) {
        reasons.push("tool_incompatible");
    }
    if (base.profile !== PILOT_PROFILE || candidate.profile !== PILOT_PROFILE
        || base.profile !== candidate.profile) {
        reasons.push("profile_incompatible");
    }

    const baseProvenance = base.provenance;
    const candidateProvenance = candidate.provenance;
    if (!isRecord(baseProvenance) || !isRecord(candidateProvenance)
        || typeof baseProvenance.provider !== "string"
        || !baseProvenance.provider
        || baseProvenance.provider !== candidateProvenance.provider) {
        reasons.push("provider_incompatible");
    }
    const baseSemantics = normalizeSemantics(baseProvenance?.semantics);
    const candidateSemantics = normalizeSemantics(candidateProvenance?.semantics);
    if (!baseSemantics || !candidateSemantics
        || JSON.stringify(baseSemantics) !== JSON.stringify(candidateSemantics)) {
        reasons.push("semantics_incompatible");
    }
    const baseInputs = normalizedInputs(baseProvenance?.inputs);
    const candidateInputs = normalizedInputs(candidateProvenance?.inputs);
    if (!baseInputs || !candidateInputs
        || JSON.stringify(baseInputs) !== JSON.stringify(candidateInputs)) {
        reasons.push("provenance_inputs_incompatible");
    }

    return reasons.length === 0;
}

function validateAnalysis(result, side, reasons) {
    if (!isRecord(result.analysis) || !Array.isArray(result.symbols)) {
        reasons.push(`${side}_analysis_invalid`);
        return false;
    }

    let complete = result.analysis.status === "COMPLETE";
    if (!complete) {
        reasons.push(`${side}_analysis_not_complete`);
    }

    const evidence = result.analysis.evidence;
    if (!isRecord(evidence)
        || !Number.isInteger(evidence.expected) || evidence.expected < 0
        || !Number.isInteger(evidence.measured) || evidence.measured < 0
        || !Number.isInteger(evidence.omitted) || evidence.omitted < 0
        || !Number.isInteger(evidence.excluded) || evidence.excluded < 0
        || !Array.isArray(evidence.omissions)
        || evidence.omissions.length !== evidence.omitted
        || evidence.expected !== evidence.measured
        || evidence.measured !== result.symbols.length
        || evidence.omitted !== 0 || evidence.excluded !== 0) {
        reasons.push(`${side}_evidence_incomplete`);
        complete = false;
    }
    if (evidence?.expected === 0) {
        reasons.push(`${side}_callable_universe_empty`);
        complete = false;
    }
    if (!Number.isInteger(result.analysis.symbols)
        || result.analysis.symbols !== result.symbols.length) {
        reasons.push(`${side}_symbol_count_mismatch`);
        complete = false;
    }
    return complete;
}

function symbolMap(result, side, reasons) {
    if (!Array.isArray(result.symbols)) {
        return new Map();
    }

    const entries = new Map();
    const ambiguous = new Set();
    for (const entry of result.symbols) {
        if (!isRecord(entry) || !isRecord(entry.symbol)) {
            reasons.push(`${side}_symbol_invalid`);
            continue;
        }
        const key = callableKey(entry.symbol);
        if (!key) {
            reasons.push(`${side}_symbol_identity_invalid`);
            continue;
        }
        if (entries.has(key) || ambiguous.has(key)) {
            entries.delete(key);
            if (!ambiguous.has(key)) {
                reasons.push(`${side}_symbol_key_ambiguous`);
            }
            ambiguous.add(key);
            continue;
        }
        entries.set(key, entry);
    }
    return entries;
}

function compatibleMetricDefinition(base, candidate) {
    return isRecord(base) && isRecord(candidate)
        && typeof base.metric === "string" && base.metric
        && typeof base.semantics === "string" && base.semantics
        && typeof base.provider === "string" && base.provider
        && base.metric === candidate.metric
        && base.semantics === candidate.semantics
        && base.provider === candidate.provider;
}

function hasMeasuredCoverage(coverage) {
    return Number.isFinite(coverage.ratio) && coverage.ratio >= 0
        && coverage.ratio <= 1
        && Number.isInteger(coverage.covered) && coverage.covered >= 0
        && Number.isInteger(coverage.missed) && coverage.missed >= 0;
}

function compatibleMeasurements(base, candidate) {
    const baseSymbol = base.symbol;
    const candidateSymbol = candidate.symbol;
    const baseComplexity = base.complexity;
    const candidateComplexity = candidate.complexity;
    const baseCoverage = base.coverage;
    const candidateCoverage = candidate.coverage;
    const baseCrap = base.metrics?.crap;
    const candidateCrap = candidate.metrics?.crap;

    return typeof baseSymbol.language === "string"
        && baseSymbol.language === candidateSymbol.language
        && compatibleMetricDefinition(baseComplexity, candidateComplexity)
        && Number.isFinite(baseComplexity.value) && baseComplexity.value >= 0
        && Number.isFinite(candidateComplexity.value)
        && candidateComplexity.value >= 0
        && compatibleMetricDefinition(baseCoverage, candidateCoverage)
        && hasMeasuredCoverage(baseCoverage)
        && hasMeasuredCoverage(candidateCoverage)
        && Number.isFinite(baseCrap) && baseCrap >= 0
        && Number.isFinite(candidateCrap) && candidateCrap >= 0;
}

function displayKey(key) {
    const [path, kind, name] = key.split("\0");
    return {path, kind, name};
}

export function compareResults(base, candidate) {
    const reasons = [];
    if (!hasCompatibleDocument(base, candidate, reasons)) {
        return makeResult("INSUFFICIENT_EVIDENCE", base, candidate, [], [],
            reasons);
    }

    const baseComplete = validateAnalysis(base, "base", reasons);
    const candidateComplete = validateAnalysis(candidate, "candidate", reasons);
    const baseSymbols = symbolMap(base, "base", reasons);
    const candidateSymbols = symbolMap(candidate, "candidate", reasons);
    const matches = [];
    const regressions = [];

    for (const [key, baseSymbol] of baseSymbols) {
        const candidateSymbol = candidateSymbols.get(key);
        if (!candidateSymbol) {
            reasons.push("base_symbol_unmatched");
            continue;
        }
        if (!compatibleMeasurements(baseSymbol, candidateSymbol)) {
            reasons.push("symbol_measurements_incompatible");
            continue;
        }

        const identity = displayKey(key);
        const match = {
            ...identity,
            baseCrap: baseSymbol.metrics.crap,
            candidateCrap: candidateSymbol.metrics.crap
        };
        matches.push(match);
        if (match.candidateCrap > match.baseCrap) {
            regressions.push(match);
        }
    }

    for (const key of candidateSymbols.keys()) {
        if (!baseSymbols.has(key)) {
            reasons.push("candidate_symbol_unmatched");
        }
    }

    if (regressions.length > 0) {
        return makeResult("REGRESSION", base, candidate, matches, regressions,
            reasons);
    }

    if (baseComplete && candidateComplete && reasons.length === 0
        && baseSymbols.size === candidateSymbols.size
        && matches.length === baseSymbols.size) {
        return makeResult("NO_REGRESSION", base, candidate, matches, [], reasons);
    }

    return makeResult("INSUFFICIENT_EVIDENCE", base, candidate, matches, [],
        reasons);
}