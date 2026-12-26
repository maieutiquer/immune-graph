# Screen reader assessment

## December 2026 findings

[Guidepup](https://github.com/guidepup/guidepup) ran the installed screen readers on disposable macOS and Windows hosts. Playwright drove headed browsers against local production builds. We used reader navigation commands and captured spoken phrases alongside browser focus. The runs used reduced motion and a simulated signed-out response. No credentials were submitted.

| Reader and browser | Observations |
| --- | --- |
| NVDA 2026.3.2 and Chrome 159 on Windows Server 2025 | In the [original lesson](https://github.com/maieutiquer/immune-routes/actions/runs/51897602263), moving to the next heading inside Evidence found none. After a second submission, NVDA read the previous incorrect answer feedback before the correct explanation. The [retest](https://github.com/maieutiquer/immune-routes/actions/runs/51898113058) reached each claim by heading and read only the current answer's explanation. |
| VoiceOver and WebKit 27.2 on macOS 26 | The [retest](https://github.com/maieutiquer/immune-routes/actions/runs/51898113058) reached the lesson and claim headings. Two citations to the same textbook announced different sections. VoiceOver read the radio choices, feedback and selected lymph node marker. |

The [browser tests](../apps/web/tests/accessibility.spec.ts) guard the markup, focus and intermediate feedback changes. They cannot establish what a particular reader speaks. This sample leaves Safari, physical phones, live authentication and real-user comprehension to verify. It does not establish WCAG conformance.

## Repeat the assessment

Use a fresh guest session and a test account. Start with reduced motion, then repeat the illustration controls with motion enabled. Record the release, reader, browser, operating system and any unexpected speech or lost focus. Use the private operator log for anything involving accounts. Never record passwords, verification codes or personal details.

| Task | What to listen for |
| --- | --- |
| Open the atlas and use the first skip link | The current lesson heading receives focus. Move forward a step, then repeat with cast commentary off. The scientific explanation stays available in both cases. |
| Read **View evidence** | From the close button, move by heading. Identify a claim, its passage and the limit of the evidence. Distinguish two links to the same book in the links list. Escape returns to the opener. |
| Search and resume | Enter a nonexistent term and then “T-cell receptor”. Hear the empty state and the result count without leaving the field. Pick a result and resume the original step. |
| Explore without the drawing | Skip to the full network directory. Filter Topics for C3b, inspect a named relationship and return from its evidence. In Anatomy, select Lymph node and check the new marker. Step through a paused animation and explain what changed using its captions. |
| Complete a quiz | Choose an incorrect answer and then the correct one. Listen for the reason, retry after a network failure and restart the journey. Check that a late response leaves focus alone if you moved away. |
| Manage an account | Find sign-in, signup, password requirements and errors. Test reset and verification codes, password managers, passkeys, saving and resuming a lesson, and signing out. Confirm focus after each screen change. |
| Review privacy and billing | Find the privacy notice and sharing controls. When billing exists, follow the full purchase, correction, receipt and cancellation flows, including screens hosted by a provider. |

Use the [launch checklist](./launch.md) to track remaining work before and after the first paid release.
