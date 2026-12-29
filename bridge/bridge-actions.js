// Public read-only actions shared with ANY peer site on the Open Agentic Web via the action bridge.
// Runs in a hidden frame on MissionBench's origin with ZERO access to any visitor's private scenarios or budget cap.
import { MissionCatalog } from "../js/catalog.js";
import { MissionMath } from "../js/physics-math.js";
import { trustedHtml } from "../runtime/trusted-types.js";

class BridgeActions {
  static EVERY_SITE = ["*"];
  static PAGE = new URL("../index.html", import.meta.url).href;

  static registerActions(actions) {
    actions.register(BridgeActions.getWorkbenchStateAction());
    actions.register(BridgeActions.simulateGpuPaybackAction());
    actions.register(BridgeActions.calculateAerospaceTradeAction());
    actions.register(BridgeActions.calculateRentalCashflowAction());
  }

  static getWorkbenchStateAction() {
    return {
      name: "get_workbench_state",
      description: "Read MissionBench's public GPU, aerospace, and rental property presets, domain limits, and methodology facts (never includes any visitor's private scenarios or budget cap). Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: BridgeActions.readPublicState,
    };
  }

  static async readPublicState() {
    const page = await BridgeActions.readPage(BridgeActions.PAGE);
    const readText = (id) => page.getElementById(id)?.textContent?.trim() || "";
    const readHref = (id) => page.getElementById(id)?.getAttribute("href") || "";
    return {
      gpuPresets: MissionCatalog.GPU_PRESETS.map((p) => ({ ...p })),
      aerospacePresets: MissionCatalog.AEROSPACE_PRESETS.map((p) => ({ ...p })),
      rentalPresets: MissionCatalog.RENTAL_PRESETS.map((p) => ({ ...p })),
      limits: { ...MissionCatalog.LIMITS },
      partners: {
        pricingBeacon: { ...MissionCatalog.PARTNERS.pricingBeacon },
        carbonPulse: { ...MissionCatalog.PARTNERS.carbonPulse },
      },
      pageFacts: {
        methodologyNote: readText("fact-methodology"),
        privacyBoundaryNote: readText("fact-privacy"),
        limitationsNote: readText("fact-limitations"),
        pricingBeaconUrl: readHref("link-pricing-beacon") || MissionCatalog.PARTNERS.pricingBeacon.pageUrl,
        carbonPulseUrl: readHref("link-carbon-pulse") || MissionCatalog.PARTNERS.carbonPulse.pageUrl,
      },
    };
  }

  static simulateGpuPaybackAction() {
    return {
      name: "simulate_gpu_payback",
      description: "Compute deterministic local GPU rig vs. cloud API monthly power cost, break-even months, and horizon TCO savings. Public read-only math; changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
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
      execute: (args) => MissionMath.simulateGpuPayback(args),
    };
  }

  static calculateAerospaceTradeAction() {
    return {
      name: "calculate_aerospace_trade",
      description: "Compute deterministic Tsiolkovsky rocket delta-v or Euler-Bernoulli beam deflection & bending safety factor. Public read-only math; changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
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
      execute: (args) => MissionMath.calculateAerospaceTrade(args),
    };
  }

  static calculateRentalCashflowAction() {
    return {
      name: "calculate_rental_cashflow",
      description: "Compute deterministic rental mortgage upfront fee, financed loan balance, monthly P&I, PMI/MIP, total outflow, and net monthly cashflow against rent. Public read-only math; changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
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
      execute: (args) => MissionMath.calculateRentalCashflow(args),
    };
  }

  static async readPage(url) {
    if (typeof DOMParser === "undefined") {
      throw new Error("Reading the site's page needs a browser.");
    }
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`The site's page answered ${response.status}.`);
    }
    const page = new DOMParser().parseFromString(trustedHtml(await response.text()), "text/html");
    const base = page.createElement("base");
    base.href = url;
    page.head.prepend(base);
    return page;
  }
}

export const registerActions = BridgeActions.registerActions;
