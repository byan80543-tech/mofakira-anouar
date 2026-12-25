plugins {
    id("com.android.application")
}

android {
    namespace = "com.anwar.anwarx"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.anwar.anouarx"
        minSdk = 23
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.16.0")
}
