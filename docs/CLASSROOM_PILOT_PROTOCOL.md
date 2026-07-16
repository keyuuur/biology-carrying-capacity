# Habitat Balance Lab Classroom Pilot Protocol

Use this protocol for the remaining checks that desktop emulation cannot prove.
It is designed for one teacher-observed run on the oldest school iPad that the
class is expected to use. Do not record student names, emails, class periods, or
other identifying information.

## What this pilot can verify

- Real Mobile Safari behavior on the target school iPad
- Touch keyboard, rotation, background/resume, and refresh recovery
- Student pacing through the eight-round mission and mini-CER
- Load time, habitat readiness, thermal stability, and obvious performance loss
- Whether an already-loaded mission continues without a network connection
- Whether the real delivery method can reload after the network is removed

Desktop browser evidence already covers the three golden missions, deterministic
event order, browser fallback, accessibility basics, report copying, and replay.
Do not repeat those checks unless the physical device behaves differently.

## Before students arrive

Record the setup in `PILOT_RESULTS_TEMPLATE.md`.

1. Confirm the tested branch and commit with `git status --short --branch` and
   `git rev-parse --short HEAD`.
2. Run `npm run test`, `npm run lint`, and `npm run build` on the teacher
   computer. Stop if any check fails.
3. Start the local site with `npm run dev -- --host 0.0.0.0`.
4. Put the teacher computer and iPad on the same trusted network, then open the
   Network URL shown by Vite in Mobile Safari. Do not change firewall or school
   network settings merely to make this work.
5. If the school iPad cannot reach the local URL, record the access blocker and
   stop. A hosted preview or deployment requires Keyur's separate approval.
6. Record the iPad model, iPadOS version, Safari version if available, battery
   level, Low Power Mode state, orientation, and network condition. Do not record
   the device name, serial number, asset tag, or student identity.
7. Set Auto-Lock beyond 20 minutes for the device stress pass, close other
   demanding apps, and begin with a new Safari tab. If **Continue mission**
   appears before the pilot, choose **Start over**.
8. For the teacher/device stress pass, append `?qa=habitat` to the app URL.
   This reveals a local diagnostics panel for FPS, quality mode, and deliberate
   fallback tests. Remove the query before a student pacing run.
9. Use class code
   `K9LAB` for the recovery run so it can be compared with the saved desktop
   evidence.

## Pass 1: device flow and recovery

Use a stopwatch and take screenshots only at the named evidence points.

| Step | Action | Pass condition | Evidence |
|---|---|---|---|
| 1 | Open the URL in portrait. Tap the class-code field and enter `K9LAB`. | The briefing is usable within 1.5 seconds on the agreed 10 Mbps profile; the keyboard does not hide the field or start control. | Briefing screenshot and measured seconds |
| 2 | Enter the mission and complete both baseline rounds. | Text is readable without zoom; all controls respond to touch; no horizontal scrolling is needed. | Notes only unless there is a defect |
| 3 | In round 3, select one action and one prediction, then commit without revealing the event. | The committed choices remain visible and the event is still hidden. | Pre-reveal screenshot |
| 4 | Send Safari to the background for two minutes, return, and rotate to landscape. | The same committed choices remain; the event is still hidden; the layout reflows without overlap or lost controls. | Landscape screenshot |
| 5 | Refresh Safari before revealing the event. Choose **Continue mission**. | The mission returns to the same round and committed state without rerolling or resolving twice. | Resume screenshot and the event shown after reveal |
| 6 | Reveal and resolve the event, then continue through round 8. Rotate once more during the run. | Every round remains operable by touch; the N/K graph and exact values remain available; rotation does not duplicate or lose progress. | One outcome screenshot with graph |
| 7 | Complete the guided mini-CER. | The software keyboard does not cover the active field or continue control; validation explains any missing item; prose is not described as automatically graded. | Mini-CER screenshot and completion time |
| 8 | Review results and copy the anonymous report. Tap **Replay this class season** and confirm the same-code briefing. Refresh, then choose **Start over** on the resume screen. Refresh once more. | Results contain no student identity; copy succeeds; replay preserves the season; the final refresh does not offer **Continue mission**. | Results/replay screenshot and privacy check |

If Safari reloads to the beginning, the event changes, or a resolved round runs
again, stop the pilot and preserve the exact screen and step. Those are release
blocking failures.

## Pass 2: network and offline behavior

Run these as two separate checks. They prove different things.

1. **Already-loaded mission:** Start online, enter a mission, then disable Wi-Fi
   without reloading the tab. Complete at least one round. Pass if the loaded
   mission remains fully usable and progress persists.
2. **Offline reload:** While still offline, refresh the tab or close and reopen
   it. Pass only if the complete shell and saved mission reopen without a network
   request. If Safari shows a network error, record this as an unsupported
   delivery-cache behavior—not as data loss.

The current project does not install a service worker, so an offline reload is
not guaranteed by the application. Its result depends on the final delivery
environment and Safari cache. Do not change hosting or add offline caching
without a separately reviewed implementation decision.

## Pass 3: performance and 20-minute stability

1. Apply the agreed 10 Mbps network condition at the network/router or browser
   inspection layer. Do not estimate this from the Wi-Fi icon.
2. Measure from navigation until the non-3D briefing is usable. Target: no more
   than 1.5 seconds.
3. Measure from navigation until the habitat reports **3D habitat** or the
   supported **Simple habitat** fallback. Target: no more than 4 seconds.
4. Keep the mission active for 20 minutes while completing a natural run. Note
   the start/end battery percentage, any temperature warning, visible stutter,
   Safari reload, blank canvas, or switch to the simple habitat.
5. The target median habitat rate is at least 45 FPS. With `?qa=habitat`, record
   at least ten displayed FPS samples across the run and calculate the median.
   A Safari performance trace is still stronger evidence when available.
6. The renderer is expected to reduce quality after about four accumulated
   seconds below 30 FPS. The QA panel changes from **Quality: standard** to
   **Quality: low** when this happens. If the device never sustains that load,
   mark automatic activation **Not triggered**, then use **Test low quality** to
   verify that the lower-quality habitat remains usable. A forced state does not
   prove the automatic threshold.

### WebGL-loss check

Open the app with `?qa=habitat`, record N, K, the three resource levels, and the
round, then tap **Test WebGL fallback**. Pass when the canvas is replaced by
**Simple habitat** and all recorded numerical/mission state remains unchanged.
If Safari does not expose its context-loss test extension, record the panel's
message and mark the check **Blocked** rather than passing it from desktop
evidence.

## Classroom pacing observation

Use one student or student pair who has not rehearsed the mission. Give only the
normal teacher introduction, then record elapsed time at:

- briefing start
- end of baseline round 2
- end of stewardship round 5
- end of stewardship round 8
- mini-CER start and completion
- results reached

Use this pacing guide as a target, not as extra student directions:

| Phase | Target elapsed time | Teacher move |
|---|---:|---|
| Briefing | 0:00–2:00 | “Strengthen one resource, predict before the event, then use N and K as evidence.” |
| Baseline rounds 1–2 | 2:00–4:00 | Reinforce once that stability means births and deaths balance. |
| Stewardship rounds 3–8 | 4:00–12:00 | Allow about 70–80 seconds per round; at midpoint ask what changed K and what changed N. |
| Mini-CER | 12:00–17:00 | Structured selections first, then the short explanation. |
| Results and cleanup | 17:00–20:00 | Inspect one N/K turning point and one resilience dimension, then clear the device. |

The classroom pacing gate passes when the student reaches results in 15–20
minutes without the teacher repeatedly explaining controls. Also record:

- the first instruction or term that caused hesitation
- whether the student predicted before trying to reveal the event
- whether the student used both N and K evidence
- whether the student could explain why stability still includes births/deaths
- whether the mini-CER fit the remaining class time
- whether the portrait mini-CER became difficult to scroll or use with the
  software keyboard
- whether the student paused after choices were locked or after the event was
  revealed because the next action was unclear

## Stop conditions

Stop and preserve evidence if any of these occur:

- progress or committed choices are lost after backgrounding or refresh
- the event order changes after refresh
- a round resolves twice
- the graph, table, and outcome disagree
- a touch target is unreachable in portrait or landscape
- the app requests or exposes student identity
- Safari repeatedly reloads, crashes, or loses the complete mission

## Closeout

1. Complete `PILOT_RESULTS_TEMPLATE.md` with Pass, Fail, Not run, or Not measured
   for every check. Never convert an unmeasured item into a pass.
2. Save screenshots in a local ignored artifact folder; do not add student
   faces, names, notifications, or device identifiers.
3. Clear shared-iPad state using the route that matches the test:
   - If replay was not tested, use **Clear saved result** → **Confirm clear** on
     the results screen, then refresh.
   - If replay was tested, confirm the replay briefing, refresh, choose
     **Start over**, then refresh again.
   In either route, verify that **Continue mission** does not appear.
4. Copying the anonymous report places it on the iPad's system clipboard, and
   clearing the game cannot clear that clipboard. On a shared device, avoid
   copying unless the test requires it; afterward, copy harmless text over it.
5. Update `docs/handoffs/CURRENT_STATUS.md` only with directly observed facts.
6. Do not push, deploy, or publish as part of this protocol.
