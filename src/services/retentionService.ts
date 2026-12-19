import { DifficultyLevel, PriorityLevel, RetentionPrediction, RetentionTopic } from '../types';
import { daysBetween } from '../utils/date';

/**
 * Retention Predictor Service (ML Model Adapter Layer)
 * ----------------------------------------------------
 * IMPORTANT: No random numbers are generated here.
 * Until the team connects their trained ML model API (e.g. FastAPI / Flask / sklearn),
 * this module computes deterministic, transparent **Demo Predictions** based on an
 * Ebbinghaus-style spaced-repetition decay formula using the exact student input factors.
 *
 * To integrate your trained ML model later:
 * Replace `predictTopicRetention()` with a `fetch('/api/predict-retention', ...)` call
 * returning the same `RetentionPrediction` object with `isDemoModel: false`.
 */

const DIFFICULTY_DECAY_MULTIPLIER: Record<DifficultyLevel, number> = {
  Easy: 0.72,
  Medium: 1.0,
  Hard: 1.38,
};

function computeStabilityDays(topic: RetentionTopic): number {
  const revisionBonus = 1 + topic.revisionsCount * 1.45;
  const quizBonus = 0.55 + (Math.min(100, Math.max(0, topic.previousQuizScore)) / 100) * 0.9;
  const durationBonus = 0.8 + Math.min(topic.studyDurationMinutes, 240) / 300;
  const diffFactor = DIFFICULTY_DECAY_MULTIPLIER[topic.difficulty];
  return (3.2 * revisionBonus * quizBonus * durationBonus) / diffFactor;
}

export function predictTopicRetention(topic: RetentionTopic): RetentionPrediction {
  const daysElapsed = daysBetween(topic.lastStudiedDate);
  const stability = computeStabilityDays(topic);
  const rawRetention = Math.exp(-daysElapsed / stability) * 100;
  const retentionPercent = Math.round(Math.max(12, Math.min(99, rawRetention)));

  const statusLabel: RetentionPrediction['statusLabel'] =
    retentionPercent >= 75 ? 'Strong' : retentionPercent >= 55 ? 'Review Soon' : 'At Risk';

  const suggestedPriority: PriorityLevel =
    retentionPercent < 55 ? 'High' : retentionPercent < 75 ? 'Medium' : 'Low';

  const curve = [0, 1, 2, 4, 7, 10, 14, 21, 30].map((dayIndex) => {
    const val = Math.exp(-dayIndex / stability) * 100;
    return {
      day: dayIndex === 0 ? 'Now' : `D+${dayIndex}`,
      dayIndex,
      retention: Math.round(Math.max(10, Math.min(100, val))),
    };
  });

  const explanationParts: string[] = [];
  if (daysElapsed === 0) {
    explanationParts.push('Studied today, keeping immediate recall strong.');
  } else if (daysElapsed <= 2) {
    explanationParts.push(`Reviewed ${daysElapsed} day${daysElapsed === 1 ? '' : 's'} ago, inside the safe recall window.`);
  } else {
    explanationParts.push(`${daysElapsed} days have passed since your last study session, accelerating memory decay.`);
  }

  if (topic.revisionsCount <= 1) {
    explanationParts.push('Only 1 revision logged so far; spaced repetition boosts stability sharply after revision 2–3.');
  } else {
    explanationParts.push(`${topic.revisionsCount} completed revisions are helping slow down the forgetting curve.`);
  }

  if (topic.previousQuizScore < 70) {
    explanationParts.push(`Your last quiz score (${topic.previousQuizScore}%) suggests a few conceptual gaps remain.`);
  } else {
    explanationParts.push(`Strong quiz accuracy (${topic.previousQuizScore}%) reinforces recall durability.`);
  }

  const suggestions: string[] = [];
  if (retentionPercent < 55) {
    suggestions.push('Schedule a focused 35–45 min active recall session within the next 24 hours.');
  } else if (retentionPercent < 75) {
    suggestions.push('Plan a quick 20-minute review within 2–3 days before recall drops below 60%.');
  } else {
    suggestions.push('Maintain momentum with a brief refresher next week.');
  }

  if (topic.previousQuizScore < 75) {
    suggestions.push('Generate a short AI quiz targeting this topic to verify weak subconcepts.');
  }
  if (topic.difficulty === 'Hard' && topic.studyDurationMinutes < 90) {
    suggestions.push('Break this hard topic into two smaller sessions and summarize key formulas in your own words.');
  } else {
    suggestions.push('Explain the core concept aloud from memory before re-reading your notes.');
  }

  return {
    topicId: topic.id,
    retentionPercent,
    daysSinceLastStudy: daysElapsed,
    statusLabel,
    suggestedPriority,
    explanation: explanationParts.join(' '),
    suggestions,
    curve,
    isDemoModel: true,
    modelLabel: 'Demo Prediction (Spaced-Repetition Baseline)',
  };
}

export function predictAllTopics(topics: RetentionTopic[]): RetentionPrediction[] {
  return topics.map(predictTopicRetention);
}
