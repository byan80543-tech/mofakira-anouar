/**
 * Content-driven height for the two poem hemistich fields.
 * scrollHeight includes wrapped visual lines, while minHeight preserves
 * the calm writing area when the field is empty or short.
 */
export const MIN_POEM_FIELD_HEIGHT = 190;

export function getPoemFieldHeight(scrollHeight, minHeight = MIN_POEM_FIELD_HEIGHT) {
  const content = Number(scrollHeight);
  const floor = Number(minHeight);
  const safeContent = Number.isFinite(content) ? Math.ceil(content) : 0;
  const safeFloor = Number.isFinite(floor) ? Math.ceil(floor) : MIN_POEM_FIELD_HEIGHT;
  return Math.max(safeContent, safeFloor);
}
