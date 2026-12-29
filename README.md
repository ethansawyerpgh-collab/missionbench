# MissionBench — Open Agentic Compute & Engineering Trade-Study Desk

**Live Site:** `https://ethansawyerpgh-collab.github.io/missionbench/`  
**Agent Network URL:** `https://ethansawyerpgh-collab.github.io/missionbench/missionbench_desk`  
**90-Second Demo Video:** https://youtu.be/_2m0vSCXLMY  
**Devpost Submission:** https://devpost.com/software/missionbench  
**Upstream Open Agentic Web PR:** https://github.com/cognizant-ai-labs/agentic-web/pull/452 *(Merged)*  
**Commercial Starter Kit (Polar.sh):** [Browser-Native Open Agentic Web Starter Kit ($29)](https://buy.polar.sh/polar_cl_MXqfZ7Cbb3IiGmxG0F0hVU3oSYn1FTsnu1rJL12iZ1O)  
**License:** MIT

MissionBench is a 100% static, browser-native Open Agentic Website that runs closed-form local GPU vs. cloud API payback modeling, aerospace propulsion (Tsiolkovsky rocket equation) & structural beam (Euler-Bernoulli bending/stiffness) margin checks, and rental property mortgage cashflow underwriting — directly in the visitor's browser with **zero backend servers**.

Every calculator works immediately with **no AI key required**. Adding your own key (BYOK, e.g. Mozilla Otari, OpenRouter, OpenAI, Gemini, or Anthropic) activates the 3-agent Neuro SAN network in your browser.

---

## Multi-Agent Architecture (`missionbench_desk.hocon`)

1. **`missionbench_advisor` (Front Agent):** Handles deterministic reads (`website_get_workbench_state`, `website_simulate_gpu_payback`, `website_calculate_aerospace_trade`, `website_calculate_rental_cashflow`), reversible workbench staging (`website_stage_trade_scenario`), specialist delegation, and cross-origin peer calls. Cannot commit or revoke ledger records directly.
2. **`missionbench_engineer` (Sensitivity & Margin Specialist):** Runs multi-point sensitivity sweeps (electricity +/- 25%, beam load +20%, multi-rate mortgage sweeps) using read-only deterministic tools without modifying page state.
3. **`missionbench_sealer` (Irreversible Commitments Specialist):** Separate-permission specialist that owns `website_commit_trade_study` and `website_revoke_trade_study`. Checks optimistic `expectedVersion`, triggers a human-readable confirmation dialog before execution, seals canonical JSON with a bit-exact FIPS 180-4 **SHA-256** digest, and emits a private `study_seal_code` through named `sly_data`.

---

## Linked Sites (Cross-Origin Open Agentic Web Composition)

MissionBench composes live with two independent cross-origin Open Agentic Websites (declared under closed `peer_policy` in `agent-manifest.json`):

- **Pricing Beacon:** `https://pricing-beacon-hub.github.io/pricing_beacon` — live 470+ LLM model and cloud compute rate cards.
- **CarbonPulse Oracle:** `https://carbonpulse-oracle-262249810904.us-central1.run.app/carbon_oracle` — live 48-hour datacenter grid carbon intensity (`gCO2eq/kWh`).

**Consent & Privacy Behavior:**
- Before contacting either partner origin, the runtime displays a consent card showing the partner's label, host, and the first 140 characters of the request. Selecting **Always allow** skips the card for that host until the page is reloaded.
- Requests sent to partners contain only generic compute/region questions — the assistant is instructed never to include names, emails, phone numbers, or booking/seal codes, though the runtime does not filter request text so visitors review each request on the consent card.
- Each partner network runs in the visitor's browser on the visitor's own AI key with only the read-only actions that partner's bridge shares. A partner call consumes more tokens than the card's request-only estimate.
- MissionBench's **Private Budget Vault** stays in browser memory only and is never sent to LLM routers or partner origins.

---

## Calling MissionBench From Other Agentic Websites

Other Open Agentic Websites can call `https://ethansawyerpgh-collab.github.io/missionbench/missionbench_desk` over HTTPS + CORS. MissionBench's action bridge (`bridge/bridge-actions.js`) shares **4 public read-only deterministic actions** with every origin (`callerOrigins: ["*"]`):

- `get_workbench_state` (public GPU/aerospace/rental presets, limits, methodology facts — never visitor scenarios or private budget vault)
- `simulate_gpu_payback`
- `calculate_aerospace_trade`
- `calculate_rental_cashflow`

No write or irreversible action is shared over the bridge.

---

## Running Locally & Testing

Requires Node.js 22+. From the `agentic-web` repository root (assuming this folder is checked out alongside it):

```shell
# 1. Verify HOCON build & generated artifacts (0 errors, 0 warnings)
node skills/agentify-website/scripts/build_network.mjs path/to/missionbench/missionbench_desk.hocon --manifest path/to/missionbench/agent-manifest.json --check

# 2. Run the full deterministic math, runtime, dialog, consent, and bridge test suite
node --test "path/to/missionbench/tests/*.test.mjs"

# 3. Serve locally with required CORS headers on 127.0.0.1
node skills/agentify-website/scripts/serve_site.mjs path/to/missionbench --port 8080
```

**Data & Key Privacy Note:** When you enter an AI provider key in **⚙ AI model settings**, your chat messages and the page data read by tools are sent directly from your browser to the LLM provider you chose. If testing locally with a low-limit key, click **Delete setup** under **Advanced settings (optional)** and close the tab when finished.

---

## Files

- `index.html`, `styles.css` — Interactive zero-key calculators, private budget vault, SHA-256 ledger, and `#agent-app` runtime mount
- `js/catalog.js` — Public presets, limits, and peer directory metadata
- `js/physics-math.js` — Closed-form GPU TCO, Tsiolkovsky propulsion, Euler-Bernoulli beam, rental mortgage cashflow math, and FIPS 180-4 SHA-256
- `js/workbench-page.js` — Single-source page state controller (`App.page`)
- `site.js` — Runtime boot, custom confirmation dialogs, and consent-card accessibility
- `site-actions.js` — Registers all 7 `website_*` tools
- `missionbench_desk.hocon` — Source of truth for the 3-agent Neuro SAN network
- `missionbench_desk.network.json`, `agent-mcp.json`, `.well-known/` — Generated by `build_network.mjs`
- `agent-manifest.json`, `links.json` — Open Agentic Web manifest and link map
- `bridge/action-bridge.html`, `bridge/agent-manifest.json`, `bridge/bridge-actions.js` — Cross-origin action bridge sharing 4 public reads
- `runtime/` — Unchanged Open Agentic Web browser runtime
- `tests/` — Automated Node test suite
