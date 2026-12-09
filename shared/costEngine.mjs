/**
 * 确定性成本差异测算引擎（程序精确计算，不交由大模型估算）
 * 将不同标准下的条款差异，换算为 4 大维度的单吨、单批与年化成本账。
 */

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

/**
 * 计算单份标准在当前产线参数下的综合质量与标准执行成本
 */
export function evaluateStandardCost(standard, params) {
  const annualTons = Math.max(1, Number(params.annualTons) || 20000);
  const batchSizeTons = Math.max(1, Number(params.batchSizeTons) || 10);
  const batchesPerYear = annualTons / batchSizeTons;

  const rawMilkPricePerTon = Number(params.rawMilkPricePerTon) || 4100;
  const labTestUnitCost = Number(params.labTestUnitCost) || 180;
  const packagingBasePerTon = Number(params.packagingBasePerTon) || 650;
  const energyBasePerTon = Number(params.energyBasePerTon) || 200;
  const defectRateBaselinePct = Number(params.defectRateBaselinePct) || 0.45;
  const wholesalePrice = Number(params.productWholesalePricePerTon) || 11000;

  const profile = standard.costProfile || {
    rawMaterialDeltaPerTon: 0,
    samplesPerBatch: 6,
    extraLabFeePerBatch: 400,
    thirdPartyAuditMonthly: 0,
    packagingMultiplier: 1.0,
    energyMultiplier: 1.0,
    coldChainExtraPerTon: 50,
    extraScrapRatePct: 0,
    complianceRiskScore: 25,
    complianceRiskBufferPerTon: 30,
  };

  // 1. 原料与配方成本（元/吨）
  // 如果基准奶价变动，原料溢价按比例温和联动（反映行情波动）
  const rawPriceFactor = rawMilkPricePerTon / 4150;
  const rawMaterialPerTon = round2(
    rawMilkPricePerTon + (profile.rawMaterialDeltaPerTon || 0) * rawPriceFactor
  );

  // 2. 检验检测成本（元/吨）
  const labFeePerBatch =
    (profile.samplesPerBatch || 5) * labTestUnitCost + (profile.extraLabFeePerBatch || 0);
  const annualLabCost = labFeePerBatch * batchesPerYear + (profile.thirdPartyAuditMonthly || 0) * 12;
  const testingPerTon = round2(annualLabCost / annualTons);

  // 3. 工艺、包材、冷链与过程损耗（元/吨）
  const packagingPerTon = packagingBasePerTon * (profile.packagingMultiplier || 1);
  const energyPerTon = energyBasePerTon * (profile.energyMultiplier || 1);
  const coldChainPerTon = profile.coldChainExtraPerTon || 0;
  const effectiveScrapRatePct = Math.max(0.05, defectRateBaselinePct + (profile.extraScrapRatePct || 0));
  const scrapLossPerTon = (effectiveScrapRatePct / 100) * wholesalePrice;
  const processPerTon = round2(packagingPerTon + energyPerTon + coldChainPerTon + scrapLossPerTon);

  // 4. 合规风险与质量返工缓冲（元/吨）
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

/**
 * 对比“基准标准”与“目标标准”的成本差异
 */
export function compareStandardCosts(baselineStd, targetStd, params) {
  const baseEval = evaluateStandardCost(baselineStd, params);
  const targetEval = evaluateStandardCost(targetStd, params);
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

  // 按单吨增幅绝对值排序，找出前几大成本驱动项
  const drivers = [
    { key: 'rawMaterial', label: '原料与配方成本', deltaPerTon: deltaPerTon.rawMaterial, deltaAnnual: deltaAnnual.rawMaterial },
    { key: 'testing', label: '检验检测成本', deltaPerTon: deltaPerTon.testing, deltaAnnual: deltaAnnual.testing },
    { key: 'process', label: '工艺包材与冷链损耗', deltaPerTon: deltaPerTon.process, deltaAnnual: deltaAnnual.process },
    { key: 'risk', label: '合规风险缓冲', deltaPerTon: deltaPerTon.risk, deltaAnnual: deltaAnnual.risk },
  ].sort((a, b) => Math.abs(b.deltaPerTon) - Math.abs(a.deltaPerTon));

  const requiredPricePremiumPct = round2((deltaPerTon.total / wholesalePrice) * 100);
  const marginImpactPct = round2((deltaPerTon.total / Math.max(1, baseEval.perTon.total)) * 100);

  // 敏感性测算：不同年产量下的总差额
  const volumeScenarios = [0.5, 1, 1.5, 2.5].map((mult) => {
    const tons = Math.round((annualTons * mult) / 500) * 500 || Math.round(annualTons * mult);
    const p = { ...params, annualTons: tons };
    const b = evaluateStandardCost(baselineStd, p);
    const t = evaluateStandardCost(targetStd, p);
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
