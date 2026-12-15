plugins {
    id("com.android.application")
}

android {
    namespace = "com.anwar.anwarx"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.anwar.anwarx"
        minSdk = 23
        targetSdk = 35
        versionCode = 5
        versionName = "1.0.4"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation("androidx.webkit:webkit:1.13.0")
}

// Use the exact, shared encryption implementation used by web .anwarx files.
// The source remains canonical at the repository root; this copy is generated
// into build inputs and is never edited independently.
val syncAnouarXCrypto = tasks.register<Copy>("syncAnouarXCrypto") {
    from(rootProject.projectDir.parentFile.resolve("vault-crypto.js"))
    into(layout.projectDirectory.dir("src/main/assets"))
    rename { "vault-crypto.js" }
}
tasks.named("preBuild").configure {
    dependsOn(syncAnouarXCrypto)
}
