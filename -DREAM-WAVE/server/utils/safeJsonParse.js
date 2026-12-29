const { tryParseAiJson } = require('./aiJson');

/**
 * Safely parses a JSON string (stripping markdown fences and extracting the first
 * balanced JSON object or array if necessary). Returns fallback on failure.
 * @param {string} str - The string to parse.
 * @param {*} fallback - The fallback value to return on failure.
 * @returns {*}
 */
const safeJsonParse = (str, fallback = {}) => {
  if (!str) return fallback;
  const parsed = tryParseAiJson(str, null);
  return parsed !== null ? parsed : fallback;
};

module.exports = safeJsonParse;
