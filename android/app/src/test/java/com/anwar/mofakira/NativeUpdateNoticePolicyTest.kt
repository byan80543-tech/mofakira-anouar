package com.anwar.mofakira

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class NativeUpdateNoticePolicyTest {
    @Test
    fun sameBuildIsNotPromptedAgainAfterItsDialogWasShown() {
        val identity = NativeUpdateNoticePolicy.identity(64L, "0.10.45")

        assertFalse(NativeUpdateNoticePolicy.shouldPrompt(identity, 64L, "0.10.45"))
    }

    @Test
    fun differentBuildWithSameDisplayVersionIsPrompted() {
        val previous = NativeUpdateNoticePolicy.identity(64L, "0.10.45")

        assertTrue(NativeUpdateNoticePolicy.shouldPrompt(previous, 65L, "0.10.45"))
    }

    @Test
    fun differentDisplayVersionIsPrompted() {
        val previous = NativeUpdateNoticePolicy.identity(64L, "0.10.45")

        assertTrue(NativeUpdateNoticePolicy.shouldPrompt(previous, 65L, "0.10.46"))
    }

    @Test
    fun missingPriorNoticeIsPrompted() {
        assertTrue(NativeUpdateNoticePolicy.shouldPrompt(null, 64L, "0.10.45"))
    }
}
