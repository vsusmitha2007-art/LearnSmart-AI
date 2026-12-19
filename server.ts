import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL = 'gemini-helium';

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
  return {
    status: 500,
    code: 'GEMINI_ERROR',
    message: raw.length > 220 ? `${raw.slice(0, 220)}…` : raw || 'Unable to reach Gemini API.',
  };
}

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

// Extract readable text from an uploaded file (plain text handled directly, PDF via Gemini document reading)
app.post('/api/quiz/extract', async (req: Request, res: Response) => {
  try {
    const { fileName, mimeType, base64Data, textContent } = req.body ?? {};
    if (!fileName || typeof fileName !== 'string') {
      return res.status(400).json({ error: 'Missing file name.' });
    }

    const lowerName = fileName.toLowerCase();
    if (
      typeof textContent === 'string' &&
      (lowerName.endsWith('.txt') ||
        lowerName.endsWith('.md') ||
        lowerName.endsWith('.csv') ||
        lowerName.endsWith('.json'))
    ) {
      const cleaned = textContent.replace(/\r\n/g, '\n').trim().slice(0, 24000);
      if (!cleaned) {
        return res.status(400).json({ error: 'The uploaded text file appears to be empty.' });
      }
      return res.json({
        fileName,
        extractedText: cleaned,
        source: 'text',
        charCount: cleaned.length,
      });
    }

    if (mimeType === 'application/pdf' || lowerName.endsWith('.pdf')) {
      if (!base64Data || typeof base64Data !== 'string') {
        return res.status(400).json({ error: 'Missing PDF file content.' });
      }
      if (base64Data.length > 10_000_000) {
        return res.status(413).json({ error: 'PDF is too large. Please keep uploads under 7 MB.' });
      }

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          code: 'NO_API_KEY',
          error:
            'Gemini API key is not configured on the server. Upload a .txt or .md note file, or use Demo Mode.',
        });
      }

      const interaction = await ai.interactions.create({
        model: MODEL,
        store: false,
        system_instruction:
          'Extract the key study text, headings, definitions, formulas, and facts from this document as clean readable plain text. Do not invent content not present in the document.',
        input: [
          {
            type: 'document',
            mime_type: 'application/pdf',
            data: base64Data,
          },
          {
            type: 'text',
            text: 'Extract clean structured study notes from this PDF so quiz questions can be generated from it.',
          },
        ],
      });

      const extractedText = (interaction.output_text ?? '').trim().slice(0, 24000);
      if (!extractedText) {
        return res.status(422).json({
          error: 'Could not extract readable text from this PDF. It may be scanned or empty.',
        });
      }

      return res.json({
        fileName,
        extractedText,
        source: 'gemini-pdf',
        charCount: extractedText.length,
      });
    }

    return res.status(415).json({
      error: `Unsupported file type for "${fileName}". Please upload a .pdf, .txt, .md, or .csv file.`,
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
    const allowedTypes = new Set(['mcq', 'true_false', 'fill_blank', 'short_answer']);
    const selectedTypes = Array.isArray(questionTypes)
      ? questionTypes.filter((t) => allowedTypes.has(String(t)))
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

    const promptParts = [
      `Generate exactly ${count} educational quiz questions.`,
      cleanTopic ? `Primary topic: ${cleanTopic}` : '',
      cleanSource ? `Study material context:\n"""\n${cleanSource}\n"""` : '',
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
        'You are an experienced university tutor creating accurate, well-structured quiz questions. Follow the JSON schema strictly.',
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

    const rawJson = interaction.output_text?.trim();
    if (!rawJson) {
      return res.status(502).json({ error: 'Gemini returned an empty response. Please try again.' });
    }

    const parsed = JSON.parse(rawJson);
    return res.json({
      ...parsed,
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
