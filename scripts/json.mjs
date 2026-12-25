// Report structure errors without including private response data.
/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isObject(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** @param {unknown} value */
export function object(value) {
  if (!isObject(value)) throw new Error("Expected a JSON object");
  return value;
}

/** @param {unknown} value */
export function objects(value) {
  if (!Array.isArray(value)) throw new Error("Expected a list of objects");
  return value.map(object);
}

/** @param {unknown} value */
export function text(value) {
  if (typeof value !== "string" || !value.trim())
    throw new Error("Expected a non-empty string");
  return value;
}
