plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

val anouarxReleaseCertSha256 = providers.gradleProperty("ANOUARX_RELEASE_CERT_SHA256").orElse("").get()

if (gradle.startParameter.taskNames.any { it.contains("release", ignoreCase = true) }) {
    throw GradleException(
        "Production AnouarX release builds are disabled until the original signing key is recovered and configured. " +
            "Use the debug build for isolated CI and emulator verification only."
    )
}

android {
    namespace = "com.anwar.anwarx"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.anwar.anwarx"
        minSdk = 23
        targetSdk = 35
        versionCode = 8
        versionName = "1.2.1"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        buildConfigField("String", "EXPECTED_RELEASE_CERTIFICATE_SHA256", "\"$anouarxReleaseCertSha256\"")
    }

    buildFeatures {
        buildConfig = true
    }


    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.16.0")
    testImplementation("junit:junit:4.13.2")
    androidTestImplementation("androidx.test:core:1.7.0")
    androidTestImplementation("androidx.test.ext:junit:1.3.0")
    androidTestImplementation("androidx.test:runner:1.7.0")
}
