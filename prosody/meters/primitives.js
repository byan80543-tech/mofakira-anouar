/** Shared cadence constructors; meter data is declared in its own module. */
export const cadence = (name, output, rule = null, status = "source-attested") =>
  Object.freeze({ name, output, rule, status });

export const cadenceForm = (form, arud, darb, notes = []) => Object.freeze({
  form,
  arud: Object.freeze(arud),
  darb: Object.freeze(darb),
  notes: Object.freeze(notes)
});

/**
 * A frozen execution contract owned by one meter module.
 * Shared scanner mechanics call only these explicit hooks.
 */
export function createMeterRuntime(keys, behavior = {}) {
  return Object.freeze({
    keys: Object.freeze([...keys]),
    allowVariant: behavior.allowVariant ?? (() => true),
    addPreCompoundVariants: behavior.addPreCompoundVariants ?? (() => {}),
    addPostCompoundVariants: behavior.addPostCompoundVariants ?? (() => {}),
    baseVariant: behavior.baseVariant ?? null,
    actualName: behavior.actualName ?? null,
    filterVariants: behavior.filterVariants ?? null,
    areCadenceParsesCompatible: behavior.areCadenceParsesCompatible ?? null,
    isFootSequenceCompatible: behavior.isFootSequenceCompatible ?? null
  });
}
