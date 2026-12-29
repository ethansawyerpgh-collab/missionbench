// Registers MissionBench page operations as website_* agent tools.
import { MissionCatalog } from "./js/catalog.js";
import { App } from "./js/workbench-page.js";

class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.getWorkbenchStateAction());
    actions.register(SiteActions.simulateGpuPaybackAction());
    actions.register(SiteActions.calculateAerospaceTradeAction());
    actions.register(SiteActions.calculateRentalCashflowAction());
    actions.register(SiteActions.stageTradeScenarioAction());
    actions.register(SiteActions.commitTradeStudyAction());
    actions.register(SiteActions.revokeTradeStudyAction());
  }

  static getWorkbenchStateAction() {
    return {
      name: "get_workbench_state",
      description: "Read the GPU, aerospace, and rental property presets, limits, page facts (methodology, privacy rules, partner links), current staged scenarios, sealed studies, and state version. Call it before answering about presets, workbench items, or partner links, and again in each turn that needs current version.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => App.page.getState(),
    };
  }

  static simulateGpuPaybackAction() {
    return {
      name: "simulate_gpu_payback",
      description: "Compute local GPU rig vs. cloud API monthly power cost, cloud spend, break-even months, and horizon TCO savings. Changes nothing on the page. Returns ok false with a reason if any input is out of range.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: [
          "capexUsd",
          "loadWatts",
          "idleWatts",
          "electricityRateUsdKwh",
          "activeHoursPerDay",
          "monthlyMillionsTokens",
          "cloudUsdPerMillionTokens",
        ],
        properties: {
          capexUsd: { type: "number", minimum: 100, maximum: 250000, description: "Hardware cost in USD." },
          loadWatts: { type: "number", minimum: 10, maximum: 10000, description: "Active load wattage." },
          idleWatts: { type: "number", minimum: 0, maximum: 5000, description: "Idle wattage (<= loadWatts)." },
          electricityRateUsdKwh: { type: "number", minimum: 0.01, maximum: 2.5, description: "Electricity rate in USD/kWh." },
          activeHoursPerDay: { type: "number", minimum: 0.5, maximum: 24, description: "Active hours per day." },
          monthlyMillionsTokens: { type: "number", minimum: 1, maximum: 50000, description: "Monthly volume in millions of tokens." },
          cloudUsdPerMillionTokens: { type: "number", minimum: 0.05, maximum: 500, description: "Cloud blended rate per 1M tokens." },
          horizonMonths: { type: "integer", minimum: 1, maximum: 120, description: "Analysis horizon in months (default 24)." },
        },
      },
      execute: (args) => App.page.simulateGpuPayback(args),
    };
  }

  static calculateAerospaceTradeAction() {
    return {
      name: "calculate_aerospace_trade",
      description: "Run a deterministic aerospace trade calculation: Tsiolkovsky rocket delta-v (mode propulsion: ispSeconds, wetMassKg, dryMassKg, optional targetDeltaVMs) or Euler-Bernoulli beam bending & safety factor (mode beam: supportType, spanMeters, pointLoadNewtons, modulusGpa, inertiaCm4, sectionModulusCm3, yieldStrengthMpa). Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["mode"],
        properties: {
          mode: { type: "string", enum: ["propulsion", "beam"], description: "Calculation mode." },
          ispSeconds: { type: "number", minimum: 50, maximum: 10000, description: "Specific impulse Isp (s) for propulsion." },
          wetMassKg: { type: "number", minimum: 0.5, maximum: 10000000, description: "Initial wet mass (kg) for propulsion." },
          dryMassKg: { type: "number", minimum: 0.1, maximum: 10000000, description: "Final dry mass (kg) for propulsion." },
          targetDeltaVMs: { type: "number", minimum: 1, maximum: 50000, description: "Optional mission target delta-v (m/s)." },
          supportType: { type: "string", enum: ["cantilever", "simply_supported"], description: "Beam support condition." },
          spanMeters: { type: "number", minimum: 0.05, maximum: 100, description: "Beam span L (m)." },
          pointLoadNewtons: { type: "number", minimum: 1, maximum: 5000000, description: "Applied point load F (N)." },
          modulusGpa: { type: "number", minimum: 1, maximum: 1000, description: "Elastic modulus E (GPa)." },
          inertiaCm4: { type: "number", minimum: 0.01, maximum: 5000000, description: "Second moment of area I (cm^4)." },
          sectionModulusCm3: { type: "number", minimum: 0.01, maximum: 500000, description: "Section modulus S (cm^3)." },
          yieldStrengthMpa: { type: "number", minimum: 10, maximum: 3000, description: "Material yield strength (MPa)." },
        },
      },
      execute: (args) => App.page.calculateAerospaceTrade(args),
    };
  }

  static calculateRentalCashflowAction() {
    return {
      name: "calculate_rental_cashflow",
      description: "Compute rental property mortgage upfront fee, financed loan balance, monthly P&I, PMI/MIP, total outflow, net monthly cashflow against rent, and Year-1 principal paydown. Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: [
          "purchasePriceUsd",
          "downPaymentPct",
          "annualRatePct",
          "loanProgram",
          "monthlyRentUsd",
          "monthlyTaxInsuranceHoaUsd",
        ],
        properties: {
          purchasePriceUsd: { type: "number", minimum: 50000, maximum: 5000000, description: "Property purchase price (USD)." },
          downPaymentPct: { type: "number", minimum: 0, maximum: 80, description: "Down payment percentage." },
          annualRatePct: { type: "number", minimum: 0.5, maximum: 18, description: "Annual mortgage interest rate (%)." },
          termYears: { type: "integer", minimum: 5, maximum: 40, description: "Loan term in years (default 30)." },
          loanProgram: { type: "string", enum: ["conventional", "fha", "investor_dscr"], description: "Mortgage loan program." },
          monthlyRentUsd: { type: "number", minimum: 0, maximum: 25000, description: "Monthly gross rental income (USD)." },
          monthlyTaxInsuranceHoaUsd: { type: "number", minimum: 0, maximum: 10000, description: "Monthly taxes, insurance, and HOA (USD)." },
          monthlyMaintenanceReserveUsd: { type: "number", minimum: 0, maximum: 5000, description: "Monthly maintenance reserve (USD, default 200)." },
        },
      },
      execute: (args) => App.page.calculateRentalCashflow(args),
    };
  }

  static stageTradeScenarioAction() {
    return {
      name: "stage_trade_scenario",
      description: "Call it only when the visitor asks, to add a preset scenario (with optional numeric overrides) to the visible trade-study workbench. Returns scenarioId and the new version. Does not seal a study.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["label", "presetId"],
        properties: {
          label: { type: "string", minLength: 2, maxLength: 80, description: "Short descriptive name for the staged scenario." },
          presetId: {
            type: "string",
            enum: MissionCatalog.allPresetIds(),
            description: "Preset id from website_get_workbench_state.",
          },
          overrides: {
            type: "object",
            additionalProperties: false,
            description: "Optional numeric field overrides for the preset.",
            properties: {
              capexUsd: { type: "number", minimum: 100, maximum: 250000, description: "Override GPU capex." },
              monthlyMillionsTokens: { type: "number", minimum: 1, maximum: 50000, description: "Override monthly tokens (M)." },
              cloudUsdPerMillionTokens: { type: "number", minimum: 0.05, maximum: 500, description: "Override cloud $/1M tokens." },
              electricityRateUsdKwh: { type: "number", minimum: 0.01, maximum: 2.5, description: "Override $/kWh." },
              ispSeconds: { type: "number", minimum: 50, maximum: 10000, description: "Override Isp (s)." },
              pointLoadNewtons: { type: "number", minimum: 1, maximum: 5000000, description: "Override beam load (N)." },
              purchasePriceUsd: { type: "number", minimum: 50000, maximum: 5000000, description: "Override rental property purchase price." },
              annualRatePct: { type: "number", minimum: 0.5, maximum: 18, description: "Override mortgage interest rate (%)." },
            },
          },
        },
      },
      execute: (args) => App.page.stageScenario(args),
    };
  }

  static commitTradeStudyAction() {
    return {
      name: "commit_trade_study",
      description: "Seal all staged scenarios into an immutable SHA-256 ledger entry and emit a private study_seal_code (do not ask for or invent the seal code). First ask for studyTitle and authorLabel. In the turn you call it, first call website_get_workbench_state and wait for its result so expectedVersion matches. The browser asks the visitor to confirm.",
      effect: "irreversible",
      slyData: {
        reads: [],
        writes: ["study_seal_code"],
      },
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["studyTitle", "authorLabel", "expectedVersion"],
        properties: {
          studyTitle: { type: "string", maxLength: 80, description: "Study title from visitor." },
          authorLabel: { type: "string", maxLength: 60, description: "Author label from visitor." },
          notes: { type: "string", maxLength: 240, description: "Optional notes." },
          expectedVersion: { type: "integer", minimum: 0, description: "Version from website_get_workbench_state in this turn." },
        },
      },
      execute: (args) => App.page.commitTradeStudy(args),
    };
  }

  static revokeTradeStudyAction() {
    return {
      name: "revoke_trade_study",
      description: "Mark an existing sealed trade study as revoked in the session ledger. First ask for receiptCode. In the turn you call it, first call website_get_workbench_state and wait for its result so expectedVersion matches. The browser asks the visitor to confirm.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["receiptCode", "expectedVersion"],
        properties: {
          receiptCode: { type: "string", maxLength: 24, description: "Receipt code (e.g. MB-0001)." },
          expectedVersion: { type: "integer", minimum: 0, description: "Version from website_get_workbench_state in this turn." },
        },
      },
      execute: (args) => App.page.revokeTradeStudy(args),
    };
  }
}

export const registerActions = SiteActions.registerActions;
