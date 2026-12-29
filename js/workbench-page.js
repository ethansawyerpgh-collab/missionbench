// MissionBench page controller: single source of truth shared by UI buttons and site-actions.js.
// Operations return {ok: false, reason, field} on validation refusals, never move focus,
// and increment version on every state change for optimistic concurrency before irreversible commits.

import { MissionCatalog } from "./catalog.js";
import { MissionMath } from "./physics-math.js";

export class WorkbenchPage {
  constructor(doc) {
    this.doc = doc;
    this.version = 0;
    this.nextScenarioNum = 1;
    this.nextSealNum = 1;
    this.activeTab = "gpu";
    this.stagedScenarios = [];
    this.sealedStudies = [];
    this.privateBudgetCapUsd = null;
    this.privateCodename = "";

    this.lastGpuResult = MissionMath.simulateGpuPayback(MissionCatalog.GPU_PRESETS[0]);
    this.lastAeroResult = MissionMath.calculateAerospaceTrade(MissionCatalog.AEROSPACE_PRESETS[0]);
    this.lastRentalResult = MissionMath.calculateRentalCashflow(MissionCatalog.RENTAL_PRESETS[0]);

    this.bindEvents();
    this.populatePresetSelectors();
    this.applyGpuPresetValues(MissionCatalog.GPU_PRESETS[0]);
    this.applyAeroPresetValues(MissionCatalog.AEROSPACE_PRESETS[0]);
    this.applyRentalPresetValues(MissionCatalog.RENTAL_PRESETS[0]);
    this.renderAll();
  }

  /**
   * Public catalog and reference facts that need no visitor session.
   * Also used by bridge/bridge-actions.js so peers never see a visitor's private scenarios or budget cap.
   */
  static publicCatalogState() {
    return {
      gpuPresets: MissionCatalog.GPU_PRESETS.map((p) => ({ ...p })),
      aerospacePresets: MissionCatalog.AEROSPACE_PRESETS.map((p) => ({ ...p })),
      rentalPresets: MissionCatalog.RENTAL_PRESETS.map((p) => ({ ...p })),
      limits: { ...MissionCatalog.LIMITS },
      partners: {
        pricingBeacon: { ...MissionCatalog.PARTNERS.pricingBeacon },
        carbonPulse: { ...MissionCatalog.PARTNERS.carbonPulse },
      },
    };
  }

  /**
   * Read facts that live in the page HTML (methodology, privacy rules, partner links).
   */
  static factsIn(doc) {
    const readText = (id) => doc.getElementById(id)?.textContent?.trim() || "";
    const readHref = (id) => doc.getElementById(id)?.getAttribute("href") || doc.getElementById(id)?.href || "";
    return {
      methodologyNote: readText("fact-methodology"),
      privacyBoundaryNote: readText("fact-privacy"),
      limitationsNote: readText("fact-limitations"),
      pricingBeaconUrl: readHref("link-pricing-beacon") || MissionCatalog.PARTNERS.pricingBeacon.pageUrl,
      carbonPulseUrl: readHref("link-carbon-pulse") || MissionCatalog.PARTNERS.carbonPulse.pageUrl,
      catalogToolsUrl: readHref("link-sawyer-catalog") || "https://ethansawyerpgh-collab.github.io/sawyer-digital-tools/",
    };
  }

  catalogIds() {
    return MissionCatalog.allPresetIds();
  }

  getState() {
    return {
      ...WorkbenchPage.publicCatalogState(),
      pageFacts: WorkbenchPage.factsIn(this.doc),
      version: this.version,
      activeTab: this.activeTab,
      privateBudgetCapConfigured: this.privateBudgetCapUsd !== null,
      stagedScenarios: this.stagedScenarios.map((s) => ({
        id: s.id,
        label: s.label,
        domain: s.domain,
        estimatedCapitalUsd: s.estimatedCapitalUsd,
        estimatedCapitalFormatted: MissionMath.money(s.estimatedCapitalUsd),
        headlineMetric: s.headlineMetric,
        summary: s.summary,
        budgetStatus: this.evaluateBudgetBand(s.estimatedCapitalUsd),
      })),
      sealedStudies: this.sealedStudies.map((s) => ({
        receiptCode: s.receiptCode,
        studyTitle: s.studyTitle,
        authorLabel: s.authorLabel,
        scenarioCount: s.scenarioCount,
        totalCapitalUsd: s.totalCapitalUsd,
        totalCapitalFormatted: MissionMath.money(s.totalCapitalUsd),
        sha256Seal: s.sha256Seal,
        status: s.status,
      })),
    };
  }

  /**
   * Evaluates a capital figure against the visitor's private budget cap WITHOUT exposing the raw cap.
   */
  evaluateBudgetBand(capitalUsd) {
    if (this.privateBudgetCapUsd === null) {
      return "no-private-cap-set";
    }
    const ratio = capitalUsd / this.privateBudgetCapUsd;
    if (ratio <= 0.8) {
      return "comfortable-within-cap";
    }
    if (ratio <= 1.0) {
      return "tight-within-cap";
    }
    return "exceeds-private-cap";
  }

  /**
   * Pure read-only calculations (never alter page state or version).
   */
  simulateGpuPayback(args) {
    const result = MissionMath.simulateGpuPayback(args);
    if (!result.ok) {
      return result;
    }
    return {
      ...result,
      privateBudgetCheck: this.evaluateBudgetBand(result.inputs.capexUsd),
    };
  }

  calculateAerospaceTrade(args) {
    return MissionMath.calculateAerospaceTrade(args);
  }

  calculateRentalCashflow(args) {
    const result = MissionMath.calculateRentalCashflow(args);
    if (!result.ok) {
      return result;
    }
    return {
      ...result,
      privateBudgetCheck: this.evaluateBudgetBand(result.downPaymentUsd),
    };
  }

  /**
   * Reversible write: stage a calculated scenario onto the visible trade-study workbench.
   */
  stageScenario(args) {
    this.clearError("workbench-error");
    if (this.stagedScenarios.length >= MissionCatalog.LIMITS.maxScenarios) {
      return {
        ok: false,
        field: "label",
        reason: `You can stage at most ${MissionCatalog.LIMITS.maxScenarios} scenarios at once. Remove one before adding another.`,
      };
    }

    const label = String(args.label ?? "").trim();
    if (label.length < 2 || label.length > MissionCatalog.LIMITS.maxStudyTitleLength) {
      return {
        ok: false,
        field: "label",
        reason: `Scenario label must be between 2 and ${MissionCatalog.LIMITS.maxStudyTitleLength} characters.`,
      };
    }

    let domain = args.domain;
    let calc;
    if (args.presetId) {
      const found = MissionCatalog.findPreset(args.presetId);
      if (!found) {
        return {
          ok: false,
          field: "presetId",
          reason: `Unknown preset "${args.presetId}".`,
        };
      }
      domain = found.domain;
      if (domain === "gpu") {
        calc = MissionMath.simulateGpuPayback({ ...found.preset, ...(args.overrides || {}) });
      } else if (domain === "aerospace") {
        calc = MissionMath.calculateAerospaceTrade({ ...found.preset, ...(args.overrides || {}) });
      } else {
        calc = MissionMath.calculateRentalCashflow({ ...found.preset, ...(args.overrides || {}) });
      }
    } else if (domain === "gpu") {
      calc = MissionMath.simulateGpuPayback(args.overrides || {});
    } else if (domain === "aerospace") {
      calc = MissionMath.calculateAerospaceTrade(args.overrides || {});
    } else if (domain === "rental_housing") {
      calc = MissionMath.calculateRentalCashflow(args.overrides || {});
    } else {
      return {
        ok: false,
        field: "domain",
        reason: 'Provide a valid presetId or domain ("gpu", "aerospace", or "rental_housing").',
      };
    }

    if (!calc.ok) {
      return calc;
    }

    let estimatedCapitalUsd = 0;
    let headlineMetric = "";
    let summary = "";
    if (domain === "gpu") {
      estimatedCapitalUsd = calc.inputs.capexUsd;
      headlineMetric = calc.breakEvenMonths === null
        ? "No break-even (cloud cheaper)"
        : `${calc.breakEvenMonths} mo break-even | ${calc.horizonNetSavingsFormatted} ${calc.inputs.horizonMonths}m net`;
      summary = calc.recommendation;
    } else if (domain === "aerospace") {
      estimatedCapitalUsd = 0;
      headlineMetric = calc.mode === "propulsion"
        ? `Δv ${calc.deltaVMs} m/s | MR ${calc.massRatio}`
        : `δ ${calc.maxDeflectionMm} mm (${calc.deflectionRatioLabel}) | FoS ${calc.safetyFactor}`;
      summary = calc.verdict;
    } else {
      estimatedCapitalUsd = calc.downPaymentUsd;
      headlineMetric = `${calc.monthlyNetCashflowFormatted}/mo net | Loan ${calc.financedLoanFormatted}`;
      summary = calc.verdict;
    }

    const id = `SC-${String(this.nextScenarioNum).padStart(3, "0")}`;
    this.nextScenarioNum += 1;
    const scenario = {
      id,
      label,
      domain,
      estimatedCapitalUsd,
      headlineMetric,
      summary,
      metrics: calc,
    };
    this.stagedScenarios.push(scenario);
    this.version += 1;
    this.renderWorkbench();

    return {
      ok: true,
      scenarioId: id,
      version: this.version,
      stagedCount: this.stagedScenarios.length,
      budgetStatus: this.evaluateBudgetBand(estimatedCapitalUsd),
      scenario: {
        id: scenario.id,
        label: scenario.label,
        domain: scenario.domain,
        estimatedCapitalUsd: scenario.estimatedCapitalUsd,
        estimatedCapitalFormatted: MissionMath.money(scenario.estimatedCapitalUsd),
        headlineMetric: scenario.headlineMetric,
        summary: scenario.summary,
      },
    };
  }

  /**
   * Reversible write: remove a staged scenario by ID.
   */
  removeScenario(scenarioId) {
    this.clearError("workbench-error");
    const index = this.stagedScenarios.findIndex((s) => s.id === scenarioId);
    if (index === -1) {
      return {
        ok: false,
        field: "scenarioId",
        reason: `No staged scenario with id "${scenarioId}".`,
      };
    }
    const [removed] = this.stagedScenarios.splice(index, 1);
    this.version += 1;
    this.renderWorkbench();
    return {
      ok: true,
      removedId: removed.id,
      version: this.version,
      stagedCount: this.stagedScenarios.length,
    };
  }

  /**
   * Read-only validation shared by site.js confirmation dialog AND commitTradeStudy().
   */
  checkCommit(args) {
    if (!args || typeof args !== "object") {
      return { ok: false, field: "studyTitle", reason: "Provide study details to commit." };
    }
    const title = String(args.studyTitle ?? "").trim();
    if (title.length < 3 || title.length > MissionCatalog.LIMITS.maxStudyTitleLength) {
      return {
        ok: false,
        field: "studyTitle",
        reason: `Study title must be between 3 and ${MissionCatalog.LIMITS.maxStudyTitleLength} characters.`,
      };
    }
    const author = String(args.authorLabel ?? "").trim();
    if (author.length < 2 || author.length > MissionCatalog.LIMITS.maxAuthorLabelLength) {
      return {
        ok: false,
        field: "authorLabel",
        reason: `Author label must be between 2 and ${MissionCatalog.LIMITS.maxAuthorLabelLength} characters.`,
      };
    }
    const notes = String(args.notes ?? "").trim();
    if (notes.length > MissionCatalog.LIMITS.maxNotesLength) {
      return {
        ok: false,
        field: "notes",
        reason: `Notes can be at most ${MissionCatalog.LIMITS.maxNotesLength} characters.`,
      };
    }
    if (this.stagedScenarios.length === 0) {
      return {
        ok: false,
        field: "stagedScenarios",
        reason: "Stage at least one scenario on the workbench before committing a trade study.",
      };
    }
    if (!Number.isInteger(args.expectedVersion) || args.expectedVersion !== this.version) {
      return {
        ok: false,
        field: "expectedVersion",
        reason: `Workbench state changed (expected version ${args.expectedVersion}, current version ${this.version}). Read the current state before committing.`,
      };
    }

    const totalCapitalUsd = MissionMath.round(
      this.stagedScenarios.reduce((sum, s) => sum + s.estimatedCapitalUsd, 0),
      2,
    );
    const scenarioSummary = this.stagedScenarios
      .map((s) => `${s.id} ${s.label} (${s.headlineMetric})`)
      .join("; ");

    return {
      ok: true,
      studyTitle: title,
      authorLabel: author,
      notes,
      scenarioCount: this.stagedScenarios.length,
      scenarioSummary,
      totalCapitalUsd,
      totalCapitalFormatted: MissionMath.money(totalCapitalUsd),
      budgetStatus: this.evaluateBudgetBand(totalCapitalUsd),
    };
  }

  /**
   * Irreversible operation: seal current staged scenarios into an immutable SHA-256 Trade Study Ledger entry.
   */
  commitTradeStudy(args) {
    this.clearError("commit-error");
    const check = this.checkCommit(args);
    if (!check.ok) {
      return check;
    }

    const receiptCode = `MB-${String(this.nextSealNum).padStart(4, "0")}`;
    this.nextSealNum += 1;
    const payload = {
      receiptCode,
      studyTitle: check.studyTitle,
      authorLabel: check.authorLabel,
      notes: check.notes,
      scenarios: this.stagedScenarios.map((s) => ({
        id: s.id,
        label: s.label,
        domain: s.domain,
        estimatedCapitalUsd: s.estimatedCapitalUsd,
        headlineMetric: s.headlineMetric,
      })),
      totalCapitalUsd: check.totalCapitalUsd,
      versionAtSeal: this.version,
    };
    const canonicalJson = JSON.stringify(payload);
    const sha256Seal = MissionMath.sha256Hex(canonicalJson);
    const sealCode = `${receiptCode}-${sha256Seal.slice(0, 8).toUpperCase()}`;

    const record = {
      receiptCode,
      studyTitle: check.studyTitle,
      authorLabel: check.authorLabel,
      notes: check.notes,
      scenarioCount: check.scenarioCount,
      scenarioSummary: check.scenarioSummary,
      totalCapitalUsd: check.totalCapitalUsd,
      totalCapitalFormatted: check.totalCapitalFormatted,
      sha256Seal,
      canonicalJson,
      status: "sealed",
    };
    this.sealedStudies.push(record);
    this.stagedScenarios = [];
    this.version += 1;
    this.renderWorkbench();

    return {
      ok: true,
      receiptCode,
      studyTitle: record.studyTitle,
      authorLabel: record.authorLabel,
      scenarioCount: record.scenarioCount,
      totalCapitalUsd: record.totalCapitalUsd,
      totalCapitalFormatted: record.totalCapitalFormatted,
      sha256Seal: record.sha256Seal,
      status: record.status,
      version: this.version,
      sly_data: {
        study_seal_code: sealCode,
      },
    };
  }

  /**
   * Read-only validation shared by site.js confirmation dialog AND revokeTradeStudy().
   */
  checkRevoke(args) {
    if (!args || typeof args !== "object") {
      return { ok: false, field: "receiptCode", reason: "Provide a receipt code to revoke." };
    }
    const code = String(args.receiptCode ?? "").trim().toUpperCase();
    if (!code) {
      return { ok: false, field: "receiptCode", reason: "Enter the sealed study receipt code (for example MB-0001)." };
    }
    const record = this.sealedStudies.find((s) => s.receiptCode === code);
    if (!record) {
      return { ok: false, field: "receiptCode", reason: `No sealed trade study found for receipt code "${code}".` };
    }
    if (record.status === "revoked") {
      return { ok: false, field: "receiptCode", reason: `Trade study ${code} is already revoked.` };
    }
    if (!Number.isInteger(args.expectedVersion) || args.expectedVersion !== this.version) {
      return {
        ok: false,
        field: "expectedVersion",
        reason: `Workbench state changed (expected version ${args.expectedVersion}, current version ${this.version}). Read the current state before revoking.`,
      };
    }
    return {
      ok: true,
      record,
      receiptCode: record.receiptCode,
      studyTitle: record.studyTitle,
      totalCapitalFormatted: record.totalCapitalFormatted,
      sha256Prefix: record.sha256Seal.slice(0, 16),
    };
  }

  /**
   * Irreversible operation: mark a sealed trade study as revoked in the audit ledger.
   */
  revokeTradeStudy(args) {
    this.clearError("commit-error");
    const check = this.checkRevoke(args);
    if (!check.ok) {
      return check;
    }
    check.record.status = "revoked";
    this.version += 1;
    this.renderWorkbench();
    return {
      ok: true,
      receiptCode: check.record.receiptCode,
      studyTitle: check.record.studyTitle,
      status: check.record.status,
      version: this.version,
    };
  }

  // --- Private Budget Vault (strictly browser-local) ---
  setPrivateVault(capValue, codename) {
    const raw = String(capValue ?? "").trim();
    if (raw === "") {
      this.privateBudgetCapUsd = null;
    } else {
      const num = Number(raw);
      if (!Number.isFinite(num) || num <= 0 || num > 10000000) {
        this.showError("vault-error", "Private budget cap must be a positive dollar amount up to $10,000,000.");
        return;
      }
      this.privateBudgetCapUsd = num;
    }
    this.privateCodename = String(codename ?? "").trim().slice(0, 48);
    this.clearError("vault-error");
    this.renderVaultStatus();
    this.renderWorkbench();
  }

  // --- DOM Helpers ---
  byId(id) {
    return this.doc.getElementById(id);
  }

  setText(id, text) {
    const el = this.byId(id);
    if (el) {
      el.textContent = String(text);
    }
  }

  setVal(id, value) {
    const el = this.byId(id);
    if (el) {
      el.value = String(value);
    }
  }

  showError(id, message) {
    const el = this.byId(id);
    if (el) {
      el.textContent = message;
      el.hidden = false;
    }
  }

  clearError(id) {
    const el = this.byId(id);
    if (el) {
      el.textContent = "";
      el.hidden = true;
    }
  }

  populatePresetSelectors() {
    const fill = (selectId, items) => {
      const sel = this.byId(selectId);
      if (!sel) {
        return;
      }
      sel.textContent = "";
      for (const item of items) {
        sel.append(new Option(item.name, item.id));
      }
    };
    fill("gpu-preset", MissionCatalog.GPU_PRESETS);
    fill("aero-preset", MissionCatalog.AEROSPACE_PRESETS);
    fill("rental-preset", MissionCatalog.RENTAL_PRESETS);
  }

  applyGpuPresetValues(preset) {
    this.setVal("gpu-capex", preset.capexUsd);
    this.setVal("gpu-load-watts", preset.loadWatts);
    this.setVal("gpu-idle-watts", preset.idleWatts);
    this.setVal("gpu-kwh-rate", preset.electricityRateUsdKwh);
    this.setVal("gpu-hours", preset.activeHoursPerDay);
    this.setVal("gpu-tokens", preset.monthlyMillionsTokens);
    this.setVal("gpu-cloud-rate", preset.cloudUsdPerMillionTokens);
    this.setVal("gpu-horizon", preset.horizonMonths);
  }

  applyAeroPresetValues(preset) {
    this.setVal("aero-mode", preset.mode);
    if (preset.mode === "propulsion") {
      this.setVal("aero-isp", preset.ispSeconds);
      this.setVal("aero-wet", preset.wetMassKg);
      this.setVal("aero-dry", preset.dryMassKg);
      this.setVal("aero-target-dv", preset.targetDeltaVMs ?? "");
    } else {
      this.setVal("aero-support", preset.supportType);
      this.setVal("aero-span", preset.spanMeters);
      this.setVal("aero-load", preset.pointLoadNewtons);
      this.setVal("aero-modulus", preset.modulusGpa);
      this.setVal("aero-inertia", preset.inertiaCm4);
      this.setVal("aero-section", preset.sectionModulusCm3);
      this.setVal("aero-yield", preset.yieldStrengthMpa);
    }
    this.toggleAeroModeFields(preset.mode);
  }

  toggleAeroModeFields(mode) {
    const prop = this.byId("aero-propulsion-fields");
    const beam = this.byId("aero-beam-fields");
    if (prop) {
      prop.hidden = mode !== "propulsion";
    }
    if (beam) {
      beam.hidden = mode !== "beam";
    }
  }

  applyRentalPresetValues(preset) {
    this.setVal("rental-price", preset.purchasePriceUsd);
    this.setVal("rental-down", preset.downPaymentPct);
    this.setVal("rental-rate", preset.annualRatePct);
    this.setVal("rental-term", preset.termYears);
    this.setVal("rental-program", preset.loanProgram);
    this.setVal("rental-rent", preset.monthlyRentUsd);
    this.setVal("rental-escrow", preset.monthlyTaxInsuranceHoaUsd);
    this.setVal("rental-maint", preset.monthlyMaintenanceReserveUsd);
  }

  readGpuFormInput() {
    return {
      capexUsd: Number(this.byId("gpu-capex")?.value),
      loadWatts: Number(this.byId("gpu-load-watts")?.value),
      idleWatts: Number(this.byId("gpu-idle-watts")?.value),
      electricityRateUsdKwh: Number(this.byId("gpu-kwh-rate")?.value),
      activeHoursPerDay: Number(this.byId("gpu-hours")?.value),
      monthlyMillionsTokens: Number(this.byId("gpu-tokens")?.value),
      cloudUsdPerMillionTokens: Number(this.byId("gpu-cloud-rate")?.value),
      horizonMonths: Number(this.byId("gpu-horizon")?.value),
    };
  }

  readAeroFormInput() {
    const mode = this.byId("aero-mode")?.value || "propulsion";
    if (mode === "propulsion") {
      return {
        mode,
        ispSeconds: Number(this.byId("aero-isp")?.value),
        wetMassKg: Number(this.byId("aero-wet")?.value),
        dryMassKg: Number(this.byId("aero-dry")?.value),
        targetDeltaVMs: this.byId("aero-target-dv")?.value,
      };
    }
    return {
      mode,
      supportType: this.byId("aero-support")?.value || "cantilever",
      spanMeters: Number(this.byId("aero-span")?.value),
      pointLoadNewtons: Number(this.byId("aero-load")?.value),
      modulusGpa: Number(this.byId("aero-modulus")?.value),
      inertiaCm4: Number(this.byId("aero-inertia")?.value),
      sectionModulusCm3: Number(this.byId("aero-section")?.value),
      yieldStrengthMpa: Number(this.byId("aero-yield")?.value),
    };
  }

  readRentalFormInput() {
    return {
      purchasePriceUsd: Number(this.byId("rental-price")?.value),
      downPaymentPct: Number(this.byId("rental-down")?.value),
      annualRatePct: Number(this.byId("rental-rate")?.value),
      termYears: Number(this.byId("rental-term")?.value),
      loanProgram: this.byId("rental-program")?.value || "conventional",
      monthlyRentUsd: Number(this.byId("rental-rent")?.value),
      monthlyTaxInsuranceHoaUsd: Number(this.byId("rental-escrow")?.value),
      monthlyMaintenanceReserveUsd: Number(this.byId("rental-maint")?.value),
    };
  }

  bindEvents() {
    const tabs = ["gpu", "aerospace", "rental_housing"];
    for (const tab of tabs) {
      const btn = this.byId(`tab-btn-${tab}`);
      if (btn) {
        btn.addEventListener("click", () => {
          this.activeTab = tab;
          this.renderTabs();
        });
      }
    }

    const gpuPreset = this.byId("gpu-preset");
    if (gpuPreset) {
      gpuPreset.addEventListener("change", () => {
        const found = MissionCatalog.findPreset(gpuPreset.value);
        if (found) {
          this.applyGpuPresetValues(found.preset);
          this.recalculateGpu();
        }
      });
    }

    const gpuForm = this.byId("gpu-form");
    if (gpuForm) {
      gpuForm.addEventListener("submit", (event) => {
        event.preventDefault();
        this.recalculateGpu();
      });
    }

    const stageGpuBtn = this.byId("stage-gpu-btn");
    if (stageGpuBtn) {
      stageGpuBtn.addEventListener("click", () => {
        const input = this.readGpuFormInput();
        const presetSelect = this.byId("gpu-preset");
        const preset = MissionCatalog.findPreset(presetSelect?.value)?.preset;
        const label = preset ? `${preset.name} (${input.monthlyMillionsTokens}M tok/mo)` : "Custom GPU Rig";
        const res = this.stageScenario({ label, domain: "gpu", overrides: input });
        if (!res.ok) {
          this.showError("workbench-error", res.reason);
        }
      });
    }

    const aeroPreset = this.byId("aero-preset");
    if (aeroPreset) {
      aeroPreset.addEventListener("change", () => {
        const found = MissionCatalog.findPreset(aeroPreset.value);
        if (found) {
          this.applyAeroPresetValues(found.preset);
          this.recalculateAero();
        }
      });
    }

    const aeroMode = this.byId("aero-mode");
    if (aeroMode) {
      aeroMode.addEventListener("change", () => {
        this.toggleAeroModeFields(aeroMode.value);
      });
    }

    const aeroForm = this.byId("aero-form");
    if (aeroForm) {
      aeroForm.addEventListener("submit", (event) => {
        event.preventDefault();
        this.recalculateAero();
      });
    }

    const stageAeroBtn = this.byId("stage-aero-btn");
    if (stageAeroBtn) {
      stageAeroBtn.addEventListener("click", () => {
        const input = this.readAeroFormInput();
        const label = input.mode === "propulsion"
          ? `Propulsion Trade (Isp ${input.ispSeconds}s)`
          : `Beam Trade (${input.spanMeters}m ${input.supportType})`;
        const res = this.stageScenario({ label, domain: "aerospace", overrides: input });
        if (!res.ok) {
          this.showError("workbench-error", res.reason);
        }
      });
    }

    const rentalPreset = this.byId("rental-preset");
    if (rentalPreset) {
      rentalPreset.addEventListener("change", () => {
        const found = MissionCatalog.findPreset(rentalPreset.value);
        if (found) {
          this.applyRentalPresetValues(found.preset);
          this.recalculateRental();
        }
      });
    }

    const rentalForm = this.byId("rental-form");
    if (rentalForm) {
      rentalForm.addEventListener("submit", (event) => {
        event.preventDefault();
        this.recalculateRental();
      });
    }

    const stageRentalBtn = this.byId("stage-rental-btn");
    if (stageRentalBtn) {
      stageRentalBtn.addEventListener("click", () => {
        const input = this.readRentalFormInput();
        const label = `Rental Cashflow (${MissionMath.money(input.purchasePriceUsd)} @ ${input.annualRatePct}%)`;
        const res = this.stageScenario({ label, domain: "rental_housing", overrides: input });
        if (!res.ok) {
          this.showError("workbench-error", res.reason);
        }
      });
    }

    const vaultForm = this.byId("vault-form");
    if (vaultForm) {
      vaultForm.addEventListener("submit", (event) => {
        event.preventDefault();
        this.setPrivateVault(
          this.byId("vault-budget-cap")?.value,
          this.byId("vault-codename")?.value,
        );
      });
    }

    const commitForm = this.byId("commit-form");
    if (commitForm) {
      commitForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const res = this.commitTradeStudy({
          studyTitle: this.byId("commit-title")?.value,
          authorLabel: this.byId("commit-author")?.value,
          notes: this.byId("commit-notes")?.value,
          expectedVersion: this.version,
        });
        if (!res.ok) {
          this.showError("commit-error", res.reason);
        } else {
          this.setVal("commit-title", "");
          this.setVal("commit-notes", "");
        }
      });
    }
  }

  recalculateGpu() {
    this.clearError("gpu-error");
    const res = this.simulateGpuPayback(this.readGpuFormInput());
    if (!res.ok) {
      this.showError("gpu-error", res.reason);
      return;
    }
    this.lastGpuResult = res;
    this.renderGpuOutput();
  }

  recalculateAero() {
    this.clearError("aero-error");
    const res = this.calculateAerospaceTrade(this.readAeroFormInput());
    if (!res.ok) {
      this.showError("aero-error", res.reason);
      return;
    }
    this.lastAeroResult = res;
    this.renderAeroOutput();
  }

  recalculateRental() {
    this.clearError("rental-error");
    const res = this.calculateRentalCashflow(this.readRentalFormInput());
    if (!res.ok) {
      this.showError("rental-error", res.reason);
      return;
    }
    this.lastRentalResult = res;
    this.renderRentalOutput();
  }

  renderAll() {
    this.renderTabs();
    this.renderGpuOutput();
    this.renderAeroOutput();
    this.renderRentalOutput();
    this.renderVaultStatus();
    this.renderWorkbench();
  }

  renderTabs() {
    for (const tab of ["gpu", "aerospace", "rental_housing"]) {
      const panel = this.byId(`panel-${tab}`);
      const btn = this.byId(`tab-btn-${tab}`);
      const active = this.activeTab === tab;
      if (panel) {
        panel.hidden = !active;
      }
      if (btn) {
        btn.setAttribute("aria-selected", active ? "true" : "false");
        btn.className = active ? "tab-btn is-active" : "tab-btn";
      }
    }
  }

  renderGpuOutput() {
    const r = this.lastGpuResult;
    if (!r || !r.ok) {
      return;
    }
    this.setText("gpu-out-power", `${r.monthlyPowerFormatted} (${r.monthlyKwh} kWh/mo)`);
    this.setText("gpu-out-cloud", `${r.monthlyCloudFormatted}/mo`);
    this.setText("gpu-out-savings", `${r.monthlyNetSavingsFormatted}/mo`);
    this.setText("gpu-out-breakeven", r.breakEvenMonths === null ? "Never (cloud cheaper)" : `${r.breakEvenMonths} months`);
    this.setText("gpu-out-horizon", `${r.horizonNetSavingsFormatted} (${r.inputs.horizonMonths}m net)`);
    this.setText("gpu-out-per-million", `$${r.effectiveLocalUsdPerMillion} / 1M local tokens`);
    this.setText("gpu-out-recommendation", r.recommendation);
    this.renderGpuChart(r);
  }

  renderGpuChart(r) {
    const host = this.byId("gpu-chart");
    if (!host || !r.curvePoints?.length) {
      return;
    }
    const maxY = Math.max(100, ...r.curvePoints.map((p) => Math.max(p.localUsd, p.cloudUsd)));
    const maxX = Math.max(1, r.inputs.horizonMonths);
    const w = 520;
    const h = 190;
    const padL = 56;
    const padR = 16;
    const padT = 18;
    const padB = 30;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const sx = (m) => (padL + (m / maxX) * plotW).toFixed(1);
    const sy = (usd) => (padT + plotH - (usd / maxY) * plotH).toFixed(1);

    const localPts = r.curvePoints.map((p) => `${sx(p.month)},${sy(p.localUsd)}`).join(" ");
    const cloudPts = r.curvePoints.map((p) => `${sx(p.month)},${sy(p.cloudUsd)}`).join(" ");

    host.textContent = "";
    const note = this.doc.createElement("p");
    note.className = "chart-caption";
    note.textContent = `Cumulative TCO (0 to ${maxX} months): Local ${r.horizonLocalTcoFormatted} vs Cloud ${r.horizonCloudTcoFormatted}`;

    if (typeof this.doc.createElementNS === "function") {
      const svgNS = "http://www.w3.org/2000/svg";
      const svg = this.doc.createElementNS(svgNS, "svg");
      svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
      svg.setAttribute("role", "img");
      svg.setAttribute("aria-label", note.textContent);
      svg.setAttribute("class", "tco-svg");

      const makeEl = (tag, attrs, text) => {
        const node = this.doc.createElementNS(svgNS, tag);
        for (const [k, v] of Object.entries(attrs)) {
          node.setAttribute(k, String(v));
        }
        if (text !== undefined) {
          node.textContent = text;
        }
        return node;
      };

      svg.append(makeEl("line", { x1: padL, y1: padT, x2: padL, y2: padT + plotH, stroke: "#94a3b8", "stroke-width": 1 }));
      svg.append(makeEl("line", { x1: padL, y1: padT + plotH, x2: w - padR, y2: padT + plotH, stroke: "#94a3b8", "stroke-width": 1 }));
      svg.append(makeEl("polyline", { fill: "none", stroke: "#0d4f8b", "stroke-width": 2.5, points: localPts }));
      svg.append(makeEl("polyline", { fill: "none", stroke: "#b45309", "stroke-width": 2.5, "stroke-dasharray": "6 4", points: cloudPts }));
      svg.append(makeEl("text", { x: padL - 6, y: padT + 4, "text-anchor": "end", class: "svg-label" }, MissionMath.money(maxY)));
      svg.append(makeEl("text", { x: padL - 6, y: padT + plotH, "text-anchor": "end", class: "svg-label" }, "$0"));
      svg.append(makeEl("text", { x: padL, y: h - 8, "text-anchor": "start", class: "svg-label" }, "Mo 0"));
      svg.append(makeEl("text", { x: w - padR, y: h - 8, "text-anchor": "end", class: "svg-label" }, `Mo ${maxX}`));
      host.append(svg, note);
    } else {
      host.append(note);
    }
  }

  renderAeroOutput() {
    const r = this.lastAeroResult;
    if (!r || !r.ok) {
      return;
    }
    if (r.mode === "propulsion") {
      this.setText("aero-out-primary", `${r.deltaVMs} m/s delta-v`);
      this.setText("aero-out-secondary", `Mass Ratio ${r.massRatio} | Propellant ${r.propellantMassFractionPct}% (${r.propellantMassKg} kg)`);
      this.setText("aero-out-verdict", r.verdict);
    } else {
      this.setText("aero-out-primary", `Deflection ${r.maxDeflectionMm} mm (${r.deflectionRatioLabel})`);
      this.setText("aero-out-secondary", `Max Stress ${r.maxBendingStressMpa} MPa | Safety Factor ${r.safetyFactor}`);
      this.setText("aero-out-verdict", r.verdict);
    }
  }

  renderRentalOutput() {
    const r = this.lastRentalResult;
    if (!r || !r.ok) {
      return;
    }
    this.setText("rental-out-loan", `${r.financedLoanFormatted} (incl. ${r.upfrontFeePct}% fee: ${r.upfrontFeeFormatted})`);
    this.setText("rental-out-outflow", `${r.totalMonthlyOutflowFormatted}/mo (P&I ${r.monthlyPrincipalInterestFormatted} + PMI ${r.monthlyPmiFormatted})`);
    this.setText("rental-out-cashflow", `${r.monthlyNetCashflowFormatted}/mo`);
    this.setText("rental-out-verdict", r.verdict);
  }

  renderVaultStatus() {
    if (this.privateBudgetCapUsd === null) {
      this.setText("vault-status", "No private budget cap set (optional). Values entered here never leave your browser.");
    } else {
      const code = this.privateCodename ? ` for "${this.privateCodename}"` : "";
      this.setText("vault-status", `Private cap locked${code} (${MissionMath.money(this.privateBudgetCapUsd)}). Agents receive only band status, never your raw cap.`);
    }
  }

  renderWorkbench() {
    this.setText("workbench-version", `v${this.version}`);
    this.setText("staged-count", String(this.stagedScenarios.length));
    this.setText("sealed-count", String(this.sealedStudies.length));

    const stagedList = this.byId("staged-list");
    if (stagedList) {
      stagedList.textContent = "";
      if (this.stagedScenarios.length === 0) {
        const empty = this.doc.createElement("li");
        empty.className = "empty-row";
        empty.textContent = "No scenarios staged yet. Run any calculator above or ask the assistant to stage a comparison.";
        stagedList.append(empty);
      } else {
        for (const s of this.stagedScenarios) {
          const li = this.doc.createElement("li");
          li.className = "scenario-row";
          const title = this.doc.createElement("strong");
          title.textContent = `${s.id}: ${s.label}`;
          const meta = this.doc.createElement("span");
          meta.className = "row-meta";
          meta.textContent = ` — ${s.headlineMetric} (${MissionMath.money(s.estimatedCapitalUsd)} capex)`;
          const removeBtn = this.doc.createElement("button");
          removeBtn.type = "button";
          removeBtn.className = "btn-inline";
          removeBtn.textContent = "Remove";
          removeBtn.addEventListener("click", () => {
            this.removeScenario(s.id);
          });
          li.append(title, meta, removeBtn);
          stagedList.append(li);
        }
      }
    }

    const ledgerList = this.byId("sealed-list");
    if (ledgerList) {
      ledgerList.textContent = "";
      if (this.sealedStudies.length === 0) {
        const empty = this.doc.createElement("li");
        empty.className = "empty-row";
        empty.textContent = "No sealed trade studies in this session yet.";
        ledgerList.append(empty);
      } else {
        for (const record of this.sealedStudies) {
          const li = this.doc.createElement("li");
          li.className = record.status === "revoked" ? "ledger-row is-revoked" : "ledger-row";
          const header = this.doc.createElement("strong");
          header.textContent = `${record.receiptCode} [${record.status.toUpperCase()}] — ${record.studyTitle}`;
          const detail = this.doc.createElement("div");
          detail.className = "row-meta";
          detail.textContent = `Author: ${record.authorLabel} | Scenarios: ${record.scenarioCount} | Total Capital: ${record.totalCapitalFormatted}`;
          const hash = this.doc.createElement("code");
          hash.className = "seal-hash";
          hash.textContent = `SHA-256: ${record.sha256Seal}`;
          li.append(header, detail, hash);
          ledgerList.append(li);
        }
      }
    }
  }
}

export class App {
  static page = new WorkbenchPage(document);
}
