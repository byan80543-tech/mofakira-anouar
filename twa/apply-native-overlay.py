#!/usr/bin/env python3
"""Apply the reviewed native Android bridge overlay after each Bubblewrap generation."""

from pathlib import Path
import hashlib
import json
import shutil
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
TWA = ROOT / "twa"
APP = TWA / "app"
ANDROID_NS = "http://schemas.android.com/apk/res/android"
ET.register_namespace("android", ANDROID_NS)
A = lambda key: "{" + ANDROID_NS + "}" + key

PACKAGE = "com.anwar.mofakira.twa"
JAVA_DIR = APP / "src/main/java/com/anwar/mofakira/twa"
ASSET_DIR = APP / "src/main/assets"
OVERLAY = TWA / "native-overlay"

def require(path: Path) -> None:
    if not path.is_file() or path.stat().st_size == 0:
        raise SystemExit(f"Required generated/source file is missing: {path}")

def ensure_permission(root: ET.Element, name: str) -> None:
    if not any(node.tag == "uses-permission" and node.get(A("name")) == name for node in root):
        ET.SubElement(root, "uses-permission", {A("name"): name})

def ensure_component(parent: ET.Element, tag: str, name: str, attrs: dict) -> None:
    for node in parent.findall(tag):
        if node.get(A("name")) == name:
            for key, value in attrs.items():
                node.set(A(key), value)
            return
    ET.SubElement(parent, tag, {A("name"): name, **{A(k): v for k, v in attrs.items()}})

def main() -> None:
    manifest_path = APP / "src/main/AndroidManifest.xml"
    gradle_path = APP / "build.gradle"
    require(manifest_path)
    require(gradle_path)
    twa_config = json.loads((TWA / "twa-manifest.json").read_text(encoding="utf-8"))
    if twa_config.get("enableNotifications") is not True:
        raise SystemExit("TWA notification delegation must be enabled for the explicit Android permission flow.")
    for filename in (
        "LauncherActivity.java",
        "AdhanSettingsStore.java",
        "AdhanAlarmScheduler.java",
        "AdhanAlarmReceiver.java",
        "AdhanPlaybackService.java",
        "AdhanBootReceiver.java",
        "AdhanPermissionActivity.java",
    ):
        source = OVERLAY / filename
        require(source)
        JAVA_DIR.mkdir(parents=True, exist_ok=True)
        shutil.copy2(source, JAVA_DIR / filename)

    # Package the same AnouarX reader and encrypted local catalogue into the
    # original-site TWA. This keeps the TWA path on the same format, crypto
    # implementation, integrity checks and reader UI as the Memo APK.
    anouarx_source = OVERLAY / "anouarx"
    anouarx_java = anouarx_source
    anouarx_assets = anouarx_source
    destination = APP / "src/main/java/com/anwar/anwarx"
    destination.mkdir(parents=True, exist_ok=True)
    reader_source = anouarx_java / "MainActivity.java"
    require(reader_source)
    shutil.copy2(reader_source, destination / "MainActivity.java")
    # The storage-only module remains the single source for encrypted catalogue code.
    library_source = ROOT / "android/anouarx-standalone/src/main/java/com/anwar/anwarx/AnouarXLibraryStore.java"
    require(library_source)
    shutil.copy2(library_source, destination / "AnouarXLibraryStore.java")

    ASSET_DIR.mkdir(parents=True, exist_ok=True)
    for filename in ("index.html", "styles.css", "anwarx.js", "library.js"):
        source = anouarx_assets / filename
        require(source)
        shutil.copy2(source, ASSET_DIR / filename)
    shutil.copy2(ROOT / "vault-crypto.js", ASSET_DIR / "vault-crypto.js")

    styles_source = anouarx_source / "styles.xml"
    require(styles_source)
    values_dir = APP / "src/main/res/values"
    values_dir.mkdir(parents=True, exist_ok=True)
    shutil.copy2(styles_source, values_dir / "anouarx_styles.xml")

    audio = ROOT / "assets/adhan/beautiful-adhan.ogg"
    require(audio)
    digest = hashlib.sha1(audio.read_bytes()).hexdigest()
    if audio.stat().st_size != 1_229_032 or digest != "a1fa4fd942401922c5c3301816384aae86956522":
        raise SystemExit("Bundled local adhan asset failed its pinned size/SHA-1 verification.")
    ASSET_DIR.mkdir(parents=True, exist_ok=True)
    shutil.copy2(audio, ASSET_DIR / "beautiful-adhan.ogg")

    tree = ET.parse(manifest_path)
    manifest = tree.getroot()
    app = manifest.find("application")
    if app is None:
        raise SystemExit("Bubblewrap generated manifest has no application element.")
    # The encrypted library and documents are device-local; do not send their
    # private app files through Android cloud/device backup.
    app.set(A("allowBackup"), "false")
    app.set(A("fullBackupContent"), "false")
    app.set(A("usesCleartextTraffic"), "false")

    queries = manifest.find("queries")
    if queries is None:
        queries = ET.Element("queries")
        manifest.insert(list(manifest).index(app), queries)
    has_custom_tabs_query = any(
        action.get(A("name")) == "android.support.customtabs.action.CustomTabsService"
        for intent in queries.findall("intent")
        for action in intent.findall("action")
    )
    if not has_custom_tabs_query:
        intent = ET.SubElement(queries, "intent")
        ET.SubElement(intent, "action", {
            A("name"): "android.support.customtabs.action.CustomTabsService",
        })

    for permission in (
        "android.permission.INTERNET",
        "android.permission.POST_NOTIFICATIONS",
        "android.permission.SCHEDULE_EXACT_ALARM",
        "android.permission.RECEIVE_BOOT_COMPLETED",
        "android.permission.WAKE_LOCK",
        "android.permission.FOREGROUND_SERVICE",
        "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK",
    ):
        ensure_permission(manifest, permission)

    ensure_component(app, "service", "androidx.browser.customtabs.PostMessageService", {
        "exported": "true",
    })
    ensure_component(app, "service", ".DelegationService", {
        "enabled": "true",
        "exported": "true",
    })
    ensure_component(app, "activity", "com.google.androidbrowserhelper.trusted.NotificationPermissionRequestActivity", {})
    ensure_component(app, "service", ".AdhanPlaybackService", {
        "enabled": "true",
        "exported": "false",
        "stopWithTask": "false",
        "foregroundServiceType": "mediaPlayback",
    })
    ensure_component(app, "receiver", ".AdhanAlarmReceiver", {
        "enabled": "true",
        "exported": "false",
    })
    boot = None
    for node in app.findall("receiver"):
        if node.get(A("name")) == ".AdhanBootReceiver":
            boot = node
            break
    if boot is None:
        boot = ET.SubElement(app, "receiver", {
            A("name"): ".AdhanBootReceiver",
            A("enabled"): "true",
            A("exported"): "false",
        })
    filters = [node for node in boot.findall("intent-filter")]
    if not filters:
        intent_filter = ET.SubElement(boot, "intent-filter")
        for action in (
            "android.intent.action.BOOT_COMPLETED",
            "android.intent.action.TIME_SET",
            "android.intent.action.TIMEZONE_CHANGED",
            "android.intent.action.DATE_CHANGED",
            "android.intent.action.MY_PACKAGE_REPLACED",
            "android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED",
        ):
            ET.SubElement(intent_filter, "action", {A("name"): action})

    ensure_component(app, "activity", ".AdhanPermissionActivity", {
        "exported": "false",
        "excludeFromRecents": "true",
        "theme": "@android:style/Theme.Material.Light.Dialog.Alert",
    })

    # AnouarX is a private reader inside this TWA package, not another launcher
    # application. It is opened either by an internal item ID or a verified app
    # deep link after the encrypted document has been stored locally.
    ensure_component(app, "activity", "com.anwar.anwarx.MainActivity", {
        "exported": "true",
        "theme": "@style/AnouarXTheme",
        "configChanges": "keyboard|keyboardHidden|orientation|screenSize",
        "windowSoftInputMode": "adjustResize",
    })
    anouarx_activity = next(
        node for node in app.findall("activity")
        if node.get(A("name")) == "com.anwar.anwarx.MainActivity"
    )
    has_open_filter = any(
        any(action.get(A("name")) == "android.intent.action.VIEW" for action in item.findall("action"))
        and any(category.get(A("name")) == "android.intent.category.DEFAULT" for category in item.findall("category"))
        for item in anouarx_activity.findall("intent-filter")
    )
    if not has_open_filter:
        intent_filter = ET.SubElement(anouarx_activity, "intent-filter")
        ET.SubElement(intent_filter, "action", {A("name"): "android.intent.action.VIEW"})
        ET.SubElement(intent_filter, "category", {A("name"): "android.intent.category.DEFAULT"})
        ET.SubElement(intent_filter, "category", {A("name"): "android.intent.category.BROWSABLE"})
        for mime_type in (
            "application/vnd.anouarx.document+json",
            "application/vnd.anwar.paper+json",
            "application/json",
        ):
            ET.SubElement(intent_filter, "data", {
                A("scheme"): "content",
                A("mimeType"): mime_type,
            })
    has_library_link = any(
        any(action.get(A("name")) == "android.intent.action.VIEW" for action in item.findall("action"))
        and any(data.get(A("scheme")) == "anouarx" and data.get(A("host")) == "open"
                for data in item.findall("data"))
        for item in anouarx_activity.findall("intent-filter")
    )
    if not has_library_link:
        intent_filter = ET.SubElement(anouarx_activity, "intent-filter")
        ET.SubElement(intent_filter, "action", {A("name"): "android.intent.action.VIEW"})
        ET.SubElement(intent_filter, "category", {A("name"): "android.intent.category.DEFAULT"})
        ET.SubElement(intent_filter, "category", {A("name"): "android.intent.category.BROWSABLE"})
        ET.SubElement(intent_filter, "data", {
            A("scheme"): "anouarx",
            A("host"): "open",
        })

    ET.indent(tree, space="    ")
    tree.write(manifest_path, encoding="utf-8", xml_declaration=True)

    gradle = gradle_path.read_text(encoding="utf-8")
    dependencies = (
        "implementation 'androidx.browser:browser:1.8.0'",
        "implementation 'androidx.webkit:webkit:1.13.0'",
    )
    marker = "dependencies {"
    if marker not in gradle:
        raise SystemExit("Bubblewrap Gradle file has no dependencies block.")
    for dependency in dependencies:
        artifact = dependency.split("'")[1].split(":")[1]
        if artifact not in gradle:
            gradle = gradle.replace(marker, marker + "\n    " + dependency, 1)
    gradle_path.write_text(gradle, encoding="utf-8")

    # Ensure the TWA entry point is the message-aware launcher, not Bubblewrap's
    # default launcher whose CustomTabsSession is inaccessible to app code.
    launcher = (JAVA_DIR / "LauncherActivity.java").read_text(encoding="utf-8")
    if "requestPostMessageChannel" not in launcher or "ANWAR_ADHAN_SETTINGS" not in launcher:
        raise SystemExit("Native TWA launcher overlay is incomplete.")
    if "ANOUARX_IMPORT_BEGIN" not in launcher or "ANOUARX_IMPORT_CHUNK" not in launcher:
        raise SystemExit("Native TWA AnouarX chunked document bridge is incomplete.")
    anouarx_java_dir = APP / "src/main/java/com/anwar/anwarx"
    if not (anouarx_java_dir / "MainActivity.java").is_file():
        raise SystemExit("Embedded AnouarX reader Activity is missing from the TWA package.")
    if not (anouarx_java_dir / "AnouarXLibraryStore.java").is_file():
        raise SystemExit("Embedded AnouarX encrypted catalogue is missing from the TWA package.")
    if not (ASSET_DIR / "index.html").is_file() or not (ASSET_DIR / "vault-crypto.js").is_file():
        raise SystemExit("Embedded AnouarX reader assets or shared crypto implementation are missing.")
    manifest_text = ET.tostring(manifest, encoding="unicode")
    if "android.support.customtabs.action.CustomTabsService" not in manifest_text:
        raise SystemExit("Package-visibility query for the Custom Tabs provider is missing.")
    if not any(
        node.tag == "service" and node.get(A("name")) == "androidx.browser.customtabs.PostMessageService"
        and node.get(A("exported")) == "true"
        for node in app.findall("service")
    ):
        raise SystemExit("The exported AndroidX PostMessageService is missing.")
    delegation = next((
        node for node in app.findall("service")
        if node.get(A("name")) == ".DelegationService"
    ), None)
    if delegation is None or delegation.get(A("enabled")) != "true" or delegation.get(A("exported")) != "true":
        raise SystemExit("Bubblewrap notification DelegationService must be enabled and exported.")
    if not any(
        action.get(A("name")) == "android.support.customtabs.trusted.TRUSTED_WEB_ACTIVITY_SERVICE"
        for intent_filter in delegation.findall("intent-filter")
        for action in intent_filter.findall("action")
    ):
        raise SystemExit("TWA notification delegation intent filter is missing.")
    if not any(
        node.tag == "activity" and node.get(A("name")) == "com.google.androidbrowserhelper.trusted.NotificationPermissionRequestActivity"
        for node in app.findall("activity")
    ):
        raise SystemExit("TWA native notification permission request activity is missing.")
    print("Native TWA overlay applied: secure postMessage bridge, embedded AnouarX reader/library, encrypted settings, exact-alarm scheduling and local playback.")
    print("Package identity and original launch URL remain controlled by twa-manifest.json.")

if __name__ == "__main__":
    main()
