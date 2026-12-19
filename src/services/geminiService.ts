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

export interface ExtractMaterialResult {
  fileName: string;
  extractedText: string;
  source: 'text' | 'pdf-text' | 'gemini-pdf';
  pageCount?: number;
  charCount: number;
}

const MAX_CLIENT_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

/**
 * Safely parses an HTTP response as JSON without throwing opaque
 * `Unexpected token ... is not valid JSON` syntax errors when the server
 * or a reverse proxy returns plain text or HTML.
 */
async function safeParseJsonResponse<T>(res: Response, fallbackError: string): Promise<T> {
  const rawText = await res.text();
  const contentType = res.headers.get('content-type') || '';

  let parsed: unknown = null;
  const trimmed = rawText.trim();

  if (trimmed) {
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      // Response was not valid JSON (e.g. proxy error page, gateway timeout, or HTML error)
      if (res.status === 413) {
        throw new Error('The uploaded file is too large for the server. Please keep files under 10 MB.');
      }
      if (res.status === 502 || res.status === 504) {
        throw new Error('The server timed out while processing the request. Please try again with a smaller file.');
      }
      if (res.status === 404) {
        throw new Error('Upload service endpoint was not found. Please restart the server.');
      }
      const isHtml = contentType.includes('text/html') || /^<!doctype|^<html/i.test(trimmed);
      if (isHtml) {
        throw new Error(`${fallbackError} (Server returned an HTML error page, status ${res.status}).`);
      }
      const snippet = trimmed.replace(/\s+/g, ' ').slice(0, 140);
      throw new Error(`${fallbackError} (${snippet || `HTTP ${res.status}`}).`);
    }
  }

  if (!res.ok) {
    const errObj = parsed as { error?: string; code?: string } | null;
    const err = new Error(errObj?.error || `${fallbackError} (HTTP ${res.status}).`) as Error & {
      code?: string;
    };
    err.code = errObj?.code;
    throw err;
  }

  if (parsed === null || typeof parsed !== 'object') {
    throw new Error(`${fallbackError} (Empty or invalid server response).`);
  }

  return parsed as T;
}

export async function checkGeminiHealth(): Promise<GeminiHealth> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return { ok: false, geminiConfigured: false, model: '' };
    const data = await safeParseJsonResponse<GeminiHealth>(res, 'Health check failed');
    return data;
  } catch {
    return { ok: false, geminiConfigured: false, model: '' };
  }
}

export async function extractMaterialText(file: File): Promise<ExtractMaterialResult> {
  const lower = file.name.toLowerCase();
  const isText =
    lower.endsWith('.txt') ||
    lower.endsWith('.md') ||
    lower.endsWith('.csv') ||
    lower.endsWith('.json');
  const isPdf = file.type === 'application/pdf' || lower.endsWith('.pdf');

  if (!isText && !isPdf) {
    throw new Error(
      `Unsupported file format ("${file.name}"). Upload a PDF, TXT, MD, CSV, or JSON file.`
    );
  }

  if (file.size === 0) {
    throw new Error(`"${file.name}" is empty. Please choose a file with readable content.`);
  }

  if (file.size > MAX_CLIENT_UPLOAD_BYTES) {
    throw new Error('File exceeds the 10 MB limit. Please upload a smaller document.');
  }

  // Send the raw file using FormData (multipart/form-data) to avoid base64 inflation
  const formData = new FormData();
  formData.append('file', file, file.name);

  const res = await fetch('/api/quiz/extract', {
    method: 'POST',
    body: formData,
  });

  const data = await safeParseJsonResponse<ExtractMaterialResult>(
    res,
    'Could not extract text from uploaded file'
  );

  if (typeof data.extractedText !== 'string' || !data.extractedText.trim()) {
    throw new Error('No readable text could be extracted from the uploaded file.');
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

  const data = await safeParseJsonResponse<{
    title?: string;
    questions?: QuizQuestion[];
    studyTip?: string;
    generatedAt?: string;
  }>(res, 'Failed to generate quiz');

  if (!Array.isArray(data.questions) || data.questions.length === 0) {
    throw new Error('Gemini returned no valid quiz questions. Please try again.');
  }

  return {
    id: `quiz-${Date.now()}`,
    title: data.title || `${params.topic || 'Study Notes'} Quiz`,
    topic: params.topic || 'Uploaded Notes',
    questions: data.questions,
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

  const data = await safeParseJsonResponse<{ reply?: string }>(
    res,
    'Unable to reach quiz assistant'
  );

  if (typeof data.reply !== 'string' || !data.reply.trim()) {
    throw new Error('Quiz assistant returned an empty reply.');
  }

  return data.reply;
}

/**
 * Clearly-labeled Demo Mode generator used only when the student explicitly clicks
 * "Try Demo Mode". Never silently substituted for failed Gemini requests.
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
