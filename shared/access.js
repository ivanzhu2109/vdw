export const roles = [
  { id: 'administrator', label: 'Administrator' },
  { id: 'developer', label: 'Developer' },
  { id: 'tester', label: 'Tester' },
];

export const workspaces = [
  { id: 'dashboard', label: 'Overview', roles: ['administrator', 'developer', 'tester'] },
  { id: 'projects', label: 'Project Management', roles: ['administrator', 'developer'] },
  { id: 'wake-words', label: 'Wake Words', roles: ['administrator', 'developer'] },
  { id: 'intents', label: 'Intent Registry', roles: ['administrator', 'developer'] },
  { id: 'templates', label: 'Response Templates', roles: ['administrator', 'developer'] },
  { id: 'sandbox', label: 'Simulation Sandbox', roles: ['administrator', 'developer', 'tester'] },
  { id: 'analytics', label: 'Analytics', roles: ['administrator', 'developer', 'tester'] },
];

export const roleLimits = {
  administrator: {
    accounts: 50,
    projects: 20,
    tokensPerProject: 5,
  },
  developer: {
    accounts: 0,
    projects: 20,
    tokensPerProject: 5,
  },
  tester: {
    accounts: 0,
    projects: 0,
    tokensPerProject: 0,
  },
};

export function visibleWorkspaces(role) {
  return workspaces.filter((workspace) => workspace.roles.includes(role));
}

export function allowedActions(role, workspaceId) {
  const matrix = {
    dashboard: {
      administrator: ['Review organization', 'Inspect audit log'],
      developer: ['Review projects', 'Inspect latest runs'],
      tester: ['Review simulation status'],
    },
    projects: {
      administrator: ['Provision accounts', 'Approve projects', 'Archive projects'],
      developer: ['Create project', 'Edit device profile'],
    },
    'wake-words': {
      administrator: ['Approve sensitivity policy', 'Review phonetic profiles'],
      developer: ['Tune wake words', 'Test threshold bands'],
    },
    intents: {
      administrator: ['Review taxonomy', 'Import CSV bundles'],
      developer: ['Create intent nodes', 'Export JSON bundle'],
    },
    templates: {
      administrator: ['Review template policy'],
      developer: ['Edit templates', 'Manage condition branches'],
    },
    sandbox: {
      administrator: ['Run simulation', 'Inspect logs'],
      developer: ['Run simulation', 'Inspect logs'],
      tester: ['Run simulation'],
    },
    analytics: {
      administrator: ['Filter reports', 'Inspect trends'],
      developer: ['Filter reports', 'Inspect trends'],
      tester: ['Filter reports'],
    },
  };

  return matrix[workspaceId]?.[role] ?? [];
}
