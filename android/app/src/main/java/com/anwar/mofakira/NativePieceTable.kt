package com.anwar.mofakira

/**
 * UTF-16 indexed piece table for the native editor's document model.
 *
 * Edits change only the piece index; the immutable source/add buffers are not
 * recopied. Offsets intentionally use UTF-16 because Android Editable/IME use
 * UTF-16 indices. Public edit boundaries reject splitting a surrogate pair.
 */
internal class NativePieceTable(initialText: String = "") {
    private data class BufferRef(val addBuffer: Int, val start: Int, val length: Int) {
        val end: Int get() = start + length
    }

    private val original = initialText
    private val additions = ArrayList<String>()
    private val pieces = ArrayList<BufferRef>()
    // Kept independently so each IME edit does not scan every piece just to
    // obtain the current document length.
    private var documentLength = initialText.length

    val length: Int
        get() = documentLength

    val pieceCount: Int
        get() = pieces.size

    init {
        if (initialText.isNotEmpty()) pieces += BufferRef(-1, 0, initialText.length)
    }

    fun insert(offset: Int, text: String) {
        requireBoundary(offset)
        if (text.isEmpty()) return
        val index = splitAt(offset)
        val bufferIndex = additions.size
        additions += text
        pieces.add(index, BufferRef(bufferIndex, 0, text.length))
        documentLength += text.length
        coalesceAround(index)
    }

    fun delete(start: Int, end: Int) {
        require(start in 0..length && end in start..length) { "Invalid document range." }
        requireBoundary(start)
        requireBoundary(end)
        if (start == end) return
        val startIndex = splitAt(start)
        val endIndex = splitAt(end)
        repeat(endIndex - startIndex) { pieces.removeAt(startIndex) }
        documentLength -= end - start
        coalesceAround(startIndex)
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
        val out = StringBuilder(end - start)
        var cursor = 0
        for (piece in pieces) {
            val pieceEnd = cursor + piece.length
            val from = maxOf(start, cursor)
            val to = minOf(end, pieceEnd)
            if (from < to) {
                val buffer = bufferFor(piece)
                val localStart = piece.start + (from - cursor)
                out.append(buffer, localStart, localStart + (to - from))
            }
            cursor = pieceEnd
            if (cursor >= end) break
        }
        return out.toString()
    }

    fun materialize(): String = substring(0, length)

    private fun splitAt(offset: Int): Int {
        var cursor = 0
        for (index in pieces.indices) {
            val piece = pieces[index]
            val next = cursor + piece.length
            if (offset == cursor) return index
            if (offset == next) return index + 1
            if (offset in (cursor + 1) until next) {
                val leftLength = offset - cursor
                pieces[index] = piece.copy(length = leftLength)
                pieces.add(index + 1, piece.copy(start = piece.start + leftLength, length = piece.length - leftLength))
                return index + 1
            }
            cursor = next
        }
        return pieces.size
    }

    private fun requireBoundary(offset: Int) {
        require(offset in 0..length) { "Offset is outside the document." }
        if (offset == 0 || offset == length) return
        val pair = substringUnchecked(offset - 1, offset + 1)
        require(!(Character.isHighSurrogate(pair[0]) && Character.isLowSurrogate(pair[1]))) {
            "Offset splits a Unicode surrogate pair."
        }
    }

    private fun substringUnchecked(start: Int, end: Int): String {
        val out = StringBuilder(end - start)
        var cursor = 0
        for (piece in pieces) {
            val pieceEnd = cursor + piece.length
            val from = maxOf(start, cursor)
            val to = minOf(end, pieceEnd)
            if (from < to) {
                val buffer = bufferFor(piece)
                val local = piece.start + from - cursor
                out.append(buffer, local, local + to - from)
            }
            cursor = pieceEnd
            if (cursor >= end) break
        }
        return out.toString()
    }

    private fun bufferFor(piece: BufferRef): String =
        if (piece.addBuffer < 0) original else additions[piece.addBuffer]

    private fun coalesceAround(index: Int) {
        var i = maxOf(0, index - 1)
        while (i + 1 < pieces.size) {
            val left = pieces[i]
            val right = pieces[i + 1]
            if (left.addBuffer == right.addBuffer && left.end == right.start) {
                pieces[i] = left.copy(length = left.length + right.length)
                pieces.removeAt(i + 1)
            } else {
                i++
            }
        }
    }
}
