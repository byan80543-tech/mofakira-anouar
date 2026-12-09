import test from "node:test";
import assert from "node:assert/strict";
import {
  PROSODY_VOICE_MAX_BYTES,
  PROSODY_VOICE_PRESETS,
  validateProsodyVoiceClip
} from "./anwar-prosody-voices.js";

const sample = {
  name: "kamil-recitation.mp3",
  type: "audio/mpeg",
  size: 128 * 1024
};

test("a human voice file is rejected until the user confirms ownership or permission", () => {
  const result = validateProsodyVoiceClip(sample, false, "المؤدي");
  assert.equal(result.valid, false);
  assert.equal(result.code, "PERMISSION_REQUIRED");
});

test("a permitted audio recording with source attribution can be saved locally", () => {
  const result = validateProsodyVoiceClip(sample, true, "تسجيل خاص بمفكرة أنوار");
  assert.equal(result.valid, true);
  assert.equal(result.code, "OK");
});

test("the voice library rejects non-audio and oversized files", () => {
  const wrongType = validateProsodyVoiceClip(
    { name: "track.mp3", type: "text/html", size: 1024 },
    true,
    "مصدر مأذون"
  );
  assert.equal(wrongType.valid, false);
  assert.equal(wrongType.code, "UNSUPPORTED_MEDIA");

  const oversized = validateProsodyVoiceClip(
    { ...sample, size: PROSODY_VOICE_MAX_BYTES + 1 },
    true,
    "مصدر مأذون"
  );
  assert.equal(oversized.valid, false);
  assert.equal(oversized.code, "FILE_TOO_LARGE");
});

test("voice clips require a source or permission reference", () => {
  const result = validateProsodyVoiceClip(sample, true, "");
  assert.equal(result.valid, false);
  assert.equal(result.code, "ATTRIBUTION_REQUIRED");
});

test("voice changer presets use real audio playback at defined rates", () => {
  assert.equal(PROSODY_VOICE_PRESETS.natural.playbackRate, 1);
  assert.equal(PROSODY_VOICE_PRESETS.deeper.playbackRate, 0.9);
  assert.equal(PROSODY_VOICE_PRESETS.lighter.playbackRate, 1.08);
});
