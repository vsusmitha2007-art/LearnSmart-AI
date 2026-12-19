import { AIResponseStyle, ChatMessage, DifficultyLevel, GeneratedQuiz, QuestionType, QuizQuestion } from '../types';

/**
 * Gemini Service (Frontend API Client)
 * ------------------------------------
 * Never imports `@google/genai` or reads API keys in the browser.
 * All AI requests go through our Express server routes under `/api/quiz/*`.
 */

export interface GeminiHealth {
  ok: boolean;
  geminiConfigured: boolean;
  model: string;
}

export async function checkGeminiHealth(): Promise<GeminiHealth> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return { ok: false, geminiConfigured: false, model: '' };
    return await res.json();
  } catch {
    return { ok: false, geminiConfigured: false, model: '' };
  }
}

export async function extractMaterialText(file: File): Promise<{
  fileName: string;
  extractedText: string;
  source: string;
  charCount: number;
}> {
  const lower = file.name.toLowerCase();
  const isText =
    lower.endsWith('.txt') ||
    lower.endsWith('.md') ||
    lower.endsWith('.csv') ||
    lower.endsWith('.json');
  const isPdf = file.type === 'application/pdf' || lower.endsWith('.pdf');

  if (!isText && !isPdf) {
    throw new Error(
      `Unsupported file format ("${file.name}"). Upload a PDF, TXT, MD, or CSV file.`
    );
  }

  if (file.size > 7 * 1024 * 1024) {
    throw new Error('File exceeds the 7 MB limit. Please upload a smaller document.');
  }

  let body: Record<string, string>;
  if (isText) {
    const textContent = await file.text();
    body = { fileName: file.name, mimeType: file.type || 'text/plain', textContent };
  } else {
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    const base64Data = btoa(binary);
    body = { fileName: file.name, mimeType: 'application/pdf', base64Data };
  }

  const res = await fetch('/api/quiz/extract', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Could not extract text from uploaded file.');
  }
  return data;
}

export interface GenerateQuizParams {
  topic: string;
  sourceText: string;
  questionTypes: QuestionType[];
  numQuestions: number;
  timeLimitMinutes: number;
  difficulty: DifficultyLevel;
  adaptive: boolean;
  responseStyle: AIResponseStyle;
}

export async function generateQuizViaApi(params: GenerateQuizParams): Promise<GeneratedQuiz> {
  const res = await fetch('/api/quiz/generate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data?.error || 'Failed to generate quiz.') as Error & { code?: string };
    err.code = data?.code;
    throw err;
  }

  return {
    id: `quiz-${Date.now()}`,
    title: data.title || `${params.topic || 'Study Notes'} Quiz`,
    topic: params.topic || 'Uploaded Notes',
    questions: (data.questions || []) as QuizQuestion[],
    studyTip: data.studyTip || 'Review incorrect answers within 24 hours to strengthen recall.',
    responseStyle: params.responseStyle,
    adaptive: params.adaptive,
    timeLimitMinutes: params.timeLimitMinutes,
    source: 'gemini',
    generatedAt: data.generatedAt || new Date().toISOString(),
  };
}

export async function sendQuizChatViaApi(params: {
  messages: ChatMessage[];
  responseStyle: AIResponseStyle;
  contextTopic: string;
}): Promise<string> {
  const res = await fetch('/api/quiz/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: params.messages.map((m) => ({ role: m.role, content: m.content })),
      responseStyle: params.responseStyle,
      contextTopic: params.contextTopic,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    const err = new Error(data?.error || 'Unable to reach quiz assistant.') as Error & {
      code?: string;
    };
    err.code = data?.code;
    throw err;
  }
  return data.reply;
}

/**
 * Clearly-labeled Demo Mode generator used only when the student explicitly clicks
 * "Run in Demo Mode" or when Gemini is not configured.
 */
export function buildDemoQuiz(params: GenerateQuizParams): GeneratedQuiz {
  const topicLabel = params.topic.trim() || 'Core Study Concepts';
  const types = params.questionTypes.length > 0 ? params.questionTypes : (['mcq'] as QuestionType[]);

  const bank: Array<Omit<QuizQuestion, 'id'>> = [
    {
      type: 'mcq',
      question: `When studying ${topicLabel}, which active strategy most reliably strengthens long-term retention?`,
      options: [
        'Re-reading highlighted notes once before the exam',
        'Spaced active recall combined with short self-quizzes',
        'Highlighting every sentence in multiple colors',
        'Studying the entire chapter in one late-night session',
      ],
      correctAnswer: 'Spaced active recall combined with short self-quizzes',
      explanation:
        'Retrieving information from memory across increasing intervals forces stronger neural pathways than passive re-reading.',
      subtopic: 'Memory Retention',
      difficulty: 'Easy',
    },
    {
      type: 'true_false',
      question: `True or False: Reviewing ${topicLabel} right before you begin forgetting slows down the forgetting curve on subsequent days.`,
      options: ['True', 'False'],
      correctAnswer: 'True',
      explanation:
        'Timed spaced repetition resets memory decay at a higher stability baseline with each completed review.',
      subtopic: 'Spaced Repetition',
      difficulty: 'Easy',
    },
    {
      type: 'fill_blank',
      question: `In ${topicLabel}, breaking a large syllabus into smaller focused blocks and testing recall is known as ____ practice.`,
      options: [],
      correctAnswer: 'retrieval',
      explanation:
        'Retrieval practice strengthens recall accuracy and reveals weak subtopics before exam day.',
      subtopic: 'Recall Strategy',
      difficulty: 'Medium',
    },
    {
      type: 'short_answer',
      question: `In one sentence, explain how you would diagnose a weak subtopic in ${topicLabel} after completing a quiz.`,
      options: [],
      correctAnswer: 'Compare accuracy across subtopics and revisit concepts with repeated errors using notes and fresh practice questions.',
      explanation:
        'Grouping mistakes by subtopic turns a raw quiz score into a targeted revision plan.',
      subtopic: 'Self-Assessment',
      difficulty: 'Medium',
    },
    {
      type: 'mcq',
      question: `If your retention estimate for a ${topicLabel} unit falls below 55%, what is the recommended next step?`,
      options: [
        'Wait two more weeks before looking at it',
        'Add it as a High-priority revision task within 24 hours',
        'Delete the topic from your study tracker',
        'Skip straight to unrelated chapters',
      ],
      correctAnswer: 'Add it as a High-priority revision task within 24 hours',
      explanation:
        'Low retention signals an urgent recall drop, so scheduling a focused High-priority review prevents complete forgetting.',
      subtopic: 'Revision Planning',
      difficulty: 'Hard',
    },
    {
      type: 'true_false',
      question: `True or False: Mixing problem types from different chapters of ${topicLabel} (interleaving) generally improves transfer to exams.`,
      options: ['True', 'False'],
      correctAnswer: 'True',
      explanation:
        'Interleaving teaches your brain to recognize which method applies rather than blindly repeating one pattern.',
      subtopic: 'Interleaving',
      difficulty: 'Hard',
    },
  ];

  const questions: QuizQuestion[] = Array.from({ length: params.numQuestions }, (_, idx) => {
    const preferredType = types[idx % types.length];
    const match =
      bank.find((q) => q.type === preferredType) || bank[idx % bank.length];
    return {
      ...match,
      id: `demo-q-${idx + 1}`,
      type: match.type,
    };
  });

  return {
    id: `demo-quiz-${Date.now()}`,
    title: `${topicLabel} (Demo Quiz)`,
    topic: topicLabel,
    questions,
    studyTip:
      'Demo Mode active: connect GEMINI_API_KEY in Settings > Secrets to generate custom quizzes grounded in your exact topic and uploaded PDFs.',
    responseStyle: params.responseStyle,
    adaptive: params.adaptive,
    timeLimitMinutes: params.timeLimitMinutes,
    source: 'demo',
    generatedAt: new Date().toISOString(),
  };
}

export function buildDemoChatReply(userMessage: string, style: AIResponseStyle): string {
  const prefix =
    style === 'Exam-oriented'
      ? '[Demo Mode · Exam-Oriented]'
      : style === 'Detailed'
        ? '[Demo Mode · Detailed]'
        : '[Demo Mode · Simple]';

  return `${prefix} Gemini is currently unavailable on the server, so this is a local sample reply to "${userMessage.slice(
    0,
    80
  )}". Once GEMINI_API_KEY is active in Settings > Secrets, I can tutor you live on any concept, generate practice questions, and review your answers step by step.`;
}
