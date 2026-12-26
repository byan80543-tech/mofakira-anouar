package com.anwar.mofakira.playback

import android.net.Uri

data class LiveStation(
    val name: String,
    val url: String
)

/**
 * Minimal native audio catalogue.
 * Quran, lessons and devotional recordings are bundled in the signed APK.
 * The only network audio capability is the explicitly approved live radio.
 */
object NativeMediaCatalog {
    val surahNames = (
        "الفاتحة,البقرة,آل عمران,النساء,المائدة,الأنعام,الأعراف,الأنفال,التوبة,يونس,هود,يوسف,الرعد,إبراهيم,الحجر,النحل,الإسراء,الكهف,مريم,طه,الأنبياء,الحج,المؤمنون,النور,الفرقان,الشعراء,النمل,القصص,العنكبوت,الروم,لقمان,السجدة,الأحزاب,سبأ,فاطر,يس,الصافات,ص,الزمر,غافر,فصلت,الشورى,الزخرف,الدخان,الجاثية,الأحقاف,محمد,الفتح,الحجرات,ق,الذاريات,الطور,النجم,القمر,الرحمن,الواقعة,الحديد,المجادلة,الحشر,الممتحنة,الصف,الجمعة,المنافقون,التغابن,الطلاق,التحريم,الملك,القلم,الحاقة,المعارج,نوح,الجن,المزمل,المدثر,القيامة,الإنسان,المرسلات,النبأ,النازعات,عبس,التكوير,الانفطار,المطففين,الانشقاق,البروج,الطارق,الأعلى,الغاشية,الفجر,البلد,الشمس,الليل,الضحى,الشرح,التين,العلق,القدر,البينة,الزلزلة,العاديات,القارعة,التكاثر,العصر,الهمزة,الفيل,قريش,الماعون,الكوثر,الكافرون,النصر,المسد,الإخلاص,الفلق,الناس"
        ).split(",")

    private const val RADIO_HOST = "asmaki.ma"
    private const val RADIO_PORT = 8000

    fun quickRadioStation(): LiveStation =
        LiveStation("إذاعة زين بلادي للقرآن الكريم", "https://asmaki.ma:8000/radio.mp3")

    /** A static station label remains visible offline; live playback needs network. */
    fun offlineStations(): List<LiveStation> = listOf(quickRadioStation())

    /** Compatibility method; never queries a remote station catalogue. */
    fun loadStations(): List<LiveStation> = offlineStations()

    /**
     * Strict stream allowlist. No arbitrary host, scheme, port, credentials,
     * query string or fragment is accepted. Redirect handling adds same-host
     * and same-port checks before every subsequent request.
     */
    fun isAllowedLiveRadioUrl(raw: String): Boolean = runCatching {
        val uri = Uri.parse(raw.trim())
        val host = uri.host?.lowercase()?.trimEnd('.') ?: return@runCatching false
        val path = uri.path ?: return@runCatching false
        uri.scheme == "https" &&
            host == RADIO_HOST &&
            uri.port == RADIO_PORT &&
            path.startsWith("/") &&
            path.length <= 256 &&
            path.split('/').none { it == "." || it == ".." } &&
            uri.userInfo == null &&
            uri.query == null &&
            uri.fragment == null
    }.getOrDefault(false)
}
