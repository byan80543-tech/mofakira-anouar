plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}
android {
    namespace = "com.anwar.mofakira"
    buildFeatures {
        compose = true
        buildConfig = true
    }
    compileSdk = 36
    defaultConfig {
        applicationId = "com.anwar.mofakira"
        minSdk = 23
        targetSdk = 35
        versionCode = 23
        versionName = "0.10.4"
    }
    signingConfigs {
        create("release") {
            val keystorePath = System.getenv("ANWAR_RELEASE_KEYSTORE_PATH")
            if (!keystorePath.isNullOrBlank()) {
                storeFile = file(keystorePath)
                storePassword = System.getenv("ANWAR_RELEASE_STORE_PASSWORD")
                keyAlias = System.getenv("ANWAR_RELEASE_KEY_ALIAS")
                keyPassword = System.getenv("ANWAR_RELEASE_KEY_PASSWORD")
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
dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2026.06.01")
    implementation(composeBom)
    implementation("androidx.activity:activity-compose:1.13.0")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    debugImplementation("androidx.compose.ui:ui-tooling")

    implementation("androidx.core:core-ktx:1.16.0")
    implementation("androidx.biometric:biometric:1.1.0")
    implementation("androidx.webkit:webkit:1.13.0")
    implementation("androidx.work:work-runtime-ktx:2.10.1")
    implementation("androidx.media3:media3-exoplayer:1.11.1")
    implementation("androidx.media3:media3-session:1.11.1")
    implementation(project(":anwarx"))
    testImplementation("junit:junit:4.13.2")
}


// The Android WebView must receive the exact same reviewed application artifact
// that Cloudflare Pages publishes. Reuse the production artifact builder instead
// of maintaining a second, drifting Gradle include-list.
val anwarWebSourceRoot = rootProject.projectDir.parentFile
val canonicalPagesDist = layout.buildDirectory.dir("canonical-pages")
val anwarWebAssets = layout.projectDirectory.dir("src/main/assets/www")
val nativeProsodyClockAssets = layout.buildDirectory.dir("generated/nativeProsodyClock")
val nativeProsodyClockJson = nativeProsodyClockAssets.map { it.file("prosody-clock.json") }

val generateNativeProsodyClock = tasks.register<Exec>("generateNativeProsodyClock") {
    workingDir(anwarWebSourceRoot)
    commandLine(
        "node",
        "scripts/generate-native-prosody-clock.mjs",
        nativeProsodyClockJson.get().asFile.absolutePath
    )
    inputs.files(
        fileTree(anwarWebSourceRoot) {
            include(
                "scripts/generate-native-prosody-clock.mjs",
                "prosody/anwar-prosody-clock.js",
                "prosody/anwar-prosody-foot-vocalization.js",
                "prosody/anwar-prosody-game-atlas.js",
                "prosody/anwar-prosody-scanner.js",
                "prosody/meters/**"
            )
        }
    )
    outputs.file(nativeProsodyClockJson)
}

// Native Android reads the clock's canonical meter/letter sequence from this
// generated asset. The source remains the same prosody module used by the web.
android.sourceSets.getByName("main").assets.srcDir(nativeProsodyClockAssets)

val buildCanonicalPagesArtifact = tasks.register<Exec>("buildCanonicalPagesArtifact") {
    workingDir(anwarWebSourceRoot)
    commandLine("bash", "scripts/build-cloudflare-pages.sh")
    environment("ANWAR_PAGES_DIST_DIR", canonicalPagesDist.get().asFile.absolutePath)
}

val syncAnwarWebAssets = tasks.register<Sync>("syncAnwarWebAssets") {
    dependsOn(buildCanonicalPagesArtifact)
    from(canonicalPagesDist.map { it.dir("mofakira-anouar") })
    into(anwarWebAssets)
}

tasks.named("preBuild").configure {
    dependsOn(syncAnwarWebAssets, generateNativeProsodyClock)
}
