import { PROSODY_METER_FOOT_TEMPLATES } from "./anwar-prosody-foot-vocalization.js?v=20261212-vocalized-feet";
import { ORIGINAL_PROSODY_METER_KEYS } from "./anwar-prosody-game-atlas.js?v=20261214-prosody-clock-1";

export const PROSODY_CLOCK_INTERVAL_MS = 2000;
export const PROSODY_CLOCK_STATION_COUNT = 12;

function splitArabicLetters(vocalized) {
  const letters = [];
  for (const character of Array.from(String(vocalized || "").normalize("NFC"))) {
    if (/\p{M}/u.test(character)) {
      if (!letters.length) throw new Error("ضبط التفعيلة يبدأ بعلامة غير متصلة بحرف.");
      letters[letters.length - 1] += character;
    } else if (!/\s/u.test(character)) {
      letters.push(character);
    }
  }
  return letters;
}

const templatesByKey = new Map(PROSODY_METER_FOOT_TEMPLATES.map(item => [item.key, item]));

function buildMeter(key, index) {
  const template = templatesByKey.get(key);
  if (!template) throw new Error("قالب البحر غير موجود في سجل أنوار: " + key);

  const feet = template.feet.map((foot, footIndex) => {
    const letters = splitArabicLetters(foot.vocalized);
    const pattern = Array.from(String(foot.pattern || ""));
    if (letters.length !== pattern.length) {
      throw new Error(
        "عدد حروف التفعيلة لا يطابق نمطها في " + template.name + " / " + foot.name
      );
    }
    if (!pattern.every(bit => bit === "1" || bit === "0")) {
      throw new Error("نمط غير ثنائي في تفعيلة " + foot.name);
    }

    return Object.freeze({
      key: foot.key,
      name: foot.name,
      vocalized: foot.vocalized,
      segmentation: foot.segmentation || null,
      pattern: Object.freeze(pattern),
      letters: Object.freeze(letters),
      footIndex
    });
  });

  return Object.freeze({
    key: template.key,
    name: template.name,
    form: template.form,
    meterIndex: index,
    feet: Object.freeze(feet),
    patternText: feet.map(foot => foot.name).join(" · ")
  });
}

export const PROSODY_CLOCK_METERS = Object.freeze(
  ORIGINAL_PROSODY_METER_KEYS.map((key, index) => buildMeter(key, index))
);

const meterStarts = new Map();
const sourceSequence = [];
PROSODY_CLOCK_METERS.forEach((meter, meterIndex) => {
  const meterStart = sourceSequence.length;
  meterStarts.set(meter.key, meterStart);

  meter.feet.forEach((foot, footIndex) => {
    foot.letters.forEach((letter, letterIndex) => {
      const bit = foot.pattern[letterIndex];
      const symbol = bit === "1" ? "/" : "0";
      sourceSequence.push(Object.freeze({
        id: meter.key + "-" + footIndex + "-" + letterIndex,
        meterKey: meter.key,
        meterName: meter.name,
        meterIndex,
        meterStart,
        meterFootCount: meter.feet.length,
        meterPattern: meter.patternText,
        footKey: foot.key,
        footName: foot.name,
        footVocalized: foot.vocalized,
        footPattern: foot.pattern,
        footIndex,
        footLetterCount: foot.letters.length,
        letterIndex,
        letter,
        symbol,
        state: symbol === "/" ? "متحرك" : "ساكن",
        segmentation: foot.segmentation
      }));
    });
  });
});

if (!sourceSequence.length) throw new Error("مسار الساعة العروضية فارغ.");

export const PROSODY_CLOCK_SEQUENCE = Object.freeze(sourceSequence);
export const PROSODY_CLOCK_METER_STARTS = Object.freeze(
  Object.fromEntries(meterStarts.entries())
);

// The logical sequence contains each canonical letter exactly once per full run.
// The twelve dial positions are a viewport; they must not pad/repeat the meter sequence.
export const PROSODY_CLOCK_CYCLE = PROSODY_CLOCK_SEQUENCE;

export function normalizeProsodyClockIndex(index) {
  if (!Number.isInteger(index)) throw new TypeError("موضع الساعة يجب أن يكون عددًا صحيحًا.");
  return ((index % PROSODY_CLOCK_CYCLE.length) + PROSODY_CLOCK_CYCLE.length) %
    PROSODY_CLOCK_CYCLE.length;
}

export function getProsodyClockStation(index) {
  return PROSODY_CLOCK_CYCLE[normalizeProsodyClockIndex(index)];
}

export function getProsodyClockWindow(index, activeSlot = index % PROSODY_CLOCK_STATION_COUNT) {
  const normalized = normalizeProsodyClockIndex(index);
  if (!Number.isInteger(activeSlot)) throw new TypeError("موضع العقرب يجب أن يكون عددًا صحيحًا.");
  const currentSlot = ((activeSlot % PROSODY_CLOCK_STATION_COUNT) +
    PROSODY_CLOCK_STATION_COUNT) % PROSODY_CLOCK_STATION_COUNT;
  return Object.freeze(
    Array.from({ length: PROSODY_CLOCK_STATION_COUNT }, (_, slot) => {
      const offset = (slot - currentSlot + PROSODY_CLOCK_STATION_COUNT) %
        PROSODY_CLOCK_STATION_COUNT;
      return PROSODY_CLOCK_SEQUENCE[(normalized + offset) % PROSODY_CLOCK_SEQUENCE.length];
    })
  );
}

export function advanceProsodyClockIndex(index) {
  return (normalizeProsodyClockIndex(index) + 1) % PROSODY_CLOCK_CYCLE.length;
}

export const PROSODY_CLOCK_STATIONS = getProsodyClockWindow(0);

const CLOCK_STYLES = `
  #prosody-clock-game .prosody-clock-shell{
    --clock-ink:#284a39;--clock-green:#315d45;--clock-gold:#ad8a48;
    display:grid;gap:18px;width:100%;min-width:0;padding:clamp(12px,2vw,20px);
    border:1px solid #d9d0b8;border-radius:20px;
    background:linear-gradient(145deg,#fffdf5 0%,#f8f1df 54%,#f5edda 100%);
    color:var(--clock-ink);box-shadow:0 12px 32px rgba(61,66,42,.075),inset 0 1px 0 #fff
  }
  #prosody-clock-game .prosody-clock-heading{
    display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;
    padding:2px 2px 12px;border-bottom:1px solid rgba(160,137,82,.22)
  }
  #prosody-clock-game .prosody-clock-kicker{
    display:block;margin-bottom:4px;color:#927744;font-size:.68rem;font-weight:800;letter-spacing:.03em
  }
  #prosody-clock-game .prosody-clock-heading h3{
    margin:0;color:#244b36;font-size:clamp(1.12rem,3vw,1.45rem);font-weight:900
  }
  #prosody-clock-game .prosody-clock-heading p{
    margin:5px 0 0;color:#7b806f;font-size:.78rem;line-height:1.7
  }
  #prosody-clock-game .prosody-clock-interval{
    display:inline-flex;align-items:center;gap:7px;padding:7px 10px;
    border:1px solid #d8c99e;border-radius:99px;
    background:linear-gradient(#fffdf6,#f1e7cc);color:#7b6539;
    font-size:.7rem;font-weight:850;white-space:nowrap;box-shadow:inset 0 1px 0 #fff
  }
  #prosody-clock-game .prosody-clock-layout{
    display:grid;grid-template-columns:minmax(0,1.25fr) minmax(220px,.75fr);
    align-items:center;gap:clamp(12px,2.5vw,26px)
  }
  #prosody-clock-game .prosody-clock-stage{display:grid;justify-items:center;gap:13px;min-width:0}
  #prosody-clock-game .prosody-clock-reading{
    display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:12px;
    width:min(100%,520px);padding:11px 14px;
    border:1px solid #ded4ba;border-radius:14px;
    background:linear-gradient(135deg,#fffef8,#f6eedb);
    box-shadow:inset 0 1px 0 #fff,0 4px 12px rgba(72,66,42,.045)
  }
  #prosody-clock-game .prosody-clock-reading-copy{display:grid;gap:2px;min-width:0}
  #prosody-clock-game .prosody-clock-reading-copy small{color:#8c8269;font-size:.68rem;font-weight:800}
  #prosody-clock-game .prosody-clock-meter-name{color:#2f6046;font-size:1rem;font-weight:900}
  #prosody-clock-game .prosody-clock-foot-line{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}
  #prosody-clock-game .prosody-clock-foot-name{color:#294d39;font-size:clamp(1.12rem,4vw,1.45rem);font-weight:900}
  #prosody-clock-game .prosody-clock-foot-count{color:#877953;font-size:.68rem;font-weight:800}
  #prosody-clock-game .prosody-clock-letter-reading{
    display:grid;place-items:center;min-width:66px;height:62px;padding:0 8px;
    border:1px solid #cdb77e;border-radius:12px;
    background:linear-gradient(145deg,#fffdf4,#eee1bf);
    color:#315b40;box-shadow:inset 0 1px 0 #fff,0 3px 7px rgba(91,76,39,.08)
  }
  #prosody-clock-game .prosody-clock-reading-symbol{
    display:block;color:#9b7a39;font:900 1.05rem/1 ui-monospace,monospace;direction:ltr
  }
  #prosody-clock-game .prosody-clock-reading-letter{
    display:block;color:#244c36;font-size:1.55rem;font-weight:900;line-height:1.35
  }
  #prosody-clock-game .prosody-clock-note{margin:3px 0 0;color:#737763;font-size:.68rem;line-height:1.65}
  #prosody-clock-game .prosody-clock-dial{
    position:relative;width:min(100%,440px);aspect-ratio:1;border-radius:50%;overflow:visible;
    border:8px solid #738c73;
    background:
      radial-gradient(circle at 50% 45%,rgba(255,255,255,.98) 0 16.5%,rgba(236,229,207,.94) 17% 17.8%,transparent 18.2%),
      radial-gradient(circle at 50% 50%,rgba(255,255,255,.55) 0%,rgba(255,255,255,0) 38%),
      repeating-linear-gradient(112deg,rgba(126,119,91,.025) 0 1px,rgba(255,255,255,.025) 1px 3px),
      radial-gradient(circle at 50% 50%,#fcfaf1 0%,#f0ead8 58%,#dcd3ba 100%);
    box-shadow:
      0 0 0 1px #b8b091,0 0 0 3px #e9e0cb,0 0 0 5px #657d69,0 0 0 7px #f6f0df,
      inset 0 0 0 2px rgba(255,255,255,.92),inset 0 0 0 7px rgba(120,112,80,.14),
      inset 0 0 20px rgba(75,81,56,.16),0 14px 30px rgba(48,59,39,.16)
  }
  #prosody-clock-game .prosody-clock-dial:before{
    content:"";position:absolute;inset:5%;border:1px solid rgba(139,119,71,.38);
    border-radius:50%;pointer-events:none
  }
  #prosody-clock-game .prosody-clock-dial:after{
    content:"";position:absolute;inset:20%;border:1px solid rgba(143,128,89,.22);
    border-radius:50%;box-shadow:inset 0 0 0 8px rgba(255,255,255,.12);pointer-events:none
  }
  #prosody-clock-game .prosody-clock-scale{
    position:absolute;inset:2.2%;border-radius:50%;pointer-events:none;
    background:
      repeating-conic-gradient(from -90deg,rgba(88,104,78,.52) 0deg .42deg,transparent .42deg 6deg),
      repeating-conic-gradient(from -90deg,rgba(57,82,63,.88) 0deg 1.35deg,transparent 1.35deg 30deg);
    mask:radial-gradient(circle,transparent 0 44.8%,#000 45.2% 48.5%,transparent 49%)
  }
  #prosody-clock-game .prosody-clock-rivet{
    position:absolute;z-index:4;width:7px;height:7px;border:1px solid #786944;border-radius:50%;
    background:radial-gradient(circle at 30% 25%,#fffce9 0 13%,#c9b77f 28%,#8d815e 65%,#4f5b46 100%);
    box-shadow:0 1px 2px rgba(45,49,34,.38),inset 0 1px 1px rgba(255,255,255,.82);
    transform:translate(-50%,-50%);pointer-events:none
  }
  #prosody-clock-game .prosody-clock-rivet:nth-of-type(1){left:16.5%;top:16.5%}
  #prosody-clock-game .prosody-clock-rivet:nth-of-type(2){left:83.5%;top:16.5%}
  #prosody-clock-game .prosody-clock-rivet:nth-of-type(3){left:16.5%;top:83.5%}
  #prosody-clock-game .prosody-clock-rivet:nth-of-type(4){left:83.5%;top:83.5%}
  #prosody-clock-game .prosody-clock-stations{position:absolute;inset:0}
  #prosody-clock-game .prosody-clock-station{
    position:absolute;z-index:2;display:grid;justify-items:center;align-content:center;gap:1px;
    width:clamp(44px,12.5%,56px);min-height:clamp(54px,15%,66px);padding:3px 2px;
    border:1px solid rgba(139,119,75,.55);border-radius:8px;
    outline:1px solid rgba(255,255,255,.52);outline-offset:-4px;
    background:linear-gradient(145deg,rgba(255,255,249,.99) 0%,rgba(246,240,222,.98) 52%,rgba(226,217,193,.98) 100%);
    color:#34513d;text-shadow:0 1px rgba(255,255,255,.65);
    box-shadow:inset 0 1px 0 rgba(255,255,255,.98),inset 0 -2px 4px rgba(120,103,62,.09),0 3px 7px rgba(67,70,44,.12);
    transform:translate(-50%,-50%);transition:background .25s,border-color .25s,box-shadow .25s;
    cursor:pointer;-webkit-tap-highlight-color:transparent
  }
  #prosody-clock-game .prosody-clock-station-symbol{
    color:#94743b;font:850 .91rem/1 ui-monospace,monospace;direction:ltr
  }
  #prosody-clock-game .prosody-clock-station-letter{
    color:#254a35;font-size:1rem;font-weight:900;line-height:1.35;white-space:nowrap
  }
  #prosody-clock-game .prosody-clock-station-state{
    color:#80816f;font-size:.52rem;font-weight:800
  }
  #prosody-clock-game .prosody-clock-station[data-symbol="/"] .prosody-clock-station-symbol{color:#3b7855}
  #prosody-clock-game .prosody-clock-station.is-current{
    z-index:4;border:1.5px solid #aa843e;
    background:linear-gradient(145deg,#fff8e6,#e9d9ad);
    box-shadow:inset 0 1px 0 #fff,0 0 0 2px rgba(177,139,62,.18),0 5px 11px rgba(86,72,36,.16)
  }
  #prosody-clock-game .prosody-clock-station:focus-visible{
    outline:3px solid rgba(50,107,72,.25);outline-offset:3px
  }
  #prosody-clock-game .prosody-clock-station:disabled{opacity:.22;cursor:default}
  #prosody-clock-game .prosody-clock-hand{
    position:absolute;z-index:3;left:calc(50% - 1.5px);top:13.5%;width:3px;height:36.5%;
    border-radius:99px;
    background:linear-gradient(90deg,#74582a 0%,#c4a35b 20%,#fff0b6 42%,#b89140 62%,#684d25 100%);
    box-shadow:0 0 2px rgba(95,73,28,.68),0 1px 3px rgba(61,47,22,.35),0 0 5px rgba(255,248,215,.6);
    transform-origin:50% 100%;transform:rotate(var(--clock-angle,0deg));
    transition:transform .88s cubic-bezier(.2,.72,.18,1);pointer-events:none
  }
  #prosody-clock-game .prosody-clock-hand:before{
    content:"";position:absolute;top:-9px;left:50%;width:0;height:0;
    border-left:6px solid transparent;border-right:6px solid transparent;
    border-bottom:10px solid #b28d43;transform:translateX(-50%);
    filter:drop-shadow(0 1px 1px rgba(78,58,22,.45))
  }
  #prosody-clock-game .prosody-clock-hand:after{
    content:"";position:absolute;left:50%;top:7px;width:1px;height:calc(100% - 15px);
    background:rgba(255,241,194,.75);transform:translateX(-50%)
  }
  #prosody-clock-game .prosody-clock-hub{
    position:absolute;z-index:5;left:50%;top:50%;width:34px;height:34px;
    border:4px solid #f7f1df;border-radius:50%;
    background:radial-gradient(circle at 35% 30%,#f4db91 0%,#b99449 38%,#755827 100%);
    box-shadow:0 0 0 2px #8d7543,0 2px 6px rgba(48,54,34,.25),inset 0 1px 2px rgba(255,255,255,.75);
    transform:translate(-50%,-50%);pointer-events:none
  }
  #prosody-clock-game .prosody-clock-dial-caption{
    color:#837d68;font-size:.68rem;line-height:1.6;text-align:center
  }
  #prosody-clock-game .prosody-clock-controls{
    display:flex;justify-content:center;align-items:center;gap:9px;flex-wrap:wrap
  }
  #prosody-clock-game .prosody-clock-control{
    min-height:41px;padding:8px 17px;border:1px solid #cfc29f;border-radius:11px;
    background:linear-gradient(#fffdf6,#eee4ca);color:#5f563e;
    font-size:.76rem;font-weight:850;cursor:pointer;
    box-shadow:inset 0 1px 0 #fff,0 2px 4px rgba(72,67,43,.06)
  }
  #prosody-clock-game .prosody-clock-control.is-primary{
    border-color:#315d43;background:linear-gradient(145deg,#3c704e,#224a34);
    color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.16),0 4px 9px rgba(36,76,50,.18)
  }
  #prosody-clock-game .prosody-clock-control:focus-visible{
    outline:3px solid rgba(43,103,67,.2);outline-offset:2px
  }
  #prosody-clock-game .prosody-clock-guide{
    display:grid;gap:12px;align-content:start;min-width:0;padding:15px;
    border:1px solid #ded4ba;border-radius:15px;
    background:linear-gradient(150deg,#fffdf7,#f4ecd9);
    box-shadow:inset 0 1px 0 #fff,0 4px 12px rgba(70,65,42,.04)
  }
  #prosody-clock-game .prosody-clock-guide h4{margin:0;color:#31563e;font-size:.9rem;font-weight:900}
  #prosody-clock-game .prosody-clock-guide-intro{margin:0;color:#807b68;font-size:.7rem;line-height:1.7}
  #prosody-clock-game .prosody-clock-meter-progress{
    display:flex;justify-content:space-between;gap:8px;align-items:center;
    padding:8px 9px;border:1px solid #e3dac2;border-radius:9px;background:rgba(255,255,255,.43);
    color:#817451;font-size:.68rem;font-weight:800
  }
  #prosody-clock-game .prosody-clock-feet{
    display:flex;flex-wrap:wrap;gap:6px;align-items:center
  }
  #prosody-clock-game .prosody-clock-foot-chip{
    padding:6px 8px;border:1px solid #ded4ba;border-radius:7px;
    background:rgba(255,255,255,.55);color:#6d705d;font-size:.7rem;font-weight:800
  }
  #prosody-clock-game .prosody-clock-foot-chip.is-current{
    border-color:#aa8a4d;background:#eee2c1;color:#2f573e;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.85)
  }
  #prosody-clock-game .prosody-clock-meter-pattern{
    padding:9px 10px;border:1px solid #e3dac2;border-radius:9px;background:rgba(255,255,255,.45);
    color:#746b50;font:850 .83rem/1.4 ui-monospace,monospace;letter-spacing:.08em;
    direction:ltr;text-align:center
  }
  #prosody-clock-game .prosody-clock-legend{
    display:grid;grid-template-columns:1fr 1fr;gap:8px;padding-top:10px;border-top:1px solid #e4dac1
  }
  #prosody-clock-game .prosody-clock-legend-item{
    display:flex;align-items:center;gap:7px;color:#6f725f;font-size:.68rem;font-weight:800
  }
  #prosody-clock-game .prosody-clock-legend-symbol{
    display:grid;place-items:center;width:32px;height:32px;border:1px solid #dfd4b9;border-radius:8px;
    background:linear-gradient(#fffdf7,#ece3cc);color:#95783f;font:900 1rem ui-monospace,monospace;direction:ltr
  }
  #prosody-clock-game .prosody-clock-footer{
    display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;
    padding-top:10px;border-top:1px solid rgba(160,137,82,.22);color:#85806e;font-size:.68rem
  }
  #prosody-clock-game .prosody-clock-footer strong{color:#3b684b}
  #prosody-clock-game .prosody-clock-shell button{font-family:inherit}
  #prosody-clock-game .prosody-clock-shell[hidden]{display:none!important}
  @media(max-width:760px){
    #prosody-clock-game .prosody-clock-layout{grid-template-columns:minmax(0,1fr)}
    #prosody-clock-game .prosody-clock-guide{grid-row:2}
  }
  @media(max-width:420px){
    #prosody-clock-game .prosody-clock-shell{padding:10px;border-radius:15px}
    #prosody-clock-game .prosody-clock-reading{gap:8px;padding:9px 10px}
    #prosody-clock-game .prosody-clock-letter-reading{min-width:58px;height:57px}
    #prosody-clock-game .prosody-clock-dial{width:min(100%,350px);border-width:6px}
    #prosody-clock-game .prosody-clock-station{width:clamp(41px,12.7%,48px);min-height:51px;border-radius:8px}
    #prosody-clock-game .prosody-clock-station-letter{font-size:.91rem}
    #prosody-clock-game .prosody-clock-station-state{font-size:.48rem}
    #prosody-clock-game .prosody-clock-hand{top:14.5%;height:35.5%}
  }
  @media(prefers-reduced-motion:reduce){
    #prosody-clock-game .prosody-clock-station,#prosody-clock-game .prosody-clock-hand{transition:none!important}
  }
`;

function node(tag, className, text) {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (text !== undefined) item.textContent = text;
  return item;
}

function formatNumber(value) {
  return Number(value).toLocaleString("ar");
}

export function mountProsodyClock(root) {
  if (!root || typeof document === "undefined") return null;
  if (root.dataset.mounted === "true") return () => {};
  root.dataset.mounted = "true";

  const style = node("style", "");
  style.textContent = CLOCK_STYLES;
  const shell = node("section", "prosody-clock-shell");
  shell.setAttribute("aria-label", "الساعة العروضية: مسار التفعيلات والبحور الستة عشر");

  const heading = node("header", "prosody-clock-heading");
  const headingCopy = node("div", "");
  headingCopy.append(
    node("span", "prosody-clock-kicker", "مسار إيقاعي متصل من سجل البحور"),
    node("h3", "", "الساعة العروضية"),
    node("p", "", "يتتبع العقرب الحروف المنطوقة في كل تفعيلة، ثم ينتقل بين البحور بالترتيب.")
  );
  const interval = node("span", "prosody-clock-interval", "وقفة الحرف:");
  interval.append(node("b", "", "ثانيتان"));
  heading.append(headingCopy, interval);

  const layout = node("div", "prosody-clock-layout");
  const stage = node("div", "prosody-clock-stage");

  const reading = node("section", "prosody-clock-reading");
  reading.setAttribute("aria-live", "polite");
  reading.setAttribute("aria-atomic", "true");
  const readingCopy = node("div", "prosody-clock-reading-copy");
  const meterName = node("strong", "prosody-clock-meter-name", "بحر الطويل");
  const footLine = node("div", "prosody-clock-foot-line");
  const footName = node("strong", "prosody-clock-foot-name", "فَعُولُنْ");
  const footCount = node("small", "prosody-clock-foot-count", "الحرف ١ من ٥");
  footLine.append(footName, footCount);
  const readingNote = node("p", "prosody-clock-note", "الحرف المتحرك يرمز إليه (/)، والساكن (0).");
  readingCopy.append(node("small", "", "البحر الحالي والتفعيلة الجاري تتبعها"), meterName, footLine, readingNote);

  const letterReading = node("div", "prosody-clock-letter-reading");
  const readingSymbol = node("span", "prosody-clock-reading-symbol", "/");
  const readingLetter = node("strong", "prosody-clock-reading-letter", "فَ");
  letterReading.append(readingSymbol, readingLetter);
  reading.append(readingCopy, letterReading);

  const dial = node("div", "prosody-clock-dial");
  dial.setAttribute("role", "group");
  dial.setAttribute("aria-label", "قرص الساعة: اثنتا عشرة محطة متتابعة من حروف التفعيلات");
  const scale = node("div", "prosody-clock-scale");
  scale.setAttribute("aria-hidden", "true");
  const stationsHost = node("div", "prosody-clock-stations");
  const stationButtons = [];

  for (let index = 0; index < PROSODY_CLOCK_STATION_COUNT; index += 1) {
    const angle = (index * 30 - 90) * Math.PI / 180;
    const radius = 39;
    const button = node("button", "prosody-clock-station");
    button.type = "button";
    button.dataset.clockSlot = String(index);
    button.style.left = (50 + Math.cos(angle) * radius) + "%";
    button.style.top = (50 + Math.sin(angle) * radius) + "%";
    const symbol = node("span", "prosody-clock-station-symbol", "");
    const letter = node("strong", "prosody-clock-station-letter", "");
    const state = node("small", "prosody-clock-station-state", "");
    button.append(symbol, letter, state);
    stationButtons.push({ button, symbol, letter, state });
    stationsHost.append(button);
  }

  for (let rivet = 0; rivet < 4; rivet += 1) {
    const screw = node("span", "prosody-clock-rivet");
    screw.setAttribute("aria-hidden", "true");
    dial.append(screw);
  }
  const hand = node("div", "prosody-clock-hand");
  hand.setAttribute("aria-hidden", "true");
  const hub = node("div", "prosody-clock-hub");
  hub.setAttribute("aria-hidden", "true");
  dial.append(scale, stationsHost, hand, hub);

  const caption = node("p", "prosody-clock-dial-caption",
    "تظهر المحطات الاثنتا عشرة الحروف التالية في المسار؛ ويتقدم السهم محطة واحدة كل ثانيتين.");
  const controls = node("div", "prosody-clock-controls");
  const toggle = node("button", "prosody-clock-control is-primary", "إيقاف مؤقت");
  toggle.type = "button";
  toggle.setAttribute("aria-pressed", "true");
  const reset = node("button", "prosody-clock-control", "إعادة من البداية");
  reset.type = "button";
  controls.append(toggle, reset);
  stage.append(reading, dial, caption, controls);

  const guide = node("aside", "prosody-clock-guide");
  guide.append(
    node("h4", "", "تفعيلات البحر"),
    node("p", "prosody-clock-guide-intro",
      "يتغير التمييز مع انتقال العقرب من تفعيلة إلى التالية، ويتبدل اسم البحر عند اكتمال تسلسله الأساس.")
  );
  const meterProgress = node("div", "prosody-clock-meter-progress");
  const meterPosition = node("span", "", "البحر ١ من ١٦");
  const meterForm = node("strong", "", "تام");
  meterProgress.append(meterPosition, meterForm);
  const feetHost = node("div", "prosody-clock-feet");
  const meterPattern = node("div", "prosody-clock-meter-pattern", "فعولن · مفاعيلن · فعولن · مفاعيلن");
  const legend = node("div", "prosody-clock-legend");
  const movingLegend = node("div", "prosody-clock-legend-item");
  movingLegend.append(node("span", "prosody-clock-legend-symbol", "/"), node("span", "", "متحرك"));
  const stillLegend = node("div", "prosody-clock-legend-item");
  stillLegend.append(node("span", "prosody-clock-legend-symbol", "0"), node("span", "", "ساكن"));
  legend.append(movingLegend, stillLegend);
  guide.append(meterProgress, feetHost, meterPattern, legend);

  const footer = node("footer", "prosody-clock-footer");
  const status = node("span", "", "المسار يضم البحور الستة عشر الأصلية.");
  const runStatus = node("strong", "", "الساعة تعمل");
  footer.append(status, runStatus);

  layout.append(stage, guide);
  shell.append(heading, layout, footer);
  root.replaceChildren(style, shell);

  let currentIndex = 0;
  let motionStep = 0;
  let timerId = null;
  let wantsToRun = true;
  let visibleMeterKey = "";

  function renderMeter(meter, tick) {
    if (visibleMeterKey === meter.key) {
      const chips = [...feetHost.children];
      chips.forEach((chip, index) => chip.classList.toggle("is-current", index === tick.footIndex));
      return;
    }

    visibleMeterKey = meter.key;
    meterName.textContent = "بحر " + meter.name;
    meterPosition.textContent = "البحر " + formatNumber(meter.meterIndex + 1) +
      " من " + formatNumber(PROSODY_CLOCK_METERS.length);
    meterForm.textContent = meter.form || "الصورة الأساس";
    meterPattern.textContent = meter.patternText;
    feetHost.replaceChildren();

    meter.feet.forEach((foot, index) => {
      const chip = node("span", "prosody-clock-foot-chip" + (index === tick.footIndex ? " is-current" : ""), foot.name);
      chip.setAttribute("aria-label", "التفعيلة " + formatNumber(index + 1) + ": " + foot.name);
      feetHost.append(chip);
    });
  }

  function paint() {
    const tick = getProsodyClockStation(currentIndex);
    const meter = PROSODY_CLOCK_METERS[tick.meterIndex];
    const foot = meter.feet[tick.footIndex];
    const slot = motionStep % PROSODY_CLOCK_STATION_COUNT;
    const windowTicks = getProsodyClockWindow(currentIndex, motionStep);

    meterName.textContent = "بحر " + tick.meterName;
    footName.textContent = tick.footVocalized;
    footCount.textContent = "الحرف " + formatNumber(tick.letterIndex + 1) +
      " من " + formatNumber(tick.footLetterCount);
    readingSymbol.textContent = tick.symbol;
    readingLetter.textContent = tick.letter;
    readingNote.textContent = tick.state === "متحرك"
      ? "هذا الحرف متحرك في الصورة الصوتية للتفعيلة؛ ورمزه (/)."
      : "هذا الحرف ساكن في الصورة الصوتية للتفعيلة؛ ورمزه (0).";

    const chips = [...feetHost.children];
    if (visibleMeterKey !== meter.key || chips.length !== meter.feet.length) {
      renderMeter(meter, tick);
    } else {
      chips.forEach((chip, index) => chip.classList.toggle("is-current", index === tick.footIndex));
    }

    windowTicks.forEach((station, index) => {
      const target = stationButtons[index];
      target.symbol.textContent = station.symbol;
      target.letter.textContent = station.letter;
      target.state.textContent = station.state;
      target.button.dataset.symbol = station.symbol;
      target.button.disabled = false;
      target.button.classList.toggle("is-current", index === slot);
      target.button.setAttribute("aria-pressed", String(index === slot));
      target.button.setAttribute("aria-label",
        station.letter + "، " + station.state + "، من " + station.footVocalized +
        "، بحر " + station.meterName);
    });

    hand.style.setProperty("--clock-angle", (motionStep * 30) + "deg");
    status.textContent = "التفعيلة " + formatNumber(tick.footIndex + 1) +
      " من " + formatNumber(tick.meterFootCount) + " · " + tick.state;
  }

  function clearTimer() {
    if (timerId !== null) window.clearInterval(timerId);
    timerId = null;
  }

  function startTimer() {
    if (!wantsToRun || timerId !== null || document.hidden) return;
    timerId = window.setInterval(() => {
      currentIndex = advanceProsodyClockIndex(currentIndex);
      motionStep += 1;
      paint();
    }, PROSODY_CLOCK_INTERVAL_MS);
    toggle.textContent = "إيقاف مؤقت";
    toggle.setAttribute("aria-pressed", "true");
    runStatus.textContent = "الساعة تعمل";
  }

  function pauseTimer() {
    clearTimer();
    wantsToRun = false;
    toggle.textContent = "استئناف الحركة";
    toggle.setAttribute("aria-pressed", "false");
    runStatus.textContent = "الساعة متوقفة مؤقتًا";
  }

  function handleToggle() {
    if (wantsToRun) {
      pauseTimer();
    } else {
      wantsToRun = true;
      startTimer();
    }
  }

  function handleReset() {
    currentIndex = 0;
    motionStep = 0;
    paint();
    if (wantsToRun) {
      clearTimer();
      startTimer();
    }
  }

  function handleStationClick(event) {
    const button = event.target.closest("button[data-clock-slot]");
    if (!button || !stationsHost.contains(button)) return;
    const targetSlot = Number(button.dataset.clockSlot);
    if (!Number.isInteger(targetSlot) || targetSlot < 0 || targetSlot >= PROSODY_CLOCK_STATION_COUNT) return;

    const currentSlot = motionStep % PROSODY_CLOCK_STATION_COUNT;
    const offset = (targetSlot - currentSlot + PROSODY_CLOCK_STATION_COUNT) %
      PROSODY_CLOCK_STATION_COUNT;
    currentIndex = (currentIndex + offset) % PROSODY_CLOCK_SEQUENCE.length;
    motionStep += offset;
    paint();
    if (wantsToRun) {
      clearTimer();
      startTimer();
    }
  }

  function handleVisibilityChange() {
    if (document.hidden) clearTimer();
    else if (wantsToRun) startTimer();
  }

  toggle.addEventListener("click", handleToggle);
  reset.addEventListener("click", handleReset);
  stationsHost.addEventListener("click", handleStationClick);
  document.addEventListener("visibilitychange", handleVisibilityChange);

  paint();
  startTimer();

  return function unmountProsodyClock() {
    clearTimer();
    wantsToRun = false;
    toggle.removeEventListener("click", handleToggle);
    reset.removeEventListener("click", handleReset);
    stationsHost.removeEventListener("click", handleStationClick);
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    root.dataset.mounted = "false";
    root.replaceChildren();
  };
}
