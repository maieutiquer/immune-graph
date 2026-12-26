import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { get } from "node:http";

import { object, objects, text } from "./json.mjs";

// Exercise the complete listener, including middleware that unit tests of
// route handlers can't see. Send synthetic secrets only to the local image.
/**
 * @param {string} origin
 * @param {string} host
 * @param {string} name
 * @param {boolean} analytics
 */
export async function testResponses(origin, host, name, analytics) {
  const marker = randomUUID();
  /**
   * @param {string} path
   * @param {number} status
   * @param {Record<string, string>} [extraHeaders]
   * @param {string} [method]
   */
  const request = async (path, status, extraHeaders, method = "GET") => {
    const response = await fetch(origin + path, {
      method,
      // The next environment reuses the loopback port after stopping this
      // container. Never carry a pooled socket across that boundary.
      headers: { Connection: "close", ...extraHeaders },
      signal: AbortSignal.timeout(15000),
      redirect: "manual",
    });
    assert.equal(response.status, status, path);
    const { headers } = response;
    assert.equal(
      headers.get("strict-transport-security"),
      host ? "max-age=31536000" : null,
    );
    assert.equal(headers.get("x-content-type-options"), "nosniff");
    assert.equal(headers.get("x-frame-options"), "DENY");
    assert.equal(headers.get("cross-origin-opener-policy"), "same-origin");
    assert.equal(headers.get("cross-origin-resource-policy"), "same-origin");
    assert.equal(
      headers.get("permissions-policy"),
      "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
    );
    assert.equal(headers.get("x-robots-tag"), "noindex");
    assert.equal(headers.has("x-powered-by"), false);
    return response;
  };

  const operator = await (await request("/contact", 200)).text();
  if (host) {
    assert.match(operator, /Example Operator/);
    assert.match(operator, /href="mailto:support@example.org"/);
  } else {
    assert.match(operator, /Private email address pending/);
    assert.doesNotMatch(operator, /mailto:/);
  }
  const site = "https://www.immuneroutes.org";
  const robots = await request("/robots.txt", 200);
  assert.match(robots.headers.get("content-type") ?? "", /^text\/plain/);
  assert.ok(
    (await robots.text()).includes("Sitemap: " + site + "/sitemap.xml"),
  );
  const sitemap = await request("/sitemap.xml", 200);
  assert.match(sitemap.headers.get("content-type") ?? "", /^application\/xml/);
  const urls = Array.from(
    (await sitemap.text()).matchAll(/<loc>([^<]+)<\/loc>/g),
    (match) => match[1],
  );
  const guide = await (await request("/guide", 200)).text();
  const journeys = Array.from(
    guide.matchAll(/<a [^>]*href="(\/\?journey=[a-z0-9-]+)"/g),
    (match) => site + match[1],
  );
  assert.ok(journeys.includes(site + "/?journey=complement"));
  assert.deepEqual(urls, [
    site + "/",
    site + "/guide",
    site + "/engineering",
    site + "/releases",
    site + "/science",
    site + "/evidence",
    site + "/contact",
    site + "/privacy",
    site + "/terms",
    ...journeys,
  ]);
  const bundles = new Set();
  /** @param {string} source */
  function checkAttribution(source) {
    // Report only the failure, never dump a response or contact value.
    assert.ok(
      !/linkedin\.com|maieutiquer|daniel\s+rodriguez|About the creator|project-share\.jpg/i.test(
        source,
      ),
      "Personal attribution in public content",
    );
  }
  /** @param {string} html */
  function graph(html) {
    checkAttribution(html);
    for (const match of html.matchAll(/"(\/assets\/[\w.-]+\.js)"/g))
      bundles.add(text(match[1]));
    const scripts = Array.from(
      html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g),
    );
    assert.equal(scripts.length, 1);
    const data = object(JSON.parse(text(scripts[0]?.[1])));
    assert.equal(data["@context"], "https://schema.org");
    return objects(data["@graph"]);
  }
  const guideItems = objects(
    object(graph(guide)[0]?.mainEntity).itemListElement,
  );
  assert.deepEqual(
    guideItems.map((item) => item.url),
    [site + "/", ...journeys],
  );
  const resources = new Set();
  for (const path of [
    "/guide",
    "/engineering",
    "/releases",
    "/science",
    "/contact",
    "/evidence",
    "/privacy",
    "/terms",
  ]) {
    const document = await (await request(path, 200)).text();
    assert.equal(graph(document)[0]?.url, site + path);
    for (const match of document.matchAll(/href="(\/repository\/[^"]+)"/g))
      resources.add(text(match[1]));
    const head = document.split("</head>")[0] ?? "";
    assert.ok(head.includes(`<link rel="canonical" href="${site}${path}"`));
    assert.ok(
      head.includes(`property="og:image" content="${site}/atlas-share.jpg"`),
    );
    assert.ok(
      head.includes('name="twitter:card" content="summary_large_image"'),
    );
  }
  for (const path of ["/about", "/project-share.jpg", "/repository/unknown"]) {
    const missing = await request(path, 404);
    assert.equal(missing.headers.has("location"), false);
    await missing.body?.cancel();
  }
  const image = await request("/atlas-share.jpg", 200);
  assert.equal(image.headers.get("content-type"), "image/jpeg");
  await image.body?.cancel();
  const repo = "https://github.com/maieutiquer/immune-routes";
  assert.ok(resources.has("/repository/security"));
  for (const path of resources) {
    const response = await request(path + "?token=" + marker, 302);
    const target = text(response.headers.get("location"));
    assert.ok(target.startsWith(repo + "/") && !target.includes(marker));
    assert.equal(response.headers.get("referrer-policy"), "no-referrer");
    if (path === "/repository/security")
      assert.equal(target, repo + "/security/advisories/new");
    await response.body?.cancel();
  }
  const claim = graph(
    await (await request("/evidence?claim=C-003", 200)).text(),
  )[0];
  assert.deepEqual(
    objects(claim?.citation).map((c) => c.url),
    ["https://www.nature.com/articles/314537a0"],
  );
  const shared = await (
    await request("/?journey=complement&step=4&token=" + marker, 200)
  ).text();
  assert.ok(
    shared.includes(
      '<link rel="canonical" href="' + site + '/?journey=complement"',
    ),
  );
  const lesson = graph(shared)[0];
  assert.equal(lesson?.url, site + "/?journey=complement");
  assert.deepEqual(lesson?.["@type"], ["WebPage", "LearningResource"]);
  assert.ok(
    objects(lesson?.about).some(
      (term) =>
        term["@type"] === "DefinedTerm" && term["@id"] === site + "/#term-c3b",
    ),
  );
  assert.ok(shared.includes("<title>Complement · Immune Routes</title>"));
  assert.ok(!shared.split("</head>")[0]?.includes(marker));

  const policy = await request("/.well-known/security.txt", 200);
  assert.match(
    policy.headers.get("content-type") ?? "",
    /^text\/plain; charset=utf-8$/i,
  );
  const contact = await policy.text();
  checkAttribution(contact);
  const contactOrigin = host ? "https://" + host : site;
  assert.deepEqual(
    contact.split(/\r?\n/).filter((line) => /^(Contact|Policy):/.test(line)),
    [
      "Contact: " + contactOrigin + "/repository/security",
      "Policy: " + contactOrigin + "/repository/policy",
    ],
  );
  assert.match(contact, /^Expires: \d{4}-\d{2}-\d{2}T00:00:00Z$/m);

  const page = await request("/?view=anatomy&token=" + marker, 200);
  assert.ok(page.headers.has("content-encoding"));
  const csp = page.headers.get("content-security-policy") ?? "";
  assert.match(csp, /script-src 'self' 'nonce-[A-Za-z0-9+/]+'/);
  assert.match(csp, /style-src 'self';/);
  assert.doesNotMatch(csp, /unsafe-inline/);
  assert.deepEqual(
    csp.split("; ").filter((rule) => rule.startsWith("connect-src")),
    analytics ? ["connect-src 'self' https://us.i.posthog.com/i/v0/e/"] : [],
  );
  assert.equal(csp.includes("upgrade-insecure-requests"), Boolean(host));
  assert.equal(
    page.headers.get("referrer-policy"),
    "strict-origin-when-cross-origin",
  );
  assert.equal(page.headers.get("cache-control"), "no-store");
  const html = await page.text();
  assert.equal(graph(html)[0]?.["@type"], "WebSite");
  assert.equal(graph(html)[0]?.url, site + "/");
  assert.ok(html.includes('href="/guide"'));
  assert.ok(html.includes('<link rel="canonical" href="' + site + '/"'));
  assert.doesNotMatch(html, /<style\b|\sstyle=/);
  const asset = /"(\/assets\/[\w.-]+\.js)"/.exec(html)?.[1];
  assert.ok(asset);
  const bundle = await request(asset, 200);
  assert.match(
    bundle.headers.get("cache-control") ?? "",
    /max-age=31536000, immutable/,
  );
  checkAttribution(await bundle.text());
  bundles.delete(asset);
  if (!host && analytics) {
    for (const path of bundles)
      checkAttribution(await (await request(path, 200)).text());
  }
  for (const view of ["network", "mechanism"]) {
    const document = await request("/?view=" + view, 200);
    assert.doesNotMatch(await document.text(), /<style\b|\sstyle=/);
  }
  // Check what we distribute, including fonts loaded through CSS.
  // Copied component source has no package entry in Vite's inventory.
  assert.match(
    await (await request("/shadcn-license.txt", 200)).text(),
    /Copyright .* shadcn/,
  );
  const notices = objects(
    await (await request("/third-party-notices.json", 200)).json(),
  );
  for (const name of [
    "react",
    "react-router",
    "lucide-react",
    "clsx",
    "tailwind-merge",
    "@fontsource-variable/inter",
    "@fontsource-variable/manrope",
  ])
    assert.ok(
      notices.some((pkg) => pkg.name === name),
      "Missing notice for " + name,
    );
  for (const pkg of notices) {
    const id = text(pkg.identifier);
    assert.ok(
      ["MIT", "ISC", "OFL-1.1"].includes(id),
      "Review browser license for " +
        text(pkg.name) +
        "@" +
        text(pkg.version) +
        ": " +
        id,
    );
    assert.ok(text(pkg.text).trim(), "Missing license text");
  }
  const range = await request("/mark.svg", 416, { Range: "bytes=9999999-" });
  assert.match(range.headers.get("content-range") ?? "", /^bytes \*\/\d+$/);
  assert.equal(await range.text(), "");
  const condition = await request("/mark.svg", 412, {
    "If-Match": '"no-match"',
  });
  assert.equal(await condition.text(), "");
  const missingIds = [];
  for (const method of ["GET", "POST", "PUT", "PATCH", "DELETE"]) {
    const missing = await request("/missing", 404, undefined, method);
    missingIds.push(missing.headers.get("x-request-id"));
    await missing.body?.cancel();
  }
  for (const metadata of [
    { "Sec-Fetch-Site": "same-site" },
    { "Sec-Fetch-Site": "cross-site" },
  ]) {
    const account = await request("/api/account", 403, metadata);
    assert.equal(account.headers.has("content-encoding"), false);
    await account.body?.cancel();
  }
  // Node fetch synthesizes Sec-Fetch-Mode. Send the navigation value on
  // the wire without a cross-site hint so only the mode can reject it.
  const navigation = await new Promise((resolve, reject) => {
    get(
      origin + "/api/account",
      {
        agent: false,
        headers: {
          "Sec-Fetch-Site": "same-origin",
          "Sec-Fetch-Mode": "navigate",
        },
        signal: AbortSignal.timeout(15000),
      },
      resolve,
    ).on("error", reject);
  });
  navigation.resume();
  assert.equal(navigation.statusCode, 403);
  /** @type {Array<[string, number]>} */
  const cases = [
    ["/mark.svg", 200],
    ["/health", 200],
    ["/api/auth/unknown", 404],
  ];
  for (const [path, status] of cases) {
    const response = await request(path, status);
    assert.equal(
      response.headers.get("content-security-policy"),
      "default-src 'none'; frame-ancestors 'none'; sandbox",
    );
    await response.body?.cancel();
  }
  // Anonymous traffic cannot wake a hosted database.
  const ready = await request("/readyz", host ? 403 : 200);
  assert.equal(ready.headers.get("cache-control"), "private, no-store");
  assert.equal(ready.headers.get("referrer-policy"), "no-referrer");
  await ready.body?.cancel();
  let callbackId;
  const traceId = randomUUID().replaceAll("-", "");
  if (host) {
    const canonical = await new Promise((resolve, reject) => {
      get(
        origin + "/",
        {
          agent: false,
          headers: { Host: host },
          signal: AbortSignal.timeout(15000),
        },
        resolve,
      ).on("error", reject);
    });
    canonical.setEncoding("utf8");
    let document = "";
    for await (const chunk of canonical) document += chunk;
    assert.equal(
      document.split("</head>")[0]?.includes('name="msvalidate.01"'),
      host === "www.immuneroutes.org",
    );
    assert.equal(canonical.statusCode, 200);
    assert.equal(
      canonical.headers["x-robots-tag"],
      host.startsWith("www.") ? undefined : "noindex",
    );
    const callback = await request(
      "/api/auth/callback/google?code=" + marker,
      302,
      {
        traceparent: "00-" + traceId + "-0123456789abcdef-01",
        "X-Cloud-Trace-Context": "b".repeat(32) + "/42;o=1",
        "X-Request-ID": marker,
      },
    );
    callbackId = callback.headers.get("x-request-id");
    await callback.body?.cancel();
  }
  const logs = spawnSync("docker", ["logs", name], { encoding: "utf8" });
  assert.equal(logs.status, 0);
  for (const id of missingIds)
    assert.ok(id && !logs.stderr.includes(id), "404 triggered an incident");
  assert.ok(
    !logs.stdout.includes(marker) && !logs.stderr.includes(marker),
    "The application logged query parameters",
  );
  if (host) {
    const rejected = ready.headers.get("x-request-id");
    assert.ok(rejected && !logs.stderr.includes(rejected));
    assert.ok(callbackId && callbackId !== marker);
    const line = logs.stderr
      .split("\n")
      .find((line) => line.includes(callbackId));
    assert.ok(line, "Missing callback incident correlation");
    const incident = object(JSON.parse(line));
    assert.equal(incident.event, "auth_service_error");
    assert.equal(incident.requestId, callbackId);
    assert.equal(incident.traceId, traceId);
    assert.equal(
      incident["logging.googleapis.com/trace"],
      "projects/atlas-example/traces/" + traceId,
    );
    assert.equal(incident.release, "a".repeat(40));
  }
}
