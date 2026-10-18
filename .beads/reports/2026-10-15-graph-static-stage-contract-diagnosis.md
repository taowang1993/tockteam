# Graph Static Stage Contract Diagnosis

## Scope and State

Source-only diagnosis authorized by origin sequence 28, message `3cf67c67-d5c4-4913-9e02-cf763f6ad439`. No frozen candidate/source/report was edited. No model, SDK/runtime construction, native trial, status call, session/log/capability-body read or late execution-artifact probe was performed. Only the static initial task, effective definition, reviewed invocation contract, named source generators and normal supervisor API implementation were inspected. This is not a reproduced root-cause diagnosis or actual Graph acceptance.

Run `931b8340-d7f1-4150-8db8-1d15abc3487a`, owner `68781`, actual session `01a13ede-dc07-7700-abad-b7a86de4d212`, `J4VkWr`, `knrFAd`, `ozkejz`, original clocks and consumed LIVE approval remain frozen. Historical consumed-owner ledger is now **48389, 8712, 16495, 22680, 26398, 40771, 68781**. This ledger entry does not edit the frozen six-owner manifests or grant another attempt. Graph remains INCOMPLETE; Launcher remains HELD.

## Static Contract Facts

1. The initial assignment opens **“Execute ONLY Stage 0”**. Its final numbered step requests blocking `contact_supervisor`, a Stage-0 completion/failure report and HOLD before any job. It does not explicitly assign the entire phase or direct continued execution after a valid separately gated reply. The exception “pending separate exact Parent release” prevents an absolute reading that later stages are always forbidden, but does not itself say when the overall assignment is finished.

   Exact task:

   ```text
   /private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-bounded-source.noindex-J4VkWr/stage-0-task.txt
   ```

   Lines 1 and 7–8; known frozen SHA `1a6ecd9b34a2a9f0bc40572f333bd2a3ddd4a6c799aad22d835aa987bf79f7c1`.

2. The effective system definition **does anticipate** later stages. It says to execute the exact Parent-admitted task and separately released stages, requires a separate exact Stage 1 release, and describes the next blocking hold before RUN. Thus it is inaccurate to say later-stage permission was wholly absent. What is missing is an explicit persistent full-phase assignment/continuation rule distinct from the initial Stage-0-only execution authority.

   Actual source definition:

   ```text
   /private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-bounded-source.noindex-J4VkWr/.pi/agents/delegate.md
   ```

   Complete visible GET metadata copy (not a captured native event):

   ```text
   /private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-bounded-source.noindex-J4VkWr/effective-definition-original.txt
   ```

3. The reviewed invocation embeds exactly that task and labels its own scope **“Future Stage0 ONLY”**. That label is source data, not evidence it was delivered as a separate instruction to the child. It nevertheless shows the review validated Stage-0 dispatch boundaries, not an explicit complete lifecycle assignment.

   ```text
   /private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-bounded-source.noindex-J4VkWr/preclock-exact-execution-contract.json
   ```

   Lines 66 and 108; known frozen SHA `6deaf1a48c556b9f543a0f8a7a58f4b096b44972532250e3a6e7a579ba3c5d20`.

4. The normal API is a blocking **message** exchange, not an automatic phase dispatcher. `sendSupervisorRequest` waits for the correlated reply and returns `**Reply from supervisor:**\n...` as tool-result text (lines 108–163). Parent `reply` writes the correlated reply, journals it, removes the pending request and returns an acknowledgement (lines 467–478 and 555–562). That branch does not replace the child's initial task, invoke `guarded_job.prepare`, guarantee the next model action or keep an otherwise completed assignment alive. This describes static API semantics, not proof of what this child received or how it interpreted it.

   ```text
   /Users/taowang/.pi/agent/npm/node_modules/pi-subagents/src/intercom/native-supervisor-channel.js
   ```

   Static source SHA `c7f187d9569eb2267496ae26af7d88911cf75780d8340183071e95370c327215` matched its already-pinned admission SHA during this source-only read. No module was imported or executed.

5. The actual Parent-authored Stage 1 reply in the already-visible conversation was explicit: **“Stage1 ONLY released”**, then the fixed Stage 2 template to read before preparation, **“Now ONE exact guarded_job call”** with the sealed four-field input, then **“Immediately return blocking contact_supervisor ... HOLD before RUN.”** It retained the original native deadline and reserves. This is evidence of an explicit Parent release contract, not evidence the child consumed or executed it. The prose was hand-authored in the normal Parent `subagent_supervisor.reply` call for request `1f9f6385-8eba-4cf5-901f-1d717cb95ae0`; it was not emitted by either examined data compiler. No session/log was opened to reconstruct it.

## Exact Generator Ownership Points

Initial task and effective definition generator:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-bounded-source.noindex-J4VkWr/prepare-profile.mjs
```

- Line 38: system prompt.
- Lines 39–41: effective definition, agent file and settings override.
- Lines 42–43: Stage-0-only task string and its file.

Stage 1 **payload**, not Parent reply-prose generator:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-bounded-source.noindex-J4VkWr/prepare-handoff-source.mjs
```

Lines 83–98 construct/pin the prepare packet and four-field sealed input. They do not assign the child a persistent full-phase task or generate the supervisor reply text.

Later Stage 2 release generator, not the Stage 1 message generator:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-bounded-source.noindex-J4VkWr/prepare-release-source.mjs
```

Lines 109–119 construct the RUN/poll release and instruction only after actual native preparation evidence. Its existence cannot fill the earlier initial-assignment gap.

## Candidate Hypothesis — Not a Proven Cause

**The narrower initial assignment may have been treated as complete after its blocking Stage-0 report, despite the later explicit release.** Static support: the task's “ONLY Stage 0” opening and lack of a full-phase lifetime/continue-after-release rule; API replies are tool-result text rather than automatic reassignment. Counterweight: the task already permits a separate later release and the system definition describes subsequent stages; the Parent reply itself explicitly assigned Stage 1. These facts do not establish why this actor finalized or whether it consumed that reply. No causal ranking beyond this bounded contract hypothesis, repro, fix or new trial is claimed.

## Confirmed Findings and Factual Correction

**Confirmed causal/runtime bug findings: 0. Confirmed reporting-accuracy findings: 1.**

1. **P2 — Earlier checkpoint prose misstated the supervisor timeout source formula.** Impact: reusing that prose could make a future reviewer check the wrong environment name or assume a minimum clamp that this static API does not implement. Affected path: the unchanged pause report `2026-10-15-graph-off-clock-pause.md`, Completed Source Gates, and earlier narrative notes. It described `Math.max(60000, Number(env.PI_SUBAGENT_SUPERVISOR_TIMEOUT_MS) || 600000)`. The SHA-matched static API above actually defines `askTimeoutMs` at lines 66–68 as `Number(process.env.PI_INTERCOM_ASK_TIMEOUT_MS)`, returning that value only when finite and positive, otherwise the 600000 default; it has **no 60000 clamp**. The already-read profile generator's hook string at line 28 uses that same finite-positive `PI_INTERCOM_ASK_TIMEOUT_MS` formula. Fix/verification status: corrected **append-only by this note and Beads**, without rewriting frozen reports/source or changing any environment. This correction is not evidence of a runtime timeout, invalid actual 600000 observation, reply delivery, lifetime guarantee or cause of finalization.

## Minimal Proposed Future Fix Scope — Not Approved or Implemented

Only after source ownership/custody and exact scope are separately agreed, make a new source-only copy of the profile/task generator and clarify **assignment lifetime versus current execution authority**:

> Your assignment spans the complete gated Graph workflow in this same run. Current execution authority is Stage 0 only. At each blocking supervisor barrier, inspect the returned Parent decision. Continue only the exact newly released stage after all original gates pass, then hold at the next barrier. Completing Stage 0 is not completing the assignment. Stop on explicit stop, unknown/failed admission, timeout or original-deadline exhaustion; do not restart, renew, revive or self-authorize anything.

Keep the definition and future invocation scope consistent, and keep the Parent's stage-specific reply explicit. Preserve all exact packet, owner, digest, snapshot, reserve, handoff, cleanup and publication boundaries. A pure generator-output regression check could prevent contradictory assignment wording; it cannot prove a model will continue correctly. No SDK/agent-loop/guard/product change is supported by this evidence, and no such change or test was performed.

This proposal neither restores owner 68781 nor grants another native attempt or model/runtime trial. The frozen candidate and consumed slot remain unusable. The exact cause remains unproven; four canonical images, native later-stage proof/cleanup/publication and separate human visual acceptance remain pending.
