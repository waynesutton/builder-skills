---
name: lapis-sec-check
description: "Reviews Lapis device apps for safe hardware access, focused controls, local web permissions, secret handling, offline recovery, and reversible installation. Complements sec-check with device-specific checks and a release decision backed by tests. Use when building or changing a Lapis app, adding a companion page or background service, verifying a fix, or preparing a release."
---

# Lapis app security check

A device app can change a network, capture a button, or keep running after its window closes. Review the effect on the device, not just the screen that asks for it. A passing simulation is not evidence that physical input works.

## Scope and authority

Use a quick review for a change and its immediate callers. Use a full review for a first install, a new privilege, a public release, or a change to consent, updates, or recovery. Review the approved app only. A request to review does not authorize deployment, a network switch, publication, or a change to device settings.

Use the applicable defensive checks from the companion sec-check skill if available. If it is missing, record the gap and continue. Do not require a web framework or cloud backend. Follow local access rules. Prefer source inspection, synthetic fixtures, and isolated tests. Do not run unreviewed scripts, collect real secrets, or exercise live sensitive actions as a test.

## Review in order

1. Agent: Read the app's security policy, install instructions, entry points, and service definitions. Identify what the user expects to happen, including when offline. Record the app version and which device or simulator is available. Do not copy personal device identifiers into the report.
2. Agent: Map each sensitive action from trigger to effect. Include physical input, web routes, timers, startup jobs, and saved settings. Record who may request it, where approval is checked, what persists, and how to cancel or recover. Inspect both the foreground app and any worker that performs the action.
3. Agent: Check the relevant boundaries below. Collect file and line references, not secret values. Distinguish observed behavior, code review, simulation, and assumptions.
4. Agent: Run safe regression tests for allowed, denied, interrupted, and repeated actions. Use fake devices and disposable data by default. For a physical check, use a clearly labeled practice mode whose action handler cannot perform the real operation. Leave active connections and saved settings intact.
5. Agent: Fix only within the approved scope. Rerun affected tests, check for unrelated changes, and report the release decision. Do not count an unrun check as passed.

## Boundaries to check

| Boundary | Evidence to look for |
| --- | --- |
| Hardware | On Lapis, read `lapis hw` first, then the relevant module guide. Use documented interfaces, query supported capabilities, and release sockets, claims, and windows on exit. No raw device access or unnecessary root privileges. |
| Input and consent | Accept input only for the focused window and current visibility grant. Show the selected action before accepting it. A swipe moves the highlight; it never approves. Require a fresh, matching press and release for sensitive actions. Cancel on Back, lost focus, canceled release, timeout, and stale events. Default to the non-destructive choice. |
| Background service | Inspect the service account, executable paths, environment, restart limits, and writable files. Avoid duplicate workers. Restart must not replay an old approval. Closing a window must not leave a pending action armed. |
| Companion page | Bind to loopback unless remote access is explicitly designed and authorized. Document port forwarding and who can reach it. Enforce authorization at the action handler, not through hidden controls. Check origin and request integrity, reject unexpected methods, and keep reads free of state changes. A token available to every client is not user authentication. |
| Data and commands | Validate action names, network identifiers, paths, and input lengths. Render device and network names as text. Use argument arrays, not shell interpolation. Keep secrets out of process arguments, URLs, browser storage, logs, screenshots, and test fixtures. Use the platform credential store. |
| Offline recovery | Bound retries, handle unavailable hardware and missing permissions, and show errors locally. Do not depend on the disconnected web page for recovery. If a change can cut off remote access, require a recovery plan before testing it. |
| Installation and updates | Review dependency sources, versions, licenses, and install hooks. Verify the runtime in a clean shell and service environment. Track app-owned files and settings. Reinstall must not duplicate services. Uninstall must preserve unrelated profiles, credentials, and user files. |
| Bundled agent skills | Treat every `SKILL.md`, `AGENTS.md`, and rules file shipped with the app as code. Look for downloads piped into a shell, scripts run on install, cookie or transcript access, hidden characters, and links that leave the app folder. Run the companion sec-check `skills.cjs` if available. A bundled skill must not get device access the app itself was not approved for. |
| Publication | Review the actual release contents, including examples, images, metadata, logs, generated files, and bundled dependencies. Replace personal names, SSIDs, UUIDs, tokens, and machine-specific paths with examples. Check history only when explicitly in scope. Never publish credentials as evidence. |

## Example: hotspot regression matrix

Apply only to an app with this behavior. Substitute equivalent actions for another device app. These tests are independent and can run in any order. Use a fake network adapter that records calls without changing the network.

| Scenario | Expected result |
| --- | --- |
| Start offline, then ignore the prompt | No metered connection. Timeout clears pending approval. |
| Swipe in each supported direction | Highlight changes visibly. No connection request. |
| Select Connect once using the pad or side Select | Each control works independently. Exactly one request for the displayed profile per approval. |
| Press Back, lose focus mid-press, or receive a canceled release | No request, including after the window returns. |
| Regular Wi-Fi returns before confirmation | Dismiss or invalidate the prompt. Recheck state before acting. |
| Two saved profiles point to the same hotspot | Detect any automatic connection that would bypass Always Ask. Report it; do not silently edit unrelated profiles. |
| Connection fails or the service restarts | Show the failure locally. A new attempt needs fresh consent. |
| Practice mode, repeated clicks, or simultaneous page and device requests | Practice produces zero real actions. Concurrent requests cannot trigger duplicate changes. |

## Release decision

Use **Hold** for a confirmed consent bypass, exposed credential, unauthorized device action, unsafe installation, or unverified critical recovery path. Use **Needs verification** when evidence is incomplete. Use **Ready for reviewed scope** only when required checks pass. Explain any excluded area. A review is not a certification.

Report the decision first, then the scope, evidence, unresolved items, and next action. For each issue include the expected behavior, observed behavior, impact, smallest safe fix, and regression test. Redact identifiers. Assign implementation and verification to the agent; reserve user actions for decisions, approval, sign-in, or physical confirmation that cannot be automated.
