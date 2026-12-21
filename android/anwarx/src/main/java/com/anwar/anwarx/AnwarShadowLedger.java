package com.anwar.anwarx;

import android.content.Context;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.channels.FileChannel;
import java.nio.charset.StandardCharsets;
import java.security.Key;
import javax.crypto.KeyGenerator;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.util.Arrays;

import javax.crypto.Mac;
import javax.crypto.SecretKey;

/**
 * Local, authenticated metadata journal for security-relevant failures.
 *
 * The public recording API accepts enums only: no note body, title, filename,
 * password, IP address, or caller-provided text can be written to this journal.
 * The HMAC key is generated inside AndroidKeyStore and is non-exportable.
 *
 * This journal detects modified records, reordered records, missing middle
 * records, and incomplete tails. It does not detect replay of a complete older
 * valid journal unless a separate trusted monotonic anchor is available.
 */
public final class AnwarShadowLedger {
    public enum Event {
        DOCUMENT_IMPORT_REJECTED(1),
        DOCUMENT_INTEGRITY_FAILURE(2),
        RECOVERY_AUTH_REJECTED(3),
        RECOVERY_RESTORE_REJECTED(4),
        VAULT_SAVE_BLOCKED(5),
        URI_POLICY_REJECTED(6),
        WRITING_SAVE_VERIFIED(7),
        RECOVERY_EXPORT_VERIFIED(8),
        RECOVERY_RESTORE_VERIFIED(9),
        // Legacy event code retained so existing signed ledger records remain readable; no longer emitted.\n        WRITING_PATTERN_CREATED(10),
        ANOUARX_IMPORT_VERIFIED(11),
        PDF_REFERENCE_SAVED(12),
        NETWORK_EGRESS_REJECTED(13);

        private final int code;
        Event(int code) { this.code = code; }
        int code() { return code; }
        static boolean contains(int code) {
            for (Event value : values()) if (value.code == code) return true;
            return false;
        }
    }

    public enum Component {
        ANOUARX_LIBRARY(1),
        RECOVERY_PROVIDER(2),
        NATIVE_READER(3),
        MEMO_VAULT(4),
        INPUT_SHIELD(5),
        NATIVE_WRITING(6),
        // Legacy component code retained for older ledger records; the app-owned pattern gate was retired.\n        NATIVE_PATTERN_GATE(7),
        NATIVE_PDF_LIBRARY(8),
        NATIVE_NETWORK_EGRESS(9);

        private final int code;
        Component(int code) { this.code = code; }
        int code() { return code; }
        static boolean contains(int code) {
            for (Component value : values()) if (value.code == code) return true;
            return false;
        }
    }

    public enum Outcome {
        BLOCKED(1),
        REJECTED(2),
        INTEGRITY_FAILED(3),
        AUTH_DENIED(4),
        VERIFIED(5),
        SAVED(6),
        RESTORED(7);

        private final int code;
        Outcome(int code) { this.code = code; }
        int code() { return code; }
        static boolean contains(int code) {
            for (Outcome value : values()) if (value.code == code) return true;
            return false;
        }
    }

    public enum Status {
        EMPTY,
        HEALTHY,
        CORRUPT,
        KEY_MISSING,
        JOURNAL_MISSING
    }

    public static final class Verification {
        private final Status status;
        private final int entryCount;
        private final long lastSequence;

        private Verification(Status status, int entryCount, long lastSequence) {
            this.status = status;
            this.entryCount = entryCount;
            this.lastSequence = lastSequence;
        }

        public Status getStatus() { return status; }
        public int getEntryCount() { return entryCount; }
        public long getLastSequence() { return lastSequence; }
        public boolean isHealthy() {
            return status == Status.EMPTY || status == Status.HEALTHY;
        }
    }

    private static final String KEYSTORE = "AndroidKeyStore";
    private static final String KEY_ALIAS_PREFIX = "anwar.shadow.ledger.";
    private static final String DIRECTORY_PREFIX = "anwar-shadow-ledger-";
    private static final String FILE_NAME = "ledger.asl";

    private static final byte[] MAGIC = new byte[]{0x41, 0x53, 0x4c, 0x31}; // ASL1
    private static final byte[] DOMAIN_SEPARATOR =
            "ANWAR_SHADOW_LEDGER_HMAC_SHA256_V1".getBytes(StandardCharsets.US_ASCII);

    private static final int FORMAT_VERSION = 1;
    private static final int HEADER_BYTES = 8;
    private static final int MAC_BYTES = 32;
    private static final int PREFIX_BYTES = 8 + 8 + 4 + 4 + 4 + MAC_BYTES;
    private static final int RECORD_BYTES = PREFIX_BYTES + MAC_BYTES;
    private static final int MAX_ENTRIES = 4096;
    private static final int MAX_JOURNAL_BYTES = HEADER_BYTES + (RECORD_BYTES * MAX_ENTRIES);
    private static final byte[] GENESIS_MAC = new byte[MAC_BYTES];
    private static final Object PROCESS_LOCK = new Object();

    private final File directory;
    private final File journalFile;
    private final String keyAlias;

    public AnwarShadowLedger(Context context) {
        this(context, "default");
    }

    /**
     * A namespace allows independently tested local journals. It is a fixed
     * application-controlled identifier, not event content or a user label.
     */
    public AnwarShadowLedger(Context context, String namespace) {
        if (context == null) throw new IllegalArgumentException("Context is required.");
        if (namespace == null || !namespace.matches("[a-z0-9_-]{1,32}")) {
            throw new IllegalArgumentException("Ledger namespace is invalid.");
        }
        Context application = context.getApplicationContext();
        Context safeContext = application == null ? context : application;
        directory = new File(safeContext.getFilesDir(), DIRECTORY_PREFIX + namespace);
        journalFile = new File(directory, FILE_NAME);
        keyAlias = KEY_ALIAS_PREFIX + namespace + ".v1";
    }

    public Verification verify() throws Exception {
        synchronized (PROCESS_LOCK) {
            KeyStore keyStore = loadKeyStore();
            if (!journalFile.exists()) {
                return new Verification(
                        keyStore.containsAlias(keyAlias) ? Status.JOURNAL_MISSING : Status.EMPTY,
                        0,
                        0
                );
            }
            if (!journalFile.isFile()) {
                return new Verification(Status.CORRUPT, 0, 0);
            }
            if (!keyStore.containsAlias(keyAlias)) {
                return new Verification(Status.KEY_MISSING, 0, 0);
            }
            Key stored = keyStore.getKey(keyAlias, null);
            if (!(stored instanceof SecretKey)) {
                return new Verification(Status.KEY_MISSING, 0, 0);
            }
            ScanResult result = scan((SecretKey) stored);
            return new Verification(result.status, result.entryCount, result.lastSequence);
        }
    }

    /**
     * Appends a bounded, enumerated security event. Existing damaged or
     * incomplete journals are never reset or overwritten.
     */
    public Verification record(Event event, Component component, Outcome outcome) throws Exception {
        if (event == null || component == null || outcome == null) {
            throw new IllegalArgumentException("A complete enumerated ledger event is required.");
        }
        synchronized (PROCESS_LOCK) {
            ensureDirectory();
            KeyStore keyStore = loadKeyStore();
            SecretKey key;

            if (!journalFile.exists()) {
                // If the key survived but the journal vanished, treat that as
                // integrity loss, not a first run. Never silently reinitialize.
                if (keyStore.containsAlias(keyAlias)) {
                    throw new IllegalStateException("Shadow ledger is missing while its authentication key remains.");
                }
                key = createKey();
                writeHeader();
            } else {
                if (!journalFile.isFile()) {
                    throw new IllegalStateException("Shadow ledger path is not a regular file.");
                }
                if (!keyStore.containsAlias(keyAlias)) {
                    throw new IllegalStateException("Shadow ledger key is missing; existing records were preserved.");
                }
                Key stored = keyStore.getKey(keyAlias, null);
                if (!(stored instanceof SecretKey)) {
                    throw new IllegalStateException("Shadow ledger key is unavailable; existing records were preserved.");
                }
                key = (SecretKey) stored;
            }

            ScanResult before = scan(key);
            if (before.status != Status.HEALTHY) {
                throw new IllegalStateException("Shadow ledger verification failed; no record was appended.");
            }
            if (before.entryCount >= MAX_ENTRIES) {
                throw new IllegalStateException("Shadow ledger reached its fixed capacity; no records were overwritten.");
            }

            byte[] encoded = encodeRecord(
                    key,
                    before.lastSequence + 1,
                    System.currentTimeMillis(),
                    event.code(),
                    component.code(),
                    outcome.code(),
                    before.lastMac
            );
            try {
                appendSynced(encoded);
            } finally {
                Arrays.fill(encoded, (byte) 0);
                Arrays.fill(before.lastMac, (byte) 0);
            }

            ScanResult after = scan(key);
            try {
                if (after.status != Status.HEALTHY || after.entryCount != before.entryCount + 1) {
                    throw new IllegalStateException("Shadow ledger append could not be verified; the journal was preserved.");
                }
                return new Verification(after.status, after.entryCount, after.lastSequence);
            } finally {
                Arrays.fill(after.lastMac, (byte) 0);
            }
        }
    }

    private static KeyStore loadKeyStore() throws Exception {
        KeyStore keyStore = KeyStore.getInstance(KEYSTORE);
        keyStore.load(null);
        return keyStore;
    }

    private SecretKey createKey() throws Exception {
        KeyGenerator generator = KeyGenerator.getInstance(
                KeyProperties.KEY_ALGORITHM_HMAC_SHA256,
                KEYSTORE
        );
        KeyGenParameterSpec spec = new KeyGenParameterSpec.Builder(
                keyAlias,
                KeyProperties.PURPOSE_SIGN | KeyProperties.PURPOSE_VERIFY
        )
                .setKeySize(256)
                .setDigests(KeyProperties.DIGEST_SHA256)
                .build();
        generator.init(spec);
        return generator.generateKey();
    }

    private void ensureDirectory() throws Exception {
        if (!directory.exists() && !directory.mkdirs()) {
            throw new IllegalStateException("Could not create the private shadow-ledger directory.");
        }
        if (!directory.isDirectory()) {
            throw new IllegalStateException("The private shadow-ledger path is not a directory.");
        }
    }

    private void writeHeader() throws Exception {
        ByteBuffer header = ByteBuffer.allocate(HEADER_BYTES).order(ByteOrder.BIG_ENDIAN);
        header.put(MAGIC);
        header.putInt(FORMAT_VERSION);
        writeNewSynced(journalFile, header.array());
    }

    private void appendSynced(byte[] record) throws Exception {
        try (FileOutputStream output = new FileOutputStream(journalFile, true)) {
            FileChannel channel = output.getChannel();
            ByteBuffer buffer = ByteBuffer.wrap(record);
            while (buffer.hasRemaining()) {
                int written = channel.write(buffer);
                if (written <= 0) throw new IllegalStateException("Could not append the shadow-ledger record.");
            }
            channel.force(true);
        }
    }

    private static void writeNewSynced(File file, byte[] bytes) throws Exception {
        try (FileOutputStream output = new FileOutputStream(file, false)) {
            FileChannel channel = output.getChannel();
            ByteBuffer buffer = ByteBuffer.wrap(bytes);
            while (buffer.hasRemaining()) {
                int written = channel.write(buffer);
                if (written <= 0) throw new IllegalStateException("Could not initialize the shadow ledger.");
            }
            channel.force(true);
        }
    }

    private ScanResult scan(SecretKey key) throws Exception {
        byte[] bytes = readBounded(journalFile, MAX_JOURNAL_BYTES);
        try {
            if (bytes.length < HEADER_BYTES) return ScanResult.corrupt();
            ByteBuffer header = ByteBuffer.wrap(bytes, 0, HEADER_BYTES).order(ByteOrder.BIG_ENDIAN);
            byte[] magic = new byte[MAGIC.length];
            header.get(magic);
            int version = header.getInt();
            if (!MessageDigest.isEqual(magic, MAGIC) || version != FORMAT_VERSION) {
                return ScanResult.corrupt();
            }

            int payloadBytes = bytes.length - HEADER_BYTES;
            if (payloadBytes < 0 || payloadBytes % RECORD_BYTES != 0) {
                return ScanResult.corrupt();
            }
            int count = payloadBytes / RECORD_BYTES;
            if (count > MAX_ENTRIES) return ScanResult.corrupt();

            byte[] previousMac = GENESIS_MAC.clone();
            long expectedSequence = 1;
            for (int i = 0; i < count; i++) {
                int offset = HEADER_BYTES + (i * RECORD_BYTES);
                ByteBuffer record = ByteBuffer.wrap(bytes, offset, RECORD_BYTES)
                        .slice()
                        .order(ByteOrder.BIG_ENDIAN);
                long sequence = record.getLong();
                long timestamp = record.getLong();
                int eventCode = record.getInt();
                int componentCode = record.getInt();
                int outcomeCode = record.getInt();
                byte[] recordedPreviousMac = new byte[MAC_BYTES];
                byte[] recordedMac = new byte[MAC_BYTES];
                record.get(recordedPreviousMac);
                record.get(recordedMac);

                byte[] prefix = Arrays.copyOfRange(bytes, offset, offset + PREFIX_BYTES);
                byte[] calculatedMac = calculateMac(key, prefix);
                boolean valid = sequence == expectedSequence
                        && timestamp >= 0
                        && Event.contains(eventCode)
                        && Component.contains(componentCode)
                        && Outcome.contains(outcomeCode)
                        && MessageDigest.isEqual(recordedPreviousMac, previousMac)
                        && MessageDigest.isEqual(recordedMac, calculatedMac);

                Arrays.fill(prefix, (byte) 0);
                Arrays.fill(calculatedMac, (byte) 0);
                Arrays.fill(recordedPreviousMac, (byte) 0);
                if (!valid) {
                    Arrays.fill(recordedMac, (byte) 0);
                    Arrays.fill(previousMac, (byte) 0);
                    return ScanResult.corrupt();
                }

                Arrays.fill(previousMac, (byte) 0);
                previousMac = recordedMac;
                expectedSequence++;
            }

            return new ScanResult(Status.HEALTHY, count, count, previousMac);
        } finally {
            Arrays.fill(bytes, (byte) 0);
        }
    }

    private static byte[] encodeRecord(
            SecretKey key,
            long sequence,
            long timestamp,
            int eventCode,
            int componentCode,
            int outcomeCode,
            byte[] previousMac
    ) throws Exception {
        if (previousMac == null || previousMac.length != MAC_BYTES) {
            throw new IllegalArgumentException("Previous shadow-ledger MAC is invalid.");
        }
        ByteBuffer prefix = ByteBuffer.allocate(PREFIX_BYTES).order(ByteOrder.BIG_ENDIAN);
        prefix.putLong(sequence);
        prefix.putLong(timestamp);
        prefix.putInt(eventCode);
        prefix.putInt(componentCode);
        prefix.putInt(outcomeCode);
        prefix.put(previousMac);
        byte[] prefixBytes = prefix.array();
        byte[] signature = calculateMac(key, prefixBytes);
        try {
            ByteBuffer output = ByteBuffer.allocate(RECORD_BYTES).order(ByteOrder.BIG_ENDIAN);
            output.put(prefixBytes);
            output.put(signature);
            return output.array();
        } finally {
            Arrays.fill(prefixBytes, (byte) 0);
            Arrays.fill(signature, (byte) 0);
        }
    }

    private static byte[] calculateMac(SecretKey key, byte[] payload) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(key);
        mac.update(DOMAIN_SEPARATOR);
        return mac.doFinal(payload);
    }

    private static byte[] readBounded(File file, int maximumBytes) throws Exception {
        if (!file.isFile() || file.length() < 0 || file.length() > maximumBytes) {
            throw new IllegalStateException("Shadow ledger is missing or exceeds its fixed size limit.");
        }
        try (FileInputStream input = new FileInputStream(file);
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[4096];
            int total = 0;
            int count;
            while ((count = input.read(buffer)) != -1) {
                total += count;
                if (total > maximumBytes) {
                    Arrays.fill(buffer, (byte) 0);
                    throw new IllegalStateException("Shadow ledger exceeded its size limit while reading.");
                }
                output.write(buffer, 0, count);
            }
            Arrays.fill(buffer, (byte) 0);
            return output.toByteArray();
        }
    }

    private static final class ScanResult {
        final Status status;
        final int entryCount;
        final long lastSequence;
        final byte[] lastMac;

        ScanResult(Status status, int entryCount, long lastSequence, byte[] lastMac) {
            this.status = status;
            this.entryCount = entryCount;
            this.lastSequence = lastSequence;
            this.lastMac = lastMac == null ? new byte[MAC_BYTES] : lastMac;
        }

        static ScanResult corrupt() {
            return new ScanResult(Status.CORRUPT, 0, 0, new byte[MAC_BYTES]);
        }
    }
}
