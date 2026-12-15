package com.anwar.mofakira.twa;

import android.app.Activity;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Log;
import android.widget.Toast;

import androidx.browser.customtabs.CustomTabsCallback;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsService;
import androidx.browser.customtabs.CustomTabsServiceConnection;
import androidx.browser.customtabs.CustomTabsSession;
import androidx.browser.trusted.TrustedWebActivityIntentBuilder;

import com.anwar.anwarx.AnouarXLibraryStore;

import org.json.JSONObject;

import java.nio.charset.StandardCharsets;

public final class LauncherActivity extends Activity {
    private static final String TAG = "AnwarTwaBridge";
    private static final Uri SITE_URL =
            Uri.parse("https://mofakira-anouar.pages.dev/mofakira-anouar/");
    private static final Uri SITE_ORIGIN =
            Uri.parse("https://mofakira-anouar.pages.dev");
    private static final int ADHAN_REQUEST_NOTIFICATION_ID = 7411;
    private static final int MAX_SINGLE_WEB_MESSAGE_CHARS = 150_000;
    private static final int MAX_ANOUARX_DOCUMENT_BYTES = 12 * 1024 * 1024;
    private static final int MAX_ANOUARX_TRANSFER_CHARS = 12 * 1024 * 1024 + 32_768;
    private static final int MAX_ANOUARX_TRANSFER_CHUNKS = 220;

    private String pendingAnouarXRequestId;
    private String pendingAnouarXFileName;
    private StringBuilder pendingAnouarXDocument;
    private int pendingAnouarXExpectedLength;
    private int pendingAnouarXExpectedChunks;
    private int pendingAnouarXNextChunk;

    private CustomTabsClient client;
    private CustomTabsSession session;
    private boolean serviceBound;
    private boolean launchedTwa;
    private boolean returnedFromTwa;
    private boolean originValidated;
    private boolean navigationFinished;
    private boolean channelReady;
    private boolean channelRequestPending;

    private final CustomTabsCallback callback = new CustomTabsCallback() {
        @Override
        public void onNavigationEvent(int navigationEvent, Bundle extras) {
            if (navigationEvent == NAVIGATION_STARTED) {
                navigationFinished = false;
                channelReady = false;
                channelRequestPending = false;
                return;
            }
            if (navigationEvent == NAVIGATION_FINISHED) {
                navigationFinished = true;
                requestBridgeChannel();
            }
        }

        @Override
        public void onRelationshipValidationResult(int relation, Uri requestedOrigin,
                                                    boolean result, Bundle extras) {
            if (relation == CustomTabsService.RELATION_USE_AS_ORIGIN
                    && SITE_ORIGIN.equals(requestedOrigin)) {
                originValidated = result;
                Log.i(TAG, "TWA use_as_origin relationship verified: " + result);
                if (!result) {
                    channelReady = false;
                    channelRequestPending = false;
                    Log.e(TAG, "Digital Asset Links did not authorize this Android app origin.");
                } else {
                    requestBridgeChannel();
                }
            }
        }

        @Override
        public void onMessageChannelReady(Bundle extras) {
            channelReady = true;
            channelRequestPending = false;
            postNativeMessage("{\"type\":\"ANWAR_NATIVE_BRIDGE_INIT\",\"version\":1}");
            Log.i(TAG, "TWA postMessage channel is ready.");
        }

        @Override
        public void onPostMessage(String message, Bundle extras) {
            runOnUiThread(() -> handleWebMessage(message));
        }
    };

    private final CustomTabsServiceConnection serviceConnection =
            new CustomTabsServiceConnection() {
        @Override
        public void onCustomTabsServiceConnected(ComponentName name, CustomTabsClient connectedClient) {
            client = connectedClient;
            client.warmup(0L);
            session = client.newSession(callback);
            if (session == null) {
                showLaunchError("تعذّر إنشاء قناة الاتصال الآمنة مع Android.");
                return;
            }
            ACTIVE_SESSION = session;
            boolean validationRequested = session.validateRelationship(
                    CustomTabsService.RELATION_USE_AS_ORIGIN, SITE_ORIGIN, new Bundle());
            if (!validationRequested) {
                Log.e(TAG, "Unable to request Digital Asset Links use_as_origin validation.");
            }
            launchTrustedActivity();
        }

        @Override
        public void onServiceDisconnected(ComponentName name) {
            client = null;
            session = null;
            originValidated = false;
            navigationFinished = false;
            channelReady = false;
        }
    };

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (savedInstanceState != null) return;
        bindBrowser();
    }

    private void bindBrowser() {
        String provider = CustomTabsClient.getPackageName(this, null);
        if (provider == null) {
            showLaunchError("لم يتم العثور على متصفح يدعم Trusted Web Activity.");
            return;
        }
        serviceBound = CustomTabsClient.bindCustomTabsService(this, provider, serviceConnection);
        if (!serviceBound) showLaunchError("تعذّر الاتصال بمتصفح Android.");
    }

    private void requestBridgeChannel() {
        if (session == null || !originValidated || !navigationFinished || channelReady || channelRequestPending) return;
        channelRequestPending = true;
        boolean accepted = session.requestPostMessageChannel(
                SITE_ORIGIN, SITE_ORIGIN, new Bundle());
        if (!accepted) {
            channelRequestPending = false;
            Log.w(TAG, "The browser did not accept the TWA postMessage channel request.");
        }
    }

    private void launchTrustedActivity() {
        if (launchedTwa || session == null) return;
        try {
            TrustedWebActivityIntentBuilder builder =
                    new TrustedWebActivityIntentBuilder(SITE_URL);
            builder.build(session).launchTrustedWebActivity(this);
            launchedTwa = true;
        } catch (Exception error) {
            Log.e(TAG, "Unable to launch the original-site TWA.", error);
            showLaunchError("تعذّر فتح مفكرة أنوار. أعد المحاولة.");
        }
    }

    private void handleWebMessage(String raw) {
        if (raw == null || raw.length() > MAX_SINGLE_WEB_MESSAGE_CHARS || !channelReady) return;
        try {
            JSONObject payload = new JSONObject(raw);
            String command = payload.optString("type", "");
            if ("ANOUARX_IMPORT".equals(command)) {
                completeAnouarXImport(payload.optString("requestId"),
                        payload.optString("fileName"),
                        payload.optString("document"));
                return;
            }
            if ("ANOUARX_IMPORT_BEGIN".equals(command)) {
                beginAnouarXTransfer(payload);
                return;
            }
            if ("ANOUARX_IMPORT_CHUNK".equals(command)) {
                appendAnouarXTransferChunk(payload);
                return;
            }
            if ("ANOUARX_IMPORT_END".equals(command)) {
                finishAnouarXTransfer(payload.optString("requestId"));
                return;
            }
            if ("ANWAR_ADHAN_TEST".equals(command)) {
                Intent test = new Intent(this, AdhanPlaybackService.class)
                        .setAction(AdhanPlaybackService.ACTION_PLAY)
                        .putExtra(AdhanPlaybackService.EXTRA_TEST, true)
                        .putExtra(AdhanAlarmScheduler.EXTRA_PRAYER_NAME, "اختبار");
                try {
                    if (android.os.Build.VERSION.SDK_INT >= 26) startForegroundService(test);
                    else startService(test);
                    sendStatus("بدأ اختبار الأذان عبر خدمة Android الأصلية.", "success");
                } catch (Exception error) {
                    Log.e(TAG, "Unable to start native adhan test playback.", error);
                    sendStatus("تعذّر تشغيل اختبار الأذان الأصلي على Android.", "error");
                }
                return;
            }
            if (!"ANWAR_ADHAN_SETTINGS".equals(command)) return;
            if (!AdhanSettingsStore.savePayload(this, payload)) {
                sendStatus("تعذّر حفظ إعدادات الأذان المشفّرة على هذا الجهاز.", "error");
                return;
            }

            if (!payload.optBoolean("enabled", false)) {
                AdhanAlarmScheduler.cancel(this);
                stopService(new Intent(this, AdhanPlaybackService.class));
                sendStatus("تم إيقاف الأذان التلقائي وإلغاء موعده.", "success");
                return;
            }

            if (payload.optBoolean("requestPermissions", false)) {
                if (AdhanPermissionActivity.requestFromTwa(this)) {
                    sendStatus("وصل طلب تفعيل الأذان إلى Android. أكمل الإذن من الإشعار الذي يظهر.", "pending");
                }
                return;
            }

            if (AdhanPermissionActivity.hasExactAlarmAccess(this)) {
                String schedule = AdhanAlarmScheduler.scheduleNext(this);
                if ("exact".equals(schedule)) {
                    sendStatus("تمت مزامنة مواقيت الصلاة وجدولة الأذان على Android.", "success");
                } else if ("permission-required".equals(schedule)) {
                    sendStatus("لم يُمنح إذن «المنبهات والتذكيرات» بعد؛ لن يعمل الأذان التلقائي بالخلفية قبل تفعيله.", "pending");
                } else {
                    sendStatus("حُفظت الإعدادات، لكن لا توجد مواقيت مستقبلية صالحة للجدولة.", "error");
                }
            } else {
                sendStatus("حُفظت الإعدادات. اضغط زر تفعيل الأذان بالخلفية لمنح إذن المنبهات والتذكيرات.", "pending");
            }
        } catch (Exception error) {
            Log.e(TAG, "Rejected malformed native TWA message.", error);
            sendStatus("لم تُقبل الرسالة؛ أعد تحديث المفكرة.", "error");
        }
    }

    private void beginAnouarXTransfer(JSONObject payload) {
        String requestId = payload.optString("requestId").trim();
        String fileName = payload.optString("fileName").trim();
        int totalLength = payload.optInt("totalLength", -1);
        int totalChunks = payload.optInt("totalChunks", -1);
        if (requestId.isEmpty() || requestId.length() > 80
                || totalLength < 1 || totalLength > MAX_ANOUARX_TRANSFER_CHARS
                || totalChunks < 1 || totalChunks > MAX_ANOUARX_TRANSFER_CHUNKS
                || fileName.length() > 240) {
            clearPendingAnouarXTransfer();
            sendAnouarXResult(requestId, "error", "بيانات تسليم وثيقة AnouarX غير صالحة.", "");
            return;
        }
        pendingAnouarXRequestId = requestId;
        pendingAnouarXFileName = fileName.isEmpty() ? "AnouarX.anouarx" : fileName;
        pendingAnouarXExpectedLength = totalLength;
        pendingAnouarXExpectedChunks = totalChunks;
        pendingAnouarXNextChunk = 0;
        pendingAnouarXDocument = new StringBuilder(Math.min(totalLength, 256_000));
    }

    private void appendAnouarXTransferChunk(JSONObject payload) {
        String requestId = payload.optString("requestId");
        int index = payload.optInt("index", -1);
        String chunk = payload.optString("data");
        if (pendingAnouarXDocument == null
                || !requestId.equals(pendingAnouarXRequestId)
                || index != pendingAnouarXNextChunk
                || index >= pendingAnouarXExpectedChunks
                || chunk.isEmpty()
                || chunk.length() > 110_000
                || pendingAnouarXDocument.length() + chunk.length() > pendingAnouarXExpectedLength) {
            clearPendingAnouarXTransfer();
            sendAnouarXResult(requestId, "error", "تعذّر تجميع أجزاء وثيقة AnouarX؛ أعد التصدير.", "");
            return;
        }
        pendingAnouarXDocument.append(chunk);
        pendingAnouarXNextChunk++;
    }

    private void finishAnouarXTransfer(String requestId) {
        if (pendingAnouarXDocument == null
                || !requestId.equals(pendingAnouarXRequestId)
                || pendingAnouarXNextChunk != pendingAnouarXExpectedChunks
                || pendingAnouarXDocument.length() != pendingAnouarXExpectedLength) {
            clearPendingAnouarXTransfer();
            sendAnouarXResult(requestId, "error", "وصلت أجزاء وثيقة AnouarX ناقصة؛ أعد التصدير.", "");
            return;
        }
        String document = pendingAnouarXDocument.toString();
        String fileName = pendingAnouarXFileName;
        clearPendingAnouarXTransfer();
        completeAnouarXImport(requestId, fileName, document);
    }

    private void clearPendingAnouarXTransfer() {
        pendingAnouarXRequestId = null;
        pendingAnouarXFileName = null;
        if (pendingAnouarXDocument != null) {
            for (int i = 0; i < pendingAnouarXDocument.length(); i++) {
                pendingAnouarXDocument.setCharAt(i, '\0');
            }
            pendingAnouarXDocument = null;
        }
        pendingAnouarXExpectedLength = 0;
        pendingAnouarXExpectedChunks = 0;
        pendingAnouarXNextChunk = 0;
    }

    private void completeAnouarXImport(String requestId, String fileName, String documentJson) {
        if (requestId == null || requestId.isEmpty() || requestId.length() > 80
                || documentJson == null || documentJson.isEmpty()
                || documentJson.length() > MAX_ANOUARX_TRANSFER_CHARS) {
            sendAnouarXResult(requestId, "error", "بيانات وثيقة AnouarX غير مكتملة.", "");
            return;
        }
        final byte[] encryptedBytes = documentJson.getBytes(StandardCharsets.UTF_8);
        if (encryptedBytes.length == 0 || encryptedBytes.length > MAX_ANOUARX_DOCUMENT_BYTES) {
            java.util.Arrays.fill(encryptedBytes, (byte) 0);
            sendAnouarXResult(requestId, "error", "تجاوزت الوثيقة حد AnouarX المسموح.", "");
            return;
        }

        new Thread(() -> {
            try {
                JSONObject result = AnouarXLibraryStore.getInstance(this)
                        .importDocument(encryptedBytes, fileName);
                String itemId = result.getString("id");
                boolean repaired = result.optBoolean("repaired", false);
                boolean duplicate = result.optBoolean("duplicate", false);
                runOnUiThread(() -> {
                    sendAnouarXResult(
                            requestId,
                            "success",
                            repaired ? "أُصلحت النسخة المحلية من الوثيقة السليمة."
                                    : duplicate ? "العمل موجود بالفعل في مكتبة AnouarX."
                                    : "وصل العمل إلى مكتبة AnouarX المحلية.",
                            itemId
                    );
                    Toast.makeText(
                            this,
                            repaired ? "تم إصلاح نسخة AnouarX المحلية"
                                    : duplicate ? "العمل موجود في مكتبة AnouarX"
                                    : "أُضيف العمل إلى مكتبة AnouarX",
                            Toast.LENGTH_SHORT
                    ).show();
                });
            } catch (Exception error) {
                String message = error.getMessage() == null
                        ? "تعذّر إدخال العمل إلى مكتبة AnouarX؛ بقيت المفكرة كما هي."
                        : error.getMessage().replaceAll("[\\\\u0000-\\\\u001f\\\\u007f]", " ");
                if (message.length() > 220) message = message.substring(0, 220);
                final String safeMessage = message;
                runOnUiThread(() -> sendAnouarXResult(requestId, "error", safeMessage, ""));
            } finally {
                java.util.Arrays.fill(encryptedBytes, (byte) 0);
            }
        }, "AnouarX-TWA-import").start();
    }

    private void sendAnouarXResult(String requestId, String state, String message, String itemId) {
        JSONObject result = new JSONObject();
        try {
            result.put("type", "ANOUARX_IMPORT_RESULT");
            result.put("requestId", requestId == null ? "" : requestId);
            result.put("state", state);
            result.put("message", message == null ? "" : message);
            result.put("itemId", itemId == null ? "" : itemId);
        } catch (Exception error) {
            return;
        }
        postNativeMessage(result.toString());
    }

    static void sendStatus(String message, String state) {
        JSONObject value = new JSONObject();
        try {
            value.put("type", "ANWAR_ADHAN_STATUS");
            value.put("message", message);
            value.put("state", state);
        } catch (Exception ignored) {
            return;
        }
        postNativeMessage(value.toString());
    }

    private static void postNativeMessage(String message) {
        CustomTabsSession current = ACTIVE_SESSION;
        if (current != null) {
            try {
                current.postMessage(message, null);
            } catch (Exception error) {
                Log.w(TAG, "Unable to post status to the TWA page.", error);
            }
        }
    }

    private static volatile CustomTabsSession ACTIVE_SESSION;

    private void showLaunchError(String message) {
        Toast.makeText(this, message, Toast.LENGTH_LONG).show();
        finish();
    }

    @Override
    protected void onPause() {
        if (launchedTwa) returnedFromTwa = true;
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (launchedTwa && returnedFromTwa) finish();
    }

    @Override
    protected void onDestroy() {
        if (ACTIVE_SESSION == session) ACTIVE_SESSION = null;
        if (serviceBound) {
            try { unbindService(serviceConnection); } catch (Exception ignored) {}
            serviceBound = false;
        }
        super.onDestroy();
    }
}