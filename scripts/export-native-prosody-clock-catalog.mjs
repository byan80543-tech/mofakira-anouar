import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PROSODY_METER_FOOT_TEMPLATES } from "../prosody/anwar-prosody-foot-vocalization.js";
import { ORIGINAL_PROSODY_METER_KEYS, PROSODY_GAME_COMPONENTS } from "../prosody/anwar-prosody-game-atlas.js";

/**
 * Exports only the canonical data required by the Android-native renderer.
 * It does not import or bundle the web clock renderer, HTML, CSS, or DOM code.
 */
export function buildNativeProsodyClockCatalog() {
  const metersByKey = new Map(
    PROSODY_METER_FOOT_TEMPLATES.map((meter) => [meter.key, meter])
  );
  const meters = ORIGINAL_PROSODY_METER_KEYS.map((key, meterIndex) => {
    const meter = metersByKey.get(key);
    if (!meter) {
      throw new Error("Missing canonical meter data for " + key);
    }

    return {
      key: meter.key,
      name: meter.name,
      form: meter.form,
      meterIndex,
      feet: meter.feet.map((foot) => ({
        key: foot.key,
        name: foot.name,
        vocalized: foot.vocalized,
        rule: foot.rule,
        segmentation: foot.segmentation,
        pattern: foot.pattern,
        letters: [...foot.letters]
      }))
    };
  });

  return {
    schemaVersion: 1,
    intervalMs: 2000,
    stationCount: 12,
    meters,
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
