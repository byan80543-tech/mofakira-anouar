import { PROSODY_METER_FOOT_TEMPLATES } from "./anwar-prosody-foot-vocalization.js?v=20261215-basit-default-cadence-1";
import { ORIGINAL_PROSODY_METER_KEYS, PROSODY_GAME_COMPONENTS } from "./anwar-prosody-game-atlas.js?v=20261215-basit-default-cadence-1";

export const PROSODY_CLOCK_INTERVAL_MS = 2000;
export const PROSODY_CLOCK_STATION_COUNT = 12;

const templatesByKey = new Map(PROSODY_METER_FOOT_TEMPLATES.map(item => [item.key, item]));

function buildMeter(key, index) {
  const template = templatesByKey.get(key);
  if (!template) throw new Error("قالب البحر غير موجود في سجل أنوار: " + key);

  const feet = template.feet.map((foot, footIndex) => {
    const letters = Array.from(foot.letters || []);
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
      variantKey: foot.variantKey || null,
      name: foot.name,
      vocalized: foot.vocalized,
      rule: foot.rule || null,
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
  #prosody-clock-game{--clock-bg:#0b1110;--clock-low:#101816;--clock-panel:#17221f;--clock-panel-2:#1d2b27;--clock-line:#344a43;--clock-ink:#eef6f2;--clock-muted:#a5b8b0;--clock-teal:#2dd4bf;--clock-gold:#fbbf24;direction:rtl;color:var(--clock-ink)}
  #prosody-clock-game *{box-sizing:border-box}
  #prosody-clock-game .prosody-clock-shell{display:grid;gap:16px;width:100%;min-width:0;padding:clamp(12px,2vw,20px);border:1px solid #30443e;border-radius:24px;background:radial-gradient(circle at 10% 0%,rgba(45,212,191,.09),transparent 34%),radial-gradient(circle at 100% 100%,rgba(251,191,36,.08),transparent 38%),linear-gradient(160deg,#111a17 0%,#0b1110 78%);color:var(--clock-ink);box-shadow:0 18px 42px rgba(0,0,0,.38),inset 0 1px 0 rgba(255,255,255,.035)}
  #prosody-clock-game .prosody-clock-heading{display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap;padding:3px 3px 14px;border-bottom:1px solid rgba(168,189,183,.16)}
  #prosody-clock-game .prosody-clock-heading h3{margin:0;color:#f2f7f4;font:800 clamp(1.25rem,3vw,1.75rem)/1.35 "Amiri","Traditional Arabic","Noto Naskh Arabic",serif}
  #prosody-clock-game .prosody-clock-heading p{margin:5px 0 0;color:#a6b9b1;font-size:.79rem;line-height:1.7}
  #prosody-clock-game .prosody-clock-kicker{display:block;margin-bottom:4px;color:#75cbb8;font-size:.68rem;font-weight:850;letter-spacing:.025em}
  #prosody-clock-game .prosody-clock-heading-badges{display:flex;align-items:center;justify-content:flex-end;gap:7px;flex-wrap:wrap}
  #prosody-clock-game .prosody-clock-badge{display:inline-flex;align-items:center;gap:6px;min-height:31px;padding:6px 11px;border:1px solid rgba(168,189,183,.2);border-radius:99px;background:rgba(4,10,9,.48);color:#dce9e3;font-size:.71rem;font-weight:800}
  #prosody-clock-game .prosody-clock-badge.is-teal{border-color:rgba(45,212,191,.4);background:rgba(45,212,191,.1);color:#99f6e4}
  #prosody-clock-game .prosody-clock-jump-toast{display:none;border-color:rgba(251,191,36,.65);background:linear-gradient(135deg,#fbbf24,#d97706);color:#241805;box-shadow:0 4px 14px rgba(251,191,36,.2)}
  #prosody-clock-game .prosody-clock-jump-toast.is-visible{display:inline-flex}
  #prosody-clock-game .prosody-clock-layout{display:grid;grid-template-columns:minmax(280px,.84fr) minmax(420px,1.16fr);align-items:start;gap:16px;min-width:0}
  #prosody-clock-game .prosody-clock-stage{display:grid;gap:13px;min-width:0}
  #prosody-clock-game .prosody-clock-watch-row{display:flex;align-items:center;justify-content:center;gap:13px;min-width:0}
  #prosody-clock-game .prosody-clock-dial{--clock-hand-length:calc(32% - 27px);position:relative;isolation:isolate;flex:0 1 430px;width:min(100%,430px);aspect-ratio:1;border-radius:50%;overflow:visible;border:5px solid transparent;background:radial-gradient(ellipse at 37% 28%,rgba(255,255,255,.055) 0,transparent 38%) padding-box,radial-gradient(circle at 50% 42%,#23332e 0%,#14201c 63%,#0b1110 100%) padding-box,linear-gradient(145deg,#71877d 0%,#273b34 21%,#51675d 42%,#1a2c26 61%,#71847a 79%,#293d36 100%) border-box;box-shadow:inset 0 0 0 2px rgba(45,212,191,.11),inset 0 1px 0 rgba(255,255,255,.12),inset 0 0 34px rgba(0,0,0,.82),0 3px 7px rgba(0,0,0,.55),0 16px 34px rgba(0,0,0,.42),0 0 0 1px rgba(168,189,183,.16)}
  #prosody-clock-game .prosody-clock-dial:before{content:"";position:absolute;inset:2%;border:1px solid rgba(168,189,183,.18);border-radius:50%;pointer-events:none}
  #prosody-clock-game .prosody-clock-dial:after{content:"";position:absolute;inset:16%;border:1px solid rgba(251,191,36,.2);border-radius:50%;pointer-events:none}
  #prosody-clock-game .prosody-clock-scale{position:absolute;inset:0;border-radius:50%;pointer-events:none;background:repeating-conic-gradient(from -90deg,rgba(45,212,191,.4) 0deg .35deg,transparent .35deg 6deg),repeating-conic-gradient(from -90deg,rgba(251,191,36,.7) 0deg 1deg,transparent 1deg 30deg);mask:radial-gradient(circle,transparent 0 45%,#000 45.4% 47%,transparent 47.5%)}
  #prosody-clock-game .prosody-clock-inner-ring{position:absolute;inset:25%;border:1px dashed rgba(45,212,191,.23);border-radius:50%;pointer-events:none}
  #prosody-clock-game .prosody-clock-rivet{position:absolute;z-index:4;width:7px;height:7px;border:1px solid #687a6d;border-radius:50%;background:radial-gradient(circle at 30% 25%,#fff6c8 0 12%,#c9a44e 30%,#66552e 75%);box-shadow:0 1px 3px rgba(0,0,0,.6);transform:translate(-50%,-50%);pointer-events:none}
  #prosody-clock-game .prosody-clock-rivet:nth-of-type(1){left:15%;top:15%}
  #prosody-clock-game .prosody-clock-rivet:nth-of-type(2){left:85%;top:15%}
  #prosody-clock-game .prosody-clock-rivet:nth-of-type(3){left:15%;top:85%}
  #prosody-clock-game .prosody-clock-rivet:nth-of-type(4){left:85%;top:85%}
  #prosody-clock-game .prosody-clock-stations{position:absolute;inset:0}
  #prosody-clock-game .prosody-clock-station{position:absolute;z-index:2;width:44px;height:44px;padding:0;border:0;border-radius:50%;outline:0;background:transparent;transform:translate(-50%,-50%);cursor:pointer;-webkit-tap-highlight-color:transparent}
  #prosody-clock-game .prosody-clock-station-symbol{position:absolute;inset:8px;display:grid;place-items:center;border:1px solid rgba(168,189,183,.3);border-radius:50%;background:linear-gradient(155deg,rgba(255,255,255,.035),transparent 42%),rgba(7,13,11,.94);color:var(--clock-teal);font:900 1rem/1 ui-monospace,monospace;direction:ltr;box-shadow:inset 0 1px 0 rgba(255,255,255,.045),0 3px 8px rgba(0,0,0,.42);transition:color .2s,border-color .2s,box-shadow .2s,background .2s}
  #prosody-clock-game .prosody-clock-station[data-symbol="/"] .prosody-clock-station-symbol{color:var(--clock-gold)}
  #prosody-clock-game .prosody-clock-station-letter{position:absolute;left:calc(50% + var(--letter-x,0px));top:calc(50% + var(--letter-y,0px));display:block;min-width:24px;color:#d4e1dc;font:800 1rem/1.3 "Amiri","Traditional Arabic","Noto Naskh Arabic",serif;white-space:nowrap;text-align:center;text-shadow:0 1px 4px #07100d;transform:translate(-50%,-50%);transition:color .2s,font-size .2s}
  #prosody-clock-game .prosody-clock-station-state{position:absolute;inset:auto 50% -4px auto;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
  #prosody-clock-game .prosody-clock-station.is-current{z-index:5}
  #prosody-clock-game .prosody-clock-station.is-current .prosody-clock-station-symbol{inset:4px;border:1px solid rgba(255,239,174,.98);background:radial-gradient(circle at 36% 29%,#fffce0 0%,#fff1b0 14%,#ffdc72 34%,#f2b844 55%,#dca83e 68%,#704d1e 100%);color:#34260b;text-shadow:0 1px 1px rgba(255,255,255,.22);box-shadow:inset 0 1px 1px rgba(255,255,255,.7),inset 0 -2px 4px rgba(95,58,12,.36),0 0 0 2px rgba(255,211,105,.16),0 0 9px 3px rgba(255,192,60,.32),0 0 22px 8px rgba(255,168,38,.24)}
  #prosody-clock-game .prosody-clock-station.is-current .prosody-clock-station-letter{color:#fff0a6;font-size:1.2rem;text-shadow:0 0 9px rgba(251,191,36,.5)}
  #prosody-clock-game .prosody-clock-station:focus-visible{outline:2px solid #99f6e4;outline-offset:2px}
  #prosody-clock-game .prosody-clock-hand{position:absolute;z-index:3;left:calc(50% - 1.25px);top:calc(50% - var(--clock-hand-length));width:2.5px;height:var(--clock-hand-length);border-radius:2px 2px 0 0;background:linear-gradient(90deg,#76521d 0%,#bd8f38 22%,#fff0b7 48%,#d4a548 68%,#674719 100%);box-shadow:0 0 1px rgba(255,242,187,.72),0 1px 4px rgba(0,0,0,.62);transform-origin:50% 100%;transform:rotate(var(--clock-angle,0deg));transition:transform .32s cubic-bezier(.22,1,.36,1);pointer-events:none}
  #prosody-clock-game .prosody-clock-hand:before{content:"";position:absolute;top:-5px;left:50%;width:8px;height:8px;background:linear-gradient(90deg,#8d6828 0%,#e0bd68 43%,#fff4c9 51%,#a87525 100%);clip-path:polygon(50% 0,100% 100%,50% 78%,0 100%);transform:translateX(-50%);filter:drop-shadow(0 0 2px rgba(255,220,132,.32)) drop-shadow(0 1px 2px rgba(0,0,0,.68))}
  #prosody-clock-game .prosody-clock-hand:after{content:"";position:absolute;left:50%;top:6px;width:.7px;height:calc(100% - 11px);background:rgba(255,247,214,.78);transform:translateX(-50%)}
  #prosody-clock-game .prosody-clock-hub{position:absolute;z-index:6;left:50%;top:50%;display:grid;place-items:center;width:74px;height:74px;padding:0;border:0;border-radius:50%;background:radial-gradient(circle at 34% 28%,#5c5946 0%,#242d28 35%,#0b120f 78%);box-shadow:0 0 0 2px rgba(8,14,11,.96),0 0 0 4px rgba(198,166,94,.32),inset 0 1px 4px rgba(255,255,255,.24),0 3px 9px rgba(0,0,0,.82);transform:translate(-50%,-50%);pointer-events:none;overflow:visible}
  #prosody-clock-game .prosody-clock-hub svg{display:block;width:100%;height:100%;overflow:visible}
  #prosody-clock-game .prosody-clock-hub .hub-bezel{fill:rgba(18,29,23,.93);stroke:rgba(219,190,125,.9);stroke-width:2}
  #prosody-clock-game .prosody-clock-hub .hub-inner-ring{fill:none;stroke:rgba(219,190,125,.55);stroke-width:1;stroke-dasharray:1.5 2.5}
  #prosody-clock-game .prosody-clock-hub .hub-track{fill:none;stroke:rgba(255,244,208,.2);stroke-width:.8}
  #prosody-clock-game .prosody-clock-hub .hub-rights-text{fill:rgba(250,231,187,.96);font-family:"Amiri","Traditional Arabic","Noto Naskh Arabic",serif;font-size:8.2px;font-weight:800;letter-spacing:.15px}
  #prosody-clock-game .prosody-clock-hub .hub-owner-text{fill:rgba(255,245,216,.98);font-family:"Amiri","Traditional Arabic","Noto Naskh Arabic",serif;font-size:10.4px;font-weight:900;text-anchor:middle}
  #prosody-clock-game .prosody-clock-hub .hub-city-text{fill:rgba(225,216,190,.92);font-family:"Amiri","Traditional Arabic","Noto Naskh Arabic",serif;font-size:8px;font-weight:800;text-anchor:middle}
  #prosody-clock-game .prosody-clock-hub .hub-flag-disc{fill:rgba(193,39,45,.82);stroke:rgba(232,208,150,.8);stroke-width:1}
  #prosody-clock-game .prosody-clock-hub .hub-flag-star{fill:none;stroke:rgba(0,98,51,.98);stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
  #prosody-clock-game .prosody-clock-hub .hub-spindle{fill:url(#anwar-prosody-hub-metal);stroke:rgba(255,240,190,.9);stroke-width:.8}
  @media(max-width:420px){#prosody-clock-game .prosody-clock-hub{width:66px;height:66px}}
  #prosody-clock-game .prosody-clock-specimen{display:grid;justify-items:center;align-content:center;gap:9px;flex:0 0 150px;min-height:190px;padding:12px 10px;border:1px solid rgba(45,212,191,.4);border-radius:19px;background:linear-gradient(155deg,#20312c,#121b18);box-shadow:0 8px 20px rgba(0,0,0,.28);text-align:center;transition:border-color .18s,transform .18s}
  #prosody-clock-game .prosody-clock-specimen.is-beat{border-color:var(--clock-gold);transform:scale(1.025)}
  #prosody-clock-game .prosody-clock-specimen-caption{color:#a8bcb4;font-size:.68rem;font-weight:850}
  #prosody-clock-game .prosody-clock-specimen-pair{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:10px 7px;border:1px solid rgba(168,189,183,.18);border-radius:13px;background:#0c1411}
  #prosody-clock-game .prosody-clock-specimen-letter{min-width:44px;color:#f0f6f2;font:800 2.1rem/1.25 "Amiri","Traditional Arabic","Noto Naskh Arabic",serif}
  #prosody-clock-game .prosody-clock-specimen-symbol{display:grid;place-items:center;min-width:38px;min-height:38px;padding:5px 9px;border:1px solid rgba(251,191,36,.4);border-radius:10px;background:rgba(251,191,36,.12);color:#fbbf24;font:900 1.35rem/1 ui-monospace,monospace;direction:ltr}
  #prosody-clock-game .prosody-clock-specimen-symbol.is-sak{border-color:rgba(45,212,191,.4);background:rgba(45,212,191,.12);color:#2dd4bf}
  #prosody-clock-game .prosody-clock-specimen-type{padding:4px 11px;border:1px solid rgba(251,191,36,.4);border-radius:99px;background:rgba(251,191,36,.12);color:#fde68a;font-size:.69rem;font-weight:850}
  #prosody-clock-game .prosody-clock-specimen-type.is-sak{border-color:rgba(45,212,191,.4);background:rgba(45,212,191,.1);color:#99f6e4}
  #prosody-clock-game .prosody-clock-specimen-meta{color:#a7b9b1;font-size:.65rem;font-weight:750;line-height:1.55}
  #prosody-clock-game .prosody-clock-reading{display:grid;gap:10px;padding:14px 15px;border:1px solid rgba(168,189,183,.17);border-radius:17px;background:linear-gradient(155deg,#17231f,#101815);box-shadow:inset 0 1px 0 rgba(255,255,255,.025)}
  #prosody-clock-game .prosody-clock-reading-header{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
  #prosody-clock-game .prosody-clock-reading-header small{display:block;color:#88a097;font-size:.68rem;font-weight:800}
  #prosody-clock-game .prosody-clock-meter-name{display:block;direction:rtl;margin-top:3px;color:#f0f5f2;font:800 1.45rem/1.3 "Amiri","Traditional Arabic","Noto Naskh Arabic",serif}
  #prosody-clock-game .prosody-clock-reading-header{direction:rtl}
  #prosody-clock-game .prosody-clock-foot-line{display:flex;direction:rtl;flex-direction:row;align-items:baseline;gap:9px;flex-wrap:wrap}
  #prosody-clock-game .prosody-clock-foot-name{color:#75e2cc;font:800 1.35rem/1.5 "Amiri","Traditional Arabic","Noto Naskh Arabic",serif}
  #prosody-clock-game .prosody-clock-foot-count{color:#a8b9b1;font-size:.73rem;font-weight:750}
  #prosody-clock-game .prosody-clock-meter-select{display:inline-flex;align-items:center;gap:7px;padding:3px 8px 3px 3px;border:1px solid #354a43;border-radius:99px;background:#101815;color:#a8bdb5;font-size:.7rem;font-weight:800}
  #prosody-clock-game .prosody-clock-meter-select select,#prosody-clock-game .prosody-clock-control-select{max-width:100%;min-height:31px;padding:4px 9px;border:1px solid #40574e;border-radius:99px;background:#23332e;color:#f0f6f2;font:700 .73rem system-ui;outline:none}
  #prosody-clock-game .prosody-clock-meter-select select:focus-visible,#prosody-clock-game .prosody-clock-control-select:focus-visible{outline:2px solid #2dd4bf;outline-offset:2px}
  #prosody-clock-game .prosody-clock-explanation{margin:0;padding:9px 12px;border-right:3px solid var(--clock-teal);border-radius:10px;background:#1b2a25;color:#e0ebe5;font-size:.78rem;line-height:1.75}
  #prosody-clock-game .prosody-clock-unit-tags{display:flex;direction:rtl;flex-direction:row;justify-content:flex-start;align-items:center;flex-wrap:wrap;gap:6px}
  #prosody-clock-game .prosody-clock-unit-tag{display:inline-flex;direction:rtl;flex-direction:row;align-items:center;gap:5px;padding:4px 9px;border:1px solid #354941;border-radius:99px;background:#202f2a;color:#dce9e3;font-size:.67rem;font-weight:750;white-space:nowrap}
  #prosody-clock-game .prosody-clock-sequences{display:grid;gap:7px;padding-top:3px}
  #prosody-clock-game .prosody-clock-sequence-label{color:#91a79d;font-size:.68rem;font-weight:800}
  #prosody-clock-game .prosody-clock-token-strip,#prosody-clock-game .prosody-clock-feet{display:flex;direction:rtl;flex-direction:row;justify-content:flex-start;align-items:center;flex-wrap:nowrap;gap:5px;min-width:0;max-width:100%;overflow-x:auto;overscroll-behavior-inline:contain;scrollbar-width:none}
  #prosody-clock-game .prosody-clock-token-strip::-webkit-scrollbar,#prosody-clock-game .prosody-clock-feet::-webkit-scrollbar,#prosody-clock-game .prosody-clock-meter-pattern::-webkit-scrollbar{display:none}
  #prosody-clock-game .prosody-clock-token{display:grid;flex:0 0 auto;justify-items:center;min-width:35px;padding:4px 7px;border:1px solid #3a4d44;border-radius:9px;background:#1c2924;color:#c2d0c9;transition:transform .15s,border-color .15s,background .15s}
  #prosody-clock-game .prosody-clock-token.is-current{border-color:#fbbf24;background:linear-gradient(145deg,rgba(251,191,36,.2),rgba(45,212,191,.14));color:#fff;transform:translateY(-2px);box-shadow:0 3px 10px rgba(251,191,36,.12)}
  #prosody-clock-game .prosody-clock-token-letter{font:800 .9rem/1.25 "Amiri","Traditional Arabic","Noto Naskh Arabic",serif}
  #prosody-clock-game .prosody-clock-token-symbol{margin-top:2px;color:#fbbf24;font:850 .72rem/1 ui-monospace,monospace;direction:ltr}
  #prosody-clock-game .prosody-clock-token-symbol.is-sak{color:#2dd4bf}
  #prosody-clock-game .prosody-clock-foot-chip{flex:0 0 auto;padding:5px 9px;border:1px solid #354940;border-radius:99px;background:#202e29;color:#b4c4bc;font:750 .75rem "Amiri","Traditional Arabic","Noto Naskh Arabic",serif;white-space:nowrap}
  #prosody-clock-game .prosody-clock-foot-chip.is-current{border-color:#8adcc9;background:#2dd4bf;color:#06231d;box-shadow:0 3px 9px rgba(45,212,191,.2)}
  #prosody-clock-game .prosody-clock-controls{display:grid;gap:9px;padding-top:2px}
  #prosody-clock-game .prosody-clock-control-row{display:flex;justify-content:center;align-items:center;gap:7px;flex-wrap:wrap}
  #prosody-clock-game .prosody-clock-control{min-height:37px;padding:7px 12px;border:1px solid #3b5048;border-radius:99px;background:linear-gradient(145deg,#263832,#1b2924);color:#e6f0eb;font:750 .73rem system-ui;cursor:pointer;transition:transform .13s,border-color .15s,background .15s}
  #prosody-clock-game .prosody-clock-control:hover{border-color:#2dd4bf;background:#2d4038}
  #prosody-clock-game .prosody-clock-control:active{transform:scale(.97)}
  #prosody-clock-game .prosody-clock-control.is-primary{border-color:rgba(153,246,228,.65);background:linear-gradient(135deg,#2dd4bf,#0d9488);color:#05201d;box-shadow:0 4px 12px rgba(13,148,136,.24)}
  #prosody-clock-game .prosody-clock-control[aria-pressed="true"]:not(.is-primary){border-color:#2dd4bf;background:rgba(45,212,191,.12);color:#99f6e4}
  #prosody-clock-game .prosody-clock-control:focus-visible{outline:2px solid #99f6e4;outline-offset:2px}
  #prosody-clock-game .prosody-clock-guide{display:grid;gap:12px;align-content:start;min-width:0;padding:16px;border:1px solid #2c4039;border-radius:19px;background:linear-gradient(160deg,#1c2925,#111916);box-shadow:0 8px 22px rgba(0,0,0,.22)}
  #prosody-clock-game .prosody-clock-guide-heading{display:flex;align-items:center;justify-content:space-between;gap:8px;padding-bottom:10px;border-bottom:1px solid rgba(168,189,183,.14)}
  #prosody-clock-game .prosody-clock-guide h4{margin:0;color:#f0f5f2;font:800 1.12rem "Amiri","Traditional Arabic","Noto Naskh Arabic",serif}
  #prosody-clock-game .prosody-clock-guide-intro{margin:0;color:#a9bbb3;font-size:.75rem;line-height:1.75}
  #prosody-clock-game .prosody-clock-instructions{display:grid;gap:9px;margin:0;padding:0 20px 0 0;color:#dce8e2;font-size:.76rem;line-height:1.7}
  #prosody-clock-game .prosody-clock-instructions strong{color:#5ee4cd}
  #prosody-clock-game .prosody-clock-legend{display:flex;flex-wrap:wrap;gap:7px;padding-top:10px;border-top:1px dashed #40564d}
  #prosody-clock-game .prosody-clock-legend-item{display:inline-flex;align-items:center;gap:6px;padding:5px 9px;border:1px solid #3b5048;border-radius:99px;background:#23332e;color:#e5eee9;font-size:.7rem;font-weight:800}
  #prosody-clock-game .prosody-clock-legend-dot{width:8px;height:8px;border-radius:50%;background:#fbbf24;box-shadow:0 0 8px rgba(251,191,36,.5)}
  #prosody-clock-game .prosody-clock-legend-dot.is-sak{background:#2dd4bf;box-shadow:0 0 8px rgba(45,212,191,.5)}
  #prosody-clock-game .prosody-clock-units{display:grid;gap:8px;padding:11px;border:1px solid #2e423b;border-radius:13px;background:#0f1714}
  #prosody-clock-game .prosody-clock-units-title{color:#fbbf24;font-size:.73rem;font-weight:850}
  #prosody-clock-game .prosody-clock-units-grid{display:grid;direction:rtl;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}
  #prosody-clock-game .prosody-clock-unit-card{display:flex;direction:rtl;flex-direction:row;align-items:center;justify-content:space-between;gap:5px;min-width:0;padding:7px 8px;border:1px solid #2a3b34;border-radius:9px;background:#1b2823;color:#dce8e2;font-size:.67rem;font-weight:750}
  #prosody-clock-game .prosody-clock-binary-sequence{display:inline-flex;direction:rtl;flex-direction:row;align-items:center;justify-content:flex-start;gap:2px;white-space:nowrap;unicode-bidi:isolate;color:#fbbf24;font:800 .72rem/1 ui-monospace,monospace}
  #prosody-clock-game .prosody-clock-binary-symbol{display:inline-block;flex:0 0 auto;min-width:.45em;text-align:center}
  #prosody-clock-game .prosody-clock-unit-card .prosody-clock-binary-sequence{font-size:.72rem}
  #prosody-clock-game .prosody-clock-meter-progress{display:flex;direction:rtl;flex-direction:row;justify-content:space-between;gap:8px;align-items:center;padding:9px 10px;border:1px solid #344a42;border-radius:10px;background:#101815;color:#a9bcb3;font-size:.7rem;font-weight:800}
  #prosody-clock-game .prosody-clock-meter-progress strong{color:#8de4d1}
  #prosody-clock-game .prosody-clock-meter-pattern{display:flex;direction:rtl;flex-direction:row;justify-content:flex-start;align-items:baseline;flex-wrap:nowrap;gap:clamp(3px,1vw,7px);max-width:100%;overflow-x:auto;overscroll-behavior-inline:contain;scrollbar-width:none;padding:9px 10px;border:1px solid #34483f;border-radius:10px;background:#101815;color:#ebd59b;font:800 clamp(.6rem,2.4vw,.78rem)/1.7 "Amiri","Traditional Arabic","Noto Naskh Arabic",serif;white-space:nowrap}
  #prosody-clock-game .prosody-clock-meter-pattern-item,#prosody-clock-game .prosody-clock-meter-pattern-separator{display:inline-block;flex:0 0 auto;white-space:nowrap}
  #prosody-clock-game .prosody-clock-meter-pattern-separator{color:#bba66d}
  #prosody-clock-game .prosody-clock-footer{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;padding-top:10px;border-top:1px solid rgba(168,189,183,.13);color:#93a99f;font-size:.68rem}
  #prosody-clock-game .prosody-clock-footer strong{color:#75e2cc}

  #prosody-clock-game button,#prosody-clock-game select{font-family:inherit}
  #prosody-clock-game button:disabled{opacity:.5;cursor:not-allowed}
  @media(max-width:1000px){#prosody-clock-game .prosody-clock-layout{grid-template-columns:minmax(0,1fr)}#prosody-clock-game .prosody-clock-guide{grid-row:2}}
  @media(max-width:650px){#prosody-clock-game .prosody-clock-watch-row{flex-direction:column}#prosody-clock-game .prosody-clock-dial{width:min(100%,390px);flex-basis:auto}#prosody-clock-game .prosody-clock-specimen{grid-template-columns:auto 1fr;justify-items:center;align-items:center;gap:8px;min-height:0;width:min(100%,390px);flex-basis:auto;padding:9px 12px}#prosody-clock-game .prosody-clock-specimen-caption{grid-column:1/-1}#prosody-clock-game .prosody-clock-specimen-pair{width:auto;min-width:140px}#prosody-clock-game .prosody-clock-specimen-type{grid-column:2}#prosody-clock-game .prosody-clock-specimen-meta{grid-column:1/-1}}

  @media(max-width:420px){#prosody-clock-game .prosody-clock-shell{padding:10px;border-radius:17px}#prosody-clock-game .prosody-clock-dial{--clock-hand-length:calc(32% - 24.5px);width:min(100%,340px);border-width:4px}#prosody-clock-game .prosody-clock-station{width:39px;height:39px}#prosody-clock-game .prosody-clock-station-letter{font-size:.9rem}#prosody-clock-game .prosody-clock-station.is-current .prosody-clock-station-letter{font-size:1.06rem}#prosody-clock-game .prosody-clock-specimen-letter{font-size:1.8rem}}
  @media(prefers-reduced-motion:reduce){#prosody-clock-game .prosody-clock-station,#prosody-clock-game .prosody-clock-hand,#prosody-clock-game .prosody-clock-specimen{transition:none!important}}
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

function createBinarySequence(pattern) {
  const symbols = Array.from(pattern, value => value === "1" || value === "/" ? "/" : "0");
  const sequence = node("span", "prosody-clock-binary-sequence");
  sequence.setAttribute("dir", "rtl");
  sequence.setAttribute("aria-label", "النمط " + symbols.join(" ثم "));
  symbols.forEach(symbol => {
    const part = node("span", "prosody-clock-binary-symbol", symbol);
    part.setAttribute("aria-hidden", "true");
    sequence.append(part);
  });
  return sequence;
}

const CLOCK_STORAGE_KEY = "anwar_prosody_clock_preferences_v3";
const VALID_PAUSES = Object.freeze([1000, 1500, 2000, 3000]);
const CLOCK_METER_RANGES = (() => {
  const ranges = new Map();
  PROSODY_CLOCK_SEQUENCE.forEach((tick, index) => {
    const range = ranges.get(tick.meterKey) || { start: index, end: index, meterIndex: tick.meterIndex };
    range.end = index;
    ranges.set(tick.meterKey, range);
  });
  return ranges;
})();

function readClockPreferences() {
  try {
    const raw = window.localStorage.getItem(CLOCK_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function mountProsodyClock(root) {
  if (!root || typeof document === "undefined") return null;
  if (root.dataset.mounted === "true") return () => {};
  root.dataset.mounted = "true";

  const saved = readClockPreferences();
  const savedMeterKey = CLOCK_METER_RANGES.has(saved?.meterKey) ? saved.meterKey : PROSODY_CLOCK_METERS[0].key;
  const savedRange = CLOCK_METER_RANGES.get(savedMeterKey);
  const savedOffset = Number.isInteger(saved?.stepOffset) ? saved.stepOffset : 0;
  let currentIndex = savedRange.start + Math.max(0, Math.min(savedOffset, savedRange.end - savedRange.start));
  let motionStep = 0;
  let completedCycles = Number.isFinite(saved?.completedCycles) && saved.completedCycles >= 0
    ? Math.floor(saved.completedCycles) : 0;
  let stepPauseMs = VALID_PAUSES.includes(saved?.stepPauseMs) ? saved.stepPauseMs : 2000;
  let autoJumpMeters = typeof saved?.autoJumpMeters === "boolean" ? saved.autoJumpMeters : true;
  let wantsToRun = true;
  let timerId = null;
  let toastTimer = null;
  let specimenPulseFrame = null;
  let specimenPulseTimer = null;
  let currentStationSources = [];

  function currentTick() {
    return PROSODY_CLOCK_SEQUENCE[currentIndex] || PROSODY_CLOCK_SEQUENCE[0];
  }

  function currentRange() {
    return CLOCK_METER_RANGES.get(currentTick().meterKey);
  }

  function persist() {
    try {
      const range = currentRange();
      window.localStorage.setItem(CLOCK_STORAGE_KEY, JSON.stringify({
        meterKey: currentTick().meterKey,
        stepOffset: currentIndex - range.start,
        completedCycles,
        stepPauseMs,
        autoJumpMeters
      }));
    } catch {
      // The live clock remains functional when local storage is unavailable.
    }
  }

  const style = node("style", "");
  style.textContent = CLOCK_STYLES;
  const shell = node("section", "prosody-clock-shell");
  shell.setAttribute("aria-label", "ساعة أنوار العروض: مسار التفعيلات والبحور الستة عشر");
  shell.setAttribute("data-rights-holder", "Anouar Oumlili");
  shell.setAttribute("data-rights-location", "Al Hoceima, Morocco");

  const heading = node("header", "prosody-clock-heading");
  const headingCopy = node("div", "");
  headingCopy.append(
    node("span", "prosody-clock-kicker", "مرصد الزمن الموزون"),
    node("h3", "", "ساعة العقارب العروضية"),
    node("p", "", "تتبّع حرفي دقيق لتفعيلات البحور الستة عشر، بعقرب قصير ومحطات مستقلة.")
  );
  const headingBadges = node("div", "prosody-clock-heading-badges");
  const cycleBadge = node("span", "prosody-clock-badge is-teal", "الدورات المكتملة: " + formatNumber(completedCycles));
  const modeBadge = node("span", "prosody-clock-badge", autoJumpMeters ? "التنقل التلقائي بين البحور" : "تثبيت البحر الحالي");
  const jumpToast = node("span", "prosody-clock-badge prosody-clock-jump-toast", "انتقال إلى بحر جديد");
  jumpToast.setAttribute("aria-live", "polite");
  headingBadges.append(cycleBadge, modeBadge, jumpToast);
  heading.append(headingCopy, headingBadges);

  const layout = node("div", "prosody-clock-layout");
  const stage = node("div", "prosody-clock-stage");
  const watchRow = node("div", "prosody-clock-watch-row");

  const dial = node("div", "prosody-clock-dial");
  dial.setAttribute("role", "group");
  dial.setAttribute("aria-label", "قرص الساعة العروضية ذو اثنتي عشرة محطة");
  const scale = node("div", "prosody-clock-scale");
  scale.setAttribute("aria-hidden", "true");
  const innerRing = node("div", "prosody-clock-inner-ring");
  innerRing.setAttribute("aria-hidden", "true");
  const stationsHost = node("div", "prosody-clock-stations");
  const stationButtons = [];
  for (let index = 0; index < PROSODY_CLOCK_STATION_COUNT; index += 1) {
    const angle = (index * 30 - 90) * Math.PI / 180;
    const button = node("button", "prosody-clock-station");
    button.type = "button";
    button.dataset.clockSlot = String(index);
    button.style.left = (50 + Math.cos(angle) * 32) + "%";
    button.style.top = (50 + Math.sin(angle) * 32) + "%";
    button.style.setProperty("--letter-x", (Math.cos(angle) * 39) + "px");
    button.style.setProperty("--letter-y", (Math.sin(angle) * 39) + "px");
    const symbol = node("span", "prosody-clock-station-symbol", "/");
    const letter = node("strong", "prosody-clock-station-letter", "فَ");
    const state = node("small", "prosody-clock-station-state", "متحرك");
    button.append(symbol, letter, state);
    stationButtons.push({ button, symbol, letter, state });
    stationsHost.append(button);
  }
  const rivets = [];
  for (let index = 0; index < 4; index += 1) {
    const rivet = node("span", "prosody-clock-rivet");
    rivet.setAttribute("aria-hidden", "true");
    rivets.push(rivet);
  }
  const hand = node("div", "prosody-clock-hand");
  hand.setAttribute("aria-hidden", "true");
  const hub = node("div", "prosody-clock-hub");
  hub.setAttribute("role", "img");
  hub.setAttribute("aria-label", "محور ساعة أنوار العروض وختم الملكية: حقوق الملكية محفوظة، أنوار أومليلي، الحسيمة، المملكة المغربية");
  hub.setAttribute("title", "حقوق الملكية محفوظة · أنوار أومليلي · الحسيمة، المغرب");
  const svgNS = "http://www.w3.org/2000/svg";
  const hubSvg = document.createElementNS(svgNS, "svg");
  hubSvg.setAttribute("viewBox", "0 0 120 120");
  hubSvg.setAttribute("aria-hidden", "true");
  const svgElement = (name, attrs) => {
    const element = document.createElementNS(svgNS, name);
    for (const [key, value] of Object.entries(attrs)) element.setAttribute(key, value);
    return element;
  };
  const defs = svgElement("defs", {});
  const metalGradient = svgElement("radialGradient", { id: "anwar-prosody-hub-metal", cx: "34%", cy: "27%", r: "76%" });
  metalGradient.append(
    svgElement("stop", { offset: "0%", "stop-color": "#fff2c0" }),
    svgElement("stop", { offset: "44%", "stop-color": "#c49a49" }),
    svgElement("stop", { offset: "100%", "stop-color": "#563d1d" })
  );
  defs.append(metalGradient);
  hubSvg.append(
    defs,
    svgElement("circle", { cx: "60", cy: "60", r: "56", class: "hub-bezel" }),
    svgElement("circle", { cx: "60", cy: "60", r: "51.5", class: "hub-inner-ring" }),
    svgElement("circle", { cx: "60", cy: "60", r: "45", class: "hub-track" })
  );
  const rightsArc = svgElement("path", { id: "anwar-prosody-rights-arc", d: "M 18 60 A 42 42 0 0 0 102 60", fill: "none" });
  hubSvg.append(rightsArc);
  const rightsText = svgElement("text", { class: "hub-rights-text", "text-anchor": "middle", direction: "rtl" });
  const rightsTextPath = svgElement("textPath", { href: "#anwar-prosody-rights-arc", startOffset: "50%", "text-anchor": "middle" });
  rightsTextPath.textContent = "حقوق الملكية محفوظة";
  rightsText.append(rightsTextPath);
  const ownerText = svgElement("text", { x: "60", y: "51", class: "hub-owner-text", direction: "rtl" });
  ownerText.textContent = "أنوار أومليلي";
  const flagDisc = svgElement("circle", { cx: "60", cy: "65", r: "8.7", class: "hub-flag-disc" });
  const flagStar = svgElement("path", { d: "M 60 57 L 62.3 62.1 L 68 62.1 L 63.5 65.4 L 65.2 71 L 60 67.8 L 54.8 71 L 56.5 65.4 L 52 62.1 L 57.7 62.1 Z", class: "hub-flag-star" });
  const spindle = svgElement("circle", { cx: "60", cy: "65", r: "2.2", class: "hub-spindle" });
  const cityText = svgElement("text", { x: "60", y: "88", class: "hub-city-text", direction: "rtl" });
  cityText.textContent = "الحسيمة · المغرب";
  hubSvg.append(rightsText, ownerText, flagDisc, flagStar, spindle, cityText);
  hub.append(hubSvg);
  dial.append(...rivets, scale, innerRing, stationsHost, hand, hub);

  const specimen = node("section", "prosody-clock-specimen");
  specimen.setAttribute("aria-live", "polite");
  specimen.setAttribute("aria-atomic", "true");
  specimen.append(node("span", "prosody-clock-specimen-caption", "الحرف والرمز النشط الآن"));
  const specimenPair = node("div", "prosody-clock-specimen-pair");
  const specimenLetter = node("strong", "prosody-clock-specimen-letter", "فَ");
  const specimenSymbol = node("span", "prosody-clock-specimen-symbol", "/");
  specimenPair.append(specimenLetter, specimenSymbol);
  const specimenType = node("span", "prosody-clock-specimen-type", "حرف متحرك");
  const specimenMeta = node("span", "prosody-clock-specimen-meta", "المحطة ١ من ١٢");
  specimen.append(specimenPair, specimenType, specimenMeta);
  watchRow.append(dial, specimen);

  const reading = node("section", "prosody-clock-reading");
  const readingHeader = node("div", "prosody-clock-reading-header");
  const readingTitle = node("div", "");
  readingTitle.append(node("small", "", "البحر العروضي الحالي"), node("strong", "prosody-clock-meter-name", "بحر الطويل"));
  const meterName = readingTitle.querySelector(".prosody-clock-meter-name");
  const meterSelectLabel = node("label", "prosody-clock-meter-select");
  meterSelectLabel.append(node("span", "", "اختر البحر:"));
  const meterSelect = node("select", "");
  meterSelect.setAttribute("aria-label", "اختيار البحر العروضي");
  for (const meter of PROSODY_CLOCK_METERS) {
    const option = node("option", "", "بحر " + meter.name);
    option.value = meter.key;
    meterSelect.append(option);
  }
  meterSelectLabel.append(meterSelect);
  readingHeader.append(readingTitle, meterSelectLabel);

  const footLine = node("div", "prosody-clock-foot-line");
  const footName = node("strong", "prosody-clock-foot-name", "فَعُولُنْ");
  const footCount = node("small", "prosody-clock-foot-count", "الحرف ١ من ٥ • التفعيلة ١ من ٨");
  footLine.append(footName, footCount);
  const explanation = node("p", "prosody-clock-explanation", "الحرف متحرك في الصورة الصوتية للتفعيلة؛ ورمزه (/).");
  const unitTags = node("div", "prosody-clock-unit-tags");
  const tokenSequence = node("div", "prosody-clock-sequences");
  tokenSequence.append(node("span", "prosody-clock-sequence-label", "حروف ورموز التفعيلة الحالية:"));
  const tokenStrip = node("div", "prosody-clock-token-strip");
  tokenSequence.append(tokenStrip);
  tokenSequence.append(node("span", "prosody-clock-sequence-label", "تفعيلات البحر الكاملة:"));
  const feetHost = node("div", "prosody-clock-feet");
  tokenSequence.append(feetHost);
  reading.append(readingHeader, footLine, explanation, unitTags, tokenSequence);

  const controls = node("div", "prosody-clock-controls");
  const mainControls = node("div", "prosody-clock-control-row");
  const toggle = node("button", "prosody-clock-control is-primary", "إيقاف مؤقت");
  toggle.type = "button";
  const back = node("button", "prosody-clock-control", "⏮ خطوة للخلف");
  back.type = "button";
  const forward = node("button", "prosody-clock-control", "خطوة للأمام ⏭");
  forward.type = "button";
  const reset = node("button", "prosody-clock-control", "إعادة من البداية");
  reset.type = "button";
  const jump = node("button", "prosody-clock-control", "⚡ انتقال فجائي للبحر التالي");
  jump.type = "button";
  mainControls.append(toggle, back, forward, reset, jump);
  const secondaryControls = node("div", "prosody-clock-control-row");
  const pauseLabel = node("label", "prosody-clock-meter-select");
  pauseLabel.append(node("span", "", "وقفة الخطوة:"));
  const pauseSelect = node("select", "prosody-clock-control-select");
  pauseSelect.setAttribute("aria-label", "وقفة الخطوة بالثواني");
  for (const [value, label] of [["1000","1 ثانية"],["1500","1.5 ثانية"],["2000","2 ثانية"],["3000","3 ثوانٍ"]]) {
    const option = node("option", "", label);
    option.value = value;
    pauseSelect.append(option);
  }
  pauseLabel.append(pauseSelect);
  const autoJump = node("button", "prosody-clock-control", autoJumpMeters ? "التدوير التلقائي: مفعّل" : "تثبيت البحر الحالي");
  autoJump.type = "button";
  autoJump.setAttribute("aria-pressed", String(autoJumpMeters));
  secondaryControls.append(pauseLabel, autoJump);
  controls.append(mainControls, secondaryControls);
  stage.append(watchRow, reading, controls);

  const guide = node("aside", "prosody-clock-guide");
  const guideHeading = node("div", "prosody-clock-guide-heading");
  guideHeading.append(node("h4", "", "مرشد الساعة"), node("span", "prosody-clock-badge", "١٦ بحرًا"));
  guide.append(guideHeading, node("p", "prosody-clock-guide-intro",
    "تعمل الساعة على السجل العروضي المرجعي للمشروع؛ لا تعيد تخمين التفعيلات أو توليدها من فهرس مستقل.")
  );
  const instructions = node("ol", "prosody-clock-instructions");
  const instructionTexts = [
    ["حروف التفعيلات:", " تظهر على الحافة الخارجية، وكل حرف مضبوط محطة مستقلة."],
    ["الرموز:", " (/) للحرف المتحرك بالذهبي، و(0) للحرف الساكن بالزمردي."],
    ["العقرب:", " قصير، يشير إلى موضع النبضة دون أن يلامس دائرة الرموز."],
    ["القراءة الفورية:", " تعرض الحرف المنفرد ورمزه وحالته والتفعيلة والموضع."],
    ["الانتقال:", " بعد اكتمال تفعيلات البحر ينتقل تلقائيًا إلى البحر التالي، ويمكن تثبيت بحر واحد."]
  ];
  for (const [strong, rest] of instructionTexts) {
    const item = node("li", "");
    item.append(node("strong", "", strong), document.createTextNode(rest));
    instructions.append(item);
  }
  guide.append(instructions);
  const legend = node("div", "prosody-clock-legend");
  const movingLegend = node("span", "prosody-clock-legend-item");
  movingLegend.append(node("span", "prosody-clock-legend-dot"), document.createTextNode(" / حرف متحرك"));
  const stillLegend = node("span", "prosody-clock-legend-item");
  stillLegend.append(node("span", "prosody-clock-legend-dot is-sak"), document.createTextNode(" 0 حرف ساكن"));
  legend.append(movingLegend, stillLegend);
  guide.append(legend);

  const unitsBox = node("section", "prosody-clock-units");
  unitsBox.append(node("strong", "prosody-clock-units-title", "الوحدات الإيقاعية الست في الميزان"));
  const unitsGrid = node("div", "prosody-clock-units-grid");
  unitsGrid.setAttribute("dir", "rtl");
  for (const unit of PROSODY_GAME_COMPONENTS) {
    const card = node("div", "prosody-clock-unit-card");
    card.setAttribute("dir", "rtl");
    card.append(node("span", "", unit.title), createBinarySequence(unit.pattern));
    unitsGrid.append(card);
  }
  unitsBox.append(unitsGrid);
  guide.append(unitsBox);

  const progress = node("div", "prosody-clock-meter-progress");
  const meterPosition = node("span", "", "البحر ١ من ١٦");
  const meterForm = node("strong", "", "تام");
  progress.append(meterPosition, meterForm);
  const meterPattern = node("div", "prosody-clock-meter-pattern");
  meterPattern.setAttribute("dir", "rtl");
  meterPattern.setAttribute("role", "group");
  guide.append(progress, node("span", "prosody-clock-sequence-label", "تسلسل البحر الحالي"), meterPattern);

  const footer = node("footer", "prosody-clock-footer");
  const status = node("span", "", "المسار يبدأ من بحر الطويل.");
  const runStatus = node("strong", "", "الساعة تعمل");
  footer.append(status, runStatus);

  layout.append(stage, guide);
  shell.append(heading, layout, footer);
  root.replaceChildren(style, shell);

  function activeSlot() {
    return ((motionStep % PROSODY_CLOCK_STATION_COUNT) + PROSODY_CLOCK_STATION_COUNT) % PROSODY_CLOCK_STATION_COUNT;
  }

  function makeWindow() {
    const range = currentRange();
    const slot = activeSlot();
    const length = range.end - range.start + 1;
    const items = [];
    currentStationSources = [];
    for (let stationIndex = 0; stationIndex < PROSODY_CLOCK_STATION_COUNT; stationIndex += 1) {
      const offset = (stationIndex - slot + PROSODY_CLOCK_STATION_COUNT) % PROSODY_CLOCK_STATION_COUNT;
      const sourceIndex = autoJumpMeters
        ? (currentIndex + offset) % PROSODY_CLOCK_SEQUENCE.length
        : range.start + (((currentIndex - range.start + offset) % length) + length) % length;
      currentStationSources[stationIndex] = sourceIndex;
      items[stationIndex] = PROSODY_CLOCK_SEQUENCE[sourceIndex];
    }
    return items;
  }

  let visibleMeterKey = "";
  let visibleFootKey = "";
  let unitStateTag = null;
  let tokenNodes = [];

  function renderFoot(foot, tick) {
    const footKey = tick.meterKey + ":" + tick.footIndex;
    if (visibleFootKey !== footKey) {
      unitTags.replaceChildren();
      unitTags.setAttribute("dir", "rtl");
      unitStateTag = node("span", "prosody-clock-unit-tag");
      const tag2 = node("span", "prosody-clock-unit-tag");
      tag2.append(node("span", "", "النمط:"), createBinarySequence(tick.footPattern));
      const tag3 = node("span", "prosody-clock-unit-tag",
        foot.segmentation ? "التقسيم: " + foot.segmentation : "التفعيلة من السجل الصوتي المعتمد");
      unitTags.append(unitStateTag, tag2, tag3);

      tokenStrip.replaceChildren();
      tokenStrip.setAttribute("dir", "rtl");
      tokenNodes = [];
      foot.letters.forEach((letter, index) => {
        const token = node("span", "prosody-clock-token");
        const tokenLetter = node("strong", "prosody-clock-token-letter", letter);
        const tokenSymbol = node("span", "prosody-clock-token-symbol" + (foot.pattern[index] === "0" ? " is-sak" : ""),
          foot.pattern[index] === "1" ? "/" : "0");
        token.append(tokenLetter, tokenSymbol);
        tokenStrip.append(token);
        tokenNodes.push(token);
      });
      visibleFootKey = footKey;
    }

    unitStateTag.textContent = tick.state + " · " + tick.symbol;
    tokenNodes.forEach((token, index) => token.classList.toggle("is-current", index === tick.letterIndex));
  }

  function renderMeter(meter, tick) {
    visibleMeterKey = meter.key;
    meterPosition.textContent = "البحر " + formatNumber(meter.meterIndex + 1) + " من " + formatNumber(PROSODY_CLOCK_METERS.length);
    meterForm.textContent = meter.form || "الصورة الأساس";
    meterPattern.replaceChildren();
    meterPattern.setAttribute("aria-label", "تسلسل بحر " + meter.name);
    meter.feet.forEach((foot, index) => {
      if (index > 0) {
        const separator = node("span", "prosody-clock-meter-pattern-separator", "·");
        separator.setAttribute("aria-hidden", "true");
        meterPattern.append(separator);
      }
      const patternItem = node("span", "prosody-clock-meter-pattern-item", foot.name);
      patternItem.setAttribute("dir", "rtl");
      patternItem.setAttribute("aria-label", "التفعيلة " + formatNumber(index + 1) + ": " + foot.name);
      meterPattern.append(patternItem);
    });
    feetHost.replaceChildren();
    feetHost.setAttribute("dir", "rtl");
    meter.feet.forEach((foot, index) => {
      const chip = node("span", "prosody-clock-foot-chip" + (index === tick.footIndex ? " is-current" : ""), foot.name);
      chip.setAttribute("aria-label", "التفعيلة " + formatNumber(index + 1) + ": " + foot.name);
      feetHost.append(chip);
    });
  }

  function updateFeet(meter, tick) {
    if (visibleMeterKey !== meter.key || feetHost.children.length !== meter.feet.length) {
      renderMeter(meter, tick);
      return;
    }
    [...feetHost.children].forEach((chip, index) => chip.classList.toggle("is-current", index === tick.footIndex));
  }

  function pulseSpecimen() {
    if (specimenPulseFrame !== null) window.cancelAnimationFrame(specimenPulseFrame);
    if (specimenPulseTimer !== null) window.clearTimeout(specimenPulseTimer);
    specimen.classList.remove("is-beat");
    specimenPulseFrame = window.requestAnimationFrame(() => {
      specimenPulseFrame = null;
      specimen.classList.add("is-beat");
      specimenPulseTimer = window.setTimeout(() => {
        specimen.classList.remove("is-beat");
        specimenPulseTimer = null;
      }, 200);
    });
  }

  function paint(pulse = false) {
    const tick = currentTick();
    const meter = PROSODY_CLOCK_METERS[tick.meterIndex];
    const foot = meter.feet[tick.footIndex];
    const slot = activeSlot();
    const windowTicks = makeWindow();

    meterName.textContent = "بحر " + tick.meterName;
    meterSelect.value = tick.meterKey;
    footName.textContent = tick.footVocalized;
    footCount.textContent = "الحرف " + formatNumber(tick.letterIndex + 1) + " من " +
      formatNumber(tick.footLetterCount) + " • التفعيلة " + formatNumber(tick.footIndex + 1) +
      " من " + formatNumber(tick.meterFootCount);
    explanation.textContent = tick.state === "متحرك"
      ? "الحرف (" + tick.letter + ") متحرك ورمزه (/)، وهو المحطة " + formatNumber(tick.letterIndex + 1) +
        " من تفعيلة (" + tick.footVocalized + ")."
      : "الحرف (" + tick.letter + ") ساكن ورمزه (0)، وهو المحطة " + formatNumber(tick.letterIndex + 1) +
        " من تفعيلة (" + tick.footVocalized + ").";

    specimenLetter.textContent = tick.letter;
    specimenSymbol.textContent = tick.symbol;
    specimenSymbol.classList.toggle("is-sak", tick.symbol === "0");
    specimenType.textContent = tick.state === "متحرك" ? "حرف متحرك" : "حرف ساكن";
    specimenType.classList.toggle("is-sak", tick.symbol === "0");
    specimenMeta.textContent = "المحطة " + formatNumber(slot + 1) + " من ١٢ • خطوة " +
      formatNumber(currentIndex + 1) + " من " + formatNumber(PROSODY_CLOCK_SEQUENCE.length);

    renderFoot(foot, tick);

    updateFeet(meter, tick);
    windowTicks.forEach((station, index) => {
      const target = stationButtons[index];
      target.symbol.textContent = station.symbol;
      target.letter.textContent = station.letter;
      target.state.textContent = station.state;
      target.button.dataset.symbol = station.symbol;
      target.button.classList.toggle("is-current", index === slot);
      target.button.setAttribute("aria-pressed", String(index === slot));
      target.button.setAttribute("aria-label",
        station.letter + "، " + station.state + "، من " + station.footVocalized + "، بحر " + station.meterName);
    });
    hand.style.setProperty("--clock-angle", (slot * 30) + "deg");
    cycleBadge.textContent = "الدورات المكتملة: " + formatNumber(completedCycles);
    modeBadge.textContent = autoJumpMeters ? "التنقل التلقائي بين البحور" : "تثبيت البحر الحالي";
    status.textContent = "التفعيلة " + formatNumber(tick.footIndex + 1) + " من " +
      formatNumber(tick.meterFootCount) + " · " + tick.state;
    if (pulse) pulseSpecimen();
  }

  function flashJump(meterName) {
    jumpToast.textContent = "⚡ انتقال فجائي إلى: بحر " + meterName;
    jumpToast.classList.add("is-visible");
    if (toastTimer !== null) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => jumpToast.classList.remove("is-visible"), 2100);
  }

  function syncControls() {
    toggle.textContent = wantsToRun ? "إيقاف مؤقت" : "استئناف الحركة";
    toggle.setAttribute("aria-pressed", String(wantsToRun));
    runStatus.textContent = wantsToRun ? "الساعة تعمل" : "الساعة متوقفة مؤقتًا";
    pauseSelect.value = String(stepPauseMs);
    autoJump.textContent = autoJumpMeters ? "التدوير التلقائي: مفعّل" : "تثبيت البحر الحالي";
    autoJump.setAttribute("aria-pressed", String(autoJumpMeters));
  }

  function clearTimer() {
    if (timerId !== null) window.clearInterval(timerId);
    timerId = null;
  }

  function startTimer() {
    if (!wantsToRun || timerId !== null || document.hidden) return;
    timerId = window.setInterval(() => advanceStep(false), stepPauseMs);
    syncControls();
  }

  function pauseTimer() {
    clearTimer();
    wantsToRun = false;
    syncControls();
  }

  function advanceStep(manual = false) {
    const tick = currentTick();
    const range = currentRange();
    if (currentIndex >= range.end) {
      completedCycles += 1;
      if (autoJumpMeters) {
        const nextMeter = PROSODY_CLOCK_METERS[(tick.meterIndex + 1) % PROSODY_CLOCK_METERS.length];
        currentIndex = CLOCK_METER_RANGES.get(nextMeter.key).start;
        flashJump(nextMeter.name);
      } else {
        currentIndex = range.start;
      }
    } else {
      currentIndex += 1;
    }
    motionStep += 1;
    persist();
    paint(true);
    if (manual && wantsToRun) {
      clearTimer();
      startTimer();
    }
  }

  function stepBackward() {
    const tick = currentTick();
    const range = currentRange();
    if (currentIndex <= range.start) {
      if (autoJumpMeters) {
        const previousMeter = PROSODY_CLOCK_METERS[(tick.meterIndex - 1 + PROSODY_CLOCK_METERS.length) % PROSODY_CLOCK_METERS.length];
        currentIndex = CLOCK_METER_RANGES.get(previousMeter.key).end;
      } else {
        currentIndex = range.end;
      }
    } else {
      currentIndex -= 1;
    }
    motionStep = (motionStep + PROSODY_CLOCK_STATION_COUNT - 1) % PROSODY_CLOCK_STATION_COUNT;
    persist();
    paint(true);
    if (wantsToRun) {
      clearTimer();
      startTimer();
    }
  }

  function jumpToNextMeter() {
    const tick = currentTick();
    const nextMeter = PROSODY_CLOCK_METERS[(tick.meterIndex + 1) % PROSODY_CLOCK_METERS.length];
    currentIndex = CLOCK_METER_RANGES.get(nextMeter.key).start;
    motionStep = 0;
    persist();
    flashJump(nextMeter.name);
    paint(true);
    if (wantsToRun) {
      clearTimer();
      startTimer();
    }
  }

  function changeMeter(meterKey) {
    const range = CLOCK_METER_RANGES.get(meterKey);
    if (!range) return;
    currentIndex = range.start;
    motionStep = 0;
    persist();
    flashJump(PROSODY_CLOCK_METERS[range.meterIndex].name);
    paint(true);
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
    const offset = (targetSlot - activeSlot() + PROSODY_CLOCK_STATION_COUNT) % PROSODY_CLOCK_STATION_COUNT;
    currentIndex = currentStationSources[targetSlot];
    motionStep += offset;
    persist();
    paint(true);
    if (wantsToRun) {
      clearTimer();
      startTimer();
    }
  }

  function handleVisibilityChange() {
    if (document.hidden) clearTimer();
    else if (wantsToRun) startTimer();
  }

  meterSelect.value = currentTick().meterKey;
  meterSelect.addEventListener("change", event => changeMeter(event.target.value));
  toggle.addEventListener("click", () => {
    wantsToRun = !wantsToRun;
    if (wantsToRun) startTimer();
    else pauseTimer();
    syncControls();
  });
  back.addEventListener("click", stepBackward);
  forward.addEventListener("click", () => advanceStep(true));
  reset.addEventListener("click", () => {
    currentIndex = CLOCK_METER_RANGES.get(PROSODY_CLOCK_METERS[0].key).start;
    motionStep = 0;
    persist();
    paint(true);
    if (wantsToRun) {
      clearTimer();
      startTimer();
    }
  });
  jump.addEventListener("click", jumpToNextMeter);
  pauseSelect.value = String(stepPauseMs);
  pauseSelect.addEventListener("change", event => {
    const value = Number(event.target.value);
    if (!VALID_PAUSES.includes(value)) return;
    stepPauseMs = value;
    persist();
    if (wantsToRun) {
      clearTimer();
      startTimer();
    }
  });
  autoJump.addEventListener("click", () => {
    autoJumpMeters = !autoJumpMeters;
    persist();
    syncControls();
    paint(false);
  });
  stationsHost.addEventListener("click", handleStationClick);
  document.addEventListener("visibilitychange", handleVisibilityChange);

  syncControls();
  paint();
  startTimer();

  return function unmountProsodyClock() {
    clearTimer();
    if (toastTimer !== null) window.clearTimeout(toastTimer);
    if (specimenPulseFrame !== null) window.cancelAnimationFrame(specimenPulseFrame);
    if (specimenPulseTimer !== null) window.clearTimeout(specimenPulseTimer);
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    meterSelect.removeEventListener("change", changeMeter);
    stationsHost.removeEventListener("click", handleStationClick);
    toggle.replaceWith(toggle.cloneNode(true));
    root.dataset.mounted = "false";
    root.replaceChildren();
  };
}
