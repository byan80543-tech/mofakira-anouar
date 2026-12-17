import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

async function source(path) {
  return readFile(new URL(path, import.meta.url), "utf8");
}

test("ساعة أنوار في Android تشغّل وحدة الساعة العروضية المشتركة", async () => {
  const [page, activity, pagesBuilder] = await Promise.all([
    source("../prosody/native-clock.html"),
    source("../android/app/src/main/java/com/anwar/mofakira/NativeProsodyClockActivity.kt"),
    source("./build-cloudflare-pages.sh")
  ]);

  assert.match(page, /import\([\s\S]*?\.\/anwar-prosody-clock\.js\?/u);
  assert.match(page, /clockModule\.mountProsodyClock\(root\)/u);
  assert.match(page, /clockState = "mounted"/u);
  assert.match(page, /report\(error\)/u);
  assert.match(activity, /CLOCK_PAGE_PATH = "\/assets\/www\/prosody\/native-clock\.html"/u);
  assert.match(activity, /WebViewAssetLoader/u);
  assert.match(activity, /domStorageEnabled = true/u);
  assert.match(pagesBuilder, /prosody\/native-clock\.html/u);
});

test("مدخل الساعة من الشاشة الرئيسية ومحرر الكتابة مسجل داخل التطبيق", async () => {
  const [main, home, writing, manifest] = await Promise.all([
    source("../android/app/src/main/java/com/anwar/mofakira/MainActivity.kt"),
    source("../android/app/src/main/java/com/anwar/mofakira/NativeHomeScreen.kt"),
    source("../android/app/src/main/java/com/anwar/mofakira/NativeWritingActivity.kt"),
    source("../android/app/src/main/AndroidManifest.xml")
  ]);

  assert.match(main, /onOpenProsodyClock = \{ open\(NativeProsodyClockActivity::class\.java\) \}/u);
  assert.match(home, /title = "ساعة العقارب العروضية"/u);
  assert.match(home, /onClick = onOpenProsodyClock/u);
  assert.match(writing, /onOpenProsodyClock = \{ startActivity\(Intent\(this, NativeProsodyClockActivity::class\.java\)\) \}/u);
  assert.match(writing, /Text\("ساعة العقارب العروضية"\)/u);
  assert.match(manifest, /android:name="\.NativeProsodyClockActivity"[\s\S]*?android:exported="false"/u);
});

test("واجهة الساعة لا تعرض محرك ويب بعيدًا ولا تسمح بمغادرة أصول التطبيق", async () => {
  const activity = await source("../android/app/src/main/java/com/anwar/mofakira/NativeProsodyClockActivity.kt");

  assert.match(activity, /allowFileAccess = false/u);
  assert.match(activity, /allowContentAccess = false/u);
  assert.match(activity, /MIXED_CONTENT_NEVER_ALLOW/u);
  assert.match(activity, /private fun isAllowedLocalPage\(uri: Uri\)/u);
  assert.match(activity, /uri\.host == SITE_HOST/u);
  assert.match(activity, /PACKAGED_WEB_PATH/u);
  assert.match(activity, /assetLoader\.shouldInterceptRequest\(uri\)/u);
  assert.match(activity, /else \{\s*null\s*\}/u);
  assert.match(activity, /shouldOverrideUrlLoading/);
  assert.match(activity, /!isAllowedLocalPage\(request\.url\)/u);
});
