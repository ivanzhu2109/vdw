import { useEffect, useState } from 'react';
import { allowedActions, visibleWorkspaces } from '../shared/access.js';
import { fetchJson } from './api.js';
import { BarChart } from './components/BarChart.jsx';
import { MetricGrid } from './components/MetricGrid.jsx';
import { Panel } from './components/Panel.jsx';
import { Sidebar } from './components/Sidebar.jsx';

const initialSimulationInput = 'VoiceForge calibrate the pump and confirm safe mode';

function IntentTree({ intents }) {
  return (
    <div className="intent-tree">
      {intents.map((intent) => (
        <article key={intent.id} className="tree-node">
          <p className="tree-path">{intent.path.join(' / ')}</p>
          <h4>{intent.label}</h4>
          <div className="chip-row">
            <span className="chip">{intent.utterances.length} utterances</span>
            <span className="chip">{intent.keywords.join(', ')}</span>
          </div>
        </article>
      ))}
    </div>
  );
}

function ProjectTable({ projects }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Project</th>
            <th>Owner</th>
            <th>Speaker</th>
            <th>Mic array</th>
            <th>Screen</th>
            <th>Tier</th>
          </tr>
        </thead>
        <tbody>
          {projects.map((project) => (
            <tr key={project.id}>
              <td>
                <strong>{project.name}</strong>
                <div className="muted">{project.id}</div>
              </td>
              <td>{project.owner}</td>
              <td>{project.deviceProfile.speakerCapability}</td>
              <td>{project.deviceProfile.microphoneArray}</td>
              <td>{project.deviceProfile.screenCategory}</td>
              <td>{project.deviceProfile.processingTier}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TemplateCards({ templates }) {
  return (
    <div className="card-grid">
      {templates.map((template) => (
        <article key={template.id} className="detail-card">
          <div className="card-topline">
            <strong>{template.name}</strong>
            <span className="chip">{template.formats.join(' / ')}</span>
          </div>
          <p className="template-body">{template.body}</p>
          <div className="chip-row">
            {template.conditions.map((condition) => (
              <span className="chip" key={condition}>
                {condition}
              </span>
            ))}
          </div>
        </article>
      ))}
    </div>
  );
}

function WakeWordCards({ wakeWords }) {
  return (
    <div className="card-grid">
      {wakeWords.map((wakeWord) => (
        <article key={wakeWord.id} className="detail-card">
          <div className="card-topline">
            <strong>{wakeWord.phrase}</strong>
            <span className="chip">Sensitivity {wakeWord.sensitivity}</span>
          </div>
          <p className="muted">Phonetic profile: {wakeWord.phonetic}</p>
          <div className="meter">
            <span style={{ width: `${wakeWord.sensitivity * 10}%` }} />
          </div>
        </article>
      ))}
    </div>
  );
}

export default function App() {
  const [role, setRole] = useState('administrator');
  const [workspace, setWorkspace] = useState('dashboard');
  const [bootstrap, setBootstrap] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedProjectId, setSelectedProjectId] = useState('');
  const [simulationInput, setSimulationInput] = useState(initialSimulationInput);
  const [simulationResult, setSimulationResult] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;

    async function load() {
      setLoading(true);
      setError('');

      try {
        const payload = await fetchJson(`/api/bootstrap?role=${encodeURIComponent(role)}`);
        if (!active) {
          return;
        }

        setBootstrap(payload);
        setSelectedProjectId((current) => current || payload.projects[0]?.id || '');

        const workspaces = payload.visibleWorkspaces.map((item) => item.id);
        setWorkspace((current) => (workspaces.includes(current) ? current : workspaces[0] || 'dashboard'));
      } catch (exception) {
        if (active) {
          setError(exception.message);
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      active = false;
    };
  }, [role]);

  const refreshAnalytics = async (result) => {
    setBootstrap((current) => {
      if (!current) {
        return current;
      }

      return {
        ...current,
        analytics: result.analytics,
        auditEvents: result.auditEvents,
        simulations: [result.simulation, ...current.simulations].slice(0, 8),
      };
    });
    setSimulationResult(result.simulation);
  };

  const runSimulation = async () => {
    setIsSubmitting(true);
    setError('');

    try {
      const payload = await fetchJson('/api/simulations', {
        method: 'POST',
        body: JSON.stringify({
          projectId: selectedProjectId,
          input: simulationInput,
        }),
        headers: {
          'x-user-id': role,
          'x-request-signature': `${selectedProjectId}:${simulationInput}`,
        },
      });

      await refreshAnalytics(payload);
      setWorkspace('sandbox');
    } catch (exception) {
      setError(exception.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading || !bootstrap) {
    return (
      <div className="app-shell loading-state">
        <div className="loading-card">
          <p className="eyebrow">VoiceForge Developer Workbench</p>
          <h2>Booting offline control plane</h2>
          <p>Loading seeded project, simulation, and analytics data.</p>
        </div>
      </div>
    );
  }

  const { analytics, organization, projects, wakeWords, intents, templates, jobs, visibleWorkspaces, actionMatrix } =
    bootstrap;
  const activeProject = projects.find((project) => project.id === selectedProjectId) || projects[0];
  const currentActions = actionMatrix[workspace] || allowedActions(role, workspace);
  const workspaceMeta = visibleWorkspaces.find((item) => item.id === workspace) || visibleWorkspaces[0];

  const metrics = [
    { label: 'Projects', value: projects.length, note: `${bootstrap.limits.projects} project ceiling` },
    { label: 'Recent runs', value: analytics.totalRuns, note: `${analytics.overallSuccessRate}% success rate` },
    { label: 'Templates', value: templates.length, note: 'Conditional branches seeded' },
    { label: 'Queued jobs', value: jobs.length, note: 'CSV import and analytics queue' },
  ];

  return (
    <div className="app-shell">
      <Sidebar
        role={role}
        onRoleChange={setRole}
        workspaces={visibleWorkspaces}
        activeWorkspace={workspace}
        onWorkspaceChange={setWorkspace}
        actionMatrix={actionMatrix}
      />

      <main className="workspace">
        <header className="hero panel">
          <div className="hero-copy">
            <p className="eyebrow">Air-gapped voice assistant control plane</p>
            <h2>{workspaceMeta?.label ?? 'Overview'}</h2>
            <p className="panel-subtitle">
              Role-aware workspace for offline SDK configuration, pipeline simulation, and device analytics.
            </p>
          </div>
          <div className="hero-controls">
            <label className="field compact">
              <span>Project</span>
              <select value={selectedProjectId} onChange={(event) => setSelectedProjectId(event.target.value)}>
                {projects.map((project) => (
                  <option value={project.id} key={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </label>
            <button className="primary-button" type="button" onClick={runSimulation} disabled={isSubmitting}>
              {isSubmitting ? 'Running...' : 'Run simulation'}
            </button>
          </div>
        </header>

        {error ? <div className="error-banner">{error}</div> : null}

        <MetricGrid items={metrics} />

        {workspace === 'dashboard' ? (
          <div className="two-column">
            <Panel eyebrow="Organization" title={organization.name} subtitle="Division, team, and seat hierarchy.">
              <div className="org-tree">
                {organization.divisions.map((division) => (
                  <article key={division.id} className="org-division">
                    <strong>{division.name}</strong>
                    {division.teams.map((team) => (
                      <div key={team.id} className="org-team">
                        <span>{team.name}</span>
                        <small>{team.seats.map((seat) => seat.name).join(' • ')}</small>
                      </div>
                    ))}
                  </article>
                ))}
              </div>
            </Panel>

            <Panel eyebrow="Recent audit" title="Operation log" subtitle="Latest data-change events.">
              <div className="stack">
                {bootstrap.auditEvents.map((event) => (
                  <div className="log-row" key={event.id}>
                    <strong>{event.action}</strong>
                    <span>{event.actor}</span>
                    <small>{new Date(event.timestamp).toLocaleString()}</small>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        ) : null}

        {workspace === 'projects' ? (
          <Panel eyebrow="Projects" title="Device-bound project catalog" subtitle="Each project maps to one device profile.">
            <ProjectTable projects={projects} />
          </Panel>
        ) : null}

        {workspace === 'wake-words' ? (
          <Panel eyebrow="Wake words" title="Phonetic profile library" subtitle="Sensitivity bands are seeded but editable later.">
            <WakeWordCards wakeWords={wakeWords} />
          </Panel>
        ) : null}

        {workspace === 'intents' ? (
          <Panel eyebrow="Intent registry" title="Hierarchical command taxonomy" subtitle="Paths currently reach four levels in seeded data.">
            <IntentTree intents={intents} />
          </Panel>
        ) : null}

        {workspace === 'templates' ? (
          <Panel eyebrow="Templates" title="Response template engine" subtitle="Double-curly-brace variables and simple branch conditions.">
            <TemplateCards templates={templates} />
          </Panel>
        ) : null}

        {workspace === 'sandbox' ? (
          <div className="two-column">
            <Panel eyebrow="Simulation" title="Pipeline sandbox" subtitle="Wake word, intent, slot extraction, and response generation.">
              <label className="field">
                <span>Typed input</span>
                <textarea value={simulationInput} onChange={(event) => setSimulationInput(event.target.value)} rows={6} />
              </label>
              <div className="chip-row">
                {currentActions.map((action) => (
                  <span className="chip" key={action}>
                    {action}
                  </span>
                ))}
              </div>
              {simulationResult ? (
                <div className="simulation-result">
                  <p className="eyebrow">Last run</p>
                  <strong>{simulationResult.projectName}</strong>
                  <p>{simulationResult.response}</p>
                  <div className="chip-row">
                    <span className="chip">{simulationResult.intent?.label ?? 'No intent'}</span>
                    <span className="chip">{simulationResult.wakeWord?.phrase ?? 'No wake word'}</span>
                    <span className="chip">{simulationResult.processingMs} ms</span>
                    <span className="chip">{simulationResult.responseFormat}</span>
                  </div>
                  <div className="timeline">
                    {simulationResult.timeline.map((step) => (
                      <div className="timeline-step" key={step.stage}>
                        <strong>{step.stage}</strong>
                        <p>{step.summary}</p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </Panel>

            <Panel eyebrow="Recent jobs" title="Scheduler queue" subtitle="Database-driven jobs for imports and analytics.">
              <div className="stack">
                {jobs.map((job) => (
                  <div className="log-row" key={job.id}>
                    <strong>{job.kind}</strong>
                    <span>{job.source}</span>
                    <small>{job.status}</small>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        ) : null}

        {workspace === 'analytics' ? (
          <div className="two-column">
            <Panel eyebrow="Analytics" title="Command performance" subtitle="Last ninety days, no CDN charts.">
              <BarChart items={analytics.topCommands.slice(0, 6).map((item) => ({ label: item.label, count: item.count }))} />
            </Panel>

            <Panel eyebrow="Confidence" title="Project and device view" subtitle="Average intent confidence by project profile.">
              <BarChart items={analytics.projectConfidence} valueKey="averageConfidence" />
            </Panel>
          </div>
        ) : null}

        <Panel eyebrow="Context" title="Visible actions" subtitle="Derived from the active role and workspace.">
          <div className="chip-row">
            {currentActions.length ? (
              currentActions.map((action) => (
                <span className="chip" key={action}>
                  {action}
                </span>
              ))
            ) : (
              <span className="chip">No actions exposed for this workspace.</span>
            )}
          </div>
        </Panel>
      </main>
    </div>
  );
}
