import { PROSODY_RULE_SOURCES } from "./anwar-prosody-engine.js";
import { analyzeHemistichWithLearning, analyzeVerseWithLearning, analyzePoemWithLearning } from "./anwar-prosody-runtime-learning.js";
import { PROSODY_WITNESSES } from "./anwar-prosody-evidence.js";
import { createLocalTashkeelEngine } from "./anwar-tashkeel.js";
import { PROSODY_STUDY_ENTRIES } from "./anwar-prosody-study-ledger.js";

const STUDY_ENTRY_BY_ID = new Map(PROSODY_STUDY_ENTRIES.map(entry => [entry.id, entry]));

  const sadrInput = document.querySelector("#sadr");
  const ajuzInput = document.querySelector("#ajuz");
  const poemInput = document.querySelector("#poem");
  const results = document.querySelector("#results");
  const analyzeButton = document.querySelector("#analyze");
  const analyzePoemButton = document.querySelector("#analyze-poem");
  const locationLabels = { hashw: "الحشو", arud: "العروض — آخر تفعيلة في الصدر", darb: "الضرب — آخر تفعيلة في العجز", "ending-unknown": "موضع ختامي غير محدد" };

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function renderLearningImpact(learning) {
    const panel = element("section", "panel learning-impact");
    panel.append(element("h2", "result-title", "أثر تعلم المصباح"));
    if (!learning || learning.status === "unavailable" || learning.status === "error") {
      panel.append(element("p", "status-note", learning?.error || "التخزين المحلي للتعلم غير متاح في هذا المتصفح."));
      return panel;
    }
    panel.append(element("p", "muted",
      "الكتب التي قُرئت: " + (learning.booksRead ?? 0)
      + " · الصفحات المفهرسة: " + (learning.pagesRead ?? 0)
      + " · المعارف المعتمدة: " + (learning.verifiedKnowledgeCount ?? 0)
      + " · القواعد التي أثرت في هذا التحليل: " + (learning.applicableRuleCount ?? 0)
    ));
    panel.append(element("p", "status-note", learning.explanation || "لا توجد قاعدة موثقة انطبقت على هذا التحليل."));
    for (const item of (learning.applicableEvidence || []).slice(0, 8)) {
      panel.append(element("p", "feet",
        item.meter + " — " + item.side + "، التفعيلة " + item.position + " (" + item.foot + ")"
        + "، " + item.change + " — " + item.sourceTitle + "، ص " + item.pageNumber
      ));
    }
    return panel;
  }

  function renderHalf(title, analysis) {
    const panel = element("section", "panel");
    panel.append(element("h2", "result-title", title));
    panel.append(element("p", "muted", analysis.identification.message));
    if (analysis.pattern) panel.append(element("div", "pattern", analysis.pattern));

    for (const issue of analysis.issues) {
      panel.append(element("p", "issue", issue.message));
    }

    if (analysis.reasoning?.summary) {
      panel.append(element("div", "reasoning", analysis.reasoning.summary));
    }

    for (const candidate of (analysis.reasoning?.candidates || []).slice(0, 6)) {
      const row = element("div", "candidate");
      row.append(element("strong", "", candidate.name));
      if (candidate.parseCount > 1) {
        row.append(element("p", "muted", "عدد أوجه المطابقة المسجلة: " + candidate.parseCount));
      }
      for (const parse of candidate.parses) {
        row.append(element("p", "muted", "قراءة نهاية الشطر: " + parse.endingLabel));
        for (const foot of parse.feet) {
          const detail = element("div", "foot-detail");
          detail.append(element("strong", "", foot.position + ". " + foot.base + (foot.changed ? " — " + foot.rule : " — سالمة")));
          detail.append(element("p", "rule-note", foot.explanation));
          detail.append(element("p", "rule-position", "موضع التفعيلة: " + (locationLabels[foot.positionKind] || "غير محدد")));
          if (foot.changed) {
            detail.append(element("p", "rule-caution", foot.note));
            if (foot.licenseStatus) {
              detail.append(element("p", "rule-license-status", "حالة التوثيق: " + foot.licenseStatus));
            }
            if (foot.reviewNote) {
              detail.append(element("p", "rule-review-note", foot.reviewNote));
            }
            for (const evidenceId of foot.evidenceIds || []) {
              const evidence = STUDY_ENTRY_BY_ID.get(evidenceId);
              if (!evidence) continue;
              const source = PROSODY_RULE_SOURCES[evidence.bookId];
              if (!source) continue;
              const link = document.createElement("a");
              link.className = "rule-source-link";
              link.href = evidence.sourceUrls?.[0] || source.url;
              link.target = "_blank";
              link.rel = "noopener noreferrer";
              const locator = evidence.locator?.page
                ? " — ص " + evidence.locator.page
                : evidence.locator?.label ? " — " + evidence.locator.label : "";
              link.textContent = "الشاهد: " + source.title + locator;
              detail.append(link);
            }
          }
          row.append(detail);
        }
      }
      panel.append(row);
    }

    if (analysis.ready && !analysis.reasoning?.candidates?.length) {
      panel.append(element("p", "status-note", analysis.reasoning?.nearMatchNote || "التقارب الشكلي لا يثبت صحة البحر ولا وجود الكسر."));
      for (const near of (analysis.identification.nearMatches || [])) {
        const row = element("div", "candidate");
        row.append(element("strong", "", near.name + " — تقارب شكلي " + Math.round(near.score * 100) + "%"));
        row.append(element("p", "muted", "الفارق البنيوي: " + near.distance + " موضعًا؛ هذه قرينة بحث لا نسبة ثقة."));
        const descriptions = near.differences.slice(0, 4).map(diff => {
          const position = (diff.actualIndex ?? diff.expectedIndex ?? 0) + 1;
          if (diff.type === "extra-bit") return "زيادة في النمط عند الموضع " + position;
          if (diff.type === "missing-bit") return "نقص في النمط عند الموضع " + position;
          return "اختلاف حركة أو سكون عند الموضع " + position;
        });
        if (descriptions.length) row.append(element("p", "feet", descriptions.join(" · ")));
        panel.append(row);
      }
    }

    if (analysis.traceExplanation?.length) {
      const details = element("details", "trace-details");
      details.append(element("summary", "", "كيف حُوّل النطق إلى متحركات وسواكن؟"));
      const list = element("div", "trace-list");
      for (const unit of analysis.traceExplanation.slice(0, 80)) {
        list.append(element("p", "trace-item",
          unit.index + ". " + unit.letter + " — " + (unit.bit === "1" ? "متحرك" : "ساكن") + ": " + unit.explanation
        ));
      }
      if (analysis.traceExplanation.length > 80) {
        list.append(element("p", "muted", "عُرضت أول 80 وحدة فقط لتبقى صفحة المختبر خفيفة."));
      }
      details.append(list);
      panel.append(details);
    }
    return panel;
  }
  analyzeButton.addEventListener("click", async () => {
    const sadr = sadrInput.value.trim();
    const ajuz = ajuzInput.value.trim();
    results.replaceChildren();

    if (!sadr && !ajuz) {
      results.append(element("section", "panel issue", "أدخل الصدر أو العجز أولًا."));
      return;
    }

    if (sadr && ajuz) {
      const verse = await analyzeVerseWithLearning(sadr, ajuz);
      const summary = element("section", "panel");
      summary.append(element("h2", "result-title", "نتيجة البيت"));
      summary.append(element("p", "muted", verse.message));
      if (verse.candidates.length) {
        summary.append(element("p", "", "البحور المشتركة: " + verse.candidates.map(item => item.name).join("، ")));
        const forms = (verse.reasoning.commonCandidates || [])
          .map(item => item.name + ": " + item.formAssessment.label);
        if (forms.length) summary.append(element("p", "muted", "صورة البحر: " + forms.join(" · ")));
      }
      if (verse.reasoning.criticalReview) {
        summary.append(element("p", "reasoning", verse.reasoning.criticalReview.verdict));
        for (const finding of verse.reasoning.criticalReview.findings.slice(0, 8)) {
          summary.append(element("p", "status-note", finding.side + " — " + finding.meter + ": " + finding.description + " عند الموضع " + finding.position));
        }
      }
      results.append(summary);
      results.append(renderLearningImpact(verse.learning));
      results.append(renderHalf("تحليل الصدر", verse.sadr));
      results.append(renderHalf("تحليل العجز", verse.ajuz));
    } else {
      const half = await analyzeHemistichWithLearning(sadr || ajuz);
      results.append(renderLearningImpact(half.learning));
      results.append(renderHalf(sadr ? "تحليل الصدر" : "تحليل العجز", half));
    }
  });

  function syncPoemInput() {
    const left = sadrInput.value.split(/\r?\n/u);
    const right = ajuzInput.value.split(/\r?\n/u);
    const count = Math.max(left.length, right.length);
    poemInput.value = Array.from({ length: count }, (_, index) => {
      const sadr = (left[index] || "").trim();
      const ajuz = (right[index] || "").trim();
      return sadr || ajuz ? sadr + " *** " + ajuz : "";
    }).filter(Boolean).join("\n");
  }

  sadrInput.addEventListener("input", syncPoemInput);
  ajuzInput.addEventListener("input", syncPoemInput);

  function renderScansion(container, analysis, matched) {
    if (!analysis?.pattern) return;
    const line = element("div", "scansion");
    const pattern = [...analysis.pattern];
    const differences = (analysis.identification?.nearMatches || [])
      .slice(0, 1).flatMap(match => match.differences || []);
    const errorIndexes = new Set(differences
      .filter(diff => Number.isInteger(diff.actualIndex) && diff.type !== "missing-bit")
      .map(diff => diff.actualIndex));
    pattern.forEach((symbol, index) => {
      const unit = element("span", "scan-unit" + (matched ? " good" : errorIndexes.has(index) ? " error" : ""), symbol);
      line.append(unit);
    });
    container.append(line);
  }

  function renderCompactWitness(container, analysis) {
    const candidate = analysis.candidates?.[0]
      || analysis.sadr?.identification?.candidates?.[0]
      || analysis.ajuz?.identification?.candidates?.[0];
    if (!candidate) return;
    const witness = PROSODY_WITNESSES.find(item => item.meterKey === candidate.key);
    if (!witness) return;
    const card = element("div", "witness");
    card.append(element("strong", "", "شاهد من " + witness.poet + " — " + witness.meterName));
    card.append(element("div", "", witness.sadr));
    card.append(element("div", "", witness.ajuz));
    const source = document.createElement("a");
    source.href = witness.sourceUrl;
    source.target = "_blank";
    source.rel = "noopener noreferrer";
    source.textContent = "مصدر الشاهد";
    card.append(element("small", "", witness.poemTitle));
    card.append(source);
    container.append(card);
  }

  analyzePoemButton.addEventListener("click", async () => {
    results.replaceChildren();
    const verses = poemInput.value.split(/\r?\n/u).map(line => line.trim()).filter(Boolean).map(line => {
      const parts = line.split(/\s*\*\*\*\s*/u);
      return parts.length === 2 ? [parts[0], parts[1]] : null;
    });
    if (!verses.length || verses.some(verse => !verse)) {
      results.append(element("section", "panel issue", "افصل شطري كل بيت بالرمز ***، واجعل كل بيت في سطر مستقل."));
      return;
    }

    const report = await analyzePoemWithLearning(verses);
    const summary = element("section", "panel");
    summary.append(element("h2", "result-title", "نتيجة تحليل القصيدة"));
    summary.append(element("p", "muted", report.message));
    if (report.meter) {
      summary.append(element("p", "", "البحر الأرجح ضمن الأبيات ذات الترجيح المنفرد: " + report.meter));
    }
    summary.append(element("p", "report-stats",
      "أبيات قابلة للتحليل: " + report.analyzedVerses
      + " · احتمالات متعددة: " + report.ambiguousVerses
      + " · بلا بحر مشترك في القوالب الحالية: " + report.unmatchedVerses
      + " · تحتاج إلى ضبط: " + report.needsReviewVerses
    ));
    if (report.possibleMeters?.length) {
      const meterLine = report.possibleMeters.slice(0, 6).map(item =>
        item.name + " (ترجيح منفرد: " + item.strictSupport + "، احتمال وارد: " + item.possibleSupport + ")"
      ).join(" · ");
      summary.append(element("p", "muted", "قرائن البحور: " + meterLine));
    }
    if (report.outlierIndices?.length) {
      summary.append(element("p", "status-note",
        "أبيات تحتاج مراجعة مقارنة بالبحر الأرجح: " + report.outlierIndices.join("، ")
        + ". هذا اختلاف عن النمط الغالب، وليس حكمًا تلقائيًا بالكسر."
      ));
    }
    summary.append(element("p", "muted", report.caution || "التوافق الإحصائي قرينة مساعدة وليس حكمًا نهائيًا."));
    results.append(summary);

    report.verses.forEach(item => {
      const analysis = item.analysis;
      const matched = (analysis.candidates || []).length > 0;
      const ready = analysis.sadr?.ready && analysis.ajuz?.ready;
      const versePanel = element("article", "verse-result " + (matched ? "good" : "review"));
      const heading = element("h2", "");
      heading.append(element("span", "status", matched ? "✓ سليم مبدئيًا" : ready ? "⚠ يحتاج مراجعة" : "… استكمل الضبط"));
      heading.append(document.createTextNode("  ·  البيت " + (item.index + 1)));
      versePanel.append(heading);

      if (matched) {
        const names = analysis.candidates.map(candidate => candidate.name);
        versePanel.append(element("p", "verse-meta", "الوزن الموافق: " + names.join("، ")
          + " — المطابقة ضمن القوالب الحالية، مع بقاء مراجعة النطق والرواية."));
      } else if (ready) {
        versePanel.append(element("p", "verse-meta", "لم يظهر بحر مشترك في القوالب المغطاة. العلامات الحمراء مواضع اختلاف صوتي تستحق المراجعة، وليست حكمًا قطعيًا بالكسر."));
      } else {
        versePanel.append(element("p", "verse-meta", "يلزم استكمال التشكيل أو مراجعة النطق قبل إصدار نتيجة."));
      }

      const sides = element("div", "");
      sides.append(element("strong", "muted", "تقطيع الصدر"));
      renderScansion(sides, analysis.sadr, matched);
      sides.append(element("strong", "muted", "تقطيع العجز"));
      renderScansion(sides, analysis.ajuz, matched);
      versePanel.append(sides);

      if (!matched && analysis.reasoning?.criticalReview?.findings?.length) {
        const findings = analysis.reasoning.criticalReview.findings.slice(0, 4)
          .map(finding => finding.side + "، الموضع " + finding.position + ": " + finding.description);
        versePanel.append(element("div", "diagnostic", "مواضع تحتاج إلى فحص: " + findings.join("؛ ")));
      } else if (matched) {
        versePanel.append(element("p", "verse-meta", "لا تظهر مخالفة في المطابقة المشتركة الحالية."));
      }

      renderCompactWitness(versePanel, analysis);
      results.append(versePanel);
    });
  });

  function renderWitnesses() {
    const panel = document.querySelector("#witnesses");
    if (!panel) return;
    panel.replaceChildren();
    panel.append(element("h2", "result-title", "شواهد شعرية موثقة"));
    panel.append(element("p", "muted", "هذه أمثلة مرجعية ذات نسبة ومصدر ظاهرين؛ تُستخدم لاختبار القالب، ولا تُعامل وحدها قاعدة إحصائية شاملة للبحر."));
    for (const witness of PROSODY_WITNESSES) {
      const card = element("article", "witness-card");
      card.append(element("strong", "", witness.poemTitle + " — " + witness.meterName));
      card.append(element("p", "muted", witness.poet));
      card.append(element("p", "witness-verse", witness.sadr + "  /  " + witness.ajuz));
      const source = document.createElement("a");
      source.href = witness.sourceUrl;
      source.target = "_blank";
      source.rel = "noopener noreferrer";
      source.className = "rule-source-link";
      source.textContent = "المصدر: " + witness.sourceTitle;
      card.append(source);
      panel.append(card);
    }
  }

  function setupTashkeelButtons() {
    document.querySelectorAll("[data-tashkeel-target]").forEach(button => {
      button.addEventListener("click", async () => {
        const targetId = button.dataset.tashkeelTarget;
        const target = document.getElementById(targetId);
        const preview = document.getElementById("tashkeel-preview-" + targetId);
        if (!target || !preview) return;
        const original = target.value;
        if (!original.trim()) {
          preview.hidden = false;
          preview.replaceChildren(element("p", "issue", "اكتب نصًا أولًا ثم اطلب تشكيله."));
          return;
        }

        button.disabled = true;
        preview.hidden = false;
        preview.replaceChildren(element("p", "muted", "تهيئة المشكّل المحلي. قد يحتاج تنزيل المحرك والنموذج أول مرة (نحو 22.3 ميغابايت)."));
        try {
          const engine = await createLocalTashkeelEngine(message => {
            preview.replaceChildren(element("p", "muted", message));
          });
          const suggestion = await engine.diacritize(original);
          preview.replaceChildren(
            element("p", "tashkeel-preview-heading", "التشكيل المقترح — راجعه قبل اعتماده"),
            element("p", "tashkeel-suggestion", suggestion),
            element("p", "muted", "عولج النص داخل هذا المتصفح. لا تُرسل الأبيات إلى خادم. حُفظ النموذج محليًا بعد تنزيله.")
          );
          const apply = element("button", "tashkeel-apply", "اعتماد التشكيل في الخانة");
          apply.type = "button";
          apply.addEventListener("click", () => {
            if (target.value !== original) {
              preview.append(element("p", "issue", "تغير النص بعد إنشاء الاقتراح؛ أعد التشكيل قبل اعتماده."));
              return;
            }
            target.value = suggestion;
            target.dispatchEvent(new Event("input", { bubbles: true }));
            target.focus();
            apply.disabled = true;
            apply.textContent = "أُدرج التشكيل";
          });
          preview.append(apply);
        } catch (error) {
          preview.replaceChildren(
            element("p", "issue", "تعذر إكمال التشكيل المحلي: " + (error?.message || "خطأ غير معروف")),
            element("p", "muted", "تحقق من الاتصال عند تنزيل النموذج أول مرة، ثم أعد المحاولة. النص نفسه لا يُرسل إلى الخدمة.")
          );
        } finally {
          button.disabled = false;
        }
      });
    });
  }

  renderWitnesses();
  setupTashkeelButtons();


