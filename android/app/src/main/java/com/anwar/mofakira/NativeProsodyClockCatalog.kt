package com.anwar.mofakira

import android.content.Context
import org.json.JSONObject
import java.text.Normalizer

internal data class NativeClockFoot(
    val key: String,
    val name: String,
    val vocalized: String,
    val rule: String?,
    val segmentation: String?,
    val pattern: String,
    val letters: List<String>
)

internal data class NativeClockMeter(
    val key: String,
    val name: String,
    val form: String,
    val meterIndex: Int,
    val feet: List<NativeClockFoot>
) {
    val patternText: String get() = feet.joinToString(" · ") { it.name }
}

internal data class NativeClockUnit(
    val id: String,
    val title: String,
    val pattern: String
)

internal data class NativeClockRange(
    val start: Int,
    val end: Int,
    val meterIndex: Int
)

internal data class NativeClockTick(
    val id: String,
    val meterKey: String,
    val meterName: String,
    val meterIndex: Int,
    val meterStart: Int,
    val meterFootCount: Int,
    val meterPattern: String,
    val footName: String,
    val footVocalized: String,
    val footPattern: String,
    val footIndex: Int,
    val footLetterCount: Int,
    val letterIndex: Int,
    val letter: String,
    val symbol: String,
    val state: String,
    val segmentation: String?
)

internal data class NativeProsodyClockCatalog(
    val intervalMs: Long,
    val stationCount: Int,
    val meters: List<NativeClockMeter>,
    val units: List<NativeClockUnit>,
    val sequence: List<NativeClockTick>,
    val ranges: Map<String, NativeClockRange>
) {
    fun normalize(index: Int): Int {
        require(sequence.isNotEmpty()) { "مسار الساعة العروضية فارغ." }
        return ((index % sequence.size) + sequence.size) % sequence.size
    }

    fun tick(index: Int): NativeClockTick = sequence[normalize(index)]

    fun window(index: Int, activeSlot: Int, autoJumpMeters: Boolean): List<NativeClockTick> {
        val currentIndex = normalize(index)
        val slot = ((activeSlot % stationCount) + stationCount) % stationCount
        val current = tick(currentIndex)
        val range = ranges.getValue(current.meterKey)
        val rangeLength = range.end - range.start + 1
        return List(stationCount) { station ->
            val offset = (station - slot + stationCount) % stationCount
            val sourceIndex = if (autoJumpMeters) {
                (currentIndex + offset) % sequence.size
            } else {
                range.start + (((currentIndex - range.start + offset) % rangeLength) + rangeLength) % rangeLength
            }
            sequence[sourceIndex]
        }
    }

    fun explain(tick: NativeClockTick): String {
        val normalized = Normalizer.normalize(tick.letter, Normalizer.Form.NFC)
        val marks = normalized.filter { Character.getType(it) == Character.NON_SPACING_MARK.toInt() }
        val reason = if (tick.symbol == "/") {
            val movement = marks.mapNotNull { MOVEMENT_MARKS[it] }.firstOrNull()
            movement?.let { "عليه $it" } ?: "تظهر عليه حركة في الضبط العروضي المعتمد"
        } else {
            if ('\u0652' in marks) {
                "عليه سكون"
            } else {
                val base = normalized.firstOrNull {
                    Character.getType(it) != Character.NON_SPACING_MARK.toInt()
                }?.toString().orEmpty()
                if (base in setOf("ا", "آ", "ى", "و", "ي")) {
                    "حرف مد لا يحمل حركة مستقلة"
                } else {
                    "سكونه مثبت في النمط العروضي المعتمد للتفعيلة"
                }
            }
        }
        return "الحرف (\${tick.letter}) \${tick.state}؛ $reason، لذلك رمزه (\${tick.symbol}). وهو المحطة " +
            "\${arabicNumber(tick.letterIndex + 1)} من تفعيلة (\${tick.footVocalized})."
    }

    companion object {
        private val MOVEMENT_MARKS = mapOf(
            '\u064E' to "فتحة",
            '\u064F' to "ضمة",
            '\u0650' to "كسرة",
            '\u064B' to "تنوين الفتح",
            '\u064C' to "تنوين الضم",
            '\u064D' to "تنوين الكسر"
        )

        fun load(context: Context): NativeProsodyClockCatalog {
            val raw = context.assets.open(CATALOG_ASSET).bufferedReader(Charsets.UTF_8).use { it.readText() }
            val root = JSONObject(raw)
            require(root.optInt("schemaVersion") == 1) { "إصدار سجل الساعة غير متوافق." }
            val stationCount = root.optInt("stationCount", 0)
            require(stationCount == 12) { "يجب أن يحتوي قرص الساعة على اثنتي عشرة محطة." }

            val meterArray = root.getJSONArray("meters")
            require(meterArray.length() == 16) { "يجب أن يتضمن السجل البحور الستة عشر الأصلية." }
            val meters = buildList {
                for (meterIndex in 0 until meterArray.length()) {
                    val item = meterArray.getJSONObject(meterIndex)
                    val feetJson = item.getJSONArray("feet")
                    val feet = buildList {
                        for (footIndex in 0 until feetJson.length()) {
                            val foot = feetJson.getJSONObject(footIndex)
                            val lettersJson = foot.getJSONArray("letters")
                            val letters = List(lettersJson.length()) { lettersJson.getString(it) }
                            val pattern = foot.getString("pattern")
                            require(pattern.length == letters.size && pattern.all { it == '1' || it == '0' }) {
                                "نمط التفعيلة لا يطابق حروفها: \${foot.optString("name")}"
                            }
                            add(
                                NativeClockFoot(
                                    key = foot.getString("key"),
                                    name = foot.getString("name"),
                                    vocalized = foot.getString("vocalized"),
                                    rule = foot.optString("rule").takeIf(String::isNotBlank),
                                    segmentation = foot.optString("segmentation").takeIf(String::isNotBlank),
                                    pattern = pattern,
                                    letters = letters
                                )
                            )
                        }
                    }
                    require(feet.isNotEmpty()) { "سجل البحر لا يحتوي تفعيلات: \${item.optString("name")}" }
                    add(
                        NativeClockMeter(
                            key = item.getString("key"),
                            name = item.getString("name"),
                            form = item.optString("form", "تام"),
                            meterIndex = item.getInt("meterIndex"),
                            feet = feet
                        )
                    )
                }
            }

            val unitArray = root.getJSONArray("units")
            val units = List(unitArray.length()) { index ->
                val item = unitArray.getJSONObject(index)
                NativeClockUnit(
                    id = item.getString("id"),
                    title = item.getString("title"),
                    pattern = item.getString("pattern")
                )
            }
            require(units.size == 6) { "يجب أن يتضمن المرشد الوحدات الإيقاعية الست." }

            val sequence = mutableListOf<NativeClockTick>()
            val ranges = linkedMapOf<String, NativeClockRange>()
            meters.forEach { meter ->
                val start = sequence.size
                meter.feet.forEachIndexed { footIndex, foot ->
                    foot.letters.forEachIndexed { letterIndex, letter ->
                        val symbol = if (foot.pattern[letterIndex] == '1') "/" else "0"
                        sequence += NativeClockTick(
                            id = "\${meter.key}-$footIndex-$letterIndex",
                            meterKey = meter.key,
                            meterName = meter.name,
                            meterIndex = meter.meterIndex,
                            meterStart = start,
                            meterFootCount = meter.feet.size,
                            meterPattern = meter.patternText,
                            footName = foot.name,
                            footVocalized = foot.vocalized,
                            footPattern = foot.pattern,
                            footIndex = footIndex,
                            footLetterCount = foot.letters.size,
                            letterIndex = letterIndex,
                            letter = letter,
                            symbol = symbol,
                            state = if (symbol == "/") "متحرك" else "ساكن",
                            segmentation = foot.segmentation
                        )
                    }
                }
                ranges[meter.key] = NativeClockRange(start, sequence.lastIndex, meter.meterIndex)
            }
            require(sequence.isNotEmpty() && meters.map { it.key }.toSet().size == meters.size) {
                "سجل الساعة يحتوي بيانات مفقودة أو مفاتيح مكررة."
            }

            return NativeProsodyClockCatalog(
                intervalMs = root.optLong("intervalMs", 2000L).coerceIn(500L, 10_000L),
                stationCount = stationCount,
                meters = meters,
                units = units,
                sequence = sequence,
                ranges = ranges
            )
        }

        private const val CATALOG_ASSET = "prosody-clock-catalog.json"
    }
}

internal fun arabicNumber(value: Int): String = value.toString().map { digit ->
    if (digit in '0'..'9') ('٠'.code + (digit.code - '0'.code)).toChar() else digit
}.joinToString("")
