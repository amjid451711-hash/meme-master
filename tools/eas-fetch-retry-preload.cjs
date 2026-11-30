/**
 * Preload for the EAS CLI on this VM (`node -r <this file> <eas-cli>`).
 *
 * Why: api.expo.dev GraphQL calls made through the egress proxy fail
 * intermittently (~15% of requests) with ECONNRESET / "socket hang up"
 * — the proxy resets the connection mid-request. The CLI's own retry
 * exchange does not save the build: a failed call kills the whole
 * `eas build` run at a random step, and 10 plain attempts produced 0
 * builds. Retrying a request that never got a response is safe here
 * (no response was received, so the server-side effect is unknown but
 * the CLI already retries network errors the same way); with 4 tries
 * per request the per-call success rate goes from ~85% to ~99.7%.
 *
 * How: intercepts `require('node-fetch')` (the fetch the CLI's GraphQL
 * client uses) and wraps it with retry-on-connection-reset. Only
 * connection-level failures are retried — HTTP error statuses pass
 * through untouched, so real API errors are never masked.
 */
const Module = require('module');

const RETRYABLE_CODES = new Set([
  'ECONNRESET',
  'ECONNABORTED',
  'EPIPE',
  'ENOTFOUND',
  'ETIMEDOUT',
  'EAI_AGAIN',
]);

function isRetryable(err) {
  if (!err) return false;
  if (RETRYABLE_CODES.has(err.code)) return true;
  const msg = String(err.message || '');
  return /socket hang up/i.test(msg) || /network request failed/i.test(msg);
}

function wrapFetch(fetchFn) {
  async function fetchWithRetry(url, init) {
    let lastErr;
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        return await fetchFn(url, init);
      } catch (err) {
        lastErr = err;
        if (!isRetryable(err) || attempt === 3) throw err;
        await new Promise((r) => setTimeout(r, 300 * (attempt + 1)));
      }
    }
    throw lastErr;
  }
  return fetchWithRetry;
}

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  const mod = origLoad.apply(this, arguments);
  if (
    (request === 'node-fetch' || /(^|\/)node-fetch$/.test(request)) &&
    mod &&
    typeof mod.default === 'function' &&
    !mod.default.__easRetryWrapped
  ) {
    const wrapped = wrapFetch(mod.default);
    wrapped.__easRetryWrapped = true;
    mod.default = wrapped;
    // node-fetch v2 also exports the function itself as module.exports.
    if (typeof mod === 'function' && mod !== wrapped) {
      // Leave the direct export alone: the CLI calls .default via its
      // esModule interop, which is what we patched above.
    }
  }
  return mod;
};
