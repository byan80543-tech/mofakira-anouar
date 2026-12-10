/** Shared cadence constructors; meter data is declared in its own module. */
export const cadence = (name, output, rule = null, status = "source-attested") =>
  Object.freeze({ name, output, rule, status });

export const cadenceForm = (form, arud, darb, notes = []) => Object.freeze({
  form,
  arud: Object.freeze(arud),
  darb: Object.freeze(darb),
  notes: Object.freeze(notes)
});
