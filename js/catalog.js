// Public presets, domain limits, and partner links for MissionBench.
// Shared by the live page, site-actions.js, and bridge/bridge-actions.js.

export class MissionCatalog {
  static GPU_PRESETS = [
    {
      id: "dual-3090-workstation",
      name: "Dual RTX 3090 (48 GB VRAM) Workstation",
      capexUsd: 2450,
      loadWatts: 760,
      idleWatts: 95,
      electricityRateUsdKwh: 0.16,
      activeHoursPerDay: 6,
      monthlyMillionsTokens: 80,
      cloudUsdPerMillionTokens: 2.5,
      horizonMonths: 24,
      notes: "High-VRAM used workstation for local 32B-70B quantized models.",
    },
    {
      id: "single-4090-rig",
      name: "Single RTX 4090 (24 GB VRAM) Rig",
      capexUsd: 2900,
      loadWatts: 520,
      idleWatts: 75,
      electricityRateUsdKwh: 0.16,
      activeHoursPerDay: 5,
      monthlyMillionsTokens: 55,
      cloudUsdPerMillionTokens: 2.2,
      horizonMonths: 24,
      notes: "Fast single-card inference box for 8B-32B models and coding agents.",
    },
    {
      id: "dual-5090-node",
      name: "Dual RTX 5090 (64 GB VRAM) Compute Node",
      capexUsd: 6200,
      loadWatts: 1180,
      idleWatts: 110,
      electricityRateUsdKwh: 0.16,
      activeHoursPerDay: 8,
      monthlyMillionsTokens: 220,
      cloudUsdPerMillionTokens: 3.0,
      horizonMonths: 24,
      notes: "Heavy daily multi-agent local serving and LoRA fine-tuning.",
    },
    {
      id: "mac-studio-128gb",
      name: "Unified-Memory 128 GB Compact Node",
      capexUsd: 4200,
      loadWatts: 145,
      idleWatts: 22,
      electricityRateUsdKwh: 0.16,
      activeHoursPerDay: 8,
      monthlyMillionsTokens: 90,
      cloudUsdPerMillionTokens: 2.5,
      horizonMonths: 24,
      notes: "Low-wattage 24/7 unified-memory server for large MoE models.",
    },
  ];

  static AEROSPACE_PRESETS = [
    {
      id: "leo-kick-stage",
      name: "Methalox LEO Kick Stage (Propulsion)",
      mode: "propulsion",
      ispSeconds: 348,
      wetMassKg: 4200,
      dryMassKg: 1150,
      targetDeltaVMs: 4200,
      notes: "Orbital transfer stage sizing check using Tsiolkovsky rocket equation.",
    },
    {
      id: "sounding-solid-stage",
      name: "Composite Solid Sounding Stage (Propulsion)",
      mode: "propulsion",
      ispSeconds: 268,
      wetMassKg: 185,
      dryMassKg: 58,
      targetDeltaVMs: 2800,
      notes: "High-thrust upper stage solid rocket motor trade check.",
    },
    {
      id: "al6061-wing-spar",
      name: "Al 6061-T6 UAV Cantilever Spar (Beam)",
      mode: "beam",
      supportType: "cantilever",
      spanMeters: 1.8,
      pointLoadNewtons: 1450,
      modulusGpa: 68.9,
      inertiaCm4: 48.5,
      sectionModulusCm3: 14.2,
      yieldStrengthMpa: 276,
      notes: "Cantilever tip-loaded wing spar checked against L/300 stiffness and FoS >= 2.0.",
    },
    {
      id: "steel-gantry-beam",
      name: "A36 Steel Test-Stand Beam (Beam)",
      mode: "beam",
      supportType: "simply_supported",
      spanMeters: 3.2,
      pointLoadNewtons: 12000,
      modulusGpa: 200,
      inertiaCm4: 320,
      sectionModulusCm3: 64,
      yieldStrengthMpa: 250,
      notes: "Simply supported mid-span test stand beam checked against L/300 and FoS >= 2.0.",
    },
  ];

  static RENTAL_PRESETS = [
    {
      id: "conventional-duplex",
      name: "Conventional 20%-Down Duplex",
      purchasePriceUsd: 340000,
      downPaymentPct: 20,
      annualRatePct: 6.5,
      termYears: 30,
      loanProgram: "conventional",
      monthlyRentUsd: 2850,
      monthlyTaxInsuranceHoaUsd: 520,
      monthlyMaintenanceReserveUsd: 220,
      notes: "Standard 20%-down conventional duplex investment with zero PMI and positive rent coverage.",
    },
    {
      id: "fha-starter-home",
      name: "FHA 3.5%-Down Multi-Unit Home",
      purchasePriceUsd: 325000,
      downPaymentPct: 3.5,
      annualRatePct: 6.15,
      termYears: 30,
      loanProgram: "fha",
      monthlyRentUsd: 2650,
      monthlyTaxInsuranceHoaUsd: 510,
      monthlyMaintenanceReserveUsd: 220,
      notes: "Owner-occupied FHA 3.5%-down multi-unit scenario with 1.75% upfront MIP financed and 0.55% annual MIP.",
    },
  ];

  static LIMITS = {
    maxScenarios: 12,
    maxStudyTitleLength: 80,
    maxAuthorLabelLength: 60,
    maxNotesLength: 240,
    minSafetyFactor: 2.0,
    maxDeflectionRatioDivisor: 300,
    standardGravityMs2: 9.80665,
  };

  static PARTNERS = {
    pricingBeacon: {
      name: "Pricing Beacon",
      pageUrl: "https://pricing-beacon-hub.github.io/",
      networkUrl: "https://pricing-beacon-hub.github.io/pricing_beacon",
      summary: "Live 470+ LLM model and cloud compute rate-card oracle.",
    },
    carbonPulse: {
      name: "CarbonPulse Oracle",
      pageUrl: "https://carbonpulse-oracle-262249810904.us-central1.run.app/",
      networkUrl: "https://carbonpulse-oracle-262249810904.us-central1.run.app/carbon_oracle",
      summary: "Live 48-hour cloud datacenter grid carbon intensity peer.",
    },
  };

  static gpuPresetIds() {
    return MissionCatalog.GPU_PRESETS.map((item) => item.id);
  }

  static aerospacePresetIds() {
    return MissionCatalog.AEROSPACE_PRESETS.map((item) => item.id);
  }

  static rentalPresetIds() {
    return MissionCatalog.RENTAL_PRESETS.map((item) => item.id);
  }

  static allPresetIds() {
    return [
      ...MissionCatalog.gpuPresetIds(),
      ...MissionCatalog.aerospacePresetIds(),
      ...MissionCatalog.rentalPresetIds(),
    ];
  }

  static findPreset(presetId) {
    for (const item of MissionCatalog.GPU_PRESETS) {
      if (item.id === presetId) {
        return { domain: "gpu", preset: item };
      }
    }
    for (const item of MissionCatalog.AEROSPACE_PRESETS) {
      if (item.id === presetId) {
        return { domain: "aerospace", preset: item };
      }
    }
    for (const item of MissionCatalog.RENTAL_PRESETS) {
      if (item.id === presetId) {
        return { domain: "rental_housing", preset: item };
      }
    }
    return null;
  }
}
