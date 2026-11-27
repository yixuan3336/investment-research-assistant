export async function allowRequest(env, key) {
  if (!env.ANALYSIS_RATE_LIMITER || typeof env.ANALYSIS_RATE_LIMITER.limit !== "function") {
    throw new Error("Rate limit binding is not configured");
  }
  const result = await env.ANALYSIS_RATE_LIMITER.limit({ key, delta: 1 });
  return result.success === true;
}
