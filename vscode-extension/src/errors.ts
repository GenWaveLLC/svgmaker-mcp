/** What to tell the user when a call fails, and which button to offer. */
export interface Failure {
  message: string;
  action?: 'signIn' | 'getCredits';
}

const OUT_OF_CREDITS: Failure = {
  message: "Your SVGMaker account doesn't have enough credits.",
  action: 'getCredits',
};
const KEY_REFUSED: Failure = {
  message: 'SVGMaker refused your API key. Sign in again with a valid key.',
  action: 'signIn',
};
const NO_ANSWER: Failure = {
  message:
    'SVGMaker did not answer in time. It may still have finished and charged. Check your SVGMaker history before trying again.',
};

/**
 * Turns an SDK error into a message for the user. The SDK's retry wrapper rethrows most API
 * errors as AbortError with only the message, so the message is matched too.
 */
export function describeError(err: unknown): Failure {
  const e = err as { name?: string; message?: string; statusCode?: number; retryAfter?: number };
  const name = e?.name;
  const text = e?.message ?? '';

  if (name === 'InsufficientCreditsError' || e?.statusCode === 402) return OUT_OF_CREDITS;
  if (/insufficient credits/i.test(text)) return OUT_OF_CREDITS;
  if (name === 'AuthError' || e?.statusCode === 401) return KEY_REFUSED;
  if (/invalid or (expired|missing)|api key|credentials/i.test(text)) return KEY_REFUSED;
  if (name === 'TimeoutError' || name === 'NetworkError' || /timed out/i.test(text)) {
    return NO_ANSWER;
  }
  if (name === 'RateLimitError' || /rate limit|too many requests/i.test(text)) {
    return {
      message: e.retryAfter
        ? `Too many requests. Try again in ${e.retryAfter} seconds.`
        : 'Too many requests. Try again in a minute.',
    };
  }
  if (name === 'ContentSafetyError' || /content policy/i.test(text)) {
    return { message: 'SVGMaker could not make this image because of its content.' };
  }
  return { message: text ? `SVGMaker: ${text}` : 'Something went wrong with SVGMaker.' };
}
