import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import {
  PROSODY_CLOCK_METERS
} from "../prosody/anwar-prosody-clock.js";
import { PROSODY_GAME_COMPONENTS } from "../prosody/anwar-prosody-game-atlas.js";

/**
 * Exports only the clock's canonical educational data for the Android-native
 * renderer. No HTML, CSS, DOM code, timers, or browser runtime is bundled.
 */
export function buildNativeProsodyClockCatalog() {
  return {
    schemaVersion: 1,
    intervalMs: 2000,
    stationCount: 12,
    meters: PROSODY_CLOCK_METERS.map((meter) => ({
      key: meter.key,
      name: meter.name,
      form: meter.form,
      meterIndex: meter.meterIndex,
      feet: meter.feet.map((foot) => ({
        key: foot.key,
        name: foot.name,
        vocalized: foot.vocalized,
        rule: foot.rule,
        segmentation: foot.segmentation,
        pattern: foot.pattern.join(""),
        letters: [...foot.letters]
      }))
    })),
    units: PROSODY_GAME_COMPONENTS.map((unit) => ({
      id: unit.id,
      title: unit.title,
      pattern: unit.pattern.join("")
    }))
  };
}

async function main() {
  const target = process.argv[2];
  if (!target) {
    throw new Error("Pass the destination path for the generated JSON catalog.");
  }
  const catalog = buildNativeProsodyClockCatalog();
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, JSON.stringify(catalog) + "\n", "utf8");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await main();
}
