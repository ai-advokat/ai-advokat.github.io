// R3 diagnostic artifact only: capture bounded provider evidence, never raw bodies,
// prompts, documents, case facts, unrestricted error messages or credentials.
// Missing fields remain null. This function does not score or release answers.
const token=(value,max=160)=>typeof value==="string"&&value.length>0&&value.length<=max&&/^[A-Za-z0-9_@./:-]+$/.test(value)?value:null;
const count=value=>Number.isSafeInteger(value)&&value>=0?value:null;
const status=value=>Number.isInteger(value)&&value>=100&&value<=599?value:null;
const bool=value=>typeof value==="boolean"?value:null;
const knownReason=value=>["max_output_tokens","content_filter","max_messages","max_tokens","timeout","rate_limit","insufficient_quota","unknown"].includes(value)?value:null;
const attempt=row=>({
  attempt:count(row?.attempt),
  error:token(row?.error,80),
  http_status:status(row?.httpStatus),
  response_status:token(row?.responseStatus,80),
  incomplete_reason:knownReason(row?.incompleteReason),
  timeout_ms:count(row?.timeoutMs),
  provider_calls:count(row?.providerCalls),
  provider_request_id:token(row?.requestId,180),
  provider_response_id:token(row?.responseId,180)
});
export function extractR3FailureEvidence(response,data,traceValid=false){
  const trace=data?.failureTrace;
  const hasTrace=Boolean(trace&&typeof trace==="object"&&!Array.isArray(trace));
  const capacity=data?.providerCapacity;
  const fallback=data?.fallbackProviderFailure;
  return {
    trace_present:hasTrace,
    trace_valid:traceValid===true,
    http_status:status(response?.status),
    content_type:token(response?.headers?.get("content-type")?.split(";")[0]?.trim(),80),
    cf_ray:token(response?.headers?.get("cf-ray"),120),
    error:token(data?.error,80),
    trace:hasTrace?{
      request_id:token(trace.requestId,180),
      route:token(trace.route,80),
      stage:token(trace.stage,80),
      provider:token(trace.provider,80),
      model:token(trace.model,160),
      error_type:token(trace.errorType,80),
      retryable:bool(trace.retryable),
      provider_calls:count(trace.providerCalls),
      retry_count:count(trace.retryCount),
      mission_profile:token(trace.missionProfile,80),
      http_status:status(trace.httpStatus),
      response_status:token(trace.responseStatus,80),
      attempts:Array.isArray(trace.attempts)?trace.attempts.slice(0,4).map(attempt):[],
      language_gate:trace.languageGate?{
        verdict:token(trace.languageGate.verdict,40),
        version:token(trace.languageGate.version,120)
      }:null
    }:null,
    capacity:capacity?{
      state:token(capacity.state,80),
      provider:token(capacity.provider,80),
      capacity:token(capacity.capacity,80),
      handoff_attempted:bool(capacity.handoffAttempted),
      handoff_recovered:bool(capacity.handoffRecovered),
      retryable:bool(capacity.retryable)
    }:null,
    fallback: fallback?{
      provider:token(fallback.provider,80),
      error:token(fallback.error,80),
      http_status:status(fallback.httpStatus),
      response_status:token(fallback.responseStatus,80),
      provider_stage:token(fallback.providerStage,80),
      provider_calls:count(fallback.providerCalls),
      retry_after_seconds:count(fallback.retryAfterSeconds)
    }:null
  };
}
