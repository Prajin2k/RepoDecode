const rawBase = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

export const API_BASE_URL = rawBase;

export const SERVER_STARTING_MESSAGE =
  'The server is starting up. This may take up to a minute. Please wait.';
export const SERVER_UNAVAILABLE_MESSAGE =
  'The server is temporarily unavailable. Please try again shortly.';

export class BackendUnavailableError extends Error {
  constructor(message = SERVER_UNAVAILABLE_MESSAGE) {
    super(message);
    this.name = 'BackendUnavailableError';
    this.isBackendUnavailable = true;
  }
}

export const apiUrl = (path) => {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return rawBase ? `${rawBase}${normalizedPath}` : normalizedPath;
};

const sleep = (ms, signal) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(resolve, ms);
    if (signal) {
      signal.addEventListener(
        'abort',
        () => {
          clearTimeout(timer);
          reject(new DOMException('Aborted', 'AbortError'));
        },
        { once: true }
      );
    }
  });

const isTransientStatus = (status) => status === 502 || status === 503 || status === 504;

let lastReadyAt = 0;
let inFlightReadiness = null;
const READINESS_CACHE_MS = 15_000;

export const resetReadinessCache = () => {
  lastReadyAt = 0;
  inFlightReadiness = null;
};

/**
 * Ensures the backend and MongoDB are ready using /health/ready with bounded exponential backoff.
 * Deduplicates concurrent readiness checks to prevent retry storms.
 */
export const ensureBackendReady = async ({
  onWarming,
  maxWaitMs = 75_000,
  perRequestTimeoutMs = 12_000,
  signal,
} = {}) => {
  if (Date.now() - lastReadyAt < READINESS_CACHE_MS) {
    return true;
  }

  if (inFlightReadiness) {
    return inFlightReadiness;
  }

  const runReadinessCheck = async () => {
    const deadline = Date.now() + maxWaitMs;
    const backoffSchedule = [1500, 3000, 5000, 8000, 10000];
    let attempt = 0;
    let notifiedWarming = false;

    const notifyWarming = () => {
      if (!notifiedWarming) {
        notifiedWarming = true;
        if (typeof onWarming === 'function') {
          onWarming(SERVER_STARTING_MESSAGE);
        }
      }
    };

    const warmingTimer = setTimeout(notifyWarming, 1800);

    try {
      while (Date.now() < deadline) {
        if (signal?.aborted) {
          throw new DOMException('Aborted', 'AbortError');
        }

        const remaining = deadline - Date.now();
        const reqTimeout = Math.min(perRequestTimeoutMs, Math.max(1000, remaining));
        const controller = new AbortController();
        const onAbort = () => controller.abort();
        if (signal) signal.addEventListener('abort', onAbort, { once: true });
        const timer = setTimeout(() => controller.abort(), reqTimeout);

        try {
          const res = await fetch(apiUrl('/health/ready'), {
            method: 'GET',
            signal: controller.signal,
          });
          if (res.ok) {
            lastReadyAt = Date.now();
            return true;
          }
          if (!isTransientStatus(res.status)) {
            throw new BackendUnavailableError(SERVER_UNAVAILABLE_MESSAGE);
          }
          notifyWarming();
        } catch (err) {
          if (signal?.aborted) {
            throw new DOMException('Aborted', 'AbortError');
          }
          if (err instanceof BackendUnavailableError) {
            throw err;
          }
          notifyWarming();
        } finally {
          clearTimeout(timer);
          if (signal) signal.removeEventListener('abort', onAbort);
        }

        const timeLeft = deadline - Date.now();
        if (timeLeft <= 0) break;

        const delayMs = Math.min(
          backoffSchedule[Math.min(attempt, backoffSchedule.length - 1)],
          timeLeft
        );
        attempt += 1;
        await sleep(delayMs, signal);
      }

      throw new BackendUnavailableError(SERVER_UNAVAILABLE_MESSAGE);
    } finally {
      clearTimeout(warmingTimer);
      inFlightReadiness = null;
    }
  };

  inFlightReadiness = runReadinessCheck();
  return inFlightReadiness;
};

/**
 * Fetch wrapper with configurable timeout for Render free-tier cold starts.
 * Automatically retries ONLY safe/idempotent GET/HEAD requests on transient 502/503/504 or network errors.
 */
export const apiFetch = async (path, options = {}, { timeoutMs = 45000, retryOnTransient } = {}) => {
  const method = (options.method || 'GET').toUpperCase();
  const isIdempotent = method === 'GET' || method === 'HEAD';
  const shouldRetry = retryOnTransient !== undefined ? retryOnTransient : isIdempotent;
  const maxAttempts = shouldRetry ? 3 : 1;
  const retryDelays = [1500, 3000];

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const externalSignal = options.signal;

    const onExternalAbort = () => controller.abort();
    if (externalSignal) {
      if (externalSignal.aborted) {
        throw new DOMException('Aborted', 'AbortError');
      }
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }

    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(apiUrl(path), {
        ...options,
        signal: controller.signal,
      });

      if (shouldRetry && isTransientStatus(response.status) && attempt < maxAttempts) {
        await sleep(retryDelays[attempt - 1], externalSignal);
        continue;
      }

      return response;
    } catch (err) {
      if (externalSignal?.aborted) {
        throw err;
      }

      if (shouldRetry && attempt < maxAttempts) {
        await sleep(retryDelays[attempt - 1], externalSignal);
        continue;
      }

      if (err.name === 'AbortError') {
        throw new BackendUnavailableError(
          'Request timed out. The server may still be starting up—please try again shortly.'
        );
      }

      throw new BackendUnavailableError(SERVER_UNAVAILABLE_MESSAGE);
    } finally {
      clearTimeout(timer);
      if (externalSignal) {
        externalSignal.removeEventListener('abort', onExternalAbort);
      }
    }
  }

  throw new BackendUnavailableError(SERVER_UNAVAILABLE_MESSAGE);
};
