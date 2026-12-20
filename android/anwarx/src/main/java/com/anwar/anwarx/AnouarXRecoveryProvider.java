package com.anwar.anwarx;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Binder;
import android.os.Bundle;
import android.os.ParcelFileDescriptor;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.FileNotFoundException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

/**
 * Narrow, signature-checked IPC bridge for the companion Memo application.
 * Large payloads use pipe file descriptors, never Binder Bundle strings.
 * This provider is declared only by the standalone AnouarX application.
 */
public final class AnouarXRecoveryProvider extends ContentProvider {
    public static final String AUTHORITY = "com.anwar.anouarx.recovery";
    public static final String METHOD_LIST = "list";
    public static final String METHOD_BACKUP_RESULT = "backupResult";

    private static final String MEMO_RELEASE_PACKAGE = "com.anwar.mofakira";
    private static final String MEMO_DEBUG_PACKAGE_V3 = "com.anwar.mofakira.preview.nativecompose.v3";
    private static final String MEMO_DEBUG_PACKAGE = "com.anwar.mofakira.preview.nativecompose.v4";
    private static final int MAX_SNAPSHOT_BYTES = 2 * 1024 * 1024;

    private static final class PendingBackup {
        final CountDownLatch finished = new CountDownLatch(1);
        volatile JSONObject metadata;
        volatile Exception error;
    }

    private final ConcurrentHashMap<String, PendingBackup> pendingBackups = new ConcurrentHashMap<>();
    private AnouarXRecoveryStore store;

    @Override
    public boolean onCreate() {
        if (getContext() == null) return false;
        store = new AnouarXRecoveryStore(getContext());
        return true;
    }

    @Override
    public Bundle call(String method, String arg, Bundle extras) {
        verifyMemoCaller();
        if (store == null) throw new IllegalStateException("AnouarX recovery store is unavailable.");

        try {
            Bundle result = new Bundle();
            if (METHOD_LIST.equals(method)) {
                JSONObject catalogue = store.listSnapshots();
                result.putString("catalogue", catalogue.toString());
                return result;
            }
            if (METHOD_BACKUP_RESULT.equals(method)) {
                if (arg == null || !arg.matches("[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}")) {
                    throw new IllegalArgumentException("معرّف عملية النسخ غير صالح.");
                }
                PendingBackup pending = pendingBackups.get(arg);
                if (pending == null) throw new IllegalArgumentException("لا توجد عملية نسخ معلقة بهذا المعرّف.");
                if (!pending.finished.await(45, TimeUnit.SECONDS)) {
                    throw new IllegalStateException("انتهت مهلة انتظار تثبيت نسخة النجاة.");
                }
                pendingBackups.remove(arg, pending);
                if (pending.error != null) {
                    throw new IllegalStateException("تعذّر تثبيت نسخة النجاة داخل AnouarX.", pending.error);
                }
                result.putString("metadata", pending.metadata.toString());
                return result;
            }
            throw new IllegalArgumentException("Unknown AnouarX recovery operation.");
        } catch (InterruptedException interrupted) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("أُوقف انتظار نسخة النجاة.", interrupted);
        } catch (RuntimeException error) {
            throw error;
        } catch (Exception error) {
            throw new IllegalStateException("AnouarX recovery operation failed safely.", error);
        }
    }

    @Override
    public ParcelFileDescriptor openFile(Uri uri, String mode) throws FileNotFoundException {
        verifyMemoCaller();
        if (store == null) throw new FileNotFoundException("AnouarX recovery store is unavailable.");
        List<String> path = uri.getPathSegments();

        if ("w".equals(mode) && path.size() == 2 && "backup".equals(path.get(0))) {
            String requestId = path.get(1);
            if (!requestId.matches("[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}")) {
                throw new FileNotFoundException("Invalid backup request identifier.");
            }
            PendingBackup pending = new PendingBackup();
            if (pendingBackups.putIfAbsent(requestId, pending) != null) {
                throw new FileNotFoundException("Duplicate backup request identifier.");
            }
            final ParcelFileDescriptor[] pipe;
            try {
                pipe = ParcelFileDescriptor.createPipe();
            } catch (Exception error) {
                pendingBackups.remove(requestId);
                throw new FileNotFoundException("Unable to create a protected recovery pipe.");
            }
            Thread receiver = new Thread(() -> {
                byte[] bytes = null;
                try (InputStream input = new ParcelFileDescriptor.AutoCloseInputStream(pipe[0]);
                     ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                    byte[] buffer = new byte[8192];
                    int total = 0;
                    int read;
                    while ((read = input.read(buffer)) != -1) {
                        total += read;
                        if (total > MAX_SNAPSHOT_BYTES) {
                            throw new IllegalArgumentException("Recovery snapshot exceeded the safe size limit.");
                        }
                        output.write(buffer, 0, read);
                    }
                    bytes = output.toByteArray();
                    if (bytes.length == 0) throw new IllegalArgumentException("Empty recovery snapshot.");
                    String snapshot = new String(bytes, StandardCharsets.UTF_8);
                    pending.metadata = store.saveSnapshot(snapshot);
                } catch (Exception error) {
                    pending.error = error;
                    try { pipe[0].close(); } catch (Exception ignored) { }
                } finally {
                    if (bytes != null) java.util.Arrays.fill(bytes, (byte) 0);
                    pending.finished.countDown();
                }
            }, "AnouarX-Recovery-Writer");
            receiver.start();
            return pipe[1];
        }

        if ("r".equals(mode) && path.size() == 2 && "read".equals(path.get(0))) {
            final String snapshot;
            try {
                snapshot = store.readSnapshot(path.get(1));
            } catch (Exception error) {
                throw new FileNotFoundException("The requested recovery generation is unavailable or invalid.");
            }
            final ParcelFileDescriptor[] pipe;
            try {
                pipe = ParcelFileDescriptor.createPipe();
            } catch (Exception error) {
                throw new FileNotFoundException("Unable to create a protected recovery pipe.");
            }
            Thread sender = new Thread(() -> {
                byte[] bytes = snapshot.getBytes(StandardCharsets.UTF_8);
                try (OutputStream output = new ParcelFileDescriptor.AutoCloseOutputStream(pipe[1])) {
                    output.write(bytes);
                    output.flush();
                } catch (Exception ignored) {
                    // A caller may cancel a read. The encrypted generation is unchanged.
                } finally {
                    java.util.Arrays.fill(bytes, (byte) 0);
                }
            }, "AnouarX-Recovery-Reader");
            sender.start();
            return pipe[0];
        }
        throw new FileNotFoundException("Unsupported AnouarX recovery stream.");
    }

    private void verifyMemoCaller() {
        if (getContext() == null) throw new SecurityException("Missing application context.");
        PackageManager manager = getContext().getPackageManager();
        int callingUid = Binder.getCallingUid();
        String[] packages = manager.getPackagesForUid(callingUid);
        if (packages == null || packages.length == 0) {
            throw new SecurityException("Unable to identify the recovery caller.");
        }

        String verifiedMemo = null;
        for (String candidate : packages) {
            if (!MEMO_RELEASE_PACKAGE.equals(candidate)
                    && !MEMO_DEBUG_PACKAGE.equals(candidate)
                    && !MEMO_DEBUG_PACKAGE_V3.equals(candidate)) {
                continue;
            }
            try {
                int packageUid = manager.getApplicationInfo(candidate, 0).uid;
                if (packageUid != callingUid) continue;
                int signatures = manager.checkSignatures(getContext().getPackageName(), candidate);
                if (signatures == PackageManager.SIGNATURE_MATCH) {
                    if (verifiedMemo != null && !verifiedMemo.equals(candidate)) {
                        throw new SecurityException("Ambiguous shared UID is not allowed for recovery.");
                    }
                    verifiedMemo = candidate;
                }
            } catch (PackageManager.NameNotFoundException ignored) {
                // A package removed during lookup cannot authenticate this request.
            }
        }
        if (verifiedMemo == null) {
            throw new SecurityException("Only the signed Memo application may access recovery data.");
        }
    }

    @Override public Cursor query(Uri uri, String[] projection, String selection,
                                  String[] selectionArgs, String sortOrder) {
        throw new UnsupportedOperationException("Use the protected recovery call interface.");
    }
    @Override public String getType(Uri uri) { return null; }
    @Override public Uri insert(Uri uri, ContentValues values) {
        throw new UnsupportedOperationException("Direct inserts are not supported.");
    }
    @Override public int delete(Uri uri, String selection, String[] selectionArgs) {
        throw new UnsupportedOperationException("Direct deletion is not supported.");
    }
    @Override public int update(Uri uri, ContentValues values, String selection,
                                String[] selectionArgs) {
        throw new UnsupportedOperationException("Direct updates are not supported.");
    }
}
