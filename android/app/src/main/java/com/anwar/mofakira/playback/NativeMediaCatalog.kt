package com.anwar.mofakira.playback

import android.net.Uri
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.io.ByteArrayOutputStream

data class QuranEdition(
    val reciterName: String,
    val narrationName: String,
    val serverUrl: String,
    val availableSurahs: List<Int>
) {
    val displayName: String
        get() = if (narrationName.isBlank()) reciterName else "$reciterName — $narrationName"

    fun surahUrl(number: Int): String =
        serverUrl.trimEnd('/') + "/" + number.toString().padStart(3, '0') + ".mp3"
}

data class LiveStation(
    val name: String,
    val url: String
)

data class LessonSeries(
    val id: String,
    val title: String,
    val count: Int,
    val urlForIndex: (Int) -> String,
    val trackNames: List<String> = emptyList()
) {
    fun trackTitle(index: Int): String =
        trackNames.getOrNull(index) ?: "الدرس ${(index + 1).toString().padStart(2, '0')} من $count"
}

data class DevotionalTrack(
    val id: String,
    val title: String,
    val sourceLabel: String,
    val url: String
)

/**
 * Native mirror of the verified catalog used by the current notebook.
 *
 * Dynamic Quran readers and radio stations are loaded from the same MP3Quran
 * API used by the web application. Direct audio URLs stay HTTPS-only.
 */
object NativeMediaCatalog {
    private val allSurahs = (1..114).toList()

    val surahNames = (
        "الفاتحة,البقرة,آل عمران,النساء,المائدة,الأنعام,الأعراف,الأنفال,التوبة,يونس,هود,يوسف,الرعد,إبراهيم,الحجر,النحل,الإسراء,الكهف,مريم,طه,الأنبياء,الحج,المؤمنون,النور,الفرقان,الشعراء,النمل,القصص,العنكبوت,الروم,لقمان,السجدة,الأحزاب,سبأ,فاطر,يس,الصافات,ص,الزمر,غافر,فصلت,الشورى,الزخرف,الدخان,الجاثية,الأحقاف,محمد,الفتح,الحجرات,ق,الذاريات,الطور,النجم,القمر,الرحمن,الواقعة,الحديد,المجادلة,الحشر,الممتحنة,الصف,الجمعة,المنافقون,التغابن,الطلاق,التحريم,الملك,القلم,الحاقة,المعارج,نوح,الجن,المزمل,المدثر,القيامة,الإنسان,المرسلات,النبأ,النازعات,عبس,التكوير,الانفطار,المطففين,الانشقاق,البروج,الطارق,الأعلى,الغاشية,الفجر,البلد,الشمس,الليل,الضحى,الشرح,التين,العلق,القدر,البينة,الزلزلة,العاديات,القارعة,التكاثر,العصر,الهمزة,الفيل,قريش,الماعون,الكوثر,الكافرون,النصر,المسد,الإخلاص,الفلق,الناس"
        ).split(",")

    private val curatedEditions = listOf(
        // Moroccan Warsh recitations listed in MP3Quran's catalogue.
        // The publisher's rights policy permits copying materials hosted on its own site.
        QuranEdition("العيون الكوشي", "ورش عن نافع", "https://server11.mp3quran.net/koshi/", allSurahs),
        QuranEdition("عمر القزابري", "ورش عن نافع", "https://server9.mp3quran.net/omar_warsh/", allSurahs),
        QuranEdition("رشيد بلعالية", "ورش عن نافع", "https://server6.mp3quran.net/bl3/Rewayat-Warsh-A-n-Nafi/", allSurahs),
        QuranEdition("عبد الرحمن بنموسى", "ورش عن نافع", "https://media.way2quran.com/abdel-rahman-benmoussa/warsh-an-nafi/", allSurahs),
        QuranEdition("مشاري العفاسي", "حفص", "https://server8.mp3quran.net/afs/", allSurahs),
        QuranEdition("ماهر المعيقلي", "حفص", "https://server12.mp3quran.net/maher/", allSurahs),
        QuranEdition("عبدالرحمن السديس", "حفص", "https://server11.mp3quran.net/sds/", allSurahs),
        QuranEdition("سعود الشريم", "حفص", "https://server7.mp3quran.net/shur/", allSurahs),
        QuranEdition("عبدالباسط عبدالصمد", "حفص", "https://server7.mp3quran.net/basit/", allSurahs),
        QuranEdition("سعد الغامدي", "حفص", "https://server7.mp3quran.net/s_gmd/", allSurahs),
        QuranEdition("أحمد العجمي", "حفص", "https://server10.mp3quran.net/ajm/", allSurahs),
        QuranEdition("ياسر الدوسري", "حفص", "https://server11.mp3quran.net/yasser/", allSurahs),
        QuranEdition("أبو بكر الشاطري", "حفص", "https://server11.mp3quran.net/shatri/", allSurahs),
        QuranEdition("محمد صديق المنشاوي", "حفص", "https://server10.mp3quran.net/minsh/", allSurahs),
        QuranEdition("إبراهيم الأخضر", "حفص", "https://server6.mp3quran.net/akdr/", allSurahs),
        QuranEdition("محمد أيوب", "حفص", "https://cdn.mp3quran.net/audio/muhammad-ayyub/r1/", allSurahs)
    )

    val lessonSeries = listOf(
        LessonSeries("tawhid", "شرح كتاب التوحيد — السلسلة الكاملة", 55,
            { i -> "https://d1.islamhouse.com/data/ar/ih_sounds/chain_01/shar7-ketab-taw7eed-al-badr/ar-${(i + 1).toString().padStart(2, '0')}-shar7-ketab-taw7eed-al-badr.mp3" }),
        LessonSeries("wasitiyya", "شرح العقيدة الواسطية (عام 1432هـ)", 50,
            { i -> "https://archive.org/download/Sharh_Wasitiya_1432H/${(i + 1).toString().padStart(2, '0')}.mp3" }),
        LessonSeries("dawa", "شرح الداء والدواء", 83,
            { i -> "https://sabil-alrashad.com/Home/DownloadAudioFile/${36 + i}" }),
        LessonSeries("usul", "شرح ثلاثة الأصول (1429هـ)", 17,
            { i -> "https://al-badr.net/download/esound/choroohat/tsalatsatul-ushul/${(i + 1).toString().padStart(2, '0')}.mp3" }),
        LessonSeries("usul2", "شرح الأصول الثلاثة وأدلتها (1434هـ)", 9,
            { i -> "https://al-badr.net/download/esound/choroohat/tsalatsatul-ushul-1434h/${(i + 1).toString().padStart(2, '0')}.mp3" }),
        LessonSeries("qawaid", "شرح القواعد الأربع", 3,
            { i -> "https://al-badr.net/download/esound/choroohat/kawaid-alarbaa/${(i + 1).toString().padStart(3, '0')}.mp3" }),
        LessonSeries("nawqid", "شرح نواقض الإسلام (1431هـ)", 11,
            { i -> "https://al-badr.net/download/esound/choroohat/nawaqidlul-islam/${(i + 1).toString().padStart(2, '0')}.mp3" }),
        LessonSeries("kashf", "شرح كشف الشبهات (1428–1429هـ)", 11,
            { i -> "https://al-badr.net/download/esound/choroohat/Kashf-Alshubuhat/${(i + 1).toString().padStart(2, '0')}.mp3" }),
        LessonSeries("masail", "شرح مسائل الجاهلية", 11,
            { i -> "https://al-badr.net/download/esound/choroohat/masail-aljahilia/${(i + 1).toString().padStart(3, '0')}.mp3" }),
        LessonSeries("usulIman", "شرح كتاب أصول الإيمان", 30,
            { i -> "https://al-badr.net/download/esound/choroohat/usul-aliman/${(i + 1).toString().padStart(3, '0')}.mp3" }),
        LessonSeries("usulAqaid", "شرح رسالة أصول العقائد الدينية", 14,
            { i -> "https://al-badr.net/download/esound/choroohat/usul-alakaid/${(i + 1).toString().padStart(3, '0')}.mp3" }),
        LessonSeries("kabair", "شرح كتاب الكبائر", 41,
            { i -> "https://al-badr.net/download/esound/choroohat/alkabair-li-abdil-wahhab/${(i + 1).toString().padStart(2, '0')}.mp3" }),
        LessonSeries("sharia", "شرح كتاب الشريعة للآجري", 140,
            { i -> "https://archive.org/download/fawaid_051/${(i + 1).toString().padStart(3, '0')}.mp3" }),
        LessonSeries("maarij", "تعليق على معارج القبول", 280,
            { i -> "https://al-badr.net/download/esound/choroohat/ma3arijul-qobul/${(i + 1).toString().padStart(3, '0')}.mp3" }),
        LessonSeries("jawhara", "شرح الجوهرة الفريدة في تحقيق العقيدة", 6,
            { i -> "https://mail.al-badr.net/download/esound/choroohat/Manduma-Aljawhara/${(i + 1).toString().padStart(2, '0')}.mp3" },
            listOf("من البيت 1 إلى 57", "من البيت 58 إلى 91", "من البيت 92 إلى 135", "من البيت 136 إلى 196", "من البيت 197 إلى 248", "من البيت 249 إلى 296"))
    )

    val devotionalTracks = listOf(
        DevotionalTrack(
            "ya-rab",
            "يا رب إن عظمت ذنوبي",
            "الملف 004",
            "https://archive.org/download/20240309_20240309_1714/" +
                Uri.encode("004  الشيخ سيد النقشبندى, يا رب ان عظمت ذنوبى كثرة.mp3")
        ),
        DevotionalTrack(
            "aghayb",
            "أغيب وذو اللطائف لا يغيب",
            "ضمن المجموعة الصوتية · الملف 007",
            "https://archive.org/download/20240309_20240309_1714/" +
                Uri.encode("007  مجموعه ابتهالات مختارة نادرة جدا للشيخ النقشبندى.mp3")
        )
    )

    /** Local, curated reader catalogue available without an internet connection. */
    fun offlineReciters(): List<QuranEdition> = curatedEditions

    /** A saved station entry for offline UI continuity; playback itself remains live/network-based. */
    fun offlineStations(): List<LiveStation> = listOf(quickRadioStation())

    fun loadReciters(): List<QuranEdition> {
        val dynamic = runCatching {
            val root = getJson("https://www.mp3quran.net/api/v3/reciters?language=ar")
            val reciters = root.optJSONArray("reciters") ?: return@runCatching emptyList()
            buildList {
                for (i in 0 until reciters.length()) {
                    val reciter = reciters.optJSONObject(i) ?: continue
                    val reciterName = safeText(reciter.optString("name"), "قارئ")
                    val moshafArray = reciter.optJSONArray("moshaf") ?: continue
                    for (j in 0 until moshafArray.length()) {
                        val moshaf = moshafArray.optJSONObject(j) ?: continue
                        val server = safeHttps(moshaf.optString("server")) ?: continue
                        val rawList = moshaf.optString("surah_list")
                        val surahs = rawList.split(",")
                            .mapNotNull { it.trim().toIntOrNull() }
                            .filter { it in 1..114 }
                            .distinct()
                            .sorted()
                        val total = moshaf.optInt("surah_total", 0)
                        val available = when {
                            surahs.isNotEmpty() -> surahs
                            total in 1..114 -> (1..total).toList()
                            else -> emptyList()
                        }
                        if (available.isEmpty()) continue
                        val narration = safeText(moshaf.optString("name"), "رواية متاحة")
                        add(QuranEdition(reciterName, narration, server, available))
                    }
                }
            }
        }.getOrDefault(emptyList())

        val combined = LinkedHashMap<String, QuranEdition>()
        (curatedEditions + dynamic).forEach { edition ->
            val key = edition.displayName + "|" + edition.serverUrl.trimEnd('/')
            combined.putIfAbsent(key, edition)
        }
        return combined.values.sortedBy { it.displayName }
    }

    fun quickRadioStation(): LiveStation =
        LiveStation("إذاعة زين بلادي للقرآن الكريم", "https://asmaki.ma:8000/radio.mp3")

    fun loadStations(): List<LiveStation> {
        val dynamic = runCatching {
            val root = getJson("https://www.mp3quran.net/api/v3/radios?language=ar")
            val radios = root.optJSONArray("radios") ?: return@runCatching emptyList()
            buildList {
                for (i in 0 until radios.length()) {
                    val item = radios.optJSONObject(i) ?: continue
                    val url = safeHttps(item.optString("url")) ?: continue
                    val name = safeText(item.optString("name"), "إذاعة القرآن")
                    add(LiveStation(name, url))
                }
            }
        }.getOrDefault(emptyList())

        val combined = LinkedHashMap<String, LiveStation>()
        dynamic.forEach { combined[it.url] = it }
        val fallbackUrl = safeHttps("https://asmaki.ma:8000/radio.mp3")
        if (fallbackUrl != null) {
            combined.remove(fallbackUrl)
            val ordered = linkedMapOf(fallbackUrl to LiveStation("إذاعة زين بلادي للقرآن الكريم", fallbackUrl))
            combined.forEach { (url, station) -> ordered[url] = station }
            return ordered.values.toList()
        }
        return combined.values.toList()
    }

    private fun getJson(rawUrl: String): JSONObject {
        val endpoint = Uri.parse(rawUrl)
        require(
            endpoint.scheme == "https" &&
                endpoint.host == "www.mp3quran.net" &&
                (endpoint.port == -1 || endpoint.port == 443) &&
                endpoint.userInfo == null
        ) { "Unapproved media catalog endpoint" }

        val connection = (URL(rawUrl).openConnection() as HttpURLConnection).apply {
            connectTimeout = 8_000
            readTimeout = 10_000
            requestMethod = "GET"
            setRequestProperty("Accept", "application/json")
            setRequestProperty("User-Agent", "MofakiraAnwarAndroid/0.2")
            // Catalog redirects are deliberately rejected. The endpoint must
            // answer from the configured HTTPS origin.
            instanceFollowRedirects = false
        }
        try {
            if (connection.responseCode !in 200..299) {
                throw IllegalStateException("Catalog HTTP response rejected")
            }
            val declaredLength = connection.contentLength.toLong()
            require(declaredLength < 0L || declaredLength <= MAX_CATALOG_BYTES) {
                "Audio catalog response is too large"
            }

            val output = ByteArrayOutputStream()
            connection.inputStream.use { input ->
                val buffer = ByteArray(8 * 1024)
                var total = 0
                while (true) {
                    val count = input.read(buffer)
                    if (count < 0) break
                    total += count
                    require(total <= MAX_CATALOG_BYTES) { "Audio catalog response is too large" }
                    output.write(buffer, 0, count)
                }
            }
            return JSONObject(String(output.toByteArray(), Charsets.UTF_8))
        } finally {
            connection.disconnect()
        }
    }

    /**
     * Catalog-provided media URLs are accepted only from providers already
     * deliberately used by the native audio catalog. Arbitrary HTTPS hosts
     * from a remote JSON response are not considered trusted.
     */
    private fun safeHttps(raw: String): String? {
        val candidate = raw.trim()
        if (candidate.length !in 9..2_000) return null
        return runCatching {
            val uri = Uri.parse(candidate)
            val host = uri.host?.lowercase()?.trimEnd('.') ?: return@runCatching null
            val hostAllowed =
                host == "mp3quran.net" || host.endsWith(".mp3quran.net") ||
                host == "media.way2quran.com" ||
                host == "asmaki.ma"
            val portAllowed = uri.port == -1 || uri.port == 443 ||
                (host == "asmaki.ma" && uri.port == 8000)
            if (uri.scheme != "https" || !hostAllowed || !portAllowed ||
                uri.userInfo != null || uri.encodedFragment != null
            ) null else uri.toString()
        }.getOrNull()
    }

    /** Validate any stream persisted or passed to the native Media3 player. */
    fun isAllowedMediaUrl(raw: String): Boolean = runCatching {
        val uri = Uri.parse(raw.trim())
        val host = uri.host?.lowercase()?.trimEnd('.') ?: return@runCatching false
        val hostAllowed =
            host == "mp3quran.net" || host.endsWith(".mp3quran.net") ||
            host == "media.way2quran.com" ||
            host == "asmaki.ma" ||
            host == "archive.org" || host.endsWith(".archive.org") ||
            host == "sabil-alrashad.com" || host == "www.sabil-alrashad.com" ||
            host == "al-badr.net" || host == "mail.al-badr.net" ||
            host == "d1.islamhouse.com"
        val portAllowed = uri.port == -1 || uri.port == 443 ||
            (host == "asmaki.ma" && uri.port == 8000)
        uri.scheme == "https" && hostAllowed && portAllowed &&
            uri.userInfo == null && uri.encodedFragment == null
    }.getOrDefault(false)

    private const val MAX_CATALOG_BYTES = 5_000_000L

    private fun safeText(raw: String?, fallback: String): String {
        val value = raw.orEmpty().trim().replace(Regex("\\s+"), " ")
        return if (value.isNotEmpty()) value.take(120) else fallback
    }
}
