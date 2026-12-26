package com.anwar.mofakira.alarm

import java.time.Instant
import java.time.LocalDate
import java.time.LocalTime
import java.time.ZoneId
import java.time.ZonedDateTime
import java.text.Normalizer
import kotlin.math.PI
import kotlin.math.abs
import kotlin.math.acos
import kotlin.math.atan
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.floor
import kotlin.math.sin
import kotlin.math.tan

/**
 * Offline port of the project's bundled PrayTime 3.2 engine.
 * City coordinates and calculation methods follow the bundled offline engine.
 * Morocco deliberately uses fixed UTC because the Kingdom's statutory clock
 * returned to GMT in September 2026; it must not depend on device tzdata.
 */
object LocalPrayerCalculator {
    data class Place(
        val country: String,
        val city: String,
        val aliases: List<String>,
        val latitude: Double,
        val longitude: Double,
        val zone: String
    )

    private val places = listOf(
        Place("Morocco","Meknes",listOf("مكناس","Mequinez"),33.8935,-5.5473,"UTC"),
        Place("Morocco","Fes",listOf("فاس","Fez"),34.0331,-5.0003,"UTC"),
        Place("Morocco","Casablanca",listOf("الدار البيضاء","دار بوعزة","النواصر","بوسكورة"),33.5731,-7.5898,"UTC"),
        Place("Morocco","Rabat",listOf("الرباط","سلا","تمارة","تامسنا"),34.0209,-6.8416,"UTC"),
        Place("Morocco","Tangier",listOf("طنجة","Tanger"),35.7595,-5.8340,"UTC"),
        Place("Morocco","Marrakech",listOf("مراكش","تامنصورت","Marrakesh"),31.6295,-7.9811,"UTC"),
        Place("Morocco","Agadir",listOf("أكادير","اكادير","إنزكان","أيت ملول","الدشيرة الجهادية"),30.4278,-9.5981,"UTC"),
        Place("Morocco","Oujda",listOf("وجدة"),34.6814,-1.9086,"UTC"),
        Place("Morocco","Tetouan",listOf("تطوان"),35.5889,-5.3626,"UTC"),
        Place("Morocco","Kenitra",listOf("القنيطرة"),34.2610,-6.5802,"UTC"),
        Place("Morocco","Safi",listOf("آسفي","اسفي"),32.2994,-9.2372,"UTC"),
        Place("Morocco","Taza",listOf("تازة"),34.2132,-4.0103,"UTC"),
        Place("Morocco","Al Hoceima",listOf("الحسيمة","Hoceima"),35.2493,-3.9371,"UTC"),
        Place("Morocco","Nador",listOf("الناظور"),35.1681,-2.9335,"UTC"),
        Place("Morocco","Beni Mellal",listOf("بني ملال"),32.3373,-6.3498,"UTC"),
        Place("Morocco","Khouribga",listOf("خريبكة"),32.8811,-6.9063,"UTC"),
        Place("Morocco","Settat",listOf("سطات"),33.0010,-7.6166,"UTC"),
        Place("Morocco","Berkane",listOf("بركان"),34.9204,-2.3196,"UTC"),
        Place("Morocco","Larache",listOf("العرائش"),35.1932,-6.1557,"UTC"),
        Place("Morocco","Essaouira",listOf("الصويرة"),31.5085,-9.7595,"UTC"),
        Place("Morocco","Taroudant",listOf("تارودانت"),30.4703,-8.8769,"UTC"),
        Place("Morocco","Guelmim",listOf("كلميم"),28.9870,-10.0574,"UTC"),
        Place("Morocco","Dakhla",listOf("الداخلة"),23.6848,-15.9579,"UTC"),

        Place("Morocco","El Jadida",listOf("الجديدة"),33.2316,-8.5007,"UTC"),
        Place("Morocco","Mohammedia",listOf("المحمدية","عين حرودة"),33.6866,-7.3830,"UTC"),
        Place("Morocco","Khemisset",listOf("الخميسات"),33.8240,-6.0663,"UTC"),
        Place("Morocco","Khenifra",listOf("خنيفرة"),32.9394,-5.6675,"UTC"),
        Place("Morocco","Taourirt",listOf("تاوريرت"),34.4073,-2.8973,"UTC"),
        Place("Morocco","Ouarzazate",listOf("ورزازات"),30.9335,-6.9370,"UTC"),
        Place("Morocco","Errachidia",listOf("الرشيدية"),31.9314,-4.4244,"UTC"),
        Place("Morocco","Laayoune",listOf("العيون"),27.1536,-13.2033,"UTC"),
        Place("Morocco","Tiznit",listOf("تيزنيت"),29.6974,-9.7316,"UTC"),
        Place("Morocco","Sidi Ifni",listOf("سيدي إفني"),29.3797,-10.1729,"UTC"),
        Place("Morocco","Midelt",listOf("ميدلت"),32.6852,-4.7451,"UTC"),
        Place("Morocco","Ifrane",listOf("إفران"),33.5228,-5.1107,"UTC"),
        Place("Morocco","Azrou",listOf("أزرو"),33.4344,-5.2213,"UTC"),
        Place("Morocco","Chefchaouen",listOf("شفشاون"),35.1688,-5.2636,"UTC"),
        Place("Morocco","Asilah",listOf("أصيلة"),35.4650,-6.0345,"UTC"),
        Place("Morocco","Ksar El Kebir",listOf("القصر الكبير"),35.0000,-5.9000,"UTC"),
        Place("Morocco","Guercif",listOf("جرسيف"),34.2257,-3.3533,"UTC"),
        Place("Morocco","Oued Zem",listOf("وادي زم"),32.8627,-6.5736,"UTC"),
        Place("Morocco","Berrechid",listOf("برشيد","الدروة"),33.2655,-7.5875,"UTC"),
        Place("Morocco","Sefrou",listOf("صفرو"),33.8305,-4.8353,"UTC"),
        Place("Morocco","Figuig",listOf("فجيج"),32.1089,-1.2285,"UTC"),
        Place("Morocco","Zagora",listOf("زاكورة"),30.3292,-5.8383,"UTC"),
        Place("Morocco","Boujdour",listOf("بوجدور"),26.1263,-14.4840,"UTC"),
        Place("Morocco","Smara",listOf("السمارة"),26.7384,-11.6711,"UTC"),

        Place("Morocco","Ben Slimane",listOf("بن سليمان"),33.6060,-7.1190,"UTC"),
        Place("Morocco","M'diq",listOf("المضيق"),35.6840,-5.3260,"UTC"),
        Place("Morocco","Youssoufia",listOf("اليوسفية"),32.2462,-8.5299,"UTC"),
        Place("Morocco","Azemmour",listOf("أزمور"),33.2890,-8.3420,"UTC"),
        Place("Morocco","Ouezzane",listOf("وزان"),34.8000,-5.6000,"UTC"),
        Place("Morocco","Ahfir",listOf("أحفير"),34.9530,-2.1000,"UTC"),
        Place("Morocco","Bouznika",listOf("بوزنيقة"),33.7890,-7.1590,"UTC"),
        Place("Morocco","El Kelaa des Sraghna",listOf("قلعة السراغنة"),32.0494,-7.4069,"UTC"),
        Place("Morocco","Fquih Ben Salah",listOf("الفقيه بن صالح"),32.5019,-6.6862,"UTC"),
        Place("Morocco","Tinghir",listOf("تنغير"),31.5144,-5.5322,"UTC"),
        Place("Morocco","Martil",listOf("مرتيل"),35.6170,-5.2750,"UTC"),
        Place("Morocco","Fnideq",listOf("الفنيدق"),35.8503,-5.3575,"UTC"),
        Place("Morocco","Sidi Kacem",listOf("سيدي قاسم"),34.2200,-5.7100,"UTC"),
        Place("Morocco","Sidi Slimane",listOf("سيدي سليمان"),34.2600,-5.9300,"UTC"),
        Place("Morocco","Ben Guerir",listOf("بنجرير"),32.2297,-7.9539,"UTC"),
        Place("Morocco","Kasba Tadla",listOf("قصبة تادلة"),32.5997,-6.2694,"UTC"),
        Place("Morocco","Tan-Tan",listOf("طانطان"),28.4333,-11.1000,"UTC"),
        Place("Morocco","Saidia",listOf("السعيدية"),35.0800,-2.2300,"UTC"),
        Place("Morocco","Bouarfa",listOf("بوعرفة"),32.5300,-1.9600,"UTC")
    ) + listOf(
        Place("Algeria","Algiers",listOf("الجزائر","Alger"),36.7538,3.0588,"Africa/Algiers"),
        Place("Tunisia","Tunis",listOf("تونس"),36.8065,10.1815,"Africa/Tunis"),
        Place("Libya","Tripoli",listOf("طرابلس"),32.8872,13.1913,"Africa/Tripoli"),
        Place("Egypt","Cairo",listOf("القاهرة"),30.0444,31.2357,"Africa/Cairo"),
        Place("Sudan","Khartoum",listOf("الخرطوم"),15.5007,32.5599,"Africa/Khartoum"),
        Place("Mauritania","Nouakchott",listOf("نواكشوط"),18.0735,-15.9582,"Africa/Nouakchott"),
        Place("Somalia","Mogadishu",listOf("مقديشو"),2.0469,45.3182,"Africa/Mogadishu"),
        Place("Djibouti","Djibouti",listOf("جيبوتي"),11.5721,43.1456,"Africa/Djibouti"),
        Place("Comoros","Moroni",listOf("موروني"),-11.7172,43.2473,"Indian/Comoro"),
        Place("Saudi Arabia","Riyadh",listOf("الرياض"),24.7136,46.6753,"Asia/Riyadh"),
        Place("Yemen","Sanaa",listOf("صنعاء","Sana"),15.3694,44.1910,"Asia/Aden"),
        Place("Oman","Muscat",listOf("مسقط"),23.5880,58.3829,"Asia/Muscat"),
        Place("United Arab Emirates","Abu Dhabi",listOf("أبو ظبي","ابوظبي"),24.4539,54.3773,"Asia/Dubai"),
        Place("Qatar","Doha",listOf("الدوحة"),25.2854,51.5310,"Asia/Qatar"),
        Place("Bahrain","Manama",listOf("المنامة"),26.2285,50.5860,"Asia/Bahrain"),
        Place("Kuwait","Kuwait City",listOf("مدينة الكويت","الكويت"),29.3759,47.9774,"Asia/Kuwait"),
        Place("Iraq","Baghdad",listOf("بغداد"),33.3152,44.3661,"Asia/Baghdad"),
        Place("Syria","Damascus",listOf("دمشق"),33.5138,36.2765,"Asia/Damascus"),
        Place("Lebanon","Beirut",listOf("بيروت"),33.8938,35.5018,"Asia/Beirut"),
        Place("Jordan","Amman",listOf("عمان","عمّان"),31.9539,35.9106,"Asia/Amman"),
        Place("Palestine","Gaza",listOf("غزة"),31.5017,34.4668,"Asia/Gaza"),
        Place("Turkey","Ankara",listOf("أنقرة","انقرة"),39.9334,32.8597,"Europe/Istanbul"),
        Place("France","Paris",listOf("باريس"),48.8566,2.3522,"Europe/Paris"),
        Place("Germany","Berlin",listOf("برلين"),52.5200,13.4050,"Europe/Berlin"),
        Place("United Kingdom","London",listOf("لندن"),51.5072,-0.1276,"Europe/London"),
        Place("United States","Washington",listOf("واشنطن","Washington DC","Washington, DC"),38.9072,-77.0369,"America/New_York"),
        Place("Canada","Ottawa",listOf("أوتاوا","اوتاوا"),45.4215,-75.6972,"America/Toronto"),
        Place("Pakistan","Islamabad",listOf("إسلام آباد","اسلام اباد"),33.6844,73.0479,"Asia/Karachi"),
        Place("India","New Delhi",listOf("نيودلهي","دلهي","Delhi"),28.6139,77.2090,"Asia/Kolkata"),
        Place("Malaysia","Kuala Lumpur",listOf("كوالالمبور"),3.1390,101.6869,"Asia/Kuala_Lumpur"),
        Place("Indonesia","Jakarta",listOf("جاكرتا"),-6.2088,106.8456,"Asia/Jakarta")
    )

    private data class Method(
        val fajr: Double,
        val isha: Double,
        val ishaMinutes: Double? = null,
        val maghribMinutes: Double = 1.0,
        val tuneSunrise: Double = 0.0,
        val tuneDhuhr: Double = 0.0,
        val tuneMaghrib: Double = 0.0
    )

    private data class SunPosition(val declination: Double, val equation: Double)

    fun timeZone(country: String, city: String): ZoneId? = findPlace(country, city)?.let {
        ZoneId.of(it.zone)
    }

    fun supportedCities(): List<Pair<String, String>> =
        places.flatMap { place ->
            val names = arabicCityAliases(place).ifEmpty { listOf(place.city) }
            names.map { place.country to it }
        }.distinctBy { (country, city) -> normalizeCountry(country) + "|" + normalize(city) }

    fun supportedCities(country: String): List<Pair<String, String>> {
        val countryKey = normalizeCountry(country)
        return places.filter { normalizeCountry(it.country) == countryKey }
            .flatMap { place ->
                val aliases = arabicCityAliases(place)
                val primaryLabel = aliases.firstOrNull() ?: place.city
                listOf(place.city to primaryLabel) + aliases.drop(1).map { it to it }
            }
            .distinctBy { normalize(it.first) }
            .sortedBy { it.second }
    }

    fun isSupportedCity(country: String, city: String): Boolean = findPlace(country, city) != null

    fun cityLabel(country: String, city: String): String {
        val place = findPlace(country, city) ?: return city
        return arabicCityAliases(place).firstOrNull { normalize(it) == normalize(city) }
            ?: cityLabel(place)
    }

    private fun arabicCityAliases(place: Place): List<String> =
        place.aliases.filter { alias -> alias.any { ch -> ch in '\u0600'..'\u06FF' } }
            .distinctBy(::normalize)

    private fun cityLabel(place: Place): String =
        arabicCityAliases(place).firstOrNull() ?: place.city

    fun calculateDay(
        country: String,
        city: String,
        method: String,
        school: String,
        date: LocalDate
    ): Map<String, LocalTime> {
        val place = findPlace(country, city)
            ?: throw IllegalArgumentException("المدينة غير مدرجة في الحساب المحلي: $city")
        val zone = ZoneId.of(place.zone)
        val settings = methodFor(method)
        val utcStart = date.atStartOfDay(ZoneId.of("UTC")).toInstant().toEpochMilli()
        val lat = place.latitude
        val lng = place.longitude

        fun sunPosition(time: Double): SunPosition {
            val d = utcStart / 86_400_000.0 - 10_957.5 + time / 24.0 - lng / 360.0
            val g = mod(357.529 + 0.98560028 * d, 360.0)
            val q = mod(280.459 + 0.98564736 * d, 360.0)
            val l = mod(q + 1.915 * sinD(g) + 0.020 * sinD(2 * g), 360.0)
            val e = 23.439 - 0.00000036 * d
            val ra = mod(atan2(cosD(e) * sinD(l), cosD(l)) * 180.0 / PI / 15.0, 24.0)
            return SunPosition(asinD(sinD(e) * sinD(l)), q / 15.0 - ra)
        }

        fun midDay(time: Double): Double = mod(12.0 - sunPosition(time).equation, 24.0)

        fun angleTime(angle: Double, time: Double, direction: Double = 1.0): Double {
            val decl = sunPosition(time).declination
            val denominator = cosD(lat) * cosD(decl)
            val ratio = (-sinD(angle) - sinD(lat) * sinD(decl)) / denominator
            if (!ratio.isFinite() || ratio < -1.0 || ratio > 1.0) return Double.NaN
            return midDay(time) + acosD(ratio) / 15.0 * direction
        }

        val asrFactor = if (school == "1") 2.0 else 1.0
        fun asrAngle(time: Double): Double {
            val decl = sunPosition(time).declination
            val x = asrFactor + tanD(abs(lat - decl))
            return -atanD(1.0 / x)
        }

        var fajr = angleTime(settings.fajr, 5.0, -1.0)
        var sunrise = angleTime(0.833, 6.0, -1.0)
        var dhuhr = midDay(12.0)
        var asr = angleTime(asrAngle(13.0), 13.0)
        var sunset = angleTime(0.833, 18.0)
        var maghrib = angleTime(1.0, 18.0)
        var isha = angleTime(settings.isha, 18.0)
        val night = 24.0 + sunrise - sunset
        val portion = night / 2.0
        if (!fajr.isFinite() || sunrise - fajr > portion) fajr = sunrise - portion
        if (!isha.isFinite() || isha - sunset > portion) isha = sunset + portion
        if (!maghrib.isFinite() || maghrib - sunset > portion) maghrib = sunset + portion

        maghrib = sunset + settings.maghribMinutes / 60.0
        if (settings.ishaMinutes != null) isha = maghrib + settings.ishaMinutes / 60.0
        dhuhr += settings.tuneDhuhr / 60.0

        val raw = linkedMapOf(
            "Fajr" to fajr,
            "Sunrise" to sunrise + settings.tuneSunrise / 60.0,
            "Dhuhr" to dhuhr,
            "Asr" to asr,
            "Sunset" to sunset,
            "Maghrib" to maghrib + settings.tuneMaghrib / 60.0,
            "Isha" to isha
        )
        return raw.mapValues { (key, hours) ->
            require(hours.isFinite()) { "تعذّر حساب $key لهذه المدينة" }
            val epoch = utcStart + floor((hours - lng / 15.0) * 3_600_000.0).toLong()
            val rounded = floor(epoch / 60_000.0 + 0.5).toLong() * 60_000L
            ZonedDateTime.ofInstant(Instant.ofEpochMilli(rounded), zone).toLocalTime()
        }
    }

    private fun methodFor(value: String): Method = when (value) {
        "1" -> Method(18.0, 18.0)
        "2" -> Method(15.0, 15.0)
        "3", "auto" -> Method(18.0, 17.0)
        "4" -> Method(18.5, 90.0, ishaMinutes = 90.0)
        "5" -> Method(19.5, 17.5)
        "8" -> Method(19.5, 90.0, ishaMinutes = 90.0)
        "9" -> Method(18.0, 17.5)
        "10" -> Method(18.0, 90.0, ishaMinutes = 90.0)
        "12" -> Method(12.0, 12.0)
        "13" -> Method(18.0, 17.0)
        "17" -> Method(20.0, 18.0)
        "18" -> Method(18.0, 18.0)
        "19" -> Method(18.0, 17.0)
        "21" -> Method(19.0, 17.0, tuneSunrise = -5.0, tuneDhuhr = 5.0, tuneMaghrib = 5.0)
        "23" -> Method(18.0, 18.0)
        else -> Method(18.0, 17.0)
    }

    private fun findPlace(country: String, city: String): Place? {
        val countryKey = normalizeCountry(country)
        val cityKey = normalize(city)
        return places.firstOrNull { place ->
            normalizeCountry(place.country) == countryKey &&
                (listOf(place.city) + place.aliases).any { normalize(it) == cityKey }
        }
    }

    private fun normalizeCountry(value: String): String {
        val normalized = normalize(value)
        return when (normalized) {
            "المغرب", "المملكه المغربيه" -> "morocco"
            "الجزائر" -> "algeria"
            "تونس" -> "tunisia"
            "ليبيا" -> "libya"
            "مصر" -> "egypt"
            "السودان" -> "sudan"
            "موريتانيا" -> "mauritania"
            "الصومال" -> "somalia"
            "جيبوتي" -> "djibouti"
            "جزر القمر" -> "comoros"
            "السعوديه" -> "saudi arabia"
            "اليمن" -> "yemen"
            "عمان" -> "oman"
            "الامارات" -> "united arab emirates"
            "قطر" -> "qatar"
            "البحرين" -> "bahrain"
            "الكويت" -> "kuwait"
            "العراق" -> "iraq"
            "سوريا" -> "syria"
            "لبنان" -> "lebanon"
            "الاردن" -> "jordan"
            "فلسطين" -> "palestine"
            "تركيا" -> "turkey"
            "فرنسا" -> "france"
            "المانيا" -> "germany"
            "بريطانيا" -> "united kingdom"
            "الولايات المتحده" -> "united states"
            "كندا" -> "canada"
            "باكستان" -> "pakistan"
            "الهند" -> "india"
            "ماليزيا" -> "malaysia"
            "اندونيسيا" -> "indonesia"
            else -> normalized
        }
    }

    private fun normalize(value: String): String {
        val decomposed = Normalizer.normalize(value.trim().lowercase(), Normalizer.Form.NFD)
        return decomposed
            .replace(Regex("\\p{Mn}+"), "")
            .replace('أ', 'ا').replace('إ', 'ا').replace('آ', 'ا')
            .replace('ى', 'ي').replace('ؤ', 'و').replace('ئ', 'ي')
            .replace('ة', 'ه')
            .replace(Regex("[.,،]"), " ")
            .replace(Regex("\\s+"), " ")
            .trim()
    }

    private fun mod(value: Double, divisor: Double): Double =
        ((value % divisor) + divisor) % divisor

    private fun sinD(value: Double) = kotlin.math.sin(value * PI / 180.0)
    private fun cosD(value: Double) = cos(value * PI / 180.0)
    private fun tanD(value: Double) = tan(value * PI / 180.0)
    private fun asinD(value: Double) = kotlin.math.asin(value) * 180.0 / PI
    private fun acosD(value: Double) = acos(value) * 180.0 / PI
    private fun atanD(value: Double) = atan(value) * 180.0 / PI
}
