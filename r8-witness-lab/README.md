# R8 Runtime Witness — isolated Android lab

This directory is the independent MVP workspace. It is intentionally separate from the production Android application and does not alter `stable/native-golden`.

## Frozen contract

The only v1 record contract is in [witness-jsonl-v1.md](spec/witness-jsonl-v1.md), with its machine-readable schema in [witness-jsonl-v1.schema.json](spec/witness-jsonl-v1.schema.json). Do not add fields, statuses, or decision mechanisms to v1.

## Current implementation state

- [x] Phase 1: frozen v1 schema and processing/acceptance contract.
- [ ] Phase 2: standalone Android project.
- [ ] Phase 3: runtime capture of exercised reflection, serialization, and JNI requests.
- [ ] Phase 4: deterministic Reducer and narrow proposals.
- [ ] Phase 5: explicit review gate; uncovered requests fail closed.
- [ ] Phase 6: R8 minified release build and artifact reports.
- [ ] Phase 7: three acceptance conditions pass together.

No phase is considered complete merely because a file or build task exists. Evidence must be attached to the relevant test run.
