package com.anwar.mofakira.twa;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONObject;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.Locale;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

final class AdhanSettingsStore {
    private static final String PREFS = "anwar_twa_adhan_v1";
    private static final String BLOB = "encrypted_state";
    private static final String KEY_ALIAS = "anwar_twa_adhan_aes_gcm_v1";
    private static final int MAX_EVENTS = 900;

    private AdhanSettingsStore() {}

    static synchronized boolean savePayload(Context context, JSONObject input) {
        try {
            JSONObject clean = new JSONObject();
            clean.put("enabled", input.optBoolean("enabled", false));
            clean.put("city", safe(input.optString("city", "Meknes"), "Meknes"));
            clean.put("country", safe(input.optString("country", "Morocco"), "Morocco"));
            clean.put("method", safe(input.optString("method", "21"), "21"));
            clean.put("school", "1".equals(input.optString("school")) ? "1" : "0");
            clean.put("timezone", safe(input.optString("timezone", "Africa/Casablanca"), "Africa/Casablanca"));
            clean.put("voice", "calm");
            double volume = input.optDouble("volume", 0.9);
            clean.put("volume", Double.isFinite(volume) ? Math.max(0.0, Math.min(1.0, volume)) : 0.9);

            JSONArray accepted = new JSONArray();
            JSONArray events = input.optJSONArray("events");
            if (events != null) {
                long now = System.currentTimeMillis();
                for (int i = 0; i < events.length() && accepted.length() < MAX_EVENTS; i++) {
                    JSONObject event = events.optJSONObject(i);
                    if (event == null) continue;
                    long timestamp = event.optLong("timestamp", -1L);
                    String key = event.optString("prayerKey", "");
                    String date = event.optString("date", "");
                    if (timestamp <= now - 60_000L || timestamp > now + 181L * 24L * 60L * 60L * 1000L || !isPrayer(key) || !date.matches("\\d{4}-\\d{2}-\\d{2}")) continue;
                    String name = prayerName(key);
                    accepted.put(new JSONObject()
                            .put("timestamp", timestamp)
                            .put("prayerKey", key)
                            .put("prayerName", name)
                            .put("date", date));
                }
            }
            clean.put("events", accepted);
            JSONObject previous = read(context);
            if (previous != null) clean.put("last_fired", previous.optString("last_fired", ""));
            return write(context, clean);
        } catch (Exception error) {
            return false;
        }
    }

    static synchronized JSONObject read(Context context) {
        try {
            String stored = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(BLOB, null);
            if (stored == null || stored.length() < 24 || stored.length() > 500_000) return null;
            byte[] combined = Base64.decode(stored, Base64.NO_WRAP);
            if (combined.length < 29) return null;
            ByteBuffer buffer = ByteBuffer.wrap(combined);
            byte[] iv = new byte[12];
            buffer.get(iv);
            byte[] ciphertext = new byte[buffer.remaining()];
            buffer.get(ciphertext);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, getKey(), new GCMParameterSpec(128, iv));
            return new JSONObject(new String(cipher.doFinal(ciphertext), StandardCharsets.UTF_8));
        } catch (Exception error) {
            return null;
        }
    }

    static synchronized boolean setLastFired(Context context, String eventId) {
        JSONObject state = read(context);
        if (state == null) return false;
        try {
            state.put("last_fired", safe(eventId, "").substring(0, Math.min(180, safe(eventId, "").length())));
            return write(context, state);
        } catch (Exception error) {
            return false;
        }
    }

    private static boolean write(Context context, JSONObject state) {
        try {
            byte[] plaintext = state.toString().getBytes(StandardCharsets.UTF_8);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, getKey());
            byte[] iv = cipher.getIV();
            byte[] encrypted = cipher.doFinal(plaintext);
            ByteBuffer combined = ByteBuffer.allocate(iv.length + encrypted.length);
            combined.put(iv).put(encrypted);
            String encoded = Base64.encodeToString(combined.array(), Base64.NO_WRAP);
            return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                    .edit().putString(BLOB, encoded).commit();
        } catch (Exception error) {
            return false;
        }
    }

    private static SecretKey getKey() throws Exception {
        KeyStore keyStore = KeyStore.getInstance("AndroidKeyStore");
        keyStore.load(null);
        if (keyStore.containsAlias(KEY_ALIAS)) {
            return (SecretKey) keyStore.getKey(KEY_ALIAS, null);
        }
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(
                KEY_ALIAS,
                KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                .setKeySize(256)
                .setRandomizedEncryptionRequired(true)
                .build());
        return generator.generateKey();
    }

    private static String safe(String value, String fallback) {
        String cleaned = value == null ? "" : value.trim();
        if (cleaned.isEmpty()) cleaned = fallback;
        return cleaned.length() > 90 ? cleaned.substring(0, 90) : cleaned;
    }

    private static boolean isPrayer(String key) {
        return "Fajr".equals(key) || "Dhuhr".equals(key) || "Asr".equals(key)
                || "Maghrib".equals(key) || "Isha".equals(key);
    }

    static String prayerName(String key) {
        switch (key) {
            case "Fajr": return "الفجر";
            case "Dhuhr": return "الظهر";
            case "Asr": return "العصر";
            case "Maghrib": return "المغرب";
            default: return "العشاء";
        }
    }
}