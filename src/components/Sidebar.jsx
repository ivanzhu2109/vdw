import { allowedActions, roles } from '../../shared/access.js';

export function Sidebar({ role, onRoleChange, workspaces, activeWorkspace, onWorkspaceChange, actionMatrix }) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-mark">VF</div>
        <div>
          <p className="eyebrow">Offline control plane</p>
          <h1>VoiceForge</h1>
        </div>
      </div>

      <label className="field">
        <span>Active role</span>
        <select value={role} onChange={(event) => onRoleChange(event.target.value)}>
          {roles.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.label}
            </option>
          ))}
        </select>
      </label>

      <nav className="nav-list">
        {workspaces.map((workspace) => {
          const active = workspace.id === activeWorkspace;
          return (
            <button
              key={workspace.id}
              type="button"
              className={`nav-item ${active ? 'active' : ''}`}
              onClick={() => onWorkspaceChange(workspace.id)}
            >
              <span>{workspace.label}</span>
              <small>{workspace.id}</small>
            </button>
          );
        })}
      </nav>

      <div className="sidebar-card">
        <p className="eyebrow">Role actions</p>
        <ul className="action-list">
          {(actionMatrix?.[activeWorkspace] || allowedActions(role, activeWorkspace)).map((action) => (
            <li key={action}>{action}</li>
          ))}
        </ul>
      </div>
    </aside>
  );
}
