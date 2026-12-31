# R8 Runtime Witness — witness.jsonl v1

**Status: FROZEN.** This document records v1 without extending its fields, states, or decision mechanisms. Any proposed extension is deferred to v2.

## Record format

The file is UTF-8 JSON Lines: one JSON object per line. Blank lines are ignored; malformed JSON or schema-invalid records fail validation. Every record has exactly these required string fields:

- `id`
- `mechanism`
- `target`
- `descriptor`
- `scenario`
- `status`

Optional string fields:

- `member`
- `reason`
- `contract`
- `source`

No other properties are permitted in v1.

## Status semantics

- **OBSERVED** — a runtime request was actually observed in the exercised scenario. It is evidence of execution, not proof that R8 preserves the requested target.
- **COVERED** — the request is covered by an approved rule, an approved Keep Annotation, or an approved baseline; alternatively, bytecode analysis establishes that the target is not subject to the relevant R8 optimization/renaming/removal.
- **UNCOVERED** — an observed request has no approved rule, Keep Annotation, or baseline, and bytecode analysis does not establish that the target is outside the relevant R8 transformation surface. Absence of a rule alone is not sufficient to classify a request as UNCOVERED. An untested path is not classified as covered or uncovered.

## Processing contract

1. Runtime instrumentation records actual requests in `witness.jsonl` during explicitly exercised scenarios.
2. The Reducer validates each line against this schema and compares observed requests against approved rules, Keep Annotations, baselines, and bytecode evidence.
3. The Reducer emits a report and narrow rule proposals with a difference report. It **must not write or apply `-keep` rules directly**.
4. A human reviewer evaluates each proposal and records approval or rejection outside the witness record.
5. R8 runs with only approved rules. The resulting APK is exercised by the production-equivalent test suite.
6. The Judge compares the witness evidence with `seeds.txt`, `usage.txt`, `mapping.txt`, `configuration.txt`, bytecode analysis, and the JNI registry/log. It decides whether the acceptance conditions are met.

## Acceptance — all three are mandatory

1. Every known `UNCOVERED` request in the acceptance corpus is detected by the Reducer/Judge. No known uncovered case may disappear or be silently reclassified.
2. No rule broader than `-keepclassmembers` is admitted without a documented, specific justification and explicit review. A generated suggestion is not an approval.
3. The production APK passes the required runtime tests, and `usage.txt` does not show removal of any required symbol.

Failure of any one condition blocks promotion to `stable/native-golden`. Passing compilation or assembling an APK is not acceptance.

## Minimal examples

```jsonl
{"id":"w-001","mechanism":"reflection","target":"lab.reflect.EntryPoint","descriptor":"()V","scenario":"reflective-entrypoint","status":"OBSERVED","member":"run","source":"instrumented-test"}
{"id":"w-002","mechanism":"jni","target":"lab.nativebridge.NativeBridge","descriptor":"(Ljava/lang/String;)I","scenario":"native-roundtrip","status":"COVERED","reason":"approved JNI Keep Annotation","contract":"jni-name-contract","source":"instrumented-test"}
{"id":"w-003","mechanism":"serialization","target":"lab.model.Payload","descriptor":"Llab/model/Payload;","scenario":"json-roundtrip","status":"UNCOVERED","reason":"no approved coverage or bytecode proof","source":"instrumented-test"}
```
