plugins {
    id("com.android.library")
}

android {
    namespace = "com.anwar.anwarx"
    compileSdk = 36

    defaultConfig {
        minSdk = 23
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

// This module now contains only the encrypted AndroidKeyStore-backed
// AnouarX library store. All document presentation lives in the app module.
