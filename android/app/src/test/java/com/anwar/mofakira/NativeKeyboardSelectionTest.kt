package com.anwar.mofakira

import org.junit.Assert.assertEquals
import org.junit.Test

class NativeKeyboardSelectionTest {
    @Test
    fun forwardSelectionUsesOrderedBounds() {
        assertEquals(2 to 6, normalizedAnwarSelectionBounds(2, 6, 10))
    }

    @Test
    fun reversedSelectionUsesOrderedBounds() {
        assertEquals(2 to 6, normalizedAnwarSelectionBounds(6, 2, 10))
    }

    @Test
    fun invalidSelectionPositionsAreClampedBeforeOrdering() {
        assertEquals(0 to 10, normalizedAnwarSelectionBounds(-1, 14, 10))
        assertEquals(0 to 0, normalizedAnwarSelectionBounds(-1, -1, 10))
    }

    @Test
    fun collapsedCursorRemainsCollapsed() {
        assertEquals(4 to 4, normalizedAnwarSelectionBounds(4, 4, 10))
    }
}
