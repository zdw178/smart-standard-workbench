import test from 'node:test';
import assert from 'node:assert/strict';
import { SCENARIOS } from '../shared/scenarios.mjs';
import {
  buildPresetClauseSelections,
  compareStandardCosts,
  evaluateHybridPlan,
} from '../shared/costEngine.mjs';

test('所有预置场景的四维成本权重之和严格等于 1.000', () => {
  for (const sc of SCENARIOS) {
    const sums = { rawMaterial: 0, testing: 0, process: 0, risk: 0 };
    for (const c of sc.clauses) {
      assert.ok(c.costWeights, `${sc.id}/${c.id} 缺少 costWeights`);
      sums.rawMaterial += c.costWeights.rawMaterial;
      sums.testing += c.costWeights.testing;
      sums.process += c.costWeights.process;
      sums.risk += c.costWeights.risk;
    }
    for (const dim of ['rawMaterial', 'testing', 'process', 'risk']) {
      assert.ok(
        Math.abs(sums[dim] - 1) < 1e-6,
        `${sc.id} 的 ${dim} 权重之和应为 1，实测为 ${sums[dim]}`
      );
    }
  }
});

test('数学守恒：全选基准 === 基准标准，全选目标 === 目标标准（误差 < 0.02 元/吨）', () => {
  for (const sc of SCENARIOS) {
    const base = sc.standards.find((s) => s.id === sc.defaultBaselineId);
    const target = sc.standards.find((s) => s.id === sc.defaultTargetId);
    const comp = compareStandardCosts(base, target, sc.defaultParams);

    const allBaseSel = buildPresetClauseSelections(sc, 'all_baseline', base.id, target.id);
    const hybridBase = evaluateHybridPlan(sc, sc.standards, base, target, allBaseSel, sc.defaultParams);
    assert.equal(hybridBase.isActive, false);
    assert.ok(Math.abs(hybridBase.perTon.total - comp.baseline.perTon.total) < 0.02);
    assert.ok(Math.abs(hybridBase.deltaPerTonVsBaseline.total) < 0.02);

    const allTargetSel = buildPresetClauseSelections(sc, 'all_target', base.id, target.id);
    const hybridTarget = evaluateHybridPlan(sc, sc.standards, base, target, allTargetSel, sc.defaultParams);
    assert.equal(hybridTarget.isActive, false);
    assert.ok(Math.abs(hybridTarget.perTon.total - comp.target.perTon.total) < 0.02);
    assert.ok(Math.abs(hybridTarget.savingPerTonVsTarget) < 0.02);
  }
});

test('推荐商务折中方案可显著降本且单项立省加总严格等于总立省额', () => {
  const sc = SCENARIOS[0]; // pasteurized-milk
  const base = sc.standards.find((s) => s.id === sc.defaultBaselineId);
  const target = sc.standards.find((s) => s.id === sc.defaultTargetId);
  const recSel = buildPresetClauseSelections(sc, 'recommended', base.id, target.id);
  const hybrid = evaluateHybridPlan(sc, sc.standards, base, target, recSel, sc.defaultParams);

  assert.equal(hybrid.isActive, true);
  assert.ok(hybrid.compromisedClauses.length >= 4, '推荐方案应至少松动 4 条非食安底线条款');
  assert.ok(hybrid.savingAnnualWanVsTarget > 800, `低温鲜奶推荐折中方案年立省应超 800 万，实测 ${hybrid.savingAnnualWanVsTarget} 万`);

  const sumClauseSavingPerTon = hybrid.clauseImpacts.reduce(
    (acc, item) => acc + item.savingPerTonVsTarget,
    0
  );
  assert.ok(
    Math.abs(sumClauseSavingPerTon - hybrid.savingPerTonVsTarget) < 0.1,
    `条款立省加总(${sumClauseSavingPerTon}) 与总立省(${hybrid.savingPerTonVsTarget}) 偏差过大`
  );
});

test('调整年产量与奶价滑块参数后守恒关系依然成立', () => {
  const sc = SCENARIOS[0];
  const base = sc.standards.find((s) => s.id === sc.defaultBaselineId);
  const target = sc.standards.find((s) => s.id === sc.defaultTargetId);
  const customParams = { ...sc.defaultParams, annualTons: 50000, rawMilkPricePerTon: 4600, labTestUnitCost: 260 };

  const comp = compareStandardCosts(base, target, customParams);
  const recSel = buildPresetClauseSelections(sc, 'recommended', base.id, target.id);
  const hybrid = evaluateHybridPlan(sc, sc.standards, base, target, recSel, customParams);

  assert.ok(
    Math.abs(hybrid.deltaPerTonVsBaseline.total + hybrid.savingPerTonVsTarget - comp.deltaPerTon.total) < 0.05
  );
});
