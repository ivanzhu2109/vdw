export function BarChart({ items, valueKey = 'count' }) {
  const max = Math.max(...items.map((item) => item[valueKey] || 0), 1);

  return (
    <div className="bar-chart">
      {items.map((item) => (
        <div className="bar-row" key={item.label}>
          <div className="bar-label">
            <span>{item.label}</span>
            <small>{item[valueKey]}</small>
          </div>
          <div className="bar-track">
            <div
              className="bar-fill"
              style={{
                width: `${Math.max(6, ((item[valueKey] || 0) / max) * 100)}%`,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}
