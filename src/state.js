/**
 * Share-link state. Everything lives in the URL fragment (#emi=60000&s=gap).
 * Browsers never send the fragment to a server, so a shared link carries your numbers
 * without any of them reaching the host.
 */
import { DEFAULT_INPUTS, DEFAULT_SCENARIO, SCENARIOS, normalizeInputs } from './scoring.js';

const KEYS = Object.keys(DEFAULT_INPUTS);

/** Only values that differ from the defaults are written, which keeps links short. */
export function encodeState(inputs, scenario = DEFAULT_SCENARIO) {
  const clean = normalizeInputs(inputs);
  const parts = KEYS.filter((key) => clean[key] !== DEFAULT_INPUTS[key]).map((key) => `${key}=${clean[key]}`);
  if (scenario !== DEFAULT_SCENARIO && SCENARIOS.includes(scenario)) parts.push(`s=${scenario}`);
  return parts.join('&');
}

/** Unknown keys and non-numeric values are ignored, so a hand-edited link cannot break the page. */
export function decodeState(hash) {
  const params = new URLSearchParams(String(hash).replace(/^#/, ''));
  const inputs = {};
  for (const key of KEYS) {
    if (!params.has(key) || params.get(key).trim() === '') continue;
    const n = Number(params.get(key));
    if (Number.isFinite(n)) inputs[key] = n;
  }
  const s = params.get('s');
  return { inputs, scenario: SCENARIOS.includes(s) ? s : DEFAULT_SCENARIO };
}
