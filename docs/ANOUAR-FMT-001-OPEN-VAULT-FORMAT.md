# ANOUAR-FMT-001 — Open Encrypted Vault Format
**Status:** Draft 0.1 — proposal for review; not frozen and not yet implemented  
**Format name:** `.anouar`  
**Scope:** long-term, portable encrypted vault interchange. This is separate from the existing `.anouarx` document/library format.

## 1. Design goals

- A reader can be implemented without Anouar application code, accounts, servers, or proprietary libraries.
- Encryption and integrity are provided by documented, standardized primitives.
- Algorithm identifiers and format versions are explicit; unknown values fail closed.
- Password changes and recovery-key rotation should be possible without re-encrypting the document payload where safe.
- A malformed, truncated, oversized, or unauthenticated file must never replace an existing user vault.
- The format contains no network requirement and no device-specific Android Keystore dependency.

## 2. Proposed cryptographic profile

| Purpose | Proposed v1 suite | Notes |
|---|---|---|
| Password KDF | Argon2id v1.3 | Parameters are stored in the file and bounded before allocation |
| Data encryption | AES-256-GCM | 256-bit random data-encryption key (DEK), 96-bit nonce, 128-bit tag |
| Key wrapping | AES-256-GCM | Separate nonce and authenticated context for each key slot |
| Randomness | Operating-system CSPRNG | Salt, DEK, nonces and vault identifier are generated independently |
| Recovery | Random recovery key + 2-of-3 Shamir shares | Use a reviewed implementation/standard; never invent an ad-hoc share encoding |
| Hash / fingerprint | SHA-256 | For public artifact fingerprints and non-secret file identification only |

Argon2id parameter policy is intentionally not a single hard-coded number. The initial candidate profile is 64 MiB memory, 3 iterations, and 1 lane, subject to benchmarking on supported low-end Android devices and a documented minimum/maximum policy. A reader must reject parameters outside safe bounds before allocating memory. A future profile may raise costs without changing the format version.

## 3. Key hierarchy

1. Generate a random 256-bit DEK for the vault.
2. Derive a 256-bit password key-encryption key (password-KEK) using Argon2id and a fresh 16-byte salt.
3. Wrap the DEK with AES-256-GCM under the password-KEK. The wrapping AAD binds the vault ID, format version, key-slot type, KDF identifier, Argon2id version and parameters, and salt.
4. Generate an independent random 256-bit recovery key. Wrap the same DEK under it using a distinct nonce and recovery-slot AAD.
5. Split the recovery key into three shares with threshold two. Any two valid shares reconstruct the recovery key; one share alone must not. Shares are exported separately from the vault file and should be stored in physically separate locations.
6. Encrypt the vault payload under the DEK with AES-256-GCM. The payload AAD binds the vault ID, format version, payload algorithm, content type, and declared plaintext length.

The passphrase is never stored. The DEK, password-KEK and recovery key are never written as plaintext. In-memory key lifetime must be minimized.

## 4. Container encoding — proposed

The file is a deterministic binary envelope:

```
+----------------------+-----------------------------------------------+
| Field                | Encoding                                      |
+----------------------+-----------------------------------------------+
| Magic                | 8 bytes: "ANOUAR\r\n"                           |
| Header length        | unsigned 32-bit big-endian integer            |
| Header               | deterministic CBOR map (RFC 8949)             |
| Ciphertext           | AES-256-GCM ciphertext followed by 16-byte tag |
+----------------------+-----------------------------------------------+
```

The deterministic CBOR header contains at least:
- `format_version`: major and minor integers.
- `vault_id`: 16 random bytes.
- `content_type`: registered value such as `anouar-vault`.
- `kdf_id`, `kdf_version`, `kdf_memory_kib`, `kdf_iterations`, `kdf_lanes`, `kdf_salt`.
- `data_aead_id`, `data_nonce`, `plaintext_length`.
- `password_wrap_aead_id`, `password_wrap_nonce`, `wrapped_dek`.
- `recovery_wrap_aead_id`, `recovery_wrap_nonce`, `recovery_wrapped_dek`.
- Optional non-secret feature flags, each with a defined meaning.

The final byte-level map, integer assignments, CBOR key labels, maximum header size, and test vectors must be frozen in a later reviewed revision. Readers must reject duplicate keys, indefinite-length items, non-deterministic encodings, unknown critical flags, trailing bytes, integer overflow, and lengths inconsistent with the actual file.

## 5. Limits and validation

- Initial implementation target: maximum plaintext payload 2 GiB; the limit is a format policy, not an AES-GCM primitive limit.
- Maximum header: 64 KiB.
- Argon2id values must be range-checked before memory allocation; reject values outside the published profile.
- Salt: exactly 16 bytes; DEK and recovery key: exactly 32 bytes; GCM nonce: exactly 12 bytes; GCM tag: exactly 16 bytes.
- Nonces must never repeat under the same key. Each key-wrap operation and payload encryption uses an independently generated nonce.
- Verify GCM authentication before parsing or displaying plaintext.
- Parse the decrypted payload with strict schema and size limits.
- Import into a temporary destination, verify it, then atomically promote it. Never overwrite the only valid copy.
- Do not include titles, filenames, previews, author names, or plaintext metadata in the outer header unless a future explicitly opt-in public-metadata profile is defined.

## 6. Recovery shares

- Threshold: 2 of 3.
- Shares are not embedded in the vault file.
- Prefer a reviewed, documented share format such as SLIP-0039 if its secret-size and interoperability requirements fit; otherwise select and specify a reviewed alternative before implementation.
- Each share must carry version, group/set identity, share index, threshold and integrity/checksum information.
- A checksum detects transcription errors; it is not a substitute for cryptographic authentication.
- QR export must encode each share separately, with explicit ordering and a human-readable recovery procedure. Never place all three shares in one QR image or one storage location.
- Recovery must be tested on a clean device with no original app data and no network connection.

## 7. Forward compatibility and post-quantum agility

Algorithm identifiers are explicit. Unknown algorithms fail closed; they are never silently downgraded. The format reserves a key-slot registry so future standardized KEM-based wrapping can be added.

ML-KEM is a key-encapsulation mechanism for establishing shared secrets; it is not a replacement for AES-GCM when encrypting a local file with a passphrase. ML-DSA is a digital-signature algorithm and belongs to release/provenance signing or future signed manifests, not payload encryption. Existing v1 files remain readable when new suites are introduced.

## 8. Password and recovery operations

- Password change: derive a new password-KEK with a fresh salt and wrap the same DEK under a fresh nonce; verify the new slot before retiring the old one.
- Recovery rotation: generate a new recovery key, create new 2-of-3 shares, wrap the same DEK under the new key, verify, then retire old shares only after the user confirms safe storage of the new set.
- Full re-encryption: create a new DEK and payload encryption only when required by algorithm migration or suspected key compromise; retain the old file until the new file is independently verified.
- A recovery phrase/share is not the user's ordinary password and must not be generated from a weak memorable phrase.

## 9. Required conformance tests

Publish test vectors containing a sample passphrase, salt, Argon2id parameters, derived KEK, DEK, nonces, header bytes, AAD, wrapped DEK, ciphertext, tag, and expected plaintext. Test vectors must use non-production secrets.

Every independent implementation must pass:
- Valid-file decryption and cross-implementation round trip.
- Wrong password and one-share-only recovery failure.
- Two-of-three recovery success for all share pairs.
- Bit flips in header, wrapped key, nonce, ciphertext and tag.
- Truncation, oversized lengths, malformed CBOR, duplicate keys and unknown critical flags.
- Password change, recovery rotation, interrupted write and rollback.
- Unicode/Arabic text, empty payload, maximum-size boundary and malformed UTF-8.
- Import to a clean offline device with no app-specific state.

## 10. Compatibility and migration

This draft does not redefine `.anouarx`, `anwar-vault`, or any existing native Android storage envelope. Existing formats remain readable until a separately tested migration is approved. Migration must be copy-first, verify-first, and rollback-capable. No existing file is deleted as part of format adoption.

## 11. Normative references

- RFC 8949 — Concise Binary Object Representation (CBOR): https://www.rfc-editor.org/rfc/rfc8949
- RFC 9106 — Argon2: https://www.rfc-editor.org/rfc/rfc9106
- NIST SP 800-38D — GCM: https://csrc.nist.gov/pubs/sp/800/38/d/final
- NIST FIPS 203 — ML-KEM: https://csrc.nist.gov/pubs/fips/203/final
- NIST FIPS 204 — ML-DSA: https://csrc.nist.gov/pubs/fips/204/final
- SLIP-0039 — Shamir's Secret-Sharing for Mnemonic Codes: https://github.com/satoshilabs/slips/blob/master/slip-0039.md
