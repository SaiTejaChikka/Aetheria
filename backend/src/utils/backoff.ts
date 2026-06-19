/**
 * Delays execution for the specified milliseconds.
 */
export const sleep = (ms: number): Promise<void> => {
  return new Promise((resolve) => setTimeout(resolve, ms));
};

/**
 * Executes an asynchronous task, retrying with exponential backoff on HTTP 429 rate limits
 * or Google API rate limit exceptions.
 * Default delays: 1s, 2s, 4s, 8s
 */
export async function executeWithBackoff<T>(
  fn: () => Promise<T>,
  retries: number = 4,
  delayMs: number = 1000
): Promise<T> {
  try {
    return await fn();
  } catch (error: any) {
    const isRateLimit = 
      error.status === 429 || 
      error.code === 429 ||
      (error.errors && error.errors.some((e: any) => e.reason === 'rateLimitExceeded' || e.reason === 'userRateLimitExceeded')) ||
      error.message?.includes('429') ||
      error.message?.includes('rateLimitExceeded');

    if (isRateLimit && retries > 0) {
      console.warn(`Rate limit hit. Retrying in ${delayMs / 1000}s. Retries remaining: ${retries}`);
      await sleep(delayMs);
      return executeWithBackoff(fn, retries - 1, delayMs * 2);
    }
    throw error;
  }
}
