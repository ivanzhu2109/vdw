const dayKey = (timestamp) => new Date(timestamp).toISOString().slice(0, 10);

const average = (values) => {
  if (!values.length) {
    return 0;
  }

  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
};

const groupBy = (items, keyFn) => {
  const buckets = new Map();

  for (const item of items) {
    const key = keyFn(item);
    const bucket = buckets.get(key) ?? [];
    bucket.push(item);
    buckets.set(key, bucket);
  }

  return buckets;
};

export function buildAnalytics(runs, projects, windowDays = 90) {
  const windowStart = Date.now() - windowDays * 24 * 60 * 60 * 1000;
  const filteredRuns = runs
    .filter((run) => new Date(run.timestamp).getTime() >= windowStart)
    .sort((left, right) => new Date(right.timestamp) - new Date(left.timestamp));

  const totalRuns = filteredRuns.length;
  const successfulRuns = filteredRuns.filter((run) => run.success);
  const overallSuccessRate = totalRuns ? Math.round((successfulRuns.length / totalRuns) * 100) : 0;
  const averageConfidence = average(filteredRuns.map((run) => run.intent?.confidence ?? 0));

  const topCommands = Array.from(groupBy(filteredRuns, (run) => run.intent?.label ?? 'Unknown intent'))
    .map(([label, items]) => ({
      label,
      count: items.length,
      averageConfidence: average(items.map((run) => run.intent?.confidence ?? 0)),
    }))
    .sort((left, right) => right.count - left.count);

  const projectConfidence = projects.map((project) => {
    const projectRuns = filteredRuns.filter((run) => run.projectId === project.id);

    return {
      projectId: project.id,
      label: project.name,
      count: projectRuns.length,
      averageConfidence: average(projectRuns.map((run) => run.intent?.confidence ?? 0)),
      successRate: projectRuns.length
        ? Math.round((projectRuns.filter((run) => run.success).length / projectRuns.length) * 100)
        : 0,
    };
  });

  const deviceConfidence = Array.from(groupBy(filteredRuns, (run) => run.projectName ?? 'Unknown project'))
    .map(([label, items]) => ({
      label,
      count: items.length,
      averageConfidence: average(items.map((run) => run.intent?.confidence ?? 0)),
    }))
    .sort((left, right) => right.averageConfidence - left.averageConfidence);

  const dailySeries = [];
  for (let index = windowDays - 1; index >= 0; index -= 1) {
    const timestamp = Date.now() - index * 24 * 60 * 60 * 1000;
    const key = dayKey(timestamp);
    const items = filteredRuns.filter((run) => dayKey(run.timestamp) === key);
    dailySeries.push({
      day: key,
      count: items.length,
      averageConfidence: average(items.map((run) => run.intent?.confidence ?? 0)),
    });
  }

  return {
    windowDays,
    totalRuns,
    overallSuccessRate,
    averageConfidence,
    topCommands,
    projectConfidence,
    deviceConfidence,
    dailySeries,
    recentRuns: filteredRuns.slice(0, 5),
  };
}
