# R8 rule-review policy for the isolated lab

The first hardened runtime pass intentionally supplies **no app-specific keep rule**. It relies on the Android plugin's default R8 configuration for native methods, which must be visible in the generated effective `configuration.txt` and verified against the runtime JNI test.

Any project-added rule proposed by the Reducer is reviewed separately. A narrow exact-signature `-keepclassmembers` proposal may be considered through the normal approval path. A directive broader than `-keepclassmembers` requires an exact rule entry, a named reviewer, and a specific written justification. A generated suggestion is never an approval.

The broad-rule approval case in `ReviewGateTest` is a test fixture proving the gate's logic; it is not a production approval and must not be copied into the Golden app.
