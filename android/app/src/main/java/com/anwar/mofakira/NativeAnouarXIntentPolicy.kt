package com.anwar.mofakira

import android.net.Uri

/**
 * External document identifiers accepted by the exported AnouarX document
 * opener and the Android Storage Access Framework.
 *
 * Never allow file:// or network schemes through ContentResolver here.
 * The document bytes still require bounded reading and full AnouarX envelope
 * validation before they can be opened.
 */
internal object NativeAnouarXIntentPolicy {
    fun isSupportedDocumentUri(uri: Uri?): Boolean =
        uri != null &&
            uri.scheme.equals("content", ignoreCase = true) &&
            !uri.authority.isNullOrBlank()
}
