/**
 * Canonical vocalization of the prosodic feet used by the sixteen meter families.
 *
 * This is an internal phonetic reference only. It never rewrites the poet's text.
 * Split feet preserve their traditional internal boundary explicitly.
 */
import { METER_CATALOG } from "./meters/index.js";

export const PROSODY_FOOT_VOCALIZATIONS = Object.freeze({
  faulun: Object.freeze({"key":"faulun","name":"فعولن","vocalized":"فَعُولُنْ","pattern":"11010","segmentation":null,"endingUnit":"sabab_khafif"}),
  failun: Object.freeze({"key":"failun","name":"فاعلن","vocalized":"فَاعِلُنْ","pattern":"10110","segmentation":null,"endingUnit":"watad_majmu"}),
  mafailun: Object.freeze({"key":"mafailun","name":"مفاعيلن","vocalized":"مَفَاعِيلُنْ","pattern":"1101010","segmentation":null,"endingUnit":"sabab_khafif"}),
  mustafilun: Object.freeze({"key":"mustafilun","name":"مستفعلن","vocalized":"مُسْتَفْعِلُنْ","pattern":"1010110","segmentation":null,"endingUnit":"watad_majmu"}),
  mutafailun: Object.freeze({"key":"mutafailun","name":"متفاعلن","vocalized":"مُتَفَاعِلُنْ","pattern":"1110110","segmentation":null,"endingUnit":"watad_majmu"}),
  mafaalatun: Object.freeze({"key":"mafaalatun","name":"مفاعلتن","vocalized":"مُفَاعَلَتُنْ","pattern":"1101110","segmentation":null,"endingUnit":"sabab_khafif"}),
  mafoolatu: Object.freeze({"key":"mafoolatu","name":"مفعولاتُ","vocalized":"مَفْعُولَاتُ","pattern":"1010101","segmentation":null,"endingUnit":"watad_mafruq"}),
  failatun: Object.freeze({"key":"failatun","name":"فاعلاتن","vocalized":"فَاعِلَاتُنْ","pattern":"1011010","segmentation":null,"endingUnit":"sabab_khafif"}),
  mustafeilun: Object.freeze({"key":"mustafeilun","name":"مستفعِ لن","vocalized":"مُسْتَفْعِ لُنْ","pattern":"1010110","segmentation":"مُسْتَفْعِ | لُنْ","endingUnit":"sabab_khafif"}),
  failatun_mafruq: Object.freeze({"key":"failatun_mafruq","name":"فاعِ لاتن","vocalized":"فَاعِ لَاتُنْ","pattern":"1011010","segmentation":"فَاعِ | لَاتُنْ","endingUnit":"sabab_khafif"})
});

export function getProsodyFootVocalization(footKey) {
  return PROSODY_FOOT_VOCALIZATIONS[footKey] ?? null;
}

export const PROSODY_METER_FOOT_TEMPLATES = Object.freeze(METER_CATALOG.map(meter => {
  const feet = meter.feet.map(footKey => {
    const foot = getProsodyFootVocalization(footKey);
    if (!foot) {
      throw new Error(`Missing canonical vocalization for ${footKey} in ${meter.key}`);
    }
    return foot;
  });
  return Object.freeze({
    key: meter.key,
    name: meter.name,
    form: meter.form ?? "تام",
    feet: Object.freeze(feet),
    vocalizedPattern: feet.map(foot => foot.vocalized).join("  ")
  });
}));
