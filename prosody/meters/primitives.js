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
    addPostCompoundVariants(context, add, helpers) {
      // Preserve the scanner's existing licensed/learned final-darb deletion
      // candidate for every foot shape that supports it. Per-meter callbacks
      // are composed after this shared transformation.
      if (context.location === "darb" && context.base.endsWith("10") && context.footKey !== "faulun") {
        add(context.base.slice(0, -2), "الحذف");
      }
      behavior.addPostCompoundVariants?.(context, add, helpers);
    },
    baseVariant: behavior.baseVariant ?? null,
    actualName: behavior.actualName ?? null,
    filterVariants: behavior.filterVariants ?? null,
    areCadenceParsesCompatible: behavior.areCadenceParsesCompatible ?? null,
    isFootSequenceCompatible: behavior.isFootSequenceCompatible ?? null
  });
}
