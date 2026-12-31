#include <jni.h>

extern "C"
JNIEXPORT jstring JNICALL
Java_com_anouar_r8witness_NativeBridge_echo(
        JNIEnv* env,
        jobject /* instance */,
        jstring value) {
    return value;
}
