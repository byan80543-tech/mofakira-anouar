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
        versionCode = 24
        versionName = "0.10.5"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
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
    androidTestImplementation("androidx.test:core:1.7.0")
    androidTestImplementation("androidx.test.ext:junit:1.3.0")
    androidTestImplementation("androidx.test:runner:1.7.0")
}


// The only web-derived payload embedded in Android is the reviewed local
// prosody engine bridge and its modules. The PWA index, notebook UI, web
// editor and general website assets are not copied into the APK.
val anwarWebSourceRoot = rootProject.projectDir.parentFile
val canonicalPagesDist = layout.buildDirectory.dir("canonical-pages")
val nativeProsodyAssets = layout.projectDirectory.dir("src/main/assets/prosody")

val buildCanonicalPagesArtifact = tasks.register<Exec>("buildCanonicalPagesArtifact") {
    workingDir(anwarWebSourceRoot)
    commandLine("bash", "scripts/build-cloudflare-pages.sh")
    environment("ANWAR_PAGES_DIST_DIR", canonicalPagesDist.get().asFile.absolutePath)
}

val syncAnwarWebAssets = tasks.register<Sync>("syncAnwarWebAssets") {
    dependsOn(buildCanonicalPagesArtifact)
    from(canonicalPagesDist.map { it.dir("mofakira-anouar/prosody") })
    into(nativeProsodyAssets)
}

// Generate a data-only contract for the native Compose clock. The Android
// screen never loads the web clock page, its CSS, or its JavaScript runtime.
val nativeClockCatalogFile = layout.buildDirectory.file(
    "generated/native-clock-assets/prosody-clock-catalog.json"
)
val exportNativeProsodyClockCatalog = tasks.register<Exec>("exportNativeProsodyClockCatalog") {
    workingDir(anwarWebSourceRoot)
    inputs.dir(anwarWebSourceRoot.resolve("prosody"))
    inputs.file(anwarWebSourceRoot.resolve("scripts/export-native-prosody-clock-catalog.mjs"))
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
    workingDir(anwarWebSourceRoot)
    inputs.file(anwarWebSourceRoot.resolve("official-adhkar.js"))
    inputs.file(anwarWebSourceRoot.resolve("scripts/generate-native-adhkar-catalog.mjs"))
    outputs.file(anwarWebSourceRoot.resolve("android/app/src/main/assets/official-adhkar.json"))
    commandLine("node", "scripts/generate-native-adhkar-catalog.mjs")
}

tasks.named("preBuild").configure {
    dependsOn(syncAnwarWebAssets)
    dependsOn(exportNativeProsodyClockCatalog)
    dependsOn(generateNativeAdhkarCatalog)
}
