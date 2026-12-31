# Native methods require stable class and method names for JNI symbol lookup.
# This narrow rule preserves only classes with native members and those member names.
-keepclasseswithmembernames,includedescriptorclasses class * {
    native <methods>;
}
