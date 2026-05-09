import { buildAnalytics } from '../shared/analytics.js';
import { allowedActions, roleLimits, visibleWorkspaces } from '../shared/access.js';
import { runSimulation } from '../shared/simulation.js';
import { createState } from './seed.js';
import { issueSecret, hashSecret } from './security.js';

const state = createState();

const clone = (value) => structuredClone(value);

const recent = (items, count = 10) => clone(items.slice(0, count));

const addAuditEvent = (event) => {
  state.auditEvents.unshift({
    id: `audit-${Date.now()}`,
    timestamp: new Date().toISOString(),
    before: null,
    after: null,
    ...event,
  });

  state.auditEvents = state.auditEvents.slice(0, 50);
};

const findProject = (projectId) => state.projects.find((project) => project.id === projectId) ?? state.projects[0];

export function getBootstrap(role = 'developer') {
  const analytics = buildAnalytics(state.simulationRuns, state.projects);

  return {
    role,
    limits: roleLimits[role] ?? roleLimits.developer,
    visibleWorkspaces: visibleWorkspaces(role),
    actionMatrix: Object.fromEntries(
      visibleWorkspaces(role).map((workspace) => [workspace.id, allowedActions(role, workspace.id)]),
    ),
    organization: clone(state.organization),
    projects: clone(state.projects),
    wakeWords: clone(state.wakeWords),
    intents: clone(state.intents),
    templates: clone(state.templates),
    apiTokens: state.apiTokens.map(({ secretHash, ...token }) => ({
      ...token,
      secretHashPreview: `${secretHash.slice(0, 8)}…${secretHash.slice(-6)}`,
    })),
    jobs: clone(state.jobs),
    auditEvents: recent(state.auditEvents, 8),
    simulations: recent(state.simulationRuns, 8),
    analytics,
  };
}

export function listProjects() {
  return clone(state.projects);
}

export function listWakeWords() {
  return clone(state.wakeWords);
}

export function listIntents() {
  return clone(state.intents);
}

export function listTemplates() {
  return clone(state.templates);
}

export function listAuditEvents() {
  return clone(state.auditEvents);
}

export function listJobs() {
  return clone(state.jobs);
}

export function listAnalytics() {
  return buildAnalytics(state.simulationRuns, state.projects);
}

export function listSimulations() {
  return clone(state.simulationRuns);
}

export function createSimulation(input, projectId, actor = 'developer') {
  const project = findProject(projectId);
  const simulation = runSimulation({
    input,
    project,
    wakeWords: state.wakeWords,
    intents: state.intents,
    templates: state.templates,
  });

  state.simulationRuns.unshift(simulation);
  addAuditEvent({
    actor,
    action: 'simulation.ran',
    resource: simulation.id,
    before: null,
    after: {
      projectId: simulation.projectId,
      confidence: simulation.intent?.confidence ?? 0,
      success: simulation.success,
    },
  });

  return simulation;
}

export function createToken({ projectId, label, expiresInDays = 30, actor = 'administrator' }) {
  const secret = issueSecret(projectId);
  const record = {
    id: `token-${Date.now()}`,
    projectId,
    label,
    expiresAt: new Date(Date.now() + expiresInDays * 24 * 60 * 60 * 1000).toISOString(),
    secretHash: hashSecret(secret),
    status: 'active',
  };

  state.apiTokens.unshift(record);
  addAuditEvent({
    actor,
    action: 'token.created',
    resource: record.id,
    before: null,
    after: {
      projectId,
      label,
      expiresAt: record.expiresAt,
    },
  });

  return {
    secret,
    token: clone(record),
  };
}

export function createImportJob({ filename, recordCount, actor = 'developer' }) {
  const job = {
    id: `job-${Date.now()}`,
    kind: 'csv-import',
    status: 'queued',
    source: filename,
    recordCount,
    createdAt: new Date().toISOString(),
  };

  state.jobs.unshift(job);
  addAuditEvent({
    actor,
    action: 'import.queued',
    resource: job.id,
    before: null,
    after: {
      filename,
      recordCount,
    },
  });

  return clone(job);
}
