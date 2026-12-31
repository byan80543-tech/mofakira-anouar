package com.anwar.mofakira

/**
 * UTF-16 indexed piece table backed by an implicit treap.
 *
 * The original source and append-only addition buffer are retained while edits update balanced tree
 * nodes. Insert/delete/split/lookup are expected O(log pieces); range
 * materialization is O(log pieces + returned characters). Offsets match
 * Android Editable/IME UTF-16 indexing. Public boundaries reject surrogate
 * pair splits.
 */
internal class NativePieceTable(initialText: String = "") {
    private data class BufferRef(val addBuffer: Int, val start: Int, val length: Int) {
        val end: Int get() = start + length
    }

    private class Node(val buffer: BufferRef, val priority: Long) {
        var left: Node? = null
        var right: Node? = null
        var subtreeLength: Int = buffer.length
        var subtreePieces: Int = 1
    }

    private val original = initialText
    private val additions = ArrayList<StringBuilder>()
    private var root: Node? = null
    private var priorityState = -7046029254386353131L

    val length: Int get() = root?.subtreeLength ?: 0
    val pieceCount: Int get() = root?.subtreePieces ?: 0
    internal val treeHeight: Int get() = height(root)

    // Deleted/replaced ranges remain in append-only backing buffers until a
    // compaction boundary. Compact only after stale backing exceeds both a
    // useful absolute floor and the current logical document size.
    val backingLength: Long
        get() = original.length.toLong() + additions.sumOf { it.length.toLong() }

    val shouldCompact: Boolean
        get() = backingLength - length.toLong() > maxOf(64L * 1024L, length.toLong())

    fun compact(): NativePieceTable = NativePieceTable(materialize())

    init {
        if (initialText.isNotEmpty()) root = node(BufferRef(-1, 0, initialText.length))
    }

    fun insert(offset: Int, text: String) {
        requireBoundary(offset)
        if (text.isEmpty()) return
        // Appends share one immutable-by-prefix addition buffer. Existing
        // offsets never move; repeated typing at the same edge can coalesce
        // into a single piece instead of allocating one backing string per key.
        val bufferIndex = additions.lastIndex.takeIf { it >= 0 } ?: run {
            additions.add(StringBuilder())
            0
        }
        val buffer = additions[bufferIndex]
        val bufferStart = buffer.length
        buffer.append(text)
        val (left, right) = split(root, offset)
        root = joinCoalescing(
            joinCoalescing(left, node(BufferRef(bufferIndex, bufferStart, text.length))),
            right
        )
    }

    fun delete(start: Int, end: Int) {
        require(start in 0..length && end in start..length) { "Invalid document range." }
        requireBoundary(start)
        requireBoundary(end)
        if (start == end) return
        val (left, rest) = split(root, start)
        val (_, right) = split(rest, end - start)
        root = joinCoalescing(left, right)
    }

    fun replace(start: Int, end: Int, text: String) {
        require(start in 0..length && end in start..length) { "Invalid document range." }
        requireBoundary(start)
        requireBoundary(end)
        delete(start, end)
        insert(start, text)
    }

    fun substring(start: Int, end: Int): String {
        require(start in 0..length && end in start..length) { "Invalid document range." }
        requireBoundary(start)
        requireBoundary(end)
        if (start == end) return ""
        return StringBuilder(end - start).also {
            appendRange(root, 0, start, end, it)
        }.toString()
    }

    fun materialize(): String = substring(0, length)

    private fun appendRange(node: Node?, nodeStart: Int, from: Int, to: Int, output: StringBuilder) {
        if (node == null || from >= to) return
        val leftLength = node.left?.subtreeLength ?: 0
        val pieceStart = nodeStart + leftLength
        val pieceEnd = pieceStart + node.buffer.length

        if (from < pieceStart) {
            appendRange(node.left, nodeStart, from, minOf(to, pieceStart), output)
        }
        val overlapStart = maxOf(from, pieceStart)
        val overlapEnd = minOf(to, pieceEnd)
        if (overlapStart < overlapEnd) {
            val buffer = bufferFor(node.buffer)
            val localStart = node.buffer.start + overlapStart - pieceStart
            output.append(buffer, localStart, localStart + overlapEnd - overlapStart)
        }
        if (to > pieceEnd) {
            appendRange(node.right, pieceEnd, maxOf(from, pieceEnd), to, output)
        }
    }

    private fun requireBoundary(offset: Int) {
        require(offset in 0..length) { "Offset is outside the document." }
        if (offset == 0 || offset == length) return
        require(
            !(Character.isHighSurrogate(charAtUnchecked(offset - 1)) &&
                Character.isLowSurrogate(charAtUnchecked(offset)))
        ) { "Offset splits a Unicode surrogate pair." }
    }

    private fun charAtUnchecked(offset: Int): Char {
        var current = root
        var remaining = offset
        while (current != null) {
            val leftLength = current.left?.subtreeLength ?: 0
            when {
                remaining < leftLength -> current = current.left
                remaining < leftLength + current.buffer.length ->
                    return bufferFor(current.buffer)[current.buffer.start + remaining - leftLength]
                else -> {
                    remaining -= leftLength + current.buffer.length
                    current = current.right
                }
            }
        }
        throw IndexOutOfBoundsException("Offset is outside the document.")
    }

    private fun split(tree: Node?, offset: Int): Pair<Node?, Node?> {
        if (tree == null) {
            require(offset == 0) { "Split offset is outside the document." }
            return null to null
        }
        require(offset in 0..tree.subtreeLength) { "Split offset is outside the document." }
        val leftLength = tree.left?.subtreeLength ?: 0
        val pieceEnd = leftLength + tree.buffer.length

        return when {
            offset < leftLength -> {
                val (left, middle) = split(tree.left, offset)
                tree.left = middle
                update(tree)
                left to tree
            }
            offset > pieceEnd -> {
                val (middle, right) = split(tree.right, offset - pieceEnd)
                tree.right = middle
                update(tree)
                tree to right
            }
            offset == leftLength -> {
                val left = tree.left
                tree.left = null
                update(tree)
                left to tree
            }
            offset == pieceEnd -> {
                val right = tree.right
                tree.right = null
                update(tree)
                tree to right
            }
            else -> {
                val leftPieceLength = offset - leftLength
                val leftPiece = node(tree.buffer.copy(length = leftPieceLength))
                val rightPiece = node(
                    tree.buffer.copy(
                        start = tree.buffer.start + leftPieceLength,
                        length = tree.buffer.length - leftPieceLength
                    )
                )
                mergeRaw(tree.left, leftPiece) to mergeRaw(rightPiece, tree.right)
            }
        }
    }

    private fun joinCoalescing(left: Node?, right: Node?): Node? {
        if (left == null) return right
        if (right == null) return left
        val last = maximum(left).buffer
        val first = minimum(right).buffer
        if (last.addBuffer != first.addBuffer || last.end != first.start) {
            return mergeRaw(left, right)
        }
        val (leftRest, lastNode) = removeMaximum(left)
        val (rightRest, firstNode) = removeMinimum(right)
        val combined = node(lastNode.buffer.copy(length = lastNode.buffer.length + firstNode.buffer.length))
        return mergeRaw(mergeRaw(leftRest, combined), rightRest)
    }

    private fun mergeRaw(left: Node?, right: Node?): Node? {
        if (left == null) return right
        if (right == null) return left
        return if (left.priority >= right.priority) {
            left.right = mergeRaw(left.right, right)
            update(left)
            left
        } else {
            right.left = mergeRaw(left, right.left)
            update(right)
            right
        }
    }

    private fun maximum(tree: Node): Node {
        var current = tree
        while (current.right != null) current = current.right!!
        return current
    }

    private fun minimum(tree: Node): Node {
        var current = tree
        while (current.left != null) current = current.left!!
        return current
    }

    private fun removeMaximum(tree: Node): Pair<Node?, Node> {
        val right = tree.right
        if (right == null) {
            val remainder = tree.left
            tree.left = null
            return remainder to tree
        }
        val (remainder, removed) = removeMaximum(right)
        tree.right = remainder
        update(tree)
        return tree to removed
    }

    private fun removeMinimum(tree: Node): Pair<Node?, Node> {
        val left = tree.left
        if (left == null) {
            val remainder = tree.right
            tree.right = null
            return remainder to tree
        }
        val (remainder, removed) = removeMinimum(left)
        tree.left = remainder
        update(tree)
        return tree to removed
    }

    private fun node(buffer: BufferRef): Node = Node(buffer, nextPriority())

    private fun nextPriority(): Long {
        var value = priorityState
        value = value xor (value shl 13)
        value = value xor (value ushr 7)
        value = value xor (value shl 17)
        priorityState = value
        return value ushr 1
    }

    private fun update(node: Node) {
        node.subtreeLength =
            (node.left?.subtreeLength ?: 0) + node.buffer.length + (node.right?.subtreeLength ?: 0)
        node.subtreePieces =
            (node.left?.subtreePieces ?: 0) + 1 + (node.right?.subtreePieces ?: 0)
    }

    private fun height(node: Node?): Int =
        if (node == null) 0 else 1 + maxOf(height(node.left), height(node.right))

    private fun bufferFor(piece: BufferRef): CharSequence =
        if (piece.addBuffer < 0) original else additions[piece.addBuffer]
}


/**
 * Adapts Android TextWatcher deltas to the UTF-16 piece table.
 *
 * The EditText remains the IME/composition and rich-span owner. This adapter
 * replays only changed ranges, rebases safely if an IME temporarily reports a
 * split surrogate pair, and periodically compacts deleted backing data.
 */
internal class NativeEditableTextIndex(initialText: String = "") {
    private var table = NativePieceTable(initialText)
    var fallbackCount: Int = 0
        private set

    val length: Int get() = table.length
    val pieceCount: Int get() = table.pieceCount
    val backingLength: Long get() = table.backingLength

    fun synchronize(text: CharSequence?) {
        table = NativePieceTable(text?.toString().orEmpty())
    }

    fun onTextChanged(
        text: CharSequence?,
        start: Int,
        before: Int,
        count: Int
    ) {
        if (text == null) {
            table = NativePieceTable()
            return
        }
        try {
            val insertedEnd = Math.addExact(start, count)
            val removedEnd = Math.addExact(start, before)
            require(start >= 0 && before >= 0 && count >= 0 && insertedEnd <= text.length)
            table.replace(
                start,
                removedEnd,
                text.subSequence(start, insertedEnd).toString()
            )
            check(table.length == text.length)
            if (table.shouldCompact) table = table.compact()
        } catch (_: Exception) {
            // An IME can temporarily expose half of a composing surrogate pair.
            // Rebase from the current Editable instead of poisoning later edits.
            synchronize(text)
            fallbackCount++
        }
    }

    internal fun matches(liveText: CharSequence?): Boolean =
        table.materialize().contentEquals(liveText ?: "")

    /** Verifies the mirror against the live Editable before returning a save snapshot. */
    fun materialize(liveText: CharSequence?): String {
        val value = table.materialize()
        if (liveText != null && value.contentEquals(liveText)) return value
        synchronize(liveText)
        return table.materialize()
    }
}

