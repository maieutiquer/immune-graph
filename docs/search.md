# Discovery and measurement

## Production baseline

On 26 December 2026 the public homepage served [2e76bbb](https://github.com/maieutiquer/immune-routes/commit/2e76bbb5e75412c3fdb83121272acca981e4ef3b). These are single Chrome DevTools lab traces before the discovery release. Each trace bypassed the HTTP cache, loaded the homepage as a guest and opened Search atlas once after hydration. The mobile trace emulates a touch viewport on the same computer. Neither run throttled the CPU or network.

| Viewport | Largest contentful paint | Interaction to next paint | Cumulative layout shift |
| --- | ---: | ---: | ---: |
| Desktop 1440 × 900 | 631 ms | 68 ms | 0.00 |
| Mobile 390 × 844, 2× | 711 ms | 182 ms | 0.00 |

These samples describe one machine and one interaction. They cannot establish the experience of typical visitors. For comparisons, repeat the same interaction on the same machine and record the serving revision, device settings and median of at least five runs. Track the 75th percentile from field reports separately when available.

## Release and monthly checks

1. After production promotion, check the serving revision at [health](https://www.immuneroutes.org/health), the sitemap line in [robots.txt](https://www.immuneroutes.org/robots.txt) and the response type of the [XML sitemap](https://www.immuneroutes.org/sitemap.xml). Submit that URL in the verified Google and Bing properties. Keep the public Bing ownership tag on the production homepage.
2. Inspect the homepage, study guide, one journey, evidence index and engineering case study in the webmaster reports. Compare the chosen canonical with the page head. Investigate blocked fetches or unexpectedly excluded pages before changing titles. Individual detours share the journey canonical by design.
3. Compare the last complete 28 days with the previous 28. Record indexed pages, search impressions, clicks and leading queries by landing page in the private operator log. Keep sparse data distinct from a measured zero. Compare branded and subject searches separately.
4. Check mobile and desktop Core Web Vitals and investigate regressions using the same trace steps. Keep webmaster exports and user queries out of Git. These checks require no new analytics on the site.

## Maintaining the public history

The [release timeline](../apps/web/app/routes/releases.tsx) lists selected deployments. Add entries only after the production browser check passes. Use its UTC completion time and the public workflow run. Link to the reader-visible change when possible. Social cards use the original B-cell and helper T-cell drawings and Manrope at 1200 × 630 pixels. When replacing one, check the image dimensions, alt text and Docker allowlist together.
