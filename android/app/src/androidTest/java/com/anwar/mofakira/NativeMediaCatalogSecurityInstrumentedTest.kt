package com.anwar.mofakira

import android.net.Uri
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import com.anwar.mofakira.playback.NativeLocalAudioLibrary
import com.anwar.mofakira.playback.NativeQuranLocalArchive
import com.anwar.mofakira.playback.NativeMediaCatalog
import com.anwar.mofakira.playback.OfflineQuranCatalog
import com.anwar.mofakira.playback.OfflineQuranPlaybackPolicy
import java.io.File
import java.security.MessageDigest
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith

/** Offline-only media boundary and local catalogue regression tests. */
@RunWith(AndroidJUnit4::class)
class NativeMediaCatalogSecurityInstrumentedTest {

    @Test
    fun bundledQuranCatalogueStartsWithMoroccanRecitersAndIsRightsGated() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val reciters = OfflineQuranCatalog.load(context)
        assertEquals("abdelrahman-benmoussa", reciters.first().id)
        assertEquals("MA", reciters.first().countryCode)
        assertEquals("tayeb-kahl-aloyoun", reciters[1].id)
        assertTrue(reciters.all { it.tracks.isEmpty() })
        assertTrue(reciters.all { it.rightsEvidence.isBlank() })
        assertEquals(114, NativeMediaCatalog.surahNames.size)
        assertEquals("الفاتحة", NativeMediaCatalog.surahNames.first())
        assertEquals("الناس", NativeMediaCatalog.surahNames.last())
    }

    @Test
    fun audioImportAcceptsOnlyKnownLocalAndroidDocumentProviders() {
        assertTrue(
            NativeLocalAudioLibrary.isLocalSourceUri(
                Uri.parse("content://com.android.externalstorage.documents/document/primary%3AMusic%2F001.mp3")
            )
        )
        assertTrue(
            NativeLocalAudioLibrary.isLocalSourceUri(
                Uri.parse("content://com.android.providers.media.documents/document/audio%3A44")
            )
        )
        assertTrue(
            NativeLocalAudioLibrary.isLocalSourceUri(
                Uri.parse("file:///storage/emulated/0/Music/001.mp3")
            )
        )
        assertFalse(
            NativeLocalAudioLibrary.isLocalSourceUri(
                Uri.parse("content://com.google.android.apps.docs.storage/document/audio.mp3")
            )
        )
        assertFalse(NativeLocalAudioLibrary.isLocalSourceUri(Uri.parse("https://example.invalid/audio.mp3")))
        assertFalse(
            NativeLocalAudioLibrary.isLocalSourceUri(
                Uri.parse("content://unknown.provider/audio.mp3")
            )
        )
        assertFalse(
            NativeLocalAudioLibrary.isLocalSourceUri(
                Uri.parse("file:///data/user/0/com.example.app/files/audio.mp3")
            )
        )
    }

    @Test
    fun mediaPlaybackRejectsEveryNetworkAndExternalProviderUri() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val rejected = listOf(
            "https://example.invalid/audio.mp3",
            "http://example.invalid/audio.mp3",
            "content://com.example.provider/audio.mp3",
            "file:///etc/passwd"
        )
        rejected.forEach { uri ->
            assertFalse("External media URI must be rejected: $uri",
                OfflineQuranPlaybackPolicy.isAllowed(uri, context))
        }
    }

    @Test
    fun mediaPlaybackAllowsOnlyFilesInsideTheTwoPrivateLibraries() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val quranDirectory = File(context.filesDir, "quran-library/test-policy").apply { mkdirs() }
        val audioDirectory = File(context.filesDir, "audio-library/test-policy").apply { mkdirs() }
        val outsideDirectory = File(context.filesDir, "other-audio").apply { mkdirs() }
        val quran = File(quranDirectory, "quran.mp3").apply { writeBytes(ByteArray(4096)) }
        val imported = File(audioDirectory, "lesson.mp3").apply { writeBytes(ByteArray(4096)) }
        val outside = File(outsideDirectory, "outside.mp3").apply { writeBytes(ByteArray(4096)) }
        try {
            assertTrue(OfflineQuranPlaybackPolicy.isAllowed(quran.toURI().toString(), context))
            assertTrue(OfflineQuranPlaybackPolicy.isAllowed(imported.toURI().toString(), context))
            assertFalse(OfflineQuranPlaybackPolicy.isAllowed(outside.toURI().toString(), context))
        } finally {
            quran.delete()
            imported.delete()
            outside.delete()
            quranDirectory.delete()
            audioDirectory.delete()
            outsideDirectory.delete()
        }
    }

    @Test
    fun previouslyDownloadedQuranTracksRemainPlayableWithoutNetwork() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val reciterName = "عبد الرحمن بنموسى"
        val narration = "ورش عن نافع"
        val directoryId = MessageDigest.getInstance("SHA-256")
            .digest("$reciterName|$narration".toByteArray(Charsets.UTF_8))
            .joinToString("") { "%02x".format(it) }
            .take(24)
        val root = File(context.filesDir, "quran-library/downloads")
        val directory = File(root, directoryId)
        assertTrue(directory.mkdirs() || directory.isDirectory)
        val audio = File(directory, "001.mp3")
        val bytes = ByteArray(8192).also {
            it[0] = 'I'.code.toByte()
            it[1] = 'D'.code.toByte()
            it[2] = '3'.code.toByte()
        }
        audio.writeBytes(bytes)
        val digest = MessageDigest.getInstance("SHA-256")
            .digest(bytes).joinToString("") { "%02x".format(it) }
        File(directory, "001.mp3.sha256").writeText(digest, Charsets.US_ASCII)
        try {
            val reciter = NativeQuranLocalArchive.load(context)
                .single { it.displayName == "عبد الرحمن بن موسى" }
            assertEquals("ورش عن نافع", reciter.narration)
            assertEquals(1, reciter.tracks.size)
            assertEquals(1, reciter.tracks.single().surahNumber)
            assertTrue(OfflineQuranPlaybackPolicy.isAllowed(audio.toURI().toString(), context))
        } finally {
            directory.deleteRecursively()
            if (root.list()?.isEmpty() == true) root.delete()
        }
    }

    @Test
    fun localAudioLibraryRequiresAValidPrivatePathAndMatchingSha256() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val root = File(context.filesDir, "audio-library")
        val directory = File(root, "tawhid")
        assertTrue(directory.mkdirs() || directory.isDirectory)
        val id = "a".repeat(32)
        val file = File(directory, "$id.mp3")
        val bytes = ByteArray(8192).also {
            it[0] = 'I'.code.toByte()
            it[1] = 'D'.code.toByte()
            it[2] = '3'.code.toByte()
        }
        file.writeBytes(bytes)
        val digest = MessageDigest.getInstance("SHA-256")
            .digest(bytes).joinToString("") { "%02x".format(it) }
        val index = JSONArray().put(
            JSONObject()
                .put("id", id)
                .put("category", "tawhid")
                .put("title", "شرح التوحيد")
                .put("author", "الشارح")
                .put("path", "tawhid/$id.mp3")
                .put("sha256", digest)
                .put("sizeBytes", bytes.size)
        )
        val indexFile = File(root, "index.json")
        val previous = indexFile.takeIf { it.isFile }?.readBytes()
        indexFile.writeText(index.toString(), Charsets.UTF_8)
        try {
            val tracks = NativeLocalAudioLibrary.list(context, "tawhid")
            assertEquals(1, tracks.size)
            assertEquals("شرح التوحيد", tracks.single().title)
            assertEquals("الشارح", tracks.single().author)

            file.appendBytes(byteArrayOf(1))
            assertTrue(NativeLocalAudioLibrary.list(context, "tawhid").isEmpty())
        } finally {
            file.delete()
            if (previous != null) indexFile.writeBytes(previous) else indexFile.delete()
            directory.delete()
            if (root.list()?.isEmpty() == true) root.delete()
        }
    }
}
