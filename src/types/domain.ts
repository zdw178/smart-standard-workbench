export type StandardTier = 'national' | 'industry' | 'enterprise' | 'customer' | 'custom';

export interface CostProfile {
  rawMaterialDeltaPerTon: number;
  rawMaterialNote?: string;
  samplesPerBatch: number;
  extraLabFeePerBatch: number;
  thirdPartyAuditMonthly: number;
  packagingMultiplier: number;
  energyMultiplier: number;
  coldChainExtraPerTon: number;
  extraScrapRatePct: number;
  complianceRiskScore: number;
  complianceRiskBufferPerTon: number;
}

export interface StandardDoc {
  id: string;
  code: string;
  name: string;
  shortLabel: string;
  tier: StandardTier;
  tierLabel: string;
  version: string;
  effectiveDate: string;
  applicableProducts: string[];
  sourceType: 'preset' | 'uploaded';
  fileName?: string;
  uploadedAt?: string;
  charCount?: number;
  extractedMetrics?: Array<{
    item: string;
    value: string;
    dimension: string;
    snippet: string;
  }>;
  costProfile: CostProfile;
  fullTextExcerpt: string;
}

export interface ClauseValue {
  display: string;
  strictness: 'baseline' | 'stricter' | 'strictest' | 'unknown';
  citation: string;
  excerpt: string;
}

export interface ClauseCostWeights {
  rawMaterial: number;
  testing: number;
  process: number;
  risk: number;
}

export interface ClauseItem {
  id: string;
  dimension: '理化指标' | '微生物安全' | '工艺冷链' | '检验抽样';
  item: string;
  unit: string;
  method: string;
  costDriver: 'raw_material' | 'testing' | 'process' | 'risk';
  impactSummary: string;
  costWeights?: ClauseCostWeights;
  recommendedStdId?: string;
  negotiationTip?: string;
  values: Record<string, ClauseValue>;
}

export type ClauseSelectionMap = Record<string, string>;

export interface ClauseImpactItem {
  clauseId: string;
  dimension: ClauseItem['dimension'];
  item: string;
  selectedStdId: string;
  selectedStdCode: string;
  selectedStdLabel: string;
  selectedDisplay: string;
  targetDisplay: string;
  deltaPerTonVsBaseline: number;
  deltaAnnualVsBaseline: number;
  savingPerTonVsTarget: number;
  savingAnnualVsTarget: number;
  isCompromised: boolean;
}

export interface HybridPlanResult {
  isActive: boolean;
  perTon: {
    rawMaterial: number;
    testing: number;
    process: number;
    risk: number;
    total: number;
  };
  annual: {
    rawMaterial: number;
    testing: number;
    process: number;
    risk: number;
    total: number;
  };
  complianceRiskScore: number;
  deltaPerTonVsBaseline: {
    rawMaterial: number;
    testing: number;
    process: number;
    risk: number;
    total: number;
  };
  deltaAnnualVsBaseline: {
    rawMaterial: number;
    testing: number;
    process: number;
    risk: number;
    total: number;
  };
  deltaAnnualWanVsBaseline: number;
  savingPerTonVsTarget: number;
  savingAnnualVsTarget: number;
  savingAnnualWanVsTarget: number;
  savingPctOfTargetDelta: number;
  requiredPricePremiumPct: number;
  clauseImpacts: ClauseImpactItem[];
  compromisedClauses: ClauseImpactItem[];
  keptTargetClauses: ClauseImpactItem[];
}

export interface SavedNegotiationPlan {
  id: string;
  scenarioId: string;
  name: string;
  savedAt: string;
  baselineId: string;
  targetId: string;
  selections: ClauseSelectionMap;
  savingAnnualWan: number;
}

export interface CostParams {
  annualTons: number;
  batchSizeTons: number;
  rawMilkPricePerTon: number;
  labTestUnitCost: number;
  packagingBasePerTon: number;
  energyBasePerTon: number;
  defectRateBaselinePct: number;
  productWholesalePricePerTon: number;
}

export interface ParamMetaItem {
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
}

export interface ScenarioData {
  id: string;
  name: string;
  shortName: string;
  category: string;
  channel: string;
  process: string;
  summary: string;
  defaultBaselineId: string;
  defaultTargetId: string;
  defaultParams: CostParams;
  paramMeta: Record<keyof CostParams, ParamMetaItem>;
  recommendedQuestions: string[];
  standards: StandardDoc[];
  clauses: ClauseItem[];
}

export interface StandardCostEval {
  standardId: string;
  standardCode: string;
  standardName: string;
  shortLabel: string;
  tier: StandardTier;
  batchesPerYear: number;
  effectiveScrapRatePct: number;
  complianceRiskScore: number;
  perTon: {
    rawMaterial: number;
    testing: number;
    process: number;
    risk: number;
    total: number;
  };
  perTonBreakdown: {
    packaging: number;
    energy: number;
    coldChain: number;
    scrapLoss: number;
    labPerBatch: number;
  };
  annual: {
    rawMaterial: number;
    testing: number;
    process: number;
    risk: number;
    total: number;
  };
  rawMaterialNote: string;
}

export interface CostComparison {
  baseline: StandardCostEval;
  target: StandardCostEval;
  deltaPerTon: {
    rawMaterial: number;
    testing: number;
    process: number;
    risk: number;
    total: number;
  };
  deltaAnnual: {
    rawMaterial: number;
    testing: number;
    process: number;
    risk: number;
    total: number;
  };
  deltaAnnualWan: number;
  requiredPricePremiumPct: number;
  marginImpactPct: number;
  drivers: Array<{
    key: string;
    label: string;
    deltaPerTon: number;
    deltaAnnual: number;
  }>;
  volumeScenarios: Array<{
    tons: number;
    deltaPerTon: number;
    deltaAnnualWan: number;
  }>;
}

export interface AgentStep {
  id: string;
  tool: string;
  title: string;
  detail: string;
  status: 'done' | 'running';
  durationMs?: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  mode?: 'live_llm' | 'smart_engine';
  modelName?: string;
  steps?: AgentStep[];
}

export interface ModelConfigStatus {
  configured: boolean;
  provider: string;
  baseUrl: string;
  model: string;
  apiKeyMasked: string;
  port: number;
}
