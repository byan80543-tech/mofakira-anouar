package com.anwar.mofakira

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.TimeZone

class NativeReminderScheduleTest {
    @Test fun schedulesLaterToday() {
        val zone = TimeZone.getTimeZone("Africa/Casablanca")
        val now = SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.ROOT).apply { timeZone = zone }.parse("2026-12-27 08:15")!!.time
        assertEquals(75L * 60L * 1000L, NativeReminderSchedule.nextDelayMillis(now, 9, 30, zone))
    }
    @Test fun schedulesTomorrowWhenTheMinuteHasAlreadyStarted() {
        val zone = TimeZone.getTimeZone("Africa/Casablanca")
        val now = SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.ROOT).apply { timeZone = zone }.parse("2026-12-27 09:30")!!.time
        assertTrue(NativeReminderSchedule.nextDelayMillis(now, 9, 30, zone) > 23L * 60L * 60L * 1000L)
    }

    @Test fun schedulesTomorrowAfterTimePassed() {
        val zone = TimeZone.getTimeZone("Africa/Casablanca")
        val now = SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.ROOT).apply { timeZone = zone }.parse("2026-12-27 09:31")!!.time
        assertTrue(NativeReminderSchedule.nextDelayMillis(now, 9, 30, zone) > 23L * 60L * 60L * 1000L)
    }
}
