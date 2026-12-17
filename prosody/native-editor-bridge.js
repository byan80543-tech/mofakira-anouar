import { parsePoemText } from "./anwar-poem-text.js";
  import {
    analyzeHemistichWithLearning,
    analyzePoemWithLearning
  } from "./anwar-prosody-runtime-learning.js";
  import { analyzePoemQafiya } from "./anwar-prosody-qafiya.js";
  import { prepareVersesWithTashkeel } from "./anwar-prosody-tashkeel-bridge.js";

  const MAX_INPUT_CHARS = 32_000;
  const MAX_VERSES = 120;

  // A tiny host adapter for the isolated Android engine. In Android's
  // JavaScriptSandbox there is no browser window, DOM or WebView.
  globalThis.AnwarProsodyNativeBridge ??= {
    postMessage(raw) {
      globalThis.__ANWAR_NATIVE_RESPONSE = String(raw);
    }
  };

  function send(message) {
    try {
      globalThis.AnwarProsodyNativeBridge?.postMessage(JSON.stringify(message));
    } catch {
      // A missing native receiver is not a reason to expose source text elsewhere.
    }
  }

  function summarizeRhyme(report) {
    const ending = report?.endings?.[0] ?? null;
    const rawi = report?.rawi ?? ending?.rawi ?? null;
    return {
      status: report?.status ?? "unknown",
      message: report?.message ?? "لم تتوفر نتيجة قافية.",
      rawiStatus: rawi?.status ?? "unknown",
      rawiLetter: rawi?.letter ?? rawi?.candidates?.[0]?.letter ?? null,
      rawiConfidence: rawi?.confidence ?? "none",
      rawiStable: report?.rawiStable === true
    };
  }

  function summarizeMeter(report, verseCount, isSingleHemistich = false) {
    if (isSingleHemistich) {
      const candidates = Array.isArray(report?.candidates) ? report.candidates : [];
      return {
        status: report?.status ?? "unknown",
        meter: candidates.length === 1 ? candidates[0].name : null,
        meterKey: candidates.length === 1 ? candidates[0].key : null,
        message: candidates.length === 1
          ? "توافق الشطر المفرد مع " + candidates[0].name + "؛ لا يُعدّ ذلك حكمًا على بيت أو قصيدة كاملة."
          : report?.message ?? "لم ينفرد الشطر بقالب واحد؛ يلزم ضبطه أو إضافة العجز.",
        compatibleVerses: candidates.length === 1 ? 1 : 0,
        totalVerses: 1,
        isSingleHemistich: true
      };
    }
    return {
      status: report?.status ?? "unknown",
      meter: report?.meter ?? null,
      meterKey: report?.meterKey ?? null,
      message: report?.message ?? "اكتمل التحليل دون حكم نهائي.",
      compatibleVerses: Number(report?.compatibleVerses ?? 0),
      totalVerses: verseCount,
      isSingleHemistich: false
    };
  }

  globalThis.analyzeNativePoem = async function analyzeNativePoem(request) {
    const requestId = Number(request?.requestId);
    const sourceText = typeof request?.text === "string" ? request.text : "";

    try {
      if (!Number.isSafeInteger(requestId) || requestId < 1) {
        throw new Error("معرّف طلب التحليل غير صالح.");
      }
      if (!sourceText.trim()) throw new Error("اكتب بيتًا أو قصيدة قبل الفحص.");
      if (sourceText.length > MAX_INPUT_CHARS) {
        throw new Error("النص طويل جدًا للفحص في جلسة واحدة؛ قسّمه إلى مقاطع.");
      }

      const parsed = parsePoemText(sourceText);
      const lines = sourceText.replace(/\r\n?/gu, "\n")
        .split("\n").map(line => line.trim()).filter(Boolean);

      // A single hemistich is a supported analysis unit, but it is never
      // described as a complete metrical verse or a poem-level verdict.
      if (lines.length === 1 && parsed.issue) {
        const prepared = await prepareVersesWithTashkeel([[lines[0], ""]]);
        const meterReport = await analyzeHemistichWithLearning(prepared.verses[0]?.[0] ?? lines[0]);
        send({
          type: "result",
          requestId,
          success: true,
          result: {
            verseCount: 1,
            meter: summarizeMeter(meterReport, 1, true),
            qafiya: {
              status: "insufficient-evidence",
              message: "لا يُحكم على القافية من شطر مفرد؛ أدخل العجز أو بقية الأبيات لفحص الروي والسناد.",
              rawiStatus: "unknown",
              rawiLetter: null,
              rawiConfidence: "none",
              rawiStable: false
            }
          }
        });
        return;
      }

      if (parsed.issue) throw new Error(parsed.issue);
      if (!parsed.verses.length) throw new Error("لم يُعثر على بيت مكتمل.");
      if (parsed.verses.length > MAX_VERSES) {
        throw new Error("تجاوزت القصيدة الحد الآمن لعدد الأبيات في جلسة واحدة.");
      }

      // The same packaged meter engine, verified local learning store,
      // and local diacritizer used by the web prosody laboratory are reused.
      // The source poem is passed only to these local modules; network requests
      // are limited to integrity-pinned model/runtime assets managed there.
      const verses = parsed.verses.map(verse => [verse.sadr, verse.ajuz]);
      const [meterReport, rhymeReport] = await Promise.all([
        analyzePoemWithLearning(verses, { sourceVerses: parsed.verses }),
        Promise.resolve(analyzePoemQafiya(parsed.verses))
      ]);

      send({
        type: "result",
        requestId,
        success: true,
        result: {
          verseCount: parsed.verses.length,
          meter: summarizeMeter(meterReport, parsed.verses.length),
          qafiya: summarizeRhyme(rhymeReport)
        }
      });
    } catch (error) {
      send({
        type: "result",
        requestId,
        success: false,
        error: error?.message || "تعذر إكمال تحليل النص."
      });
    }
  };

  send({ type: "ready", version: 1 });
