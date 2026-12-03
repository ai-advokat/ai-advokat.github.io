// Separate staging entry point. Never import into the production Worker.
import core from '../src/index.js';

export const UAT_HOST = 'ai-advokat-staging.aiadvokat16.workers.dev';
const PASSWORD = /^[A-Za-z0-9_-]{43}$/;
const SAFE_API = new Set(['/api/health', '/api/db-status', '/api/capabilities']);
const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; media-src 'self' blob:; object-src 'none'; frame-src 'none'; frame-ancestors 'none'; worker-src 'none'; base-uri 'none'; form-action 'self'";
const deny = (status, code, extra = {}) => new Response(JSON.stringify({ok:false,error:code,mode:'private_browser_review'}), {
  status, headers:{'Content-Type':'application/json; charset=utf-8', ...extra}
});

function protectedResponse(response, url) {
  const headers = new Headers(response.headers);
  // Never send the browser to a production Worker through a redirect.
  const location = headers.get('Location');
  if (location) {
    try { if (new URL(location,url).origin !== url.origin) return protectedResponse(deny(403,'uat_external_redirect_denied'),url); }
    catch { return protectedResponse(deny(403,'uat_invalid_redirect'),url); }
  }
  for (const key of [...headers.keys()]) {
    if (key.startsWith('access-control-') || ['set-cookie','etag','last-modified','link','refresh','report-to','reporting-endpoints','nel','content-security-policy-report-only'].includes(key)) headers.delete(key);
  }
  headers.set('Cache-Control','private, no-store, max-age=0');
  headers.set('Vary','Authorization');
  headers.set('Content-Security-Policy',CSP);
  headers.set('Referrer-Policy','no-referrer');
  headers.set('X-Frame-Options','DENY');
  headers.set('X-Content-Type-Options','nosniff');
  headers.set('Cross-Origin-Resource-Policy','same-origin');
  headers.set('Strict-Transport-Security','max-age=31536000');
  headers.set('Permissions-Policy','camera=(), microphone=(self), geolocation=(), payment=(), usb=()');
  headers.set('X-Robots-Tag','noindex, nofollow, noarchive');
  headers.set('X-AI-Advokat-UAT-Mode','browser-review-no-provider');
  return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}

function configured(env) {
  return env?.UAT_BROWSER_MODE === 'REVIEW' &&
    typeof env.UAT_OPERATOR_PASSWORD === 'string' && PASSWORD.test(env.UAT_OPERATOR_PASSWORD) &&
    typeof env.UAT_LAWYER_PASSWORD === 'string' && PASSWORD.test(env.UAT_LAWYER_PASSWORD) &&
    env.UAT_OPERATOR_PASSWORD !== env.UAT_LAWYER_PASSWORD &&
    typeof env.ASSETS?.fetch === 'function';
}

async function authorized(request,env) {
  const header = request.headers.get('Authorization') || '';
  const match = /^Basic ([A-Za-z0-9+/]{4,100}={0,2})$/i.exec(header);
  if (!match) return false;
  let decoded;
  try { decoded = atob(match[1]); } catch { return false; }
  const credentials = /^(operator|lawyer):([A-Za-z0-9_-]{43})$/.exec(decoded);
  if (!credentials) return false;
  const expected = credentials[1] === 'operator' ? env.UAT_OPERATOR_PASSWORD : env.UAT_LAWYER_PASSWORD;
  const encoder = new TextEncoder();
  const [a,b] = await Promise.all([credentials[2],expected].map(async value => new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(value)))));
  let mismatch=0;
  for(let i=0;i<a.length;i++) mismatch |= a[i]^b[i];
  return mismatch === 0;
}

export default {
  async fetch(request,env) {
    const url = new URL(request.url);
    const finish = response => protectedResponse(response,url);
    if(url.protocol !== 'https:' || url.host !== UAT_HOST || !configured(env)) return finish(deny(503,'uat_browser_review_closed'));
    if(!(await authorized(request,env))) return finish(deny(401,'uat_authentication_required',{'WWW-Authenticate':'Basic realm="AI Advokat private review", charset="UTF-8"'}));
    // A navigation link from elsewhere is allowed; cross-site subresources and
    // cross-origin fetches are not. This first review profile permits no writes.
    const origin = request.headers.get('Origin');
    const site = request.headers.get('Sec-Fetch-Site');
    const navigation = request.method === 'GET' && request.headers.get('Sec-Fetch-Mode') === 'navigate' && request.headers.get('Sec-Fetch-Dest') === 'document';
    if((origin && origin !== url.origin) || (['cross-site','same-site'].includes(site) && !navigation)) return finish(deny(403,'uat_cross_origin_denied'));
    if(!['GET','HEAD'].includes(request.method)) return finish(deny(503,'uat_review_write_or_provider_disabled'));
    // Keep cached versions/service workers and private files out of the pilot.
    if(request.headers.has('Service-Worker') || url.pathname === '/service-worker.js' || /%|\\|\/\./.test(url.pathname)) return finish(deny(403,'uat_review_path_denied'));
    const isApi = url.pathname === '/api' || url.pathname.startsWith('/api/');
    if(isApi && !SAFE_API.has(url.pathname)) return finish(deny(503,'uat_review_api_disabled'));
    if(!isApi && /^(?:\/src\/|\/scripts\/|\/test\/|\/docs\/|\/evidence\/|\/migrations\/|\/architecture\/|\/benchmark\/|\/corpus\/|\/ingest\/|\/migration\/|\/mobile\/)|(?:\.sql|\.zip|\.log|\.jsonc)$/i.test(url.pathname)) {
      // Keep explicitly public client-side src modules listed in .assetsignore;
      // the asset binding itself enforces that allowlist.
      const publicSrc = /^\/src\/(?:chat-privacy|case-export|case-draft-act|case-response-evidence|legal-analyzer|case-law-metadata-processor|echr-findings|document-ingest-router|international-legal-classifier|official-source-binder|proactive-legal-agents|matter-memory|matter-agent-runtime|operating-desk-router)\.js$/.test(url.pathname);
      if(!publicSrc) return finish(deny(403,'uat_review_internal_path_denied'));
    }
    const headers = new Headers(request.headers);
    for (const key of ['Authorization','Cookie','X-AI-Advokat-UAT-Token','If-None-Match','If-Modified-Since','CF-Access-Jwt-Assertion']) headers.delete(key);
    // Explicitly do not pass DB, R2, provider keys, AI, or scheduled callbacks.
    try {
      return finish(await core.fetch(new Request(url,{method:request.method,headers}),{ASSETS:env.ASSETS,ALARM_ENABLED:'false'}));
    } catch { return finish(deny(503,'uat_review_runtime_unavailable')); }
  }
};
