export function MetricGrid({ items }) {
  return (
    <div className="metric-grid">
      {items.map((item) => (
        <article className="metric-card" key={item.label}>
          <p>{item.label}</p>
          <strong>{item.value}</strong>
          {item.note ? <span>{item.note}</span> : null}
        </article>
      ))}
    </div>
  );
}
