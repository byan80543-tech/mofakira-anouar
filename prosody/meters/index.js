/** Registry for isolated meter definitions. Shared scanner algorithms live outside this directory. */
import { METER_DATA as tawil } from "./tawil.js";
import { METER_RUNTIME as tawilRuntime } from "./tawil.js";
import { METER_DATA as madid } from "./madid.js";
import { METER_RUNTIME as madidRuntime } from "./madid.js";
import { METER_DATA as basit } from "./basit.js";
import { METER_RUNTIME as basitRuntime } from "./basit.js";
import { METER_DATA as wafir } from "./wafir.js";
import { METER_RUNTIME as wafirRuntime } from "./wafir.js";
import { METER_DATA as kamil } from "./kamil.js";
import { METER_RUNTIME as kamilRuntime } from "./kamil.js";
import { METER_DATA as hazaj } from "./hazaj.js";
import { METER_RUNTIME as hazajRuntime } from "./hazaj.js";
import { METER_DATA as rajaz } from "./rajaz.js";
import { METER_RUNTIME as rajazRuntime } from "./rajaz.js";
import { METER_DATA as ramal } from "./ramal.js";
import { METER_RUNTIME as ramalRuntime } from "./ramal.js";
import { METER_DATA as saree } from "./saree.js";
import { METER_RUNTIME as sareeRuntime } from "./saree.js";
import { METER_DATA as munsarih } from "./munsarih.js";
import { METER_RUNTIME as munsarihRuntime } from "./munsarih.js";
import { METER_DATA as khafif } from "./khafif.js";
import { METER_RUNTIME as khafifRuntime } from "./khafif.js";
import { METER_DATA as mudari } from "./mudari.js";
import { METER_RUNTIME as mudariRuntime } from "./mudari.js";
import { METER_DATA as muqtadib } from "./muqtadib.js";
import { METER_RUNTIME as muqtadibRuntime } from "./muqtadib.js";
import { METER_DATA as mujtath } from "./mujtath.js";
import { METER_RUNTIME as mujtathRuntime } from "./mujtath.js";
import { METER_DATA as mutaqarib } from "./mutaqarib.js";
import { METER_RUNTIME as mutaqaribRuntime } from "./mutaqarib.js";
import { METER_DATA as mutadarik } from "./mutadarik.js";
import { METER_RUNTIME as mutadarikRuntime } from "./mutadarik.js";

export const ALL_METER_DATA = Object.freeze([tawil, madid, basit, wafir, kamil, hazaj, rajaz, ramal, saree, munsarih, khafif, mudari, muqtadib, mujtath, mutaqarib, mutadarik]);
export const METER_DATA_BY_KEY = Object.freeze(Object.fromEntries(ALL_METER_DATA.map(item => [item.key, item])));

const METER_RUNTIME_MODULES = [tawilRuntime, madidRuntime, basitRuntime, wafirRuntime, kamilRuntime, hazajRuntime, rajazRuntime, ramalRuntime, sareeRuntime, munsarihRuntime, khafifRuntime, mudariRuntime, muqtadibRuntime, mujtathRuntime, mutaqaribRuntime, mutadarikRuntime];
export const METER_RUNTIME_BY_KEY = Object.freeze(Object.fromEntries(
  METER_RUNTIME_MODULES.flatMap(runtime => runtime.keys.map(key => [key, runtime]))
));
const mergeObjects = (field) => Object.freeze(Object.assign({}, ...ALL_METER_DATA.map(item => item[field])));
export const METER_RULE_LICENSES = mergeObjects("ruleLicenses");
export const METER_FORM_RULE_LICENSES = mergeObjects("formRuleLicenses");
export const METER_FORM_POLICIES = mergeObjects("formPolicies");
export const METER_FOOT_VARIANT_POLICIES = mergeObjects("footVariantPolicies");
export const METER_ADJACENT_FOOT_POLICIES = mergeObjects("adjacentFootPolicies");
export const METER_REQUIRED_FOOT_RULES = mergeObjects("requiredFootRules");
export const METER_RULE_EVIDENCE = mergeObjects("ruleEvidence");
export const METER_CADENCE_MATRIX = mergeObjects("cadenceMatrix");
const reviewOrder = ["wafir-majzu|darb|mafaalatun|القطف","hazaj|hashw|mafailun|القبض","hazaj|hashw|mafailun|الكف","basit|hashw|mustafilun|الطي","mujtath|hashw|failatun|الكف","mutaqarib|hashw|faulun|القبض","mutaqarib-majzu|arud|faulun|البتر","mutaqarib|hashw|faulun|الثلم","mutaqarib|hashw|faulun|الثرم","khafif|hashw|mustafeilun|الطي","mutadarik|hashw|failun|القطع","khafif|hashw|mustafeilun|الخبل"];
const reviewSignature = item => item.meterKey + "|" + item.location + "|" + item.footKey + "|" + item.rule;
const allReviews = ALL_METER_DATA.flatMap(item => item.reviewQueue);
export const METER_RULE_REVIEW_QUEUE = Object.freeze(allReviews.slice().sort((a, b) => reviewOrder.indexOf(reviewSignature(a)) - reviewOrder.indexOf(reviewSignature(b))));
const catalogOrder = ["tawil","madid","basit","basit-majzu","basit-mukhalla","wafir","wafir-majzu","kamil","kamil-majzu","hazaj","rajaz","rajaz-majzu","rajaz-manhuk","ramal","ramal-majzu","saree","munsarih","khafif","khafif-majzu","mudari","muqtadib","mujtath","mutaqarib","mutaqarib-majzu","mutadarik","mutadarik-majzu"];
export const METER_CATALOG = Object.freeze(ALL_METER_DATA.flatMap(item => item.catalog).slice().sort((a, b) => catalogOrder.indexOf(a.key) - catalogOrder.indexOf(b.key)));
const witnessOrder = ["tawil-imru-alqays","basit-abu-tammam","wafir-almutanabbi"];
export const PROSODY_WITNESSES = Object.freeze(ALL_METER_DATA.flatMap(item => item.witnesses).slice().sort((a, b) => witnessOrder.indexOf(a.id) - witnessOrder.indexOf(b.id)));
