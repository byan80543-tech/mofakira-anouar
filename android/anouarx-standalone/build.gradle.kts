plugins {
    id("com.android.application")
}

android {
    namespace = "com.anwar.anouarx.standalone"
    compileSdk = 36

    defaultConfig {
        applicationId = "com.anwar.anouarx"
        minSdk = 23
        targetSdk = 35
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        versionCode = 3
        versionName = "1.1.0"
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
        getByName("release") {
            // Memo and the standalone recovery app must share the same trusted signer.
            signingConfig = signingConfigs.getByName("release")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation(project(":anwarx"))
    implementation("androidx.webkit:webkit:1.13.0")
    androidTestImplementation("androidx.test:core:1.7.0")
    androidTestImplementation("androidx.test.ext:junit:1.3.0")
    androidTestImplementation("androidx.test:runner:1.7.0")
}

// Keep the portable document reader on the same canonical cryptography source
// used by the Memo application; no separate crypto implementation is edited.
val syncAnouarXCrypto = tasks.register<Copy>("syncAnouarXCrypto") {
    from(rootProject.projectDir.parentFile.resolve("vault-crypto.js"))
    into(layout.projectDirectory.dir("src/main/assets"))
    rename { "vault-crypto.js" }
}
tasks.named("preBuild").configure {
    dependsOn(syncAnouarXCrypto)
}
