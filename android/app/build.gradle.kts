import java.security.MessageDigest

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}

val releaseCertificateSha256 = providers.environmentVariable("ANWAR_RELEASE_CERT_SHA256")
    .orNull.orEmpty().trim().lowercase()
if (releaseCertificateSha256.isNotEmpty() &&
    !Regex("^[0-9a-f]{64}$").matches(releaseCertificateSha256)
) {
    throw GradleException("ANWAR_RELEASE_CERT_SHA256 must be a 64-character SHA-256 fingerprint.")
}

// CI may set this flag to add the isolated Runtime Witness and instrumentation
// fixtures to the already-minified Release variant for non-published validation.
// Official Release builds always use R8 and resource shrinking.
val enableR8ReleaseCandidate = providers.gradleProperty("enableR8ReleaseCandidate")
    .map { value ->
        value.toBooleanStrictOrNull()
            ?: throw GradleException("enableR8ReleaseCandidate must be true or false.")
    }
    .orElse(false)
    .get()

/*
 * A signed R8 upgrade candidate may use a temporary versionCode greater than
 * the currently published APK. This override is candidate-only and never
 * changes the official Golden versionCode used by normal Release builds.
 */
val r8CandidateVersionCode = providers.gradleProperty("r8CandidateVersionCode")
    .map { value ->
        value.toIntOrNull()?.takeIf { it > 0 }
            ?: throw GradleException("r8CandidateVersionCode must be a positive integer.")
    }
    .orNull
if (r8CandidateVersionCode != null && !enableR8ReleaseCandidate) {
    throw GradleException("r8CandidateVersionCode is valid only for an R8 Release candidate.")
}
if (r8CandidateVersionCode != null && r8CandidateVersionCode <= 99) {
    throw GradleException("r8CandidateVersionCode must exceed the official Golden versionCode 99.")
}
android {
    namespace = "com.anwar.mofakira"
    buildFeatures {
        compose = true
        buildConfig = true
    }
    compileSdk = 36
    ndkVersion = "27.2.12479018"
    // CI selects the hardened target when running the isolated R8 instrumentation suite.
    testBuildType = providers.gradleProperty("androidTestBuildType").orElse("debug").get()
    defaultConfig {
        applicationId = "com.anwar.mofakira"
        minSdk = 23
        targetSdk = 35
        versionCode = 99
        versionName = "0.10.80"
        buildConfigField("String", "EXPECTED_SIGNING_CERT_SHA256", "\"\"")
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        // Apply any explicit CI instrumentation filter through the Android
        // Gradle DSL for focused Hardened and signed Release candidate runs.
        // A plain -P property is not forwarded to AndroidJUnitRunner.
        val releaseCandidateTestFilter = providers.gradleProperty(
            "android.testInstrumentationRunnerArguments.class"
        ).orNull?.trim().orEmpty()
        if (releaseCandidateTestFilter.isNotEmpty()) {
            testInstrumentationRunnerArguments["class"] = releaseCandidateTestFilter
        }
    }
    signingConfigs {
        create("release") {
            val keystorePath = System.getenv("ANWAR_RELEASE_KEYSTORE_PATH")
            val releasePassword = System.getenv("ANWAR_RELEASE_PASSWORD")
            if (!keystorePath.isNullOrBlank() && !releasePassword.isNullOrBlank()) {
                storeFile = file(keystorePath)
                storePassword = releasePassword
                keyAlias = "anwar-release"
                keyPassword = releasePassword
            }
        }
    }
    buildTypes {
        getByName("debug") {
            // Previews are kept apart from the production app and earlier previews.
            applicationIdSuffix = ".preview.nativecompose.v3"
            versionNameSuffix = "-preview"
        }
        getByName("release") {
            // All public updates must retain this one private signing key forever.
            signingConfig = signingConfigs.getByName("release")
            buildConfigField("String", "EXPECTED_SIGNING_CERT_SHA256", "\"$releaseCertificateSha256\"")
            // R8 and resource shrinking are now the official Release defaults.
            // The candidate flag below adds only the isolated proof/test sources.
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            if (enableR8ReleaseCandidate) {
                // The separate instrumentation APK calls this exact ABI by name.
                // Keep it only for the signed candidate, never for a normal public Release.
                proguardFiles(rootProject.file("../r8-witness-lab/proguard-r8-release-candidate.pro"))
                // AndroidJUnitRunner loads tracing from the target process during
                // Release instrumentation. Preserve it only in this non-published candidate.
                proguardFiles(file("proguard-rules-hardened-test-runtime.pro"))
            }
            testProguardFiles += file("proguard-android-test-rules.pro")
        }
        create("hardened") {
            // Isolated R8 validation variant: never used for public updates.
            initWith(getByName("release"))
            // Keep the production certificate pin out of this non-production variant.
            buildConfigField("String", "EXPECTED_SIGNING_CERT_SHA256", "\"\"")
            applicationIdSuffix = ".hardened"
            versionNameSuffix = "-hardened"
            signingConfig = signingConfigs.getByName("debug")
            isDebuggable = false
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            // AndroidJUnitRunner shares the target process class loader. Keep its
            // otherwise-unused runtime dependencies only in this isolated test app.
            proguardFiles(file("proguard-rules-hardened-test-runtime.pro"))
            // The hardened instrumentation APK is independently minified.
            // Apply the runner-only rules here as well as on Release so
            // AndroidX Test's runtime tracing dependency survives test-APK R8.
            testProguardFiles += file("proguard-android-test-rules.pro")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlin {
        compilerOptions {
            jvmTarget.set(org.jetbrains.kotlin.gradle.dsl.JvmTarget.JVM_17)
        }
    }
}
// Validate and stage the exact full-notebook artwork supplied for the Golden launcher.
val launcherArtworkRoot = rootProject.projectDir.resolve("launcher-assets")
val legacyLauncherArtwork = launcherArtworkRoot.resolve("ic_launcher_user_selected.webp")
val adaptiveLauncherArtwork = launcherArtworkRoot.resolve("ic_launcher_adaptive_foreground.webp")
val launcherArtworkResources = layout.buildDirectory.dir("generated/launcher-artwork-res")
val legacyLauncherOutput = launcherArtworkResources.map {
    it.file("drawable-nodpi/ic_launcher_user_selected.webp")
}
val adaptiveLauncherOutput = launcherArtworkResources.map {
    it.file("drawable-nodpi/ic_launcher_adaptive_foreground.webp")
}
val prepareLauncherArtwork = tasks.register("prepareLauncherArtwork") {
    group = "build"
    description = "Verify and stage the full, adaptive-safe Golden launcher artwork."
    inputs.files(legacyLauncherArtwork, adaptiveLauncherArtwork)
    outputs.files(legacyLauncherOutput, adaptiveLauncherOutput)
    doLast {
        fun verifyArtwork(file: java.io.File, expectedSize: Int, expectedSha256: String) {
            if (!file.isFile) throw GradleException("Missing approved launcher artwork: ${file.name}")
            val bytes = file.readBytes()
            val sha256 = MessageDigest.getInstance("SHA-256")
                .digest(bytes)
                .joinToString("") { byte -> "%02x".format(byte.toInt() and 0xff) }
            val isWebp = bytes.size == expectedSize &&
                bytes.copyOfRange(0, 4).toString(Charsets.US_ASCII) == "RIFF" &&
                bytes.copyOfRange(8, 12).toString(Charsets.US_ASCII) == "WEBP"
            if (!isWebp || sha256 != expectedSha256) {
                throw GradleException("Launcher artwork integrity check failed: ${file.name}")
            }
        }
        verifyArtwork(
            legacyLauncherArtwork,
            4648,
            "b3ca4c2669d2102a175c2d1eb297a8fac0f6b32af3b61c416eb69a6a09aded95"
        )
        verifyArtwork(
            adaptiveLauncherArtwork,
            2032,
            "16bbe81d35b95af00a5e0e945d91d5b2bef1e1201391f18875dcdcb57a36d429"
        )
        val legacyOutput = legacyLauncherOutput.get().asFile
        val adaptiveOutput = adaptiveLauncherOutput.get().asFile
        legacyOutput.parentFile.mkdirs()
        adaptiveOutput.parentFile.mkdirs()
        legacyOutput.writeBytes(legacyLauncherArtwork.readBytes())
        adaptiveOutput.writeBytes(adaptiveLauncherArtwork.readBytes())
    }
}

android.sourceSets.getByName("main").res.srcDir(launcherArtworkResources)

dependencies {
    implementation(project(":shared-core"))
    val composeBom = platform("androidx.compose:compose-bom:2026.06.01")
    implementation(composeBom)
    implementation("androidx.activity:activity-compose:1.13.0")
    implementation("androidx.lifecycle:lifecycle-viewmodel-ktx:2.10.0")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.10.0")
    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.11.0")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    debugImplementation("androidx.compose.ui:ui-tooling")

    implementation("androidx.core:core-ktx:1.16.0")
    implementation("androidx.biometric:biometric:1.1.0")
    implementation("androidx.javascriptengine:javascriptengine:1.1.1")
    implementation("androidx.work:work-runtime-ktx:2.10.1")
    implementation("androidx.media3:media3-exoplayer:1.11.1")
    implementation("androidx.media3:media3-session:1.11.1")
    implementation("com.google.zxing:core:3.5.4")
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.jetbrains.kotlinx:kotlinx-coroutines-test:1.11.0")
    // JVM unit tests need a real org.json implementation; Android's SDK stubs throw at runtime.
    testImplementation("org.json:json:20240303")
    androidTestImplementation("androidx.test:core:1.7.0")
    androidTestImplementation("androidx.test.ext:junit:1.3.0")
    androidTestImplementation("androidx.test:runner:1.7.0")
    // AndroidX Test Runner resolves Trace while starting instrumentation under R8.
    androidTestImplementation("androidx.tracing:tracing:1.2.0")
}


val verifyReleaseSigningPin = tasks.register("verifyReleaseSigningPin") {
    group = "verification"
    description = "Require the official release certificate fingerprint to be embedded in production builds."
    doLast {
        if (!Regex("^[0-9a-f]{64}$").matches(releaseCertificateSha256)) {
            throw GradleException(
                "Production Release requires ANWAR_RELEASE_CERT_SHA256 from the persistent signing keystore."
            )
        }
    }
}

// The Rust JNI core is packaged into Debug and the isolated hardened validation
// variant. Public Release packaging remains unchanged in this integration stage.
val nativeCoreRoot = rootProject.projectDir.resolve("native-core")
val nativeCoreJniLibs = layout.buildDirectory.dir("generated/native-core-jniLibs")
val buildNativeCoreForAndroid = tasks.register<Exec>("buildNativeCoreForAndroid") {
    group = "build"
    description = "Build the isolated Rust JNI core for Debug and hardened validation ABIs."
    inputs.file(nativeCoreRoot.resolve("Cargo.toml"))
    inputs.file(nativeCoreRoot.resolve("Cargo.lock"))
    inputs.file(nativeCoreRoot.resolve("rust-toolchain.toml"))
    inputs.dir(nativeCoreRoot.resolve("src"))
    outputs.dir(nativeCoreJniLibs)
    workingDir(nativeCoreRoot)
    environment(
        "CARGO_TARGET_DIR",
        layout.buildDirectory.dir("native-core-target").get().asFile.absolutePath
    )
    doFirst {
        val outputDirectory = nativeCoreJniLibs.get().asFile
        outputDirectory.mkdirs()
        commandLine(
            "cargo", "ndk",
            "-t", "arm64-v8a",
            "-t", "armeabi-v7a",
            "-t", "x86_64",
            "-t", "x86",
            "-o", outputDirectory.absolutePath,
            "build",
            "--release",
            "--locked"
        )
    }
}

android.sourceSets.getByName("debug").jniLibs.srcDir(nativeCoreJniLibs)
android.sourceSets.getByName("hardened").jniLibs.srcDir(nativeCoreJniLibs)
// Generated R8 witness evidence is packaged only into the non-production hardened APK.
android.sourceSets.getByName("hardened").assets.srcDir(
    layout.buildDirectory.dir("generated/r8-witness/hardened-assets")
)

// The signed Release candidate borrows only the hardened witness/probe sources.
// This source-set wiring exists only when CI explicitly enables the candidate;
// ordinary Release builds never package the witness, fixture, host activity, or
// generated evidence. R8 remains enabled in both paths.
if (enableR8ReleaseCandidate) {
    android.sourceSets.getByName("release").apply {
        java.srcDir("src/hardened/java")
        res.srcDir("src/hardened/res")
        manifest.srcFile("src/hardened/AndroidManifest.xml")
        jniLibs.srcDir(nativeCoreJniLibs)
        assets.srcDir(layout.buildDirectory.dir("generated/r8-witness/release-assets"))
    }
    android.sourceSets.getByName("testRelease").java.srcDir("src/testHardened/java")
    android.sourceSets.getByName("androidTestRelease").java.srcDir("src/androidTestHardened/java")
}
// Android Gradle Plugin may register variant lifecycle tasks after this
// script has begun configuring. Match lazily so Debug and hardened tasks are
// wired regardless of plugin registration order.
tasks.configureEach {
    if (name == "preDebugBuild" || name == "preHardenedBuild") {
        dependsOn(buildNativeCoreForAndroid)
    }
    if (name == "preReleaseBuild") {
        dependsOn(verifyReleaseSigningPin)
        if (enableR8ReleaseCandidate) {
            dependsOn(buildNativeCoreForAndroid)
        }
    }
}

// Keep a dedicated instrumentation target for R8/JNI validation without
// changing the production Release build type.
androidComponents {
    beforeVariants(selector().withBuildType("hardened")) { variantBuilder ->
        variantBuilder.enableAndroidTest = true
    }
    if (enableR8ReleaseCandidate) {
        beforeVariants(selector().withBuildType("release")) { variantBuilder ->
            variantBuilder.enableAndroidTest = true
        }
    }
    if (enableR8ReleaseCandidate && r8CandidateVersionCode != null) {
        onVariants(selector().withBuildType("release")) { variant ->
            variant.outputs.forEach { output ->
                output.versionCode.set(r8CandidateVersionCode)
            }
        }
    }
}

// Android stages only the canonical prosody computation modules. The source
// modules stay under build/ and are bundled into one headless engine asset;
// no website page, HTML, CSS, or loose browser runtime is packaged.
val anwarSourceRoot = rootProject.projectDir.parentFile
val nativeProsodySources = layout.buildDirectory.dir("native-prosody-source")
val nativeProsodyBundle = layout.buildDirectory.dir("generated/native-prosody-assets")

/**
 * Bundle the verified, full recorded adhan in the exact APK asset path used
 * by VoiceCache. The source stays canonical at repository assets/adhan.
 */
val nativeAdhanAssets = layout.buildDirectory.dir("generated/native-adhan-assets")
val syncNativeAdhanAssets = tasks.register<Sync>("syncNativeAdhanAssets") {
    from(anwarSourceRoot.resolve("assets/adhan/beautiful-adhan.ogg")) {
        into("www/assets/adhan")
    }
    into(nativeAdhanAssets)
}

android.sourceSets.getByName("main").assets.srcDir(nativeAdhanAssets)

val syncNativeProsodySources = tasks.register<Sync>("syncNativeProsodySources") {
    from(anwarSourceRoot.resolve("prosody")) {
        include("*.js")
        include("meters/*.js")
    }
    into(nativeProsodySources)
}

val bundleNativeProsodyEngine = tasks.register<Exec>("bundleNativeProsodyEngine") {
    dependsOn(syncNativeProsodySources)
    workingDir(anwarSourceRoot)
    inputs.dir(nativeProsodySources)
    inputs.file(anwarSourceRoot.resolve("scripts/build-native-prosody-bundle.mjs"))
    outputs.file(nativeProsodyBundle.map { it.file("native-prosody-engine.js") })
    doFirst {
        commandLine(
            "node",
            "scripts/build-native-prosody-bundle.mjs",
            nativeProsodySources.get().asFile.absolutePath,
            nativeProsodyBundle.get().asFile.absolutePath
        )
    }
}

android.sourceSets.getByName("main").assets.srcDir(nativeProsodyBundle)

val nativeClockCatalogFile = layout.buildDirectory.file(
    "generated/native-clock-assets/prosody-clock-catalog.json"
)
val exportNativeProsodyClockCatalog = tasks.register<Exec>("exportNativeProsodyClockCatalog") {
    workingDir(anwarSourceRoot)
    inputs.dir(anwarSourceRoot.resolve("prosody"))
    inputs.file(anwarSourceRoot.resolve("scripts/export-native-prosody-clock-catalog.mjs"))
    outputs.file(nativeClockCatalogFile)
    doFirst {
        commandLine(
            "node",
            "scripts/export-native-prosody-clock-catalog.mjs",
            nativeClockCatalogFile.get().asFile.absolutePath
        )
    }
}

android.sourceSets.getByName("main").assets.srcDir(
    layout.buildDirectory.dir("generated/native-clock-assets")
)

val generateNativeAdhkarCatalog = tasks.register<Exec>("generateNativeAdhkarCatalog") {
    workingDir(anwarSourceRoot)
    inputs.file(anwarSourceRoot.resolve("official-adhkar.js"))
    inputs.file(anwarSourceRoot.resolve("scripts/generate-native-adhkar-catalog.mjs"))
    outputs.file(anwarSourceRoot.resolve("android/app/src/main/assets/official-adhkar.json"))
    commandLine("node", "scripts/generate-native-adhkar-catalog.mjs")
}

tasks.named("preBuild").configure {
    dependsOn(syncNativeAdhanAssets)
    dependsOn(bundleNativeProsodyEngine)
    dependsOn(exportNativeProsodyClockCatalog)
    dependsOn(generateNativeAdhkarCatalog)
    dependsOn(prepareLauncherArtwork)
}
