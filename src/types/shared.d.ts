declare module '../../shared/scenarios.mjs' {
  import type { ScenarioData } from './domain';
  export const SCENARIOS: ScenarioData[];
  export function getScenarioById(id: string): ScenarioData;
}

declare module 'mammoth/mammoth.browser.min.js' {
  const mammoth: {
    extractRawText: (input: { arrayBuffer: ArrayBuffer }) => Promise<{ value: string }>;
  };
  export default mammoth;
}
