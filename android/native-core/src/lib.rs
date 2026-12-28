#![deny(unsafe_op_in_unsafe_fn)]

//! Minimal, dependency-free JNI boundary for the future Anouar Secure Core.
//!
//! This crate deliberately does not implement cryptography. Cryptographic
//! primitives will be introduced only through audited, maintained crates and
//! known-answer tests in a later, separately reviewed change.

use core::ffi::c_void;
use std::panic::{catch_unwind, AssertUnwindSafe};

const ABI_VERSION: i32 = 1;
const SELF_TEST_OK: i32 = 0;
const SELF_TEST_FAILED: i32 = -2;
const PANIC_ERROR: i32 = -1;

fn ffi_guard<T: Copy>(fallback: T, operation: impl FnOnce() -> T) -> T {
    catch_unwind(AssertUnwindSafe(operation)).unwrap_or(fallback)
}

fn abi_version_value() -> i32 {
    ABI_VERSION
}

fn self_test() -> i32 {
    if ABI_VERSION == 1 && core::mem::size_of::<i32>() == 4 {
        SELF_TEST_OK
    } else {
        SELF_TEST_FAILED
    }
}

/// Stable C ABI entry point used by native host tests and future FFI consumers.
#[no_mangle]
pub extern "C" fn anouar_secure_core_abi_version() -> i32 {
    ffi_guard(PANIC_ERROR, abi_version_value)
}

/// JNI entry point for
/// com.anwar.mofakira.NativeCoreBridge.nativeAbiVersion().
///
/// The raw pointer parameters are opaque JNI handles. This function never
/// dereferences them and therefore does not need to depend on a particular
/// JNI header layout.
#[no_mangle]
pub extern "system" fn Java_com_anwar_mofakira_NativeCoreBridge_nativeAbiVersion(
    _env: *mut c_void,
    _instance: *mut c_void,
) -> i32 {
    ffi_guard(PANIC_ERROR, abi_version_value)
}

/// JNI entry point for
/// com.anwar.mofakira.NativeCoreBridge.nativeSelfTest().
///
/// Returns 0 on success, a negative error code on failure. No secret or
/// user-authored content is accepted or returned by this smoke-test API.
#[no_mangle]
pub extern "system" fn Java_com_anwar_mofakira_NativeCoreBridge_nativeSelfTest(
    _env: *mut c_void,
    _instance: *mut c_void,
) -> i32 {
    ffi_guard(PANIC_ERROR, self_test)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn c_abi_reports_the_pinned_abi_version() {
        assert_eq!(anouar_secure_core_abi_version(), 1);
    }

    #[test]
    fn jni_abi_version_entry_point_is_stable() {
        assert_eq!(
            Java_com_anwar_mofakira_NativeCoreBridge_nativeAbiVersion(
                core::ptr::null_mut(),
                core::ptr::null_mut()
            ),
            1
        );
    }

    #[test]
    fn jni_self_test_entry_point_reports_success() {
        assert_eq!(
            Java_com_anwar_mofakira_NativeCoreBridge_nativeSelfTest(
                core::ptr::null_mut(),
                core::ptr::null_mut()
            ),
            SELF_TEST_OK
        );
    }

    #[test]
    fn ffi_guard_converts_panics_to_a_defined_error() {
        let result = ffi_guard(PANIC_ERROR, || -> i32 {
            panic!("test-only panic");
        });
        assert_eq!(result, PANIC_ERROR);
    }
}
