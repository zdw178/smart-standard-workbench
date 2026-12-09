import type { CostComparison, CostParams, StandardCostEval, StandardDoc } from '../types/domain';

function round2(n: number): number {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

export function evaluateStandardCostClient(
  standard: StandardDoc,
  params: CostParams
): StandardCostEval {
  const annualTons = Math.max(1, Number(params.annualTons) || 20000);
  const batchSizeTons = Math.max(1, Number(params.batchSizeTons) || 10);
  const batchesPerYear = annualTons / batchSizeTons;

  const rawMilkPricePerTon = Number(params.rawMilkPricePerTon) || 4100;
  const labTestUnitCost = Number(params.labTestUnitCost) || 180;
  const packagingBasePerTon = Number(params.packagingBasePerTon) || 650;
  const energyBasePerTon = Number(params.energyBasePerTon) || 200;
  const defectRateBaselinePct = Number(params.defectRateBaselinePct) || 0.45;
  const wholesalePrice = Number(params.productWholesalePricePerTon) || 11000;

  const profile = standard.costProfile;
  const rawPriceFactor = rawMilkPricePerTon / 4150;
  const rawMaterialPerTon = round2(
    rawMilkPricePerTon + (profile.rawMaterialDeltaPerTon || 0) * rawPriceFactor
  );

  const labFeePerBatch =
    (profile.samplesPerBatch || 5) * labTestUnitCost + (profile.extraLabFeePerBatch || 0);
  const annualLabCost = labFeePerBatch * batchesPerYear + (profile.thirdPartyAuditMonthly || 0) * 12;
  const testingPerTon = round2(annualLabCost / annualTons);

  const packagingPerTon = packagingBasePerTon * (profile.packagingMultiplier || 1);
  const energyPerTon = energyBasePerTon * (profile.energyMultiplier || 1);
  const coldChainPerTon = profile.coldChainExtraPerTon || 0;
  const effectiveScrapRatePct = Math.max(
    0.05,
    defectRateBaselinePct + (profile.extraScrapRatePct || 0)
  );
  const scrapLossPerTon = (effectiveScrapRatePct / 100) * wholesalePrice;
  const processPerTon = round2(packagingPerTon + energyPerTon + coldChainPerTon + scrapLossPerTon);

  const riskPerTon = round2(profile.complianceRiskBufferPerTon || 0);
  const totalPerTon = round2(rawMaterialPerTon + testingPerTon + processPerTon + riskPerTon);
  const annualTotal = round2(totalPerTon * annualTons);

  return {
    standardId: standard.id,
    standardCode: standard.code,
    standardName: standard.name,
    shortLabel: standard.shortLabel,
    tier: standard.tier,
    batchesPerYear: round2(batchesPerYear),
    effectiveScrapRatePct: round2(effectiveScrapRatePct),
    complianceRiskScore: profile.complianceRiskScore ?? 30,
    perTon: {
      rawMaterial: rawMaterialPerTon,
      testing: testingPerTon,
      process: processPerTon,
      risk: riskPerTon,
      total: totalPerTon,
    },
    perTonBreakdown: {
      packaging: round2(packagingPerTon),
      energy: round2(energyPerTon),
      coldChain: round2(coldChainPerTon),
      scrapLoss: round2(scrapLossPerTon),
      labPerBatch: round2(labFeePerBatch),
    },
    annual: {
      rawMaterial: round2(rawMaterialPerTon * annualTons),
      testing: round2(testingPerTon * annualTons),
      process: round2(processPerTon * annualTons),
      risk: round2(riskPerTon * annualTons),
      total: annualTotal,
    },
    rawMaterialNote: profile.rawMaterialNote || '',
  };
}

export function compareStandardCostsClient(
  baselineStd: StandardDoc,
  targetStd: StandardDoc,
  params: CostParams
): CostComparison {
  const baseEval = evaluateStandardCostClient(baselineStd, params);
  const targetEval = evaluateStandardCostClient(targetStd, params);
  const annualTons = Math.max(1, Number(params.annualTons) || 20000);
  const wholesalePrice = Math.max(1, Number(params.productWholesalePricePerTon) || 11000);

  const deltaPerTon = {
    rawMaterial: round2(targetEval.perTon.rawMaterial - baseEval.perTon.rawMaterial),
    testing: round2(targetEval.perTon.testing - baseEval.perTon.testing),
    process: round2(targetEval.perTon.process - baseEval.perTon.process),
    risk: round2(targetEval.perTon.risk - baseEval.perTon.risk),
    total: round2(targetEval.perTon.total - baseEval.perTon.total),
  };

  const deltaAnnual = {
    rawMaterial: round2(targetEval.annual.rawMaterial - baseEval.annual.rawMaterial),
    testing: round2(targetEval.annual.testing - baseEval.annual.testing),
    process: round2(targetEval.annual.process - baseEval.annual.process),
    risk: round2(targetEval.annual.risk - baseEval.annual.risk),
    total: round2(targetEval.annual.total - baseEval.annual.total),
  };

  const drivers = [
    {
      key: 'rawMaterial',
      label: '原料与配方成本',
      deltaPerTon: deltaPerTon.rawMaterial,
      deltaAnnual: deltaAnnual.rawMaterial,
    },
    {
      key: 'testing',
      label: '检验检测成本',
      deltaPerTon: deltaPerTon.testing,
      deltaAnnual: deltaAnnual.testing,
    },
    {
      key: 'process',
      label: '工艺包材与冷链损耗',
      deltaPerTon: deltaPerTon.process,
      deltaAnnual: deltaAnnual.process,
    },
    {
      key: 'risk',
      label: '合规风险缓冲',
      deltaPerTon: deltaPerTon.risk,
      deltaAnnual: deltaAnnual.risk,
    },
  ].sort((a, b) => Math.abs(b.deltaPerTon) - Math.abs(a.deltaPerTon));

  const requiredPricePremiumPct = round2((deltaPerTon.total / wholesalePrice) * 100);
  const marginImpactPct = round2((deltaPerTon.total / Math.max(1, baseEval.perTon.total)) * 100);

  const volumeScenarios = [0.5, 1, 1.5, 2.5].map((mult) => {
    const tons = Math.round((annualTons * mult) / 500) * 500 || Math.round(annualTons * mult);
    const p = { ...params, annualTons: tons };
    const b = evaluateStandardCostClient(baselineStd, p);
    const t = evaluateStandardCostClient(targetStd, p);
    return {
      tons,
      deltaPerTon: round2(t.perTon.total - b.perTon.total),
      deltaAnnualWan: round2((t.annual.total - b.annual.total) / 10000),
    };
  });

  return {
    baseline: baseEval,
    target: targetEval,
    deltaPerTon,
    deltaAnnual,
    deltaAnnualWan: round2(deltaAnnual.total / 10000),
    requiredPricePremiumPct,
    marginImpactPct,
    drivers,
    volumeScenarios,
  };
}

export function formatMoney(n: number, showSign = false): string {
  const abs = Math.abs(n).toLocaleString('zh-CN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 1,
  });
  if (n < 0) return `-${abs}`;
  if (showSign && n > 0) return `+${abs}`;
  return abs;
}

export function formatWan(yuan: number, showSign = false): string {
  const wan = yuan / 10000;
  const abs = Math.abs(wan).toLocaleString('zh-CN', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
  if (wan < 0) return `-${abs} 万元`;
  if (showSign && wan > 0) return `+${abs} 万元`;
  return `${abs} 万元`;
}
