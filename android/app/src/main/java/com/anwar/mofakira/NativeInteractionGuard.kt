package com.anwar.mofakira

import android.os.SystemClock

/**
 * Local-only rate limiter for commands that can open screens, launch dialogs,
 * start expensive work, or mutate persistent state.
 *
 * It is intentionally applied at command boundaries rather than globally to
 * touch events. Text input, scrolling, accessibility actions and the timed
 * Tasbih auto-counter are not rate-limited; manual counting has its own cap.
 */
internal object NativeInteractionGuard {

    data class Policy(
        val minimumActionIntervalMs: Long,
        val actionWindowMs: Long,
        val maximumActionCount: Int,
        val scopeWindowMs: Long,
        val maximumScopeCount: Int,
        val cooldownMs: Long
    ) {
        init {
            require(minimumActionIntervalMs >= 0L)
            require(actionWindowMs > 0L)
            require(maximumActionCount > 0)
            require(scopeWindowMs > 0L)
            require(maximumScopeCount > 0)
            require(cooldownMs > 0L)
        }
    }

    val HOME_NAVIGATION = Policy(
        minimumActionIntervalMs = 450L,
        actionWindowMs = 6_000L,
        maximumActionCount = 6,
        scopeWindowMs = 6_000L,
        maximumScopeCount = 18,
        cooldownMs = 2_000L
    )

    val DIALOG_OPEN = Policy(
        minimumActionIntervalMs = 350L,
        actionWindowMs = 5_000L,
        maximumActionCount = 7,
        scopeWindowMs = 5_000L,
        maximumScopeCount = 20,
        cooldownMs = 1_800L
    )

    val EXPENSIVE_ACTION = Policy(
        minimumActionIntervalMs = 1_200L,
        actionWindowMs = 12_000L,
        maximumActionCount = 3,
        scopeWindowMs = 12_000L,
        maximumScopeCount = 8,
        cooldownMs = 3_500L
    )

    // Manual Tasbih taps remain responsive, while an automatic click loop
    // cannot force unbounded encrypted writes. The user's timed auto-counter
    // does not pass through this manual-input policy.
    val MANUAL_COUNTER = Policy(
        minimumActionIntervalMs = 120L,
        actionWindowMs = 6_000L,
        maximumActionCount = 30,
        scopeWindowMs = 6_000L,
        maximumScopeCount = 42,
        cooldownMs = 1_000L
    )

    private data class Bucket(
        var windowStartedAt: Long,
        var lastAcceptedAt: Long,
        var acceptedCount: Int,
        var blockedUntil: Long
    )

    private val lock = Any()
    private val buckets = LinkedHashMap<String, Bucket>()
    private const val MAX_BUCKETS = 96

    /**
     * Both the action key and its wider screen scope are checked. An action
     * key debounces duplicate operations; the scope bucket also catches a bot
     * rapidly cycling through different buttons on the same screen.
     *
     * The monotonic clock is injectable for deterministic tests. No event,
     * document, account, or device data is recorded or persisted.
     */
    fun tryAcquire(
        scopeKey: String,
        actionKey: String,
        policy: Policy,
        nowMs: Long = SystemClock.elapsedRealtime()
    ): Boolean {
        val scope = normalizeKey(scopeKey) ?: return false
        val action = normalizeKey(actionKey) ?: return false
        if (nowMs < 0L) return false

        synchronized(lock) {
            val scopeId = "scope:$scope"
            val actionId = "action:$scope:$action"
            val scopeBucket = bucket(scopeId, nowMs)
            val actionBucket = bucket(actionId, nowMs)

            if (!canAccept(
                    scopeBucket,
                    nowMs,
                    minimumIntervalMs = 0L,
                    windowMs = policy.scopeWindowMs,
                    maximumCount = policy.maximumScopeCount,
                    cooldownMs = policy.cooldownMs
                )
            ) return false

            if (!canAccept(
                    actionBucket,
                    nowMs,
                    minimumIntervalMs = policy.minimumActionIntervalMs,
                    windowMs = policy.actionWindowMs,
                    maximumCount = policy.maximumActionCount,
                    cooldownMs = policy.cooldownMs
                )
            ) return false

            record(scopeBucket, nowMs)
            record(actionBucket, nowMs)
            return true
        }
    }

    private fun bucket(key: String, nowMs: Long): Bucket {
        return buckets[key] ?: run {
            if (buckets.size >= MAX_BUCKETS) {
                val oldest = buckets.keys.firstOrNull()
                if (oldest != null) buckets.remove(oldest)
            }
            Bucket(
                windowStartedAt = nowMs,
                lastAcceptedAt = NO_ACCEPTED_ACTION,
                acceptedCount = 0,
                blockedUntil = 0L
            ).also { buckets[key] = it }
        }
    }

    private fun canAccept(
        bucket: Bucket,
        nowMs: Long,
        minimumIntervalMs: Long,
        windowMs: Long,
        maximumCount: Int,
        cooldownMs: Long
    ): Boolean {
        if (nowMs < bucket.blockedUntil) return false

        // Expiring a cooldown also opens a fresh counting window. A stopped
        // attacker therefore cannot leave the user locked out by the old burst.
        if (bucket.blockedUntil > 0L && nowMs >= bucket.blockedUntil) {
            bucket.windowStartedAt = nowMs
            bucket.lastAcceptedAt = NO_ACCEPTED_ACTION
            bucket.acceptedCount = 0
            bucket.blockedUntil = 0L
        } else if (nowMs < bucket.windowStartedAt ||
            nowMs - bucket.windowStartedAt >= windowMs
        ) {
            bucket.windowStartedAt = nowMs
            bucket.lastAcceptedAt = NO_ACCEPTED_ACTION
            bucket.acceptedCount = 0
            bucket.blockedUntil = 0L
        }

        if (bucket.acceptedCount >= maximumCount) {
            // A burst opens one fixed cooldown. Further attempts do not extend
            // it indefinitely, so a stopped bot cannot keep the user locked out.
            bucket.blockedUntil = safeAdd(nowMs, cooldownMs)
            return false
        }

        if (minimumIntervalMs > 0L &&
            bucket.lastAcceptedAt != NO_ACCEPTED_ACTION &&
            nowMs - bucket.lastAcceptedAt < minimumIntervalMs
        ) {
            return false
        }

        return true
    }

    private fun record(bucket: Bucket, nowMs: Long) {
        bucket.lastAcceptedAt = nowMs
        bucket.acceptedCount += 1
    }

    private fun normalizeKey(value: String): String? =
        value.trim().takeIf { it.isNotEmpty() && it.length <= 72 }

    private fun safeAdd(value: Long, delta: Long): Long =
        if (value > Long.MAX_VALUE - delta) Long.MAX_VALUE else value + delta

    private const val NO_ACCEPTED_ACTION = Long.MIN_VALUE
}
