# The NCU access decision model

Reference doc for how a row's `ncu` verdict should relate to its
`isolation` and `root` values — and, more importantly, where that
relationship stops being deterministic. Use this when adding new rows or
deciding whether a row can be auto-classified vs. needs a real test.

## The core asymmetry

**The architecture gates are excellent at proving NO. They can never quite
prove YES.** A few structural facts about a rental (isolation type, root
access) can *guarantee* a block. No combination of facts can guarantee
success — only an actual test on the actual box can. This asymmetry is
the reason the T1 evidence tier exists, and the reason this site is worth
building instead of just being a static docs page: if the state machine
below were fully deterministic in both directions, testing wouldn't be
necessary.

## Decision flow

```mermaid
flowchart TD
    A[Row under research] --> B{Isolation type?}

    B -->|vGPU-sliced| G1["❌ Blocked — GUARANTEED<br/>NVIDIA vGPU Manager blocks guest counter<br/>access at the hypervisor, all license tiers.<br/>No one — provider or root — can unlock it."]

    B -->|Container, no CAP_SYS_ADMIN| G2["❌ Blocked — GUARANTEED<br/>Capability never exposed to the guest,<br/>root-in-container doesn't help."]

    B -->|MIG-sliced| G3["❌ Blocked by design — GUARANTEED<br/>Counters sit above the partition boundary.<br/>Full-fidelity profiling impossible regardless<br/>of any permission."]

    B -->|Metal / true Passthru| C{Root access?}
    B -->|Unknown| UNK["❓ Unknown — no evidence either way"]

    C -->|No| G4["❌ Effectively blocked — HIGH CONFIDENCE<br/>Can't self-flip the modprobe fix.<br/>At best 'provider's mercy,' never self-serve."]

    C -->|Yes| EXPECT["🔧 Expected to work — ~95%,<br/>NOT provable from desk research alone"]

    EXPECT --> D{Actually tested on a box?}

    D -->|"No — architecture claim only"| CAP["Cap the verdict at 🔧 One-line fix<br/>(expected, unverified).<br/>NEVER auto-promote to ✅ Works."]

    D -->|"Yes — real T1 test run"| RESULT{Result?}

    RESULT -->|ncu succeeds, unmodified or after fix| WORKS["✅ Works — T1 confirmed"]
    RESULT -->|fix doesn't stick, image quirk,<br/>or 'passthrough' claim was wrong| REVISE["Revise down to ❌ or 🔧<br/>— architecture claim was mistaken"]

    classDef guaranteed fill:#FDECEC,stroke:#C0392B,color:#8A2E27
    classDef highconf fill:#FDECEC,stroke:#C0392B,color:#8A2E27
    classDef expected fill:#EAF1FF,stroke:#2563EB,color:#1E3A8A
    classDef unknown fill:#F0F0F0,stroke:#8A8A8A,color:#4A4A4A
    classDef confirmed fill:#E8F5EC,stroke:#1E7B45,color:#14512E

    class G1,G2,G3 guaranteed
    class G4 highconf
    class EXPECT,CAP expected
    class UNK unknown
    class WORKS confirmed
    class REVISE guaranteed
```

## Inference table (quick reference)

| Isolation | Root | NCU inference | Confidence |
|---|---|---|---|
| vGPU | any | ❌ Blocked | Guaranteed |
| Container (no CAP_SYS_ADMIN) | any | ❌ Blocked | Guaranteed |
| MIG | any | ❌ Blocked (degraded by design) | Guaranteed |
| Metal / Passthru | No | ❌ effectively | High |
| Metal / Passthru | Yes | 🔧 at worst, probably — capped, not ✅ | ~95%, not provable from desk research |
| Unknown | Unknown | ❓ | — |

## Why "Metal/Passthru + Root=Yes" still isn't a guarantee

Four residual nuances, all encountered in this project's own research —
this is the list to check before trusting an architecture claim enough to
prioritize a row for testing, and the list to remember when a T1 test
contradicts a confident-looking desk-research row:

1. **"Passthrough" is a marketing word, not a verified property.** Lambda's
   VMs plausibly looked passthrough-ish from the outside; the actual block
   was in their "virtualization topology." Desk research reads the label,
   not the reality — only a guest-side check confirms true VFIO/full
   passthrough vs. mediated virtualization.
2. **Reboot/re-provisioning can eat the fix.** The modprobe change needs a
   reboot to apply. If a provider re-provisions from a golden image on
   restart rather than persisting the boot disk (the stop/start behavior
   we haven't confirmed for most vendors), the fix doesn't stick.
3. **Image quirks** — locked kernels, immutable initramfs, driver-version
   mismatches with the installed `ncu`. Rare, but real, and only
   discoverable on-box.
4. **The surprise can go the other way too.** Nebius needed no fix at all —
   the flag shipped pre-flipped in the default image, which no architecture
   gate predicts. Only a test (or a leaked image manifest) reveals a
   positive surprise like that.

## What this means for the site

- **Encode the NO-side rules.** A row whose research confirms vGPU-sliced
  or container-without-CAP_SYS_ADMIN can be auto-classified ❌ with the
  rule cited as the receipt — this is defensible and genuinely
  deterministic, not a guess.
- **Never auto-promote a Metal/Passthru + Root=Yes row to ✅.** Cap it at
  🔧 "expected, unverified" (or keep it ❓ if root itself isn't confirmed).
  Only a T1 test moves a row to ✅.
- This asymmetry is *why the T1 tier is worth something* and why Nebius's
  row carries real information despite being "just one test" — a
  confident architecture story and a confirmed result are different
  claims, and the site's whole job is to not conflate them.

## Open research errand (not blocking, not urgent)

Is there a reliable guest-side command sequence that distinguishes true
passthrough from mediated virtualization — `lspci` / VFIO markers,
hypervisor CPUID leaves, etc.? That would upgrade nuance #1 above from
"trust the label" to "verifiable in ~10 seconds once you're on a box,"
which would tighten the quick-check runbook. It would not change the
decision flow or display logic above — it only makes the "Isolation ="
step of the flow more trustworthy before you even get to root/ncu.
