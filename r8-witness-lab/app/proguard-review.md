# R8 rule-review policy for the isolated lab

The first Release pass supplies **no app-specific preservation rules**. It relies on the Android plugin's default configuration for native methods; the resulting effective `configuration.txt`, `seeds.txt`, `mapping.txt`, and `usage.txt` are retained as evidence.

## Narrow proposals

For a direct-call target where bytecode proves the class remains reachable, the Reducer may propose an exact-signature `-keepclassmembers` rule.

For a class loaded by a resource string or another runtime-only name, `-keepclassmembers` is insufficient: it does not preserve a class that R8 removes. The Reducer therefore proposes the narrowest class-retaining rule containing only the requested class and exact method signature:

```
-keep,allowoptimization class package.Target { java.lang.String method(java.lang.String); }
```

This directive is broader than `-keepclassmembers` and is **never auto-approved**. It requires:
- a named human reviewer;
- a specific written justification linked to the observed runtime request;
- a second Reducer pass using that exact rule as approved evidence;
- a successful Release build and runtime regression test.

No generated rule is written into the active R8 configuration. The test fixture's approval is only a verification of the gate logic, not a production approval and not a Golden-app rule.
