const defaultFormatForTier = (tier) => {
  if (tier >= 5) {
    return 'rich';
  }

  if (tier >= 3) {
    return 'ssml';
  }

  return 'plain';
};

const normalize = (value) =>
  String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const countKeywordHits = (input, keywords) =>
  keywords.reduce((count, keyword) => count + (input.includes(keyword) ? 1 : 0), 0);

const findWakeWord = (input, wakeWords) => {
  let best = null;

  for (const wakeWord of wakeWords) {
    const phrase = normalize(wakeWord.phrase);
    const phonetic = normalize(wakeWord.phonetic);
    const phraseHit = input.includes(phrase);
    const phoneticHit = input.includes(phonetic);
    const score = (phraseHit ? 80 : 0) + (phoneticHit ? 55 : 0) + wakeWord.sensitivity * 2;

    if (!best || score > best.score) {
      best = {
        id: wakeWord.id,
        phrase: wakeWord.phrase,
        sensitivity: wakeWord.sensitivity,
        score,
        confidence: Math.min(99, score),
      };
    }
  }

  return best;
};

const findIntent = (input, intents) => {
  let best = null;

  for (const intent of intents) {
    const keywords = intent.keywords.map(normalize);
    const hits = countKeywordHits(input, keywords);
    const pathBoost = intent.path.some((segment) => input.includes(normalize(segment))) ? 18 : 0;
    const score = hits * 20 + pathBoost + Math.min(15, intent.utterances.length * 2);

    if (!best || score > best.score) {
      best = {
        id: intent.id,
        label: intent.label,
        path: intent.path.join('.'),
        score,
        confidence: Math.min(99, 40 + score),
        matchCount: hits,
      };
    }
  }

  return best;
};

const inferSlots = (input) => {
  const slotValues = {};

  if (input.includes('pump')) {
    slotValues.component = 'pump';
  } else if (input.includes('screen')) {
    slotValues.component = 'screen';
  } else if (input.includes('alarm')) {
    slotValues.component = 'alarm';
  }

  if (input.includes('safe mode')) {
    slotValues.mode = 'safe mode';
  }

  if (input.includes('low')) {
    slotValues.level = 'low';
  } else if (input.includes('high')) {
    slotValues.level = 'high';
  }

  const command = input.match(/\b(calibrate|silence|dim|stop|resume|report|history)\b/);
  if (command) {
    slotValues.command = command[1];
  }

  return slotValues;
};

const matchesCondition = (condition, project, slots) => {
  if (!condition) {
    return true;
  }

  const tier = project.deviceProfile.processingTier;
  const [left, right] = condition.split('=');

  if (condition.includes('>=')) {
    const [field, threshold] = condition.split('>=');
    if (field.trim() === 'processingTier') {
      return tier >= Number(threshold);
    }
  }

  if (condition.includes('!=')) {
    const [field, value] = condition.split('!=');
    if (field.trim() === 'screenCategory') {
      return project.deviceProfile.screenCategory !== value.trim();
    }
  }

  if (right && left.trim() === 'screenCategory') {
    return project.deviceProfile.screenCategory === right.trim();
  }

  if (condition.startsWith('hasSlot:')) {
    return Boolean(slots[condition.slice('hasSlot:'.length)]);
  }

  return false;
};

const selectTemplate = (templates, intentId, project, slots) => {
  const candidates = templates.filter((template) => template.intentId === intentId);

  for (const template of candidates) {
    const conditions = template.conditions ?? [];
    const passes = conditions.every((condition) => matchesCondition(condition, project, slots));
    if (passes) {
      return template;
    }
  }

  return candidates[0] ?? null;
};

const renderTemplate = (template, context) =>
  template.body.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    if (key === 'confidence') {
      return String(context.confidence);
    }

    return String(context[key] ?? `[${key}]`);
  });

export function runSimulation({ input, project, wakeWords, intents, templates, now = Date.now() }) {
  const startedAt = globalThis.performance?.now?.() ?? Date.now();
  const normalizedInput = normalize(input);
  const wakeWord = findWakeWord(normalizedInput, wakeWords);
  const intent = findIntent(normalizedInput, intents);
  const slotValues = inferSlots(normalizedInput);
  const template = intent ? selectTemplate(templates, intent.id, project, slotValues) : null;
  const format = template?.formats?.find((candidate) => candidate === defaultFormatForTier(project.deviceProfile.processingTier)) ??
    template?.formats?.[0] ??
    defaultFormatForTier(project.deviceProfile.processingTier);
  const slotSummary = Object.entries(slotValues)
    .map(([key, value]) => `${key}=${value}`)
    .join(', ') || 'no extracted slots';
  const response = template
    ? renderTemplate(template, {
        deviceName: project.name,
        slotSummary,
        confidence: intent?.confidence ?? 0,
        intentName: intent?.label ?? 'Unknown intent',
        command: slotValues.command ?? 'command',
      })
    : `No template matched for ${project.name}.`;
  const finishedAt = globalThis.performance?.now?.() ?? Date.now();
  const processingMs = Math.max(1, Math.round(finishedAt - startedAt));

  return {
    id: `run-${Math.floor(now / 1000)}`,
    projectId: project.id,
    projectName: project.name,
    input,
    wakeWord,
    intent,
    slotValues,
    response,
    responseFormat: format,
    success: Boolean(wakeWord && intent),
    processingMs,
    timestamp: new Date(now).toISOString(),
    timeline: [
      {
        stage: 'wake-word',
        summary: wakeWord
          ? `${wakeWord.phrase} matched with ${wakeWord.confidence}% confidence`
          : 'No wake word detected',
      },
      {
        stage: 'intent-match',
        summary: intent ? `${intent.label} scored ${intent.confidence}%` : 'No intent matched',
      },
      {
        stage: 'slot-extraction',
        summary: slotSummary,
      },
      {
        stage: 'response-generation',
        summary: template ? `Rendered ${template.name} as ${format}` : 'Response fallback used',
      },
    ],
  };
}
