import { getLinkingURL } from 'expo-linking';

const SCENARIOS = ['loading', 'offline', 'empty'] as const;
export type Scenario = (typeof SCENARIOS)[number];

function readScenario(): Scenario | null {
  const query = getLinkingURL()?.split('?')[1]?.split('#')[0] ?? '';
  const value = new URLSearchParams(query).get('scenario');
  return SCENARIOS.find((s) => s === value) ?? null;
}

/** Open the app with ?scenario=loading, offline or empty to see that state without waiting for it. */
export const scenario = readScenario();
