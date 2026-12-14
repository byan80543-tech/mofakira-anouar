export const PROSODY_CLOCK_INTERVAL_MS = 2000;

export const PROSODY_CLOCK_STATIONS = Object.freeze([
  Object.freeze({ id: "moving-fatha", symbol: "/", letter: "بَ", label: "مفتوح", state: "متحرك", note: "الباء مفتوحة؛ والفتحة حركة قصيرة، لذلك يرمز إلى الحرف بـ (/)." }),
  Object.freeze({ id: "still-sukun", symbol: "0", letter: "بْ", label: "عليه سكون", state: "ساكن", note: "الباء عليها سكون؛ فلا تحمل حركة قصيرة، ويرمز إلى الحرف بـ (0)." }),
  Object.freeze({ id: "moving-damma", symbol: "/", letter: "بُ", label: "مضموم", state: "متحرك", note: "الباء مضمومة؛ والضمة حركة قصيرة، لذلك يرمز إلى الحرف بـ (/)." }),
  Object.freeze({ id: "still-alif-madd", symbol: "0", letter: "ا", label: "ألف مد", state: "ساكن", example: "قَالَ", note: "ألف المد في (قَالَ) ساكنة في الوزن، وتُنطق امتدادًا للفتحة؛ ليست ألفًا مهمَلة أو صامتة." }),
  Object.freeze({ id: "moving-kasra", symbol: "/", letter: "بِ", label: "مكسور", state: "متحرك", note: "الباء مكسورة؛ والكسرة حركة قصيرة، لذلك يرمز إلى الحرف بـ (/)." }),
  Object.freeze({ id: "still-ya-madd", symbol: "0", letter: "ي", label: "ياء مد", state: "ساكن", example: "فِي", note: "ياء المد في (فِي) ساكنة في الوزن، وتُنطق امتدادًا للكسرة؛ ولا تحمل حركة قصيرة مستقلة." }),
  Object.freeze({ id: "moving-ta-fatha", symbol: "/", letter: "تَ", label: "تاء مفتوحة", state: "متحرك", note: "التاء مفتوحة؛ والفتحة حركة قصيرة، لذلك يرمز إلى الحرف بـ (/)." }),
  Object.freeze({ id: "still-ta-sukun", symbol: "0", letter: "تْ", label: "تاء ساكنة", state: "ساكن", note: "التاء عليها سكون؛ لذلك يرمز إلى الحرف بـ (0)." }),
  Object.freeze({ id: "moving-ta-damma", symbol: "/", letter: "تُ", label: "تاء مضمومة", state: "متحرك", note: "التاء مضمومة؛ والضمة حركة قصيرة، لذلك يرمز إلى الحرف بـ (/)." }),
  Object.freeze({ id: "still-lam-sukun", symbol: "0", letter: "لْ", label: "لام ساكنة", state: "ساكن", note: "اللام عليها سكون؛ لذلك يرمز إلى الحرف بـ (0)." }),
  Object.freeze({ id: "moving-ta-kasra", symbol: "/", letter: "تِ", label: "تاء مكسورة", state: "متحرك", note: "التاء مكسورة؛ والكسرة حركة قصيرة، لذلك يرمز إلى الحرف بـ (/)." }),
  Object.freeze({ id: "still-nun-sukun", symbol: "0", letter: "نْ", label: "نون ساكنة", state: "ساكن", note: "النون عليها سكون؛ لذلك يرمز إلى الحرف بـ (0)." })
]);

export function getProsodyClockStation(index) {
  if (!Number.isInteger(index)) throw new TypeError("موضع الساعة يجب أن يكون عددًا صحيحًا.");
  const normalized = ((index % PROSODY_CLOCK_STATIONS.length) + PROSODY_CLOCK_STATIONS.length)
    % PROSODY_CLOCK_STATIONS.length;
  return PROSODY_CLOCK_STATIONS[normalized];
}

export function advanceProsodyClockIndex(index) {
  if (!Number.isInteger(index)) throw new TypeError("موضع الساعة يجب أن يكون عددًا صحيحًا.");
  return (index + 1) % PROSODY_CLOCK_STATIONS.length;
}

const CLOCK_STYLES = `
  #prosody-clock-game .prosody-clock-shell{display:grid;gap:16px;width:100%;min-width:0;padding:clamp(12px,2vw,20px);border:1px solid #dce8e0;border-radius:18px;background:linear-gradient(145deg,#fff,#f6faf7);color:#294b3a}
  #prosody-clock-game .prosody-clock-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;flex-wrap:wrap}
  #prosody-clock-game .prosody-clock-kicker{display:block;margin-bottom:4px;color:#9a7c3d;font-size:.7rem;font-weight:850}
  #prosody-clock-game .prosody-clock-heading h3{margin:0;color:#194d38;font-size:clamp(1.12rem,3vw,1.45rem);font-weight:900}
  #prosody-clock-game .prosody-clock-heading p{margin:5px 0 0;color:#718278;font-size:.8rem;line-height:1.7}
  #prosody-clock-game .prosody-clock-interval{display:inline-flex;align-items:center;gap:7px;padding:7px 10px;border:1px solid #e4e9dc;border-radius:99px;background:#fffaf0;color:#80672e;font-size:.72rem;font-weight:850;white-space:nowrap}
  #prosody-clock-game .prosody-clock-interval b{font-variant-numeric:tabular-nums}
  #prosody-clock-game .prosody-clock-layout{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(220px,.65fr);align-items:center;gap:clamp(12px,2.5vw,28px)}
  #prosody-clock-game .prosody-clock-stage{display:grid;justify-items:center;gap:12px;min-width:0}
  #prosody-clock-game .prosody-clock-reading{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:13px;width:min(100%,500px);padding:12px 15px;border:1px solid #dce8e0;border-radius:15px;background:#fff;box-shadow:0 5px 18px rgba(33,76,52,.05)}
  #prosody-clock-game .prosody-clock-reading-symbol{display:grid;place-items:center;width:54px;height:54px;border:1px solid #d6e4da;border-radius:13px;background:#f5faf6;color:#246147;font:900 1.7rem/1 ui-monospace,monospace;direction:ltr}
  #prosody-clock-game .prosody-clock-reading-symbol.is-still{border-color:#d8dfe0;background:#f4f6f5;color:#53665b}
  #prosody-clock-game .prosody-clock-reading-copy{display:grid;gap:2px;min-width:0}
  #prosody-clock-game .prosody-clock-reading-copy small{color:#819087;font-size:.7rem;font-weight:750}
  #prosody-clock-game .prosody-clock-reading-main{display:flex;align-items:baseline;gap:9px;flex-wrap:wrap}
  #prosody-clock-game .prosody-clock-letter{color:#174d38;font-size:clamp(1.65rem,5vw,2.35rem);font-weight:900;line-height:1.45}
  #prosody-clock-game .prosody-clock-state{padding:3px 8px;border-radius:99px;background:#edf7f0;color:#246b48;font-size:.7rem;font-weight:850}
  #prosody-clock-game .prosody-clock-state.is-still{background:#f0f3f1;color:#53665b}
  #prosody-clock-game .prosody-clock-note{margin:0;color:#667a6d;font-size:.76rem;line-height:1.8}
  #prosody-clock-game .prosody-clock-dial{position:relative;width:min(100%,440px);aspect-ratio:1;border:7px double #8da994;border-radius:50%;background:radial-gradient(circle at 50% 48%,#fff 0 19%,#f4f8f4 19.5% 34%,#eaf2ec 34.5% 35%,#f8fbf8 35.5% 100%);box-shadow:inset 0 0 0 7px #fdfefd,inset 0 0 0 9px #d8e5db,0 10px 28px rgba(39,81,55,.09);overflow:visible}
  #prosody-clock-game .prosody-clock-dial:before{content:"";position:absolute;inset:7%;border:1px dashed #b8cbbb;border-radius:50%;pointer-events:none}
  #prosody-clock-game .prosody-clock-dial:after{content:"";position:absolute;inset:21%;border:1px solid rgba(130,163,140,.22);border-radius:50%;pointer-events:none}
  #prosody-clock-game .prosody-clock-stations{position:absolute;inset:0}
  #prosody-clock-game .prosody-clock-station{position:absolute;z-index:2;display:grid;justify-items:center;align-content:center;gap:1px;width:clamp(48px,13%,62px);min-height:clamp(56px,15%,72px);padding:3px 2px;border:1px solid #dce8df;border-radius:13px;background:#fff;color:#315944;box-shadow:0 3px 9px rgba(35,76,50,.07);transform:translate(-50%,-50%);transition:background .2s,border-color .2s,box-shadow .2s,transform .2s;cursor:pointer;-webkit-tap-highlight-color:transparent}
  #prosody-clock-game .prosody-clock-station-symbol{font:900 1rem/1 ui-monospace,monospace;direction:ltr}
  #prosody-clock-game .prosody-clock-station-letter{color:#234f39;font-size:1.05rem;font-weight:900;line-height:1.45;white-space:nowrap}
  #prosody-clock-game .prosody-clock-station-state{color:#87958b;font-size:.54rem;font-weight:800}
  #prosody-clock-game .prosody-clock-station[data-symbol="/"] .prosody-clock-station-symbol{color:#278454}
  #prosody-clock-game .prosody-clock-station[data-symbol="0"] .prosody-clock-station-symbol{color:#8a743d}
  #prosody-clock-game .prosody-clock-station.is-current{z-index:4;border:2px solid #c39b4a;background:#fff8e8;box-shadow:0 0 0 4px rgba(195,155,74,.18),0 7px 16px rgba(74,76,40,.12);transform:translate(-50%,-50%) scale(1.07)}
  #prosody-clock-game .prosody-clock-station:focus-visible{outline:3px solid rgba(43,129,87,.25);outline-offset:3px}
  #prosody-clock-game .prosody-clock-hand{position:absolute;z-index:3;left:calc(50% - 2px);top:7%;width:4px;height:43%;border-radius:99px;background:linear-gradient(90deg,#957638,#e1c174,#8a6e32);box-shadow:0 0 5px rgba(119,91,35,.25);transform-origin:50% 100%;transform:rotate(var(--clock-angle,0deg));transition:transform 1.05s cubic-bezier(.22,.72,.2,1);pointer-events:none}
  #prosody-clock-game .prosody-clock-hand:before{content:"";position:absolute;top:-10px;left:50%;width:0;height:0;border-left:7px solid transparent;border-right:7px solid transparent;border-bottom:12px solid #b18b3c;transform:translateX(-50%)}
  #prosody-clock-game .prosody-clock-hub{position:absolute;z-index:5;left:50%;top:50%;width:30px;height:30px;border:4px solid #fff;border-radius:50%;background:radial-gradient(circle,#d9bc71,#8d6e2e);box-shadow:0 0 0 2px #a88a4c,0 3px 9px rgba(37,60,42,.2);transform:translate(-50%,-50%);pointer-events:none}
  #prosody-clock-game .prosody-clock-dial-caption{color:#7d8d82;font-size:.69rem;text-align:center}
  #prosody-clock-game .prosody-clock-controls{display:flex;justify-content:center;align-items:center;gap:8px;flex-wrap:wrap}
  #prosody-clock-game .prosody-clock-control{min-height:39px;padding:8px 15px;border:1px solid #d7e4db;border-radius:10px;background:#fff;color:#476452;font-size:.76rem;font-weight:850;cursor:pointer}
  #prosody-clock-game .prosody-clock-control.is-primary{border-color:#27664a;background:#27664a;color:#fff}
  #prosody-clock-game .prosody-clock-control:focus-visible{outline:3px solid rgba(43,129,87,.2);outline-offset:2px}
  #prosody-clock-game .prosody-clock-guide{display:grid;gap:12px;align-content:start;padding:15px;border:1px solid #e0e9e3;border-radius:15px;background:#fff}
  #prosody-clock-game .prosody-clock-guide h4{margin:0;color:#315943;font-size:.92rem;font-weight:900}
  #prosody-clock-game .prosody-clock-guide-intro{margin:0;color:#77877d;font-size:.72rem;line-height:1.7}
  #prosody-clock-game .prosody-clock-key{display:grid;grid-template-columns:42px minmax(0,1fr);align-items:center;gap:9px;padding:9px;border:1px solid #e4ebe5;border-radius:10px;background:#fbfdfb}
  #prosody-clock-game .prosody-clock-key-symbol{display:grid;place-items:center;height:39px;border-radius:9px;background:#eff7f1;color:#28754e;font:900 1.3rem ui-monospace,monospace;direction:ltr}
  #prosody-clock-game .prosody-clock-key-symbol.is-still{background:#f1f4f2;color:#627268}
  #prosody-clock-game .prosody-clock-key strong{display:block;color:#315943;font-size:.78rem}
  #prosody-clock-game .prosody-clock-key p{margin:2px 0 0;color:#7a8980;font-size:.68rem;line-height:1.6}
  #prosody-clock-game .prosody-clock-madd-note{margin:0;padding:10px;border-inline-start:3px solid #c29b4b;border-radius:8px;background:#fffaf0;color:#74633b;font-size:.72rem;line-height:1.8}
  #prosody-clock-game .prosody-clock-footer{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;padding-top:10px;border-top:1px solid #e8eee9;color:#7a8980;font-size:.7rem}
  #prosody-clock-game .prosody-clock-footer strong{color:#456b54}
  #prosody-clock-game .prosody-clock-shell button{font-family:inherit}
  #prosody-clock-game .prosody-clock-shell button:disabled{opacity:.55;cursor:default}
  #prosody-clock-game .prosody-clock-shell[hidden]{display:none!important}
  #prosody-game[data-active-mode="prosody-clock"] .prosody-quiz-stats{display:none!important}
  @media(max-width:760px){
    #prosody-clock-game .prosody-clock-layout{grid-template-columns:minmax(0,1fr)}
    #prosody-clock-game .prosody-clock-guide{grid-row:2}
  }
  @media(max-width:420px){
    #prosody-clock-game .prosody-clock-shell{padding:10px;border-radius:14px}
    #prosody-clock-game .prosody-clock-reading{gap:9px;padding:9px 10px}
    #prosody-clock-game .prosody-clock-reading-symbol{width:46px;height:46px}
    #prosody-clock-game .prosody-clock-station{width:clamp(43px,13.5%,50px);min-height:54px;border-radius:10px}
    #prosody-clock-game .prosody-clock-station-letter{font-size:.94rem}
    #prosody-clock-game .prosody-clock-station-state{font-size:.49rem}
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

export function mountProsodyClock(root) {
  if (!root || typeof document === "undefined") return null;
  if (root.dataset.mounted === "true") return () => {};
  root.dataset.mounted = "true";

  const style = node("style", "");
  style.textContent = CLOCK_STYLES;
  const shell = node("section", "prosody-clock-shell");
  shell.setAttribute("aria-label", "الساعة العروضية: تدريب المتحرك والساكن");

  const heading = node("header", "prosody-clock-heading");
  const headingCopy = node("div", "");
  headingCopy.append(
    node("span", "prosody-clock-kicker", "تدريب إيقاعي هادئ"),
    node("h3", "", "الساعة العروضية"),
    node("p", "", "راقب موضع العقرب، واقرأ الحرف ورمزه عند كل وقفة.")
  );
  const interval = node("span", "prosody-clock-interval", "زمن الانتقال:");
  interval.append(node("b", "", "ثانيتان"));
  heading.append(headingCopy, interval);

  const layout = node("div", "prosody-clock-layout");
  const stage = node("div", "prosody-clock-stage");
  const reading = node("section", "prosody-clock-reading");
  reading.setAttribute("aria-live", "polite");
  reading.setAttribute("aria-atomic", "true");
  const readingSymbol = node("span", "prosody-clock-reading-symbol", "/");
  readingSymbol.setAttribute("dir", "ltr");
  const readingCopy = node("div", "prosody-clock-reading-copy");
  readingCopy.append(node("small", "", "الحرف الذي يقف عنده العقرب"));
  const readingMain = node("div", "prosody-clock-reading-main");
  const readingLetter = node("strong", "prosody-clock-letter", "بَ");
  const readingState = node("span", "prosody-clock-state", "متحرك");
  const readingMeta = node("p", "prosody-clock-note", PROSODY_CLOCK_STATIONS[0].note);
  readingMain.append(readingLetter, readingState);
  readingCopy.append(readingMain, readingMeta);
  reading.append(readingSymbol, readingCopy);

  const dial = node("div", "prosody-clock-dial");
  dial.setAttribute("role", "group");
  dial.setAttribute("aria-label", "قرص الرموز: اثنتا عشرة محطة للمتحرك والساكن");
  const stationsHost = node("div", "prosody-clock-stations");
  const stationButtons = [];

  PROSODY_CLOCK_STATIONS.forEach((station, index) => {
    const angle = (index * 30 - 90) * Math.PI / 180;
    const radius = 41;
    const button = node("button", "prosody-clock-station");
    button.type = "button";
    button.dataset.clockIndex = String(index);
    button.dataset.symbol = station.symbol;
    button.style.left = (50 + Math.cos(angle) * radius) + "%";
    button.style.top = (50 + Math.sin(angle) * radius) + "%";
    button.setAttribute("aria-label", station.symbol + "، " + station.state + "، " + station.letter + "، " + station.label);
    button.setAttribute("aria-pressed", index === 0 ? "true" : "false");
    button.append(
      node("span", "prosody-clock-station-symbol", station.symbol),
      node("strong", "prosody-clock-station-letter", station.letter),
      node("small", "prosody-clock-station-state", station.state)
    );
    if (index === 0) button.classList.add("is-current");
    stationButtons.push(button);
    stationsHost.append(button);
  });

  const hand = node("div", "prosody-clock-hand");
  hand.setAttribute("aria-hidden", "true");
  const hub = node("div", "prosody-clock-hub");
  hub.setAttribute("aria-hidden", "true");
  dial.append(stationsHost, hand, hub);

  const caption = node("div", "prosody-clock-dial-caption", "يبدأ العقرب من أعلى القرص ويتقدم محطة واحدة كل ثانيتين.");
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
    node("h4", "", "مفتاح الرمزين"),
    node("p", "prosody-clock-guide-intro", "كل محطة تعرض رمزًا واحدًا وحرفًا واحدًا مشكولًا لتظهر العلاقة بين الصوت والرمز.")
  );
  const movingKey = node("div", "prosody-clock-key");
  movingKey.append(
    node("span", "prosody-clock-key-symbol", "/"),
    node("div", "", "")
  );
  movingKey.lastChild.append(
    node("strong", "", "المتحرك"),
    node("p", "", "حرف عليه فتحة أو ضمة أو كسرة.")
  );
  const stillKey = node("div", "prosody-clock-key");
  stillKey.append(
    node("span", "prosody-clock-key-symbol is-still", "0"),
    node("div", "", "")
  );
  stillKey.lastChild.append(
    node("strong", "", "الساكن"),
    node("p", "", "حرف عليه سكون، أو حرف مد ساكن في موضعه.")
  );
  guide.append(movingKey, stillKey);
  guide.append(node("p", "prosody-clock-madd-note",
    "تنبيه في المد: الألف في (قَالَ) والياء في (فِي) ساكنتان في الوزن، لكنهما تُنطقان امتدادًا للصوت؛ فالسكون هنا لا يعني إسقاطهما من النطق.")
  );

  const footer = node("footer", "prosody-clock-footer");
  const counter = node("span", "", "الموضع ١ من ١٢");
  const runStatus = node("strong", "", "الساعة تعمل");
  footer.append(counter, runStatus);

  shell.append(heading, layout, footer);
  layout.append(stage, guide);
  root.replaceChildren(style, shell);

  let currentIndex = 0;
  let timerId = null;
  let wantsToRun = true;

  function paint() {
    const station = getProsodyClockStation(currentIndex);
    const still = station.symbol === "0";
    readingSymbol.textContent = station.symbol;
    readingSymbol.classList.toggle("is-still", still);
    readingLetter.textContent = station.letter;
    readingState.textContent = station.state;
    readingState.classList.toggle("is-still", still);
    readingMeta.textContent = station.note + (station.example ? " المثال: " + station.example + "." : "");
    hand.style.setProperty("--clock-angle", (currentIndex * 30) + "deg");
    counter.textContent = "الموضع " + (currentIndex + 1).toLocaleString("ar") +
      " من " + PROSODY_CLOCK_STATIONS.length.toLocaleString("ar");
    stationButtons.forEach((button, index) => {
      const active = index === currentIndex;
      button.classList.toggle("is-current", active);
      button.setAttribute("aria-pressed", String(active));
    });
  }

  function clearTimer() {
    if (timerId !== null) window.clearInterval(timerId);
    timerId = null;
  }

  function startTimer() {
    if (!wantsToRun || timerId !== null || document.hidden) return;
    timerId = window.setInterval(() => {
      currentIndex = advanceProsodyClockIndex(currentIndex);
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
    if (wantsToRun) pauseTimer();
    else {
      wantsToRun = true;
      startTimer();
    }
  }

  function handleReset() {
    currentIndex = 0;
    paint();
    if (wantsToRun) {
      clearTimer();
      startTimer();
    }
  }

  function handleStationClick(event) {
    const button = event.target.closest("button[data-clock-index]");
    if (!button || !stationsHost.contains(button)) return;
    currentIndex = Number(button.dataset.clockIndex);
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
