// Pure deterministic engineering, compute-economics, rental property cashflow math, and FIPS 180-4 SHA-256 seals.
// Zero DOM access: shared identically by the browser page, action bridge, and Node tests.

import { MissionCatalog } from "./catalog.js";

const SHA256_K = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

export class MissionMath {
  static round(value, digits = 2) {
    const scale = 10 ** digits;
    return Math.round((value + Number.EPSILON) * scale) / scale;
  }

  static money(value) {
    const num = Number(value);
    const sign = num < 0 ? "-" : "";
    return `${sign}$${Math.abs(num).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  /**
   * Deterministic FIPS 180-4 SHA-256 hex digest (UTF-8 input).
   * Synchronous so confirmation checks and seals never race in browser or Node tests.
   */
  static sha256Hex(text) {
    const bytes = new TextEncoder().encode(String(text));
    const bitLen = bytes.length * 8;
    const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
    const padded = new Uint8Array(paddedLen);
    padded.set(bytes);
    padded[bytes.length] = 0x80;
    const view = new DataView(padded.buffer);
    view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
    view.setUint32(paddedLen - 4, bitLen >>> 0, false);

    let h0 = 0x6a09e667;
    let h1 = 0xbb67ae85;
    let h2 = 0x3c6ef372;
    let h3 = 0xa54ff53a;
    let h4 = 0x510e527f;
    let h5 = 0x9b05688c;
    let h6 = 0x1f83d9ab;
    let h7 = 0x5be0cd19;

    const w = new Uint32Array(64);
    for (let offset = 0; offset < paddedLen; offset += 64) {
      for (let i = 0; i < 16; i += 1) {
        w[i] = view.getUint32(offset + i * 4, false);
      }
      for (let i = 16; i < 64; i += 1) {
        const s0 = ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^ ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^ (w[i - 15] >>> 3);
        const s1 = ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^ ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }

      let a = h0;
      let b = h1;
      let c = h2;
      let d = h3;
      let e = h4;
      let f = h5;
      let g = h6;
      let h = h7;

      for (let i = 0; i < 64; i += 1) {
        const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
        const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;

        h = g;
        g = f;
        f = e;
        e = (d + temp1) >>> 0;
        d = c;
        c = b;
        b = a;
        a = (temp1 + temp2) >>> 0;
      }

      h0 = (h0 + a) >>> 0;
      h1 = (h1 + b) >>> 0;
      h2 = (h2 + c) >>> 0;
      h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0;
      h5 = (h5 + f) >>> 0;
      h6 = (h6 + g) >>> 0;
      h7 = (h7 + h) >>> 0;
    }

    return [h0, h1, h2, h3, h4, h5, h6, h7]
      .map((val) => val.toString(16).padStart(8, "0"))
      .join("");
  }

  static requireFiniteRange(value, field, label, min, max) {
    const num = Number(value);
    if (!Number.isFinite(num) || num < min || num > max) {
      return {
        ok: false,
        field,
        reason: `${label} must be between ${min} and ${max}.`,
      };
    }
    return { ok: true, value: num };
  }

  /**
   * Local GPU Rig vs. Cloud API Break-Even & TCO simulation.
   */
  static simulateGpuPayback(input) {
    const checks = [
      MissionMath.requireFiniteRange(input.capexUsd, "capexUsd", "Hardware Capex (USD)", 100, 250000),
      MissionMath.requireFiniteRange(input.loadWatts, "loadWatts", "Load Power (W)", 10, 10000),
      MissionMath.requireFiniteRange(input.idleWatts, "idleWatts", "Idle Power (W)", 0, 5000),
      MissionMath.requireFiniteRange(input.electricityRateUsdKwh, "electricityRateUsdKwh", "Electricity Rate (USD/kWh)", 0.01, 2.5),
      MissionMath.requireFiniteRange(input.activeHoursPerDay, "activeHoursPerDay", "Active Hours per Day", 0.5, 24),
      MissionMath.requireFiniteRange(input.monthlyMillionsTokens, "monthlyMillionsTokens", "Monthly Token Volume (millions)", 1, 50000),
      MissionMath.requireFiniteRange(input.cloudUsdPerMillionTokens, "cloudUsdPerMillionTokens", "Cloud Rate (USD/1M tokens)", 0.05, 500),
      MissionMath.requireFiniteRange(input.horizonMonths ?? 24, "horizonMonths", "Horizon (months)", 1, 120),
    ];
    for (const check of checks) {
      if (!check.ok) {
        return check;
      }
    }

    const capexUsd = Number(input.capexUsd);
    const loadWatts = Number(input.loadWatts);
    const idleWatts = Number(input.idleWatts);
    if (idleWatts > loadWatts) {
      return {
        ok: false,
        field: "idleWatts",
        reason: "Idle Power (W) cannot exceed Load Power (W).",
      };
    }
    const electricityRateUsdKwh = Number(input.electricityRateUsdKwh);
    const activeHoursPerDay = Number(input.activeHoursPerDay);
    const monthlyMillionsTokens = Number(input.monthlyMillionsTokens);
    const cloudUsdPerMillionTokens = Number(input.cloudUsdPerMillionTokens);
    const horizonMonths = Math.round(Number(input.horizonMonths ?? 24));

    const daysPerMonth = 30.4375;
    const idleHoursPerDay = 24 - activeHoursPerDay;
    const dailyKwh = (loadWatts * activeHoursPerDay + idleWatts * idleHoursPerDay) / 1000;
    const monthlyKwh = dailyKwh * daysPerMonth;
    const monthlyPowerUsd = monthlyKwh * electricityRateUsdKwh;
    const monthlyCloudUsd = monthlyMillionsTokens * cloudUsdPerMillionTokens;
    const monthlyNetSavingsUsd = monthlyCloudUsd - monthlyPowerUsd;

    const horizonLocalTcoUsd = capexUsd + monthlyPowerUsd * horizonMonths;
    const horizonCloudTcoUsd = monthlyCloudUsd * horizonMonths;
    const horizonNetSavingsUsd = horizonCloudTcoUsd - horizonLocalTcoUsd;
    const effectiveLocalUsdPerMillion = horizonLocalTcoUsd / (monthlyMillionsTokens * horizonMonths);

    const breaksEven = monthlyNetSavingsUsd > 0;
    const breakEvenMonths = breaksEven ? capexUsd / monthlyNetSavingsUsd : null;

    const points = [];
    const step = Math.max(1, Math.floor(horizonMonths / 12));
    for (let month = 0; month <= horizonMonths; month += step) {
      points.push({
        month,
        localUsd: MissionMath.round(capexUsd + monthlyPowerUsd * month, 2),
        cloudUsd: MissionMath.round(monthlyCloudUsd * month, 2),
      });
    }
    if (points[points.length - 1].month !== horizonMonths) {
      points.push({
        month: horizonMonths,
        localUsd: MissionMath.round(horizonLocalTcoUsd, 2),
        cloudUsd: MissionMath.round(horizonCloudTcoUsd, 2),
      });
    }

    let recommendation = "Cloud API is cheaper at this token volume and electricity rate.";
    if (breaksEven && breakEvenMonths <= horizonMonths) {
      recommendation = `Local GPU rig breaks even in ${MissionMath.round(breakEvenMonths, 1)} months and saves ${MissionMath.money(horizonNetSavingsUsd)} over ${horizonMonths} months.`;
    } else if (breaksEven) {
      recommendation = `Local GPU rig saves ${MissionMath.money(monthlyNetSavingsUsd)}/mo operationally, but break-even (${MissionMath.round(breakEvenMonths, 1)} mo) exceeds the ${horizonMonths}-month horizon.`;
    }

    return {
      ok: true,
      domain: "gpu",
      inputs: {
        capexUsd,
        loadWatts,
        idleWatts,
        electricityRateUsdKwh,
        activeHoursPerDay,
        monthlyMillionsTokens,
        cloudUsdPerMillionTokens,
        horizonMonths,
      },
      monthlyKwh: MissionMath.round(monthlyKwh, 1),
      monthlyPowerUsd: MissionMath.round(monthlyPowerUsd, 2),
      monthlyPowerFormatted: MissionMath.money(monthlyPowerUsd),
      monthlyCloudUsd: MissionMath.round(monthlyCloudUsd, 2),
      monthlyCloudFormatted: MissionMath.money(monthlyCloudUsd),
      monthlyNetSavingsUsd: MissionMath.round(monthlyNetSavingsUsd, 2),
      monthlyNetSavingsFormatted: MissionMath.money(monthlyNetSavingsUsd),
      breakEvenMonths: breakEvenMonths === null ? null : MissionMath.round(breakEvenMonths, 2),
      horizonLocalTcoUsd: MissionMath.round(horizonLocalTcoUsd, 2),
      horizonLocalTcoFormatted: MissionMath.money(horizonLocalTcoUsd),
      horizonCloudTcoUsd: MissionMath.round(horizonCloudTcoUsd, 2),
      horizonCloudTcoFormatted: MissionMath.money(horizonCloudTcoUsd),
      horizonNetSavingsUsd: MissionMath.round(horizonNetSavingsUsd, 2),
      horizonNetSavingsFormatted: MissionMath.money(horizonNetSavingsUsd),
      effectiveLocalUsdPerMillion: MissionMath.round(effectiveLocalUsdPerMillion, 3),
      recommendation,
      curvePoints: points,
    };
  }

  /**
   * Aerospace & Mechanical Trade Study: Tsiolkovsky propulsion or Euler-Bernoulli beam.
   */
  static calculateAerospaceTrade(input) {
    const mode = input.mode;
    if (mode !== "propulsion" && mode !== "beam") {
      return {
        ok: false,
        field: "mode",
        reason: 'Mode must be "propulsion" or "beam".',
      };
    }

    if (mode === "propulsion") {
      const checks = [
        MissionMath.requireFiniteRange(input.ispSeconds, "ispSeconds", "Specific Impulse Isp (s)", 50, 10000),
        MissionMath.requireFiniteRange(input.wetMassKg, "wetMassKg", "Initial Wet Mass (kg)", 0.5, 10000000),
        MissionMath.requireFiniteRange(input.dryMassKg, "dryMassKg", "Final Dry Mass (kg)", 0.1, 10000000),
      ];
      for (const check of checks) {
        if (!check.ok) {
          return check;
        }
      }
      const ispSeconds = Number(input.ispSeconds);
      const wetMassKg = Number(input.wetMassKg);
      const dryMassKg = Number(input.dryMassKg);
      if (dryMassKg >= wetMassKg) {
        return {
          ok: false,
          field: "dryMassKg",
          reason: "Final Dry Mass (kg) must be strictly less than Initial Wet Mass (kg).",
        };
      }
      let targetDeltaVMs = null;
      if (input.targetDeltaVMs !== undefined && input.targetDeltaVMs !== null && input.targetDeltaVMs !== "") {
        const targetCheck = MissionMath.requireFiniteRange(input.targetDeltaVMs, "targetDeltaVMs", "Target Delta-V (m/s)", 1, 50000);
        if (!targetCheck.ok) {
          return targetCheck;
        }
        targetDeltaVMs = targetCheck.value;
      }

      const g0 = MissionCatalog.LIMITS.standardGravityMs2;
      const exhaustVelocityMs = ispSeconds * g0;
      const massRatio = wetMassKg / dryMassKg;
      const propellantMassKg = wetMassKg - dryMassKg;
      const propellantMassFraction = propellantMassKg / wetMassKg;
      const deltaVMs = exhaustVelocityMs * Math.log(massRatio);
      const marginMs = targetDeltaVMs === null ? null : deltaVMs - targetDeltaVMs;
      const meetsTarget = targetDeltaVMs === null ? true : deltaVMs >= targetDeltaVMs;

      return {
        ok: true,
        domain: "aerospace",
        mode: "propulsion",
        inputs: {
          ispSeconds,
          wetMassKg,
          dryMassKg,
          targetDeltaVMs,
        },
        exhaustVelocityMs: MissionMath.round(exhaustVelocityMs, 2),
        massRatio: MissionMath.round(massRatio, 4),
        propellantMassKg: MissionMath.round(propellantMassKg, 2),
        propellantMassFractionPct: MissionMath.round(propellantMassFraction * 100, 2),
        deltaVMs: MissionMath.round(deltaVMs, 2),
        marginMs: marginMs === null ? null : MissionMath.round(marginMs, 2),
        meetsTarget,
        verdict: targetDeltaVMs === null
          ? `Stage achieves ${MissionMath.round(deltaVMs, 1)} m/s delta-v (mass ratio ${MissionMath.round(massRatio, 3)}).`
          : meetsTarget
            ? `PASS: ${MissionMath.round(deltaVMs, 1)} m/s meets target ${targetDeltaVMs} m/s (+${MissionMath.round(marginMs, 1)} m/s margin).`
            : `FAIL: ${MissionMath.round(deltaVMs, 1)} m/s is short of target ${targetDeltaVMs} m/s by ${MissionMath.round(Math.abs(marginMs), 1)} m/s.`,
      };
    }

    // mode === "beam"
    const supportType = input.supportType;
    if (supportType !== "cantilever" && supportType !== "simply_supported") {
      return {
        ok: false,
        field: "supportType",
        reason: 'Support type must be "cantilever" or "simply_supported".',
      };
    }
    const checks = [
      MissionMath.requireFiniteRange(input.spanMeters, "spanMeters", "Beam Span (m)", 0.05, 100),
      MissionMath.requireFiniteRange(input.pointLoadNewtons, "pointLoadNewtons", "Point Load (N)", 1, 5000000),
      MissionMath.requireFiniteRange(input.modulusGpa, "modulusGpa", "Elastic Modulus E (GPa)", 1, 1000),
      MissionMath.requireFiniteRange(input.inertiaCm4, "inertiaCm4", "Second Moment of Area I (cm^4)", 0.01, 5000000),
      MissionMath.requireFiniteRange(input.sectionModulusCm3, "sectionModulusCm3", "Section Modulus S (cm^3)", 0.01, 500000),
      MissionMath.requireFiniteRange(input.yieldStrengthMpa, "yieldStrengthMpa", "Yield Strength (MPa)", 10, 3000),
    ];
    for (const check of checks) {
      if (!check.ok) {
        return check;
      }
    }

    const L = Number(input.spanMeters);
    const F = Number(input.pointLoadNewtons);
    const EPa = Number(input.modulusGpa) * 1e9;
    const Im4 = Number(input.inertiaCm4) * 1e-8;
    const Sm3 = Number(input.sectionModulusCm3) * 1e-6;
    const yieldMpa = Number(input.yieldStrengthMpa);

    const maxMomentNm = supportType === "cantilever" ? F * L : (F * L) / 4;
    const maxDeflectionM = supportType === "cantilever"
      ? (F * L ** 3) / (3 * EPa * Im4)
      : (F * L ** 3) / (48 * EPa * Im4);
    const maxDeflectionMm = maxDeflectionM * 1000;
    const allowableDeflectionMm = (L * 1000) / MissionCatalog.LIMITS.maxDeflectionRatioDivisor;
    const deflectionRatioDivisor = maxDeflectionM > 0 ? L / maxDeflectionM : Infinity;
    const maxBendingStressMpa = (maxMomentNm / Sm3) / 1e6;
    const safetyFactor = yieldMpa / maxBendingStressMpa;

    const stiffnessPass = maxDeflectionMm <= allowableDeflectionMm;
    const strengthPass = safetyFactor >= MissionCatalog.LIMITS.minSafetyFactor;
    const overallPass = stiffnessPass && strengthPass;

    return {
      ok: true,
      domain: "aerospace",
      mode: "beam",
      inputs: {
        supportType,
        spanMeters: L,
        pointLoadNewtons: F,
        modulusGpa: Number(input.modulusGpa),
        inertiaCm4: Number(input.inertiaCm4),
        sectionModulusCm3: Number(input.sectionModulusCm3),
        yieldStrengthMpa: yieldMpa,
      },
      maxMomentNm: MissionMath.round(maxMomentNm, 2),
      maxDeflectionMm: MissionMath.round(maxDeflectionMm, 3),
      allowableDeflectionMm: MissionMath.round(allowableDeflectionMm, 3),
      deflectionRatioLabel: `L/${Math.round(deflectionRatioDivisor)}`,
      maxBendingStressMpa: MissionMath.round(maxBendingStressMpa, 2),
      safetyFactor: MissionMath.round(safetyFactor, 2),
      stiffnessPass,
      strengthPass,
      overallPass,
      verdict: overallPass
        ? `PASS: Deflection ${MissionMath.round(maxDeflectionMm, 2)} mm (<= ${MissionMath.round(allowableDeflectionMm, 2)} mm L/300) and FoS ${MissionMath.round(safetyFactor, 2)} (>= 2.0).`
        : `FAIL: ${!stiffnessPass ? `Deflection ${MissionMath.round(maxDeflectionMm, 2)} mm exceeds L/300 limit (${MissionMath.round(allowableDeflectionMm, 2)} mm). ` : ""}${!strengthPass ? `Safety factor ${MissionMath.round(safetyFactor, 2)} is below 2.0.` : ""}`.trim(),
    };
  }

  /**
   * Rental Property Mortgage & Cashflow Underwriter (Conventional, FHA, and Investor DSCR programs).
   */
  static calculateRentalCashflow(input) {
    const program = input.loanProgram;
    if (program !== "conventional" && program !== "fha" && program !== "investor_dscr") {
      return {
        ok: false,
        field: "loanProgram",
        reason: 'Loan program must be "conventional", "fha", or "investor_dscr".',
      };
    }
    const checks = [
      MissionMath.requireFiniteRange(input.purchasePriceUsd, "purchasePriceUsd", "Purchase Price (USD)", 50000, 5000000),
      MissionMath.requireFiniteRange(input.downPaymentPct, "downPaymentPct", "Down Payment (%)", 0, 80),
      MissionMath.requireFiniteRange(input.annualRatePct, "annualRatePct", "Annual Interest Rate (%)", 0.5, 18),
      MissionMath.requireFiniteRange(input.termYears ?? 30, "termYears", "Loan Term (years)", 5, 40),
      MissionMath.requireFiniteRange(input.monthlyRentUsd, "monthlyRentUsd", "Monthly Gross Rent (USD)", 0, 25000),
      MissionMath.requireFiniteRange(input.monthlyTaxInsuranceHoaUsd, "monthlyTaxInsuranceHoaUsd", "Monthly Tax + Insurance + HOA (USD)", 0, 10000),
      MissionMath.requireFiniteRange(input.monthlyMaintenanceReserveUsd ?? 200, "monthlyMaintenanceReserveUsd", "Monthly Maintenance Reserve (USD)", 0, 5000),
    ];
    for (const check of checks) {
      if (!check.ok) {
        return check;
      }
    }

    const price = Number(input.purchasePriceUsd);
    const downPct = Number(input.downPaymentPct);
    const annualRatePct = Number(input.annualRatePct);
    const termYears = Math.round(Number(input.termYears ?? 30));
    const rent = Number(input.monthlyRentUsd);
    const escrows = Number(input.monthlyTaxInsuranceHoaUsd);
    const maint = Number(input.monthlyMaintenanceReserveUsd ?? 200);

    let upfrontFeePct = 0;
    let annualMipPct = 0;
    if (program === "conventional") {
      upfrontFeePct = 0;
      annualMipPct = downPct < 20 ? 0.5 : 0;
    } else if (program === "fha") {
      upfrontFeePct = 1.75;
      annualMipPct = 0.55;
    } else if (program === "investor_dscr") {
      upfrontFeePct = 1.5;
      annualMipPct = 0;
    }

    const downPaymentUsd = price * (downPct / 100);
    const baseLoanUsd = price - downPaymentUsd;
    const upfrontFeeUsd = baseLoanUsd * (upfrontFeePct / 100);
    const financedLoanUsd = baseLoanUsd + upfrontFeeUsd;

    const r = (annualRatePct / 100) / 12;
    const n = termYears * 12;
    const monthlyPI = financedLoanUsd * ((r * (1 + r) ** n) / (((1 + r) ** n) - 1));
    const monthlyPmiUsd = (financedLoanUsd * (annualMipPct / 100)) / 12;
    const totalMonthlyOutflowUsd = monthlyPI + monthlyPmiUsd + escrows + maint;
    const monthlyNetCashflowUsd = rent - totalMonthlyOutflowUsd;

    // First-year principal amortization paid down
    let balance = financedLoanUsd;
    let year1PrincipalUsd = 0;
    for (let m = 0; m < 12; m += 1) {
      const interest = balance * r;
      const principal = monthlyPI - interest;
      year1PrincipalUsd += principal;
      balance -= principal;
    }

    return {
      ok: true,
      domain: "rental_housing",
      inputs: {
        purchasePriceUsd: price,
        downPaymentPct: downPct,
        annualRatePct,
        termYears,
        loanProgram: program,
        monthlyRentUsd: rent,
        monthlyTaxInsuranceHoaUsd: escrows,
        monthlyMaintenanceReserveUsd: maint,
      },
      downPaymentUsd: MissionMath.round(downPaymentUsd, 2),
      downPaymentFormatted: MissionMath.money(downPaymentUsd),
      upfrontFeePct,
      upfrontFeeUsd: MissionMath.round(upfrontFeeUsd, 2),
      upfrontFeeFormatted: MissionMath.money(upfrontFeeUsd),
      monthlyPmiUsd: MissionMath.round(monthlyPmiUsd, 2),
      monthlyPmiFormatted: MissionMath.money(monthlyPmiUsd),
      financedLoanUsd: MissionMath.round(financedLoanUsd, 2),
      financedLoanFormatted: MissionMath.money(financedLoanUsd),
      monthlyPrincipalInterestUsd: MissionMath.round(monthlyPI, 2),
      monthlyPrincipalInterestFormatted: MissionMath.money(monthlyPI),
      totalMonthlyOutflowUsd: MissionMath.round(totalMonthlyOutflowUsd, 2),
      totalMonthlyOutflowFormatted: MissionMath.money(totalMonthlyOutflowUsd),
      monthlyNetCashflowUsd: MissionMath.round(monthlyNetCashflowUsd, 2),
      monthlyNetCashflowFormatted: MissionMath.money(monthlyNetCashflowUsd),
      year1PrincipalPaydownUsd: MissionMath.round(year1PrincipalUsd, 2),
      year1PrincipalPaydownFormatted: MissionMath.money(year1PrincipalUsd),
      verdict: monthlyNetCashflowUsd >= 0
        ? `Positive monthly cashflow of ${MissionMath.money(monthlyNetCashflowUsd)} after P&I, mortgage insurance, taxes/insurance, and maintenance reserve.`
        : `Monthly out-of-pocket gap of ${MissionMath.money(Math.abs(monthlyNetCashflowUsd))} (offset by ${MissionMath.money(year1PrincipalUsd)} Year-1 principal paydown).`,
    };
  }
}
