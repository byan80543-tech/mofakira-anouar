package com.anwar.anwarx;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.os.Binder;
import android.os.Bundle;

import org.json.JSONObject;

/**
 * Narrow, signature-checked IPC bridge for the companion Memo application.
 * The provider is declared only by the standalone AnouarX application, not
 * by the AnouarX library merged into Memo.
 */
public final class AnouarXRecoveryProvider extends ContentProvider {
    public static final String AUTHORITY = "com.anwar.anouarx.recovery";
    public static final String METHOD_BACKUP = "backup";
    public static final String METHOD_LIST = "list";
    public static final String METHOD_READ = "read";

    private static final String MEMO_RELEASE_PACKAGE = "com.anwar.mofakira";
    private static final String MEMO_DEBUG_PACKAGE = "com.anwar.mofakira.preview.nativecompose.v3";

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
            if (METHOD_BACKUP.equals(method)) {
                String snapshot = extras == null ? null : extras.getString("snapshot");
                JSONObject metadata = store.saveSnapshot(snapshot);
                result.putString("metadata", metadata.toString());
                return result;
            }
            if (METHOD_LIST.equals(method)) {
                JSONObject catalogue = store.listSnapshots();
                result.putString("catalogue", catalogue.toString());
                return result;
            }
            if (METHOD_READ.equals(method)) {
                String id = extras == null ? null : extras.getString("id");
                result.putString("snapshot", store.readSnapshot(id));
                return result;
            }
            throw new IllegalArgumentException("Unknown AnouarX recovery operation.");
        } catch (RuntimeException error) {
            throw error;
        } catch (Exception error) {
            throw new IllegalStateException("AnouarX recovery operation failed safely.", error);
        }
    }

    private void verifyMemoCaller() {
        if (getContext() == null) throw new SecurityException("Missing application context.");
        String caller = getCallingPackage();
        if (caller == null ||
                !(MEMO_RELEASE_PACKAGE.equals(caller) || MEMO_DEBUG_PACKAGE.equals(caller))) {
            throw new SecurityException("Only the signed Memo application may access recovery data.");
        }
        int signatures = getContext().getPackageManager().checkSignatures(
                getContext().getPackageName(), caller);
        if (signatures != PackageManager.SIGNATURE_MATCH) {
            throw new SecurityException("Memo and AnouarX must share the trusted application signature.");
        }
        // Confirm the Binder identity as well as the claimed package name.
        int callingUid = Binder.getCallingUid();
        try {
            int packageUid = getContext().getPackageManager().getApplicationInfo(caller, 0).uid;
            if (callingUid != packageUid) {
                throw new SecurityException("The caller UID does not match the Memo application.");
            }
        } catch (PackageManager.NameNotFoundException missing) {
            throw new SecurityException("The Memo application is not installed.", missing);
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
