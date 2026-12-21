plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}
// GitHub Actions supplies these automatically; local builds remain clearly labelled.
val anwarSourceRevision = providers.environmentVariable("ANWAR_SOURCE_REVISION").orElse("local-build").get()
val anwarBuildRunId = providers.environmentVariable("ANWAR_BUILD_RUN_ID").orElse("local-build").get()

android {
    namespace = "com.anwar.mofakira"
    buildFeatures {
        compose = true
        buildConfig = true
    }
    compileSdk = 36
    defaultConfig {
        buildConfigField("String", "ANWAR_SOURCE_REVISION", "\"$anwarSourceRevision\"")
        buildConfigField("String", "ANWAR_BUILD_RUN_ID", "\"$anwarBuildRunId\"")
        applicationId = "com.anwar.mofakira"
        minSdk = 23
        targetSdk = 35
        versionCode = 27
        versionName = "0.10.8"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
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
            applicationIdSuffix = ".preview.nativecompose.v4"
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
    implementation("androidx.javascriptengine:javascriptengine:1.1.1")
    implementation("androidx.work:work-runtime-ktx:2.10.1")
    implementation("androidx.media3:media3-exoplayer:1.11.1")
    implementation("androidx.media3:media3-session:1.11.1")
    implementation("androidx.media3:media3-datasource-okhttp:1.11.1")
    implementation(project(":anwarx"))
    testImplementation("junit:junit:4.13.2")
    androidTestImplementation("androidx.test:core:1.7.0")
    androidTestImplementation("androidx.test.ext:junit:1.3.0")
    androidTestImplementation("androidx.test:runner:1.7.0")
    androidTestImplementation("androidx.test.uiautomator:uiautomator:2.3.0")
}


// Android stages only the canonical prosody computation modules. The source
// modules stay under build/ and are bundled into one headless engine asset;
// no website page, HTML, CSS, or loose browser runtime is packaged.
val anwarSourceRoot = rootProject.projectDir.parentFile
val nativeProsodySources = layout.buildDirectory.dir("native-prosody-source")
val nativeProsodyBundle = layout.buildDirectory.dir("generated/native-prosody-assets")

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

// The background adhan is a verified local OGG shipped inside this native APK.
val localAdhanAssets = layout.buildDirectory.dir("generated/local-adhan-assets")
val stageLocalAdhanAudio = tasks.register<Sync>("stageLocalAdhanAudio") {
    from(anwarSourceRoot.resolve("assets/adhan/beautiful-adhan.ogg"))
    into(localAdhanAssets.map { it.dir("adhan") })
}
android.sourceSets.getByName("main").assets.srcDir(localAdhanAssets)

// The two original native rose drawings are stored as text-encoded PNG sources.
// Decode them before Android resource merging so checked-in binary corruption
// cannot reach AAPT2, while the app still packages ordinary native PNG drawables.
val nativeRosePngSources = layout.projectDirectory.dir("src/main/rose-png-base64")
val nativeRoseResources = layout.buildDirectory.dir("generated/native-rose-resources")
val generateNativeRoseResources = tasks.register("generateNativeRoseResources") {
    inputs.dir(nativeRosePngSources)
    outputs.dir(nativeRoseResources)
    doLast {
        val outputRoot = nativeRoseResources.get().asFile
        outputRoot.deleteRecursively()
        val drawableDirectory = outputRoot.resolve("drawable-nodpi")
        check(drawableDirectory.mkdirs() || drawableDirectory.isDirectory)

        listOf("anwar_rose_closed", "anwar_rose_open").forEach { imageName ->
            val encoded = nativeRosePngSources.file("$imageName.png.b64")
                .asFile.readText()
                .filterNot { it.isWhitespace() }
            val pngBytes = java.util.Base64.getDecoder().decode(encoded)
            check(pngBytes.size >= 33) { "Native rose PNG is unexpectedly short: $imageName" }
            val signature = byteArrayOf(
                0x89.toByte(), 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A
            )
            check(pngBytes.copyOfRange(0, 8).contentEquals(signature)) {
                "Native rose PNG has an invalid signature: $imageName"
            }
            drawableDirectory.resolve("$imageName.png").writeBytes(pngBytes)
        }
    }
}
android.sourceSets.getByName("main").res.srcDir(nativeRoseResources)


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
    dependsOn(stageLocalAdhanAudio)
    dependsOn(bundleNativeProsodyEngine)
    dependsOn(exportNativeProsodyClockCatalog)
    dependsOn(generateNativeAdhkarCatalog)
    dependsOn(generateNativeRoseResources)
}
