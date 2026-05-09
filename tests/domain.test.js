import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeedData } from '../shared/mockData.js';
import { visibleWorkspaces } from '../shared/access.js';
import { runSimulation } from '../shared/simulation.js';
import { buildAnalytics } from '../shared/analytics.js';

test('tester sees only read-only workspaces plus sandbox and analytics', () => {
  const workspaces = visibleWorkspaces('tester').map((workspace) => workspace.id);
  assert.deepEqual(workspaces, ['dashboard', 'sandbox', 'analytics']);
});

test('simulation pipeline produces a wake word, intent, and response', () => {
  const data = createSeedData();
  const project = data.projects[0];
  const result = runSimulation({
    input: 'VoiceForge calibrate the pump and confirm safe mode',
    project,
    wakeWords: data.wakeWords,
    intents: data.intents,
    templates: data.templates,
  });

  assert.equal(result.success, true);
  assert.equal(result.intent?.id, 'intent-pump-calibrate');
  assert.match(result.response, /Calibration/);
  assert.ok(result.processingMs >= 1);
});

test('analytics summarize the seeded run history', () => {
  const data = createSeedData();
  const analytics = buildAnalytics(data.simulationRuns, data.projects);

  assert.equal(analytics.windowDays, 90);
  assert.equal(analytics.totalRuns, data.simulationRuns.length);
  assert.ok(analytics.topCommands.length > 0);
});
