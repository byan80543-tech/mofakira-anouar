import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  PROSODY_CLOCK_INTERVAL_MS,
  PROSODY_CLOCK_METERS,
  PROSODY_CLOCK_SEQUENCE,
  PROSODY_CLOCK_STATION_COUNT
} from "../prosody/anwar-prosody-clock.js";
import { PROSODY_GAME_COMPONENTS } from "../prosody/anwar-prosody-game-atlas.js";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outputArgument = process.argv[2];
if (!outputArgument) {
  throw new Error("Usage: node scripts/generate-native-prosody-clock.mjs <output-json-path>");
}

const outputPath = resolve(repositoryRoot, outputArgument);
const payload = {
  format: "anwar-native-prosody-clock",
  version: 1,
  intervalMs: PROSODY_CLOCK_INTERVAL_MS,
  stationCount: PROSODY_CLOCK_STATION_COUNT,
  attribution: {
    inventor: "أنوار أومليلي",
    location: "الحسيمة، المغرب"
  },
  meters: PROSODY_CLOCK_METERS.map(meter => ({
    key: meter.key,
    name: meter.name,
    form: meter.form,
    meterIndex: meter.meterIndex,
    patternText: meter.patternText,
    feet: meter.feet.map(foot => ({
      key: foot.key,
      variantKey: foot.variantKey,
      name: foot.name,
      vocalized: foot.vocalized,
      rule: foot.rule,
      segmentation: foot.segmentation,
      pattern: [...foot.pattern],
      letters: [...foot.letters],
      footIndex: foot.footIndex
    }))
  })),
  sequence: PROSODY_CLOCK_SEQUENCE.map(tick => ({
    ...tick,
    footPattern: [...tick.footPattern]
  })),
  units: PROSODY_GAME_COMPONENTS.map(unit => ({
    id: unit.id,
    title: unit.title,
    family: unit.family,
    pattern: [...unit.pattern],
    description: unit.description
  }))
};

if (payload.meters.length !== 16 || payload.sequence.length === 0 ||
    payload.meters.some(meter => meter.feet.some(foot =>
      foot.letters.length !== foot.pattern.length
    ))) {
  throw new Error("Native prosody clock source is incomplete or inconsistent.");
}

await mkdir(dirname(outputPath), { recursive: true });
await writeFile(outputPath, JSON.stringify(payload), "utf8");
process.stdout.write(
  `Generated native prosody clock: ${payload.meters.length} meters, ${payload.sequence.length} stations, ${payload.units.length} rhythmic units.\\n`
);
