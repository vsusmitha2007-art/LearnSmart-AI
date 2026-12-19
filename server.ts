import 'dotenv/config';
import express, { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { extractText } from 'unpdf';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL = 'gemini-helium';
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB
const MAX_GEMINI_PDF_FALLBACK_BYTES = 4 * 1024 * 1024; // 4 MB for scanned-PDF OCR fallback
const MAX_EXTRACTED_CHARS = 24_000;

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.txt', '.md', '.csv', '.json']);
const ALLOWED_QUESTION_TYPES = new Set(['mcq', 'true_false', 'fill_blank', 'short_answer']);
const ALLOWED_DIFFICULTIES = new Set(['Easy', 'Medium', 'Hard']);

interface ValidatedQuestion {
  id: string;
  type: 'mcq' | 'true_false' | 'fill_blank' | 'short_answer';
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  subtopic: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
}

interface ValidatedQuizPayload {
  title: string;
  questions: ValidatedQuestion[];
  studyTip: string;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function normalizeUpstreamError(err: unknown): { status: number; message: string; code: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(raw)) {
    return {
      status: 403,
      code: 'API_KEY_INVALID',
      message: 'Please check your Gemini API key in Settings > Secrets.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429|quota/i.test(raw)) {
    return {
      status: 429,
      code: 'RATE_LIMITED',
      message: 'Gemini quota reached. Wait a moment or check billing in Settings > Secrets.',
    };
  }
  if (/NOT_FOUND|404/i.test(raw)) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message: 'The configured Gemini model could not be found.',
    };
  }
  if (/timeout|ETIMEDOUT|aborted/i.test(raw)) {
    return {
      status: 504,
      code: 'UPSTREAM_TIMEOUT',
      message: 'The Gemini API took too long to respond. Try a shorter excerpt or fewer questions.',
    };
  }
  return {
    status: 500,
    code: 'GEMINI_ERROR',
    message: raw.length > 220 ? `${raw.slice(0, 220)}…` : raw || 'Unable to reach Gemini API.',
  };
}

/**
 * Safely extracts and parses JSON from Gemini output even if wrapped in
 * markdown code fences or surrounded by brief explanatory text.
 */
function safeExtractJson(rawText: string): unknown {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('EMPTY_MODEL_OUTPUT');
  }

  // 1) Direct parse
  try {
    return JSON.parse(trimmed);
  } catch {
    // continue
  }

  // 2) Strip markdown fenced block ```json ... ```
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenceMatch?.[1]) {
    try {
      return JSON.parse(fenceMatch[1].trim());
    } catch {
      // continue
    }
  }

  // 3) Slice between outermost { and }
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    const candidate = trimmed.slice(firstBrace, lastBrace + 1);
    return JSON.parse(candidate);
  }

  throw new Error('INVALID_MODEL_JSON');
}

function validateQuizPayload(
  raw: unknown,
  fallbackTopic: string,
  fallbackDifficulty: string
): ValidatedQuizPayload {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Quiz response was not a JSON object.');
  }

  const obj = raw as Record<string, unknown>;
  const rawQuestions = Array.isArray(obj.questions) ? obj.questions : [];
  if (rawQuestions.length === 0) {
    throw new Error('Gemini did not return any quiz questions.');
  }

  const defaultDiff: 'Easy' | 'Medium' | 'Hard' = ALLOWED_DIFFICULTIES.has(fallbackDifficulty)
    ? (fallbackDifficulty as 'Easy' | 'Medium' | 'Hard')
    : 'Medium';

  const questions: ValidatedQuestion[] = [];

  for (let i = 0; i < rawQuestions.length; i += 1) {
    const item = rawQuestions[i];
    if (!item || typeof item !== 'object') continue;
    const q = item as Record<string, unknown>;

    const questionText = typeof q.question === 'string' ? q.question.trim() : '';
    let correctAnswer = typeof q.correctAnswer === 'string' ? q.correctAnswer.trim() : '';
    if (!questionText || !correctAnswer) continue;

    const rawType = typeof q.type === 'string' ? q.type.trim().toLowerCase() : 'mcq';
    const type: ValidatedQuestion['type'] = ALLOWED_QUESTION_TYPES.has(rawType)
      ? (rawType as ValidatedQuestion['type'])
      : 'mcq';

    let options: string[] = Array.isArray(q.options)
      ? q.options.map((opt) => String(opt ?? '').trim()).filter(Boolean)
      : [];

    if (type === 'true_false') {
      options = ['True', 'False'];
      const lowerAns = correctAnswer.toLowerCase();
      if (lowerAns === 'true' || lowerAns === 't') correctAnswer = 'True';
      else if (lowerAns === 'false' || lowerAns === 'f') correctAnswer = 'False';
      else continue;
    } else if (type === 'mcq') {
      // Deduplicate options while preserving order
      const uniqueOptions: string[] = [];
      for (const opt of options) {
        if (!uniqueOptions.some((existing) => existing.toLowerCase() === opt.toLowerCase())) {
          uniqueOptions.push(opt);
        }
      }
      options = uniqueOptions;
      if (options.length < 2) continue;

      const matchedOpt = options.find(
        (opt) => opt.toLowerCase() === correctAnswer.toLowerCase()
      );
      if (matchedOpt) {
        correctAnswer = matchedOpt;
      } else if (options.length < 4) {
        options.push(correctAnswer);
      } else {
        options[0] = correctAnswer;
      }
    } else {
      options = [];
    }

    const rawDiff = typeof q.difficulty === 'string' ? q.difficulty.trim() : defaultDiff;
    const difficulty: ValidatedQuestion['difficulty'] = ALLOWED_DIFFICULTIES.has(rawDiff)
      ? (rawDiff as ValidatedQuestion['difficulty'])
      : defaultDiff;

    questions.push({
      id: typeof q.id === 'string' && q.id.trim() ? q.id.trim() : `q-${i + 1}`,
      type,
      question: questionText,
      options,
      correctAnswer,
      explanation:
        typeof q.explanation === 'string' && q.explanation.trim()
          ? q.explanation.trim()
          : 'Review the relevant section in your study material for details.',
      subtopic:
        typeof q.subtopic === 'string' && q.subtopic.trim()
          ? q.subtopic.trim()
          : fallbackTopic || 'Uploaded Material',
      difficulty,
    });
  }

  if (questions.length === 0) {
    throw new Error('None of the generated quiz questions passed validation.');
  }

  const title =
    typeof obj.title === 'string' && obj.title.trim()
      ? obj.title.trim()
      : `${fallbackTopic || 'Study Material'} Quiz`;

  const studyTip =
    typeof obj.studyTip === 'string' && obj.studyTip.trim()
      ? obj.studyTip.trim()
      : 'Review any missed questions against your uploaded notes within 24 hours.';

  return { title, questions, studyTip };
}

function getFileExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  return idx === -1 ? '' : fileName.slice(idx).toLowerCase();
}

function isPdfBuffer(buffer: Buffer): boolean {
  // Valid PDFs begin with "%PDF-" (allow optional leading whitespace/BOM within first 1024 bytes)
  const head = buffer.subarray(0, 1024).toString('ascii');
  return head.includes('%PDF-');
}

function cleanExtractedText(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\u0000/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, MAX_EXTRACTED_CHARS);
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 1,
  },
});

const app = express();
app.use(express.json({ limit: '12mb' }));

// Health check: reports only whether the server has a Gemini key configured (never exposes the key)
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    model: MODEL,
  });
});

// Extract readable text from an uploaded PDF or text note file.
// Primary transport: multipart/form-data (field name: "file").
// Also keeps JSON fallback for plain text / base64 payloads.
app.post('/api/quiz/extract', (req: Request, res: Response, next: NextFunction) => {
  const contentType = req.headers['content-type'] || '';
  if (contentType.includes('multipart/form-data')) {
    upload.single('file')(req, res, (err: unknown) => {
      if (err) return next(err);
      return next();
    });
    return;
  }
  return next();
}, async (req: Request, res: Response) => {
  try {
    let fileName = '';
    let mimeType = '';
    let fileBuffer: Buffer | null = null;
    let plainTextPayload: string | null = null;

    if (req.file) {
      fileName = req.file.originalname || 'uploaded-file';
      mimeType = req.file.mimetype || '';
      fileBuffer = req.file.buffer;
    } else if (req.body && typeof req.body === 'object') {
      fileName = typeof req.body.fileName === 'string' ? req.body.fileName.trim() : '';
      mimeType = typeof req.body.mimeType === 'string' ? req.body.mimeType.trim() : '';
      if (typeof req.body.textContent === 'string') {
        plainTextPayload = req.body.textContent;
      } else if (typeof req.body.base64Data === 'string' && req.body.base64Data.trim()) {
        fileBuffer = Buffer.from(req.body.base64Data, 'base64');
      }
    }

    if (!fileName) {
      return res.status(400).json({ error: 'No file received. Please choose a PDF or note file.' });
    }

    const ext = getFileExtension(fileName);
    if (!ALLOWED_EXTENSIONS.has(ext) && mimeType !== 'application/pdf') {
      return res.status(415).json({
        error: `Unsupported file type for "${fileName}". Please upload a .pdf, .txt, .md, .csv, or .json file.`,
      });
    }

    // 1) Plain text note formats
    if (ext === '.txt' || ext === '.md' || ext === '.csv' || ext === '.json') {
      const rawText =
        plainTextPayload !== null
          ? plainTextPayload
          : fileBuffer
            ? fileBuffer.toString('utf8')
            : '';
      const cleaned = cleanExtractedText(rawText);
      if (!cleaned) {
        return res.status(400).json({ error: 'The uploaded text file is empty.' });
      }
      return res.json({
        fileName,
        extractedText: cleaned,
        source: 'text',
        charCount: cleaned.length,
      });
    }

    // 2) PDF extraction
    if (ext === '.pdf' || mimeType === 'application/pdf') {
      if (!fileBuffer || fileBuffer.length === 0) {
        return res.status(400).json({ error: 'The uploaded PDF file appears to be empty.' });
      }
      if (fileBuffer.length > MAX_UPLOAD_BYTES) {
        return res.status(413).json({ error: 'PDF exceeds the 10 MB upload limit.' });
      }
      if (!isPdfBuffer(fileBuffer)) {
        return res.status(400).json({
          error: `"${fileName}" does not appear to be a valid PDF document. Please check the file and try again.`,
        });
      }

      // Primary extraction: fast local text parsing via unpdf (works even on large text-based PDFs)
      let localText = '';
      let pageCount = 0;
      let localExtractFailed = false;

      try {
        const parsed = await extractText(new Uint8Array(fileBuffer), { mergePages: true });
        pageCount = parsed.totalPages || 0;
        const rawCombined = Array.isArray(parsed.text)
          ? parsed.text.join('\n\n')
          : String(parsed.text ?? '');
        localText = cleanExtractedText(rawCombined);
      } catch {
        localExtractFailed = true;
      }

      // If we extracted meaningful readable text locally, return immediately
      if (localText.length >= 25) {
        return res.json({
          fileName,
          extractedText: localText,
          source: 'pdf-text',
          pageCount,
          charCount: localText.length,
        });
      }

      // Fallback for scanned/image-only PDFs or PDFs unpdf couldn't read: use Gemini document reading
      const ai = getGeminiClient();
      if (!ai) {
        return res.status(422).json({
          code: 'SCANNED_PDF_NO_KEY',
          error: localExtractFailed
            ? 'Could not read text from this PDF locally, and Gemini OCR is not configured on the server.'
            : 'No selectable text was found in this PDF (it may be scanned or image-only), and Gemini API is not configured to read scanned PDFs.',
        });
      }

      if (fileBuffer.length > MAX_GEMINI_PDF_FALLBACK_BYTES) {
        return res.status(422).json({
          error:
            'This PDF appears to be scanned/image-only and exceeds the 4 MB OCR fallback limit. Please upload a smaller PDF or a text-based export.',
        });
      }

      const interaction = await ai.interactions.create({
        model: MODEL,
        store: false,
        system_instruction:
          'Extract the readable study text, headings, definitions, formulas, and key facts from this PDF as clean plain text. Only include content actually present in the document.',
        generation_config: { thinking_level: 'low' },
        input: [
          {
            type: 'document',
            mime_type: 'application/pdf',
            data: fileBuffer.toString('base64'),
          },
          {
            type: 'text',
            text: 'Extract clean readable study notes from this PDF so quiz questions can be generated from it.',
          },
        ],
      });

      const geminiText = cleanExtractedText(interaction.output_text ?? '');
      if (!geminiText) {
        return res.status(422).json({
          error: 'Could not extract readable text from this PDF. It may be blank, encrypted, or unreadable.',
        });
      }

      return res.json({
        fileName,
        extractedText: geminiText,
        source: 'gemini-pdf',
        pageCount: pageCount || undefined,
        charCount: geminiText.length,
      });
    }

    return res.status(415).json({
      error: `Unsupported file type for "${fileName}". Please upload a .pdf, .txt, .md, .csv, or .json file.`,
    });
  } catch (err) {
    const info = normalizeUpstreamError(err);
    return res.status(info.status).json({ code: info.code, error: info.message });
  }
});

// Generate structured quiz questions using Gemini Interactions API
app.post('/api/quiz/generate', async (req: Request, res: Response) => {
  try {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        code: 'NO_API_KEY',
        error:
          'Gemini API key is not configured on the server. Check Settings > Secrets or try Demo Mode.',
      });
    }

    const {
      topic = '',
      sourceText = '',
      questionTypes = ['mcq'],
      numQuestions = 5,
      difficulty = 'Medium',
      adaptive = false,
      responseStyle = 'Simple',
    } = req.body ?? {};

    const cleanTopic = String(topic).trim().slice(0, 300);
    const cleanSource = String(sourceText).trim().slice(0, 18000);

    if (!cleanTopic && !cleanSource) {
      return res.status(400).json({
        error: 'Please enter a topic or upload study notes before generating a quiz.',
      });
    }

    const count = Math.min(Math.max(Number(numQuestions) || 5, 1), 15);
    const selectedTypes = Array.isArray(questionTypes)
      ? questionTypes.filter((t) => ALLOWED_QUESTION_TYPES.has(String(t)))
      : ['mcq'];
    if (selectedTypes.length === 0) selectedTypes.push('mcq');

    const styleNote =
      responseStyle === 'Detailed'
        ? 'Write thorough, step-by-step explanations with examples.'
        : responseStyle === 'Exam-oriented'
          ? 'Write crisp, exam-focused explanations highlighting high-yield takeaways and common mistakes.'
          : 'Write clear, beginner-friendly, concise explanations.';

    const difficultyNote = adaptive
      ? `Start near ${difficulty} difficulty and mix easier warm-up questions with harder application questions so adaptive progression works smoothly.`
      : `Target ${difficulty} difficulty for every question.`;

    const typeLabels: Record<string, string> = {
      mcq: 'multiple-choice (provide exactly 4 distinct options)',
      true_false: 'true/false (options must be ["True", "False"])',
      fill_blank: 'fill in the blank (use "____" in the question prompt, options can be [])',
      short_answer: 'short answer (concise expected answer, options can be [])',
    };

    const groundingRule = cleanSource
      ? 'Base EVERY question directly on facts, definitions, concepts, or examples present in the provided Study Material Context. Do NOT generate generic study-habit questions or unrelated trivia.'
      : 'Base every question accurately on the requested primary topic.';

    const promptParts = [
      `Generate exactly ${count} educational quiz questions.`,
      cleanTopic ? `Primary topic: ${cleanTopic}` : '',
      cleanSource ? `Study material context:\n"""\n${cleanSource}\n"""` : '',
      groundingRule,
      `Allowed question types (distribute across these): ${selectedTypes
        .map((t) => `${t} (${typeLabels[t]})`)
        .join('; ')}.`,
      difficultyNote,
      styleNote,
      'Ensure correctAnswer strictly matches one of the options for mcq and true_false questions.',
      'Return accurate, non-ambiguous subtopic labels in "subtopic" so topic-wise performance can be analyzed.',
    ].filter(Boolean);

    const interaction = await ai.interactions.create({
      model: MODEL,
      store: false,
      system_instruction:
        'You are an experienced university tutor creating accurate, well-structured quiz questions grounded strictly in the student’s provided material and topic. Return valid JSON matching the requested schema only.',
      input: promptParts.join('\n\n'),
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Short descriptive title for this quiz.' },
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  type: {
                    type: 'string',
                    description: 'One of: mcq, true_false, fill_blank, short_answer',
                  },
                  question: { type: 'string' },
                  options: {
                    type: 'array',
                    items: { type: 'string' },
                  },
                  correctAnswer: { type: 'string' },
                  explanation: { type: 'string' },
                  subtopic: { type: 'string' },
                  difficulty: {
                    type: 'string',
                    description: 'One of: Easy, Medium, Hard',
                  },
                },
                required: [
                  'id',
                  'type',
                  'question',
                  'options',
                  'correctAnswer',
                  'explanation',
                  'subtopic',
                  'difficulty',
                ],
              },
            },
            studyTip: {
              type: 'string',
              description: 'One actionable revision tip based on the quiz topic.',
            },
          },
          required: ['title', 'questions', 'studyTip'],
        },
      },
    });

    const rawOutput = interaction.output_text ?? '';
    let parsedJson: unknown;
    try {
      parsedJson = safeExtractJson(rawOutput);
    } catch {
      return res.status(502).json({
        code: 'INVALID_MODEL_JSON',
        error:
          'Gemini returned an unexpected format instead of valid quiz JSON. Please try generating again.',
      });
    }

    let validated: ValidatedQuizPayload;
    try {
      validated = validateQuizPayload(parsedJson, cleanTopic || 'Uploaded Notes', String(difficulty));
    } catch (validationErr) {
      return res.status(502).json({
        code: 'INVALID_QUIZ_SCHEMA',
        error:
          validationErr instanceof Error
            ? validationErr.message
            : 'Generated quiz questions did not match the expected structure.',
      });
    }

    return res.json({
      ...validated,
      source: 'gemini',
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    const info = normalizeUpstreamError(err);
    return res.status(info.status).json({ code: info.code, error: info.message });
  }
});

// Chat-style Quiz Assistant using Gemini Interactions API (stateless replay)
app.post('/api/quiz/chat', async (req: Request, res: Response) => {
  try {
    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        code: 'NO_API_KEY',
        error:
          'Gemini API key is not configured on the server. Check Settings > Secrets or use Demo Mode.',
      });
    }

    const { messages = [], responseStyle = 'Simple', contextTopic = '' } = req.body ?? {};
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: 'Please send a message to the quiz assistant.' });
    }

    const styleInstruction =
      responseStyle === 'Detailed'
        ? 'Give detailed, structured explanations with examples and quick practice checks.'
        : responseStyle === 'Exam-oriented'
          ? 'Keep responses sharp, structured into key exam points, formulas, and common pitfalls.'
          : 'Keep responses simple, friendly, and beginner-ready with short paragraphs.';

    const conversation = messages
      .slice(-12)
      .map((m: { role?: string; content?: string }) => ({
        role: m.role === 'assistant' ? 'Tutor' : 'Student',
        content: String(m.content ?? '').slice(0, 4000),
      }))
      .map((m) => `${m.role}: ${m.content}`)
      .join('\n\n');

    const interaction = await ai.interactions.create({
      model: MODEL,
      store: false,
      system_instruction: `You are LearnSmart AI's friendly quiz tutor. ${styleInstruction} If the student asks to be quizzed, ask 1–2 interactive questions at a time or explain clearly when they answer.${
        contextTopic ? ` Current focus topic: ${String(contextTopic).slice(0, 200)}.` : ''
      }`,
      input: conversation,
      generation_config: { thinking_level: 'low' },
    });

    const reply = interaction.output_text?.trim();
    if (!reply) {
      return res.status(502).json({ error: 'No reply received from Gemini.' });
    }

    return res.json({ reply, source: 'gemini' });
  } catch (err) {
    const info = normalizeUpstreamError(err);
    return res.status(info.status).json({ code: info.code, error: info.message });
  }
});

// Ensure unknown API routes always return JSON (never HTML)
app.all('/api/*', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Global API error handler — prevents Express from emitting HTML error pages for /api routes
app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
  if (!req.path.startsWith('/api/')) {
    return next(err);
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        code: 'FILE_TOO_LARGE',
        error: 'Uploaded file exceeds the 10 MB limit. Please choose a smaller document.',
      });
    }
    return res.status(400).json({
      code: err.code,
      error: `Upload error: ${err.message}`,
    });
  }

  const typedErr = err as { type?: string; status?: number; message?: string };
  if (typedErr?.type === 'entity.too.large') {
    return res.status(413).json({
      code: 'PAYLOAD_TOO_LARGE',
      error: 'Request payload is too large. Please keep uploaded PDFs under 10 MB.',
    });
  }
  if (typedErr?.type === 'entity.parse.failed') {
    return res.status(400).json({
      code: 'INVALID_REQUEST_JSON',
      error: 'The request body contained invalid JSON.',
    });
  }

  return res.status(typedErr?.status && typedErr.status >= 400 ? typedErr.status : 500).json({
    code: 'SERVER_ERROR',
    error: typedErr?.message || 'Unexpected server error occurred.',
  });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LearnSmart AI server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
