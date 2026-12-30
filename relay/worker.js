/**
 * A relay for Cloudflare Workers: it fetches a list or paper of the library with the cookie
 * the page sends, as a browser does not let a page do that itself. It keeps and logs
 * nothing, and answers only who knows the password in the secret RELAY_PASSWORD.
 */

// The library through EZproxy, which redirects to its sign-in without a good cookie.
const LIBRARY = "http://lbdata.cityu.edu.hk.ezproxy.cityu.edu.hk";
// The only addresses fetched: lists and papers, e.g. /exam_paper/2024-2025/MA/index.html.
const PATH_PATTERN = /^\/exam_paper\/\d{4}-\d{4}\/\w+\/[^/]+\.(?:html|pdf)$/i;
// One cookie value, so nothing else can be put in the header.
const COOKIE_PATTERN = /^[^\s;,"]+$/;
// A site can tell everyone where a shared relay is, so a password must be hard to guess.
const SHORTEST_PASSWORD = 12;
// A scanned paper can be several MB.
const TIMEOUT_MS = 60_000;
// Any page may ask, as only the password lets it in, and browsers never add that by
// themselves.
const HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Authorization, X-Library-Cookie",
  "Access-Control-Max-Age": "86400",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

/**
 * Answer with a message for the user.
 *
 * Parameters:
 *     Mandatory:
 *         - status (number): e.g. 401.
 *         - message (string): What went wrong.
 * Returns:
 *     Response: The message as text.
 */
function refuse(status, message) {
  return new Response(message, { status, headers: HEADERS });
}

/**
 * Answer one request from the page.
 *
 * Parameters:
 *     Mandatory:
 *         - request (Request): GET with the library's path, the password as a Bearer token
 *           and the ezproxy cookie's value in X-Library-Cookie.
 *         - env (object): Has the secret RELAY_PASSWORD.
 * Returns:
 *     Promise<Response>: The list or paper; else 400 a bad request, 401 the library wants a
 *     new sign-in, 403 a wrong password, 502 the library failed.
 */
async function answer(request, env) {
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: HEADERS });
  }
  if ((env.RELAY_PASSWORD ?? "").length < SHORTEST_PASSWORD) {
    return refuse(
      500,
      `The relay needs a RELAY_PASSWORD of at least ${SHORTEST_PASSWORD} characters.`,
    );
  }
  if (request.headers.get("Authorization") !== `Bearer ${env.RELAY_PASSWORD}`) {
    return refuse(403, "Wrong password.");
  }
  const { pathname } = new URL(request.url);
  const cookie = request.headers.get("X-Library-Cookie") ?? "";
  if (request.method !== "GET" || !PATH_PATTERN.test(pathname)) {
    return refuse(400, "Not a list or paper of the library.");
  }
  if (!COOKIE_PATTERN.test(cookie)) {
    return refuse(400, "Not a library cookie.");
  }

  let response;
  try {
    response = await fetch(LIBRARY + pathname, {
      headers: { Cookie: `ezproxy=${cookie}` },
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    return refuse(502, `The library could not be reached: ${error.message}`);
  }
  if (response.status >= 300 && response.status < 400) {
    return refuse(401, "The library wants a new sign-in.");
  }
  if (!response.ok) {
    return refuse(502, `The library answered HTTP ${response.status}.`);
  }

  const type = response.headers.get("Content-Type") ?? "application/octet-stream";
  return new Response(response.body, { headers: { ...HEADERS, "Content-Type": type } });
}

export default { fetch: answer };
