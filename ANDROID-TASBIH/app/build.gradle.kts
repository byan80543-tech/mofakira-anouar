plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
}
android {
    namespace = "com.anouar.mofakira.tasbih"
    compileSdk = 36
    defaultConfig {
        applicationId = "com.anouar.tasbihatak"
        minSdk = 26
        targetSdk = 36
        versionCode = 4
        versionName = "1.5"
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
        getByName("release") {
            signingConfig = signingConfigs.getByName("release")
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    buildFeatures { compose = true }
}
dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2025.10.00")
    implementation(composeBom)
    implementation("androidx.activity:activity-compose:1.10.1")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.material:material-icons-extended")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.8.7")
    debugImplementation("androidx.compose.ui:ui-tooling")
}
