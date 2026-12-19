import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  Send,
  Sparkles,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  AIResponseStyle,
  ChatMessage,
  DifficultyLevel,
  GeneratedQuiz,
  QuestionType,
  QuizAttempt,
  RevisionTask,
} from '../types';
import {
  buildDemoChatReply,
  buildDemoQuiz,
  checkGeminiHealth,
  extractMaterialText,
  GeminiHealth,
  generateQuizViaApi,
  sendQuizChatViaApi,
} from '../services/geminiService';
import { formatShortDate, formatTimerSeconds, toISODate } from '../utils/date';

interface AIQuizGeneratorProps {
  defaultStyle: AIResponseStyle;
  defaultDifficulty: DifficultyLevel;
  attempts: QuizAttempt[];
  onSaveAttempt: (attempt: QuizAttempt) => void;
  onScheduleRevision: (task: Omit<RevisionTask, 'id'>) => void;
  notify: (message: string, type?: 'success' | 'error') => void;
}

type QuizTab = 'generate' | 'chat' | 'history';

const QUESTION_TYPE_OPTIONS: Array<{ id: QuestionType; label: string }> = [
  { id: 'mcq', label: 'Multiple-choice' },
  { id: 'true_false', label: 'True or False' },
  { id: 'fill_blank', label: 'Fill in the blanks' },
  { id: 'short_answer', label: 'Short-answer' },
];

export const AIQuizGenerator: React.FC<AIQuizGeneratorProps> = ({
  defaultStyle,
  defaultDifficulty,
  attempts,
  onSaveAttempt,
  onScheduleRevision,
  notify,
}) => {
  const [tab, setTab] = useState<QuizTab>('generate');
  const [health, setHealth] = useState<GeminiHealth | null>(null);

  // Generator config state
  const [topic, setTopic] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [extractMeta, setExtractMeta] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [selectedTypes, setSelectedTypes] = useState<QuestionType[]>(['mcq', 'true_false']);
  const [numQuestions, setNumQuestions] = useState(5);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState(10);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(defaultDifficulty);
  const [adaptive, setAdaptive] = useState(true);
  const [responseStyle, setResponseStyle] = useState<AIResponseStyle>(defaultStyle);

  // Quiz execution state
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [activeQuiz, setActiveQuiz] = useState<GeneratedQuiz | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  // Chat state
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Hi! I am your Quiz Assistant. Ask me to explain a concept, drill you with rapid-fire questions, or test your exam readiness.',
      createdAt: new Date().toISOString(),
    },
  ]);
  const [chatInput, setChatInput] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    checkGeminiHealth().then(setHealth);
  }, []);

  useEffect(() => {
    if (!activeQuiz || submitted || secondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setSubmitted(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeQuiz, submitted, secondsLeft]);

  const toggleQuestionType = (typeId: QuestionType) => {
    setSelectedTypes((prev) => {
      if (prev.includes(typeId)) {
        return prev.length === 1 ? prev : prev.filter((t) => t !== typeId);
      }
      return [...prev, typeId];
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExtractError(null);
    setExtractMeta(null);
    setExtracting(true);
    try {
      const result = await extractMaterialText(file);
      setUploadedFileName(result.fileName);
      setSourceText(result.extractedText);
      const sourceLabel =
        result.source === 'pdf-text'
          ? 'PDF text'
          : result.source === 'gemini-pdf'
            ? 'PDF OCR (Gemini)'
            : 'Notes text';
      const pagesLabel = result.pageCount ? ` · ${result.pageCount} page${result.pageCount === 1 ? '' : 's'}` : '';
      setExtractMeta(`${sourceLabel}${pagesLabel} · ${result.charCount.toLocaleString()} chars`);
      notify(`Extracted ${result.charCount.toLocaleString()} characters from ${result.fileName}.`);
    } catch (err) {
      setExtractError(err instanceof Error ? err.message : 'Unable to read file.');
      setUploadedFileName(null);
      setExtractMeta(null);
    } finally {
      setExtracting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const startQuizObject = (quiz: GeneratedQuiz) => {
    setActiveQuiz(quiz);
    setAnswers({});
    setSubmitted(false);
    setSecondsLeft(quiz.timeLimitMinutes * 60);
  };

  const handleGenerateQuiz = async (forceDemo = false) => {
    setGenError(null);
    if (!topic.trim() && !sourceText.trim()) {
      setGenError('Enter a topic or upload/paste study notes before generating a quiz.');
      return;
    }

    const params = {
      topic: topic.trim(),
      sourceText: sourceText.trim(),
      questionTypes: selectedTypes,
      numQuestions,
      timeLimitMinutes,
      difficulty,
      adaptive,
      responseStyle,
    };

    if (forceDemo) {
      startQuizObject(buildDemoQuiz(params));
      notify('Started quiz in clearly labeled Demo Mode.');
      return;
    }

    setGenerating(true);
    try {
      const quiz = await generateQuizViaApi(params);
      startQuizObject(quiz);
      notify('Generated quiz with Gemini AI.');
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Quiz generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const checkAnswerCorrect = (question: GeneratedQuiz['questions'][number], given: string) => {
    const a = (given || '').trim().toLowerCase();
    const b = (question.correctAnswer || '').trim().toLowerCase();
    if (!a) return false;
    if (question.type === 'mcq' || question.type === 'true_false') {
      return a === b;
    }
    if (question.type === 'fill_blank') {
      return a === b || b.includes(a) || a.includes(b);
    }
    // short_answer: simple keyword overlap check (demo-friendly grading)
    const keywords = b
      .split(/\W+/)
      .filter((w) => w.length >= 4);
    if (keywords.length === 0) return a.length >= 6;
    const matched = keywords.filter((kw) => a.includes(kw)).length;
    return matched / keywords.length >= 0.35;
  };

  const results = useMemo(() => {
    if (!activeQuiz || !submitted) return null;
    const breakdown = activeQuiz.questions.map((q) => ({
      question: q,
      given: answers[q.id] ?? '',
      isCorrect: checkAnswerCorrect(q, answers[q.id] ?? ''),
    }));
    const score = breakdown.filter((b) => b.isCorrect).length;
    const total = breakdown.length;
    const percentage = total > 0 ? Math.round((score / total) * 100) : 0;

    const map = new Map<string, { subtopic: string; correct: number; total: number }>();
    breakdown.forEach((b) => {
      const key = b.question.subtopic || activeQuiz.topic;
      const entry = map.get(key) ?? { subtopic: key, correct: 0, total: 0 };
      entry.total += 1;
      if (b.isCorrect) entry.correct += 1;
      map.set(key, entry);
    });
    const subtopicScores = Array.from(map.values()).map((s) => ({
      ...s,
      pct: s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0,
    }));
    const weakTopics = subtopicScores.filter((s) => s.pct < 70).map((s) => s.subtopic);

    return { breakdown, score, total, percentage, subtopicScores, weakTopics };
  }, [activeQuiz, submitted, answers]);

  const handleSubmitQuiz = () => {
    if (!activeQuiz) return;
    setSubmitted(true);
    const breakdown = activeQuiz.questions.map((q) => ({
      q,
      correct: checkAnswerCorrect(q, answers[q.id] ?? ''),
    }));
    const score = breakdown.filter((b) => b.correct).length;
    const total = breakdown.length;
    const map = new Map<string, { subtopic: string; correct: number; total: number }>();
    breakdown.forEach((b) => {
      const key = b.q.subtopic || activeQuiz.topic;
      const entry = map.get(key) ?? { subtopic: key, correct: 0, total: 0 };
      entry.total += 1;
      if (b.correct) entry.correct += 1;
      map.set(key, entry);
    });
    const subtopicScores = Array.from(map.values());
    const weakTopics = subtopicScores
      .filter((s) => s.correct / Math.max(1, s.total) < 0.7)
      .map((s) => s.subtopic);

    onSaveAttempt({
      id: `attempt-${Date.now()}`,
      quizTitle: activeQuiz.title,
      topic: activeQuiz.topic,
      score,
      total,
      percentage: total > 0 ? Math.round((score / total) * 100) : 0,
      completedAt: new Date().toISOString(),
      source: activeQuiz.source,
      weakTopics,
      subtopicScores,
    });
    notify('Quiz submitted and saved to history.');
  };

  const handleSendChat = async (e: React.FormEvent, useDemo = false) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    setChatError(null);

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
    };
    const nextHistory = [...chatMessages, userMsg];
    setChatMessages(nextHistory);
    setChatInput('');

    if (useDemo || health?.geminiConfigured === false) {
      setChatMessages([
        ...nextHistory,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: buildDemoChatReply(text, responseStyle),
          createdAt: new Date().toISOString(),
          source: 'demo',
        },
      ]);
      return;
    }

    setChatSending(true);
    try {
      const reply = await sendQuizChatViaApi({
        messages: nextHistory,
        responseStyle,
        contextTopic: topic,
      });
      setChatMessages([
        ...nextHistory,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: reply,
          createdAt: new Date().toISOString(),
          source: 'gemini',
        },
      ]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Unable to reach Gemini assistant.');
    } finally {
      setChatSending(false);
    }
  };

  const isDark =
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  const gridStroke = isDark ? 'rgba(216,201,238,0.12)' : 'rgba(101,84,119,0.14)';
  const axisColor = isDark ? '#C6B9D8' : '#655477';

  const inputClass =
    'mt-1 w-full rounded-xl border border-[#655477]/20 dark:border-[#D8C9EE]/20 bg-[#F9F7FC] dark:bg-[#271F35] px-3.5 py-2 text-sm text-[#2E233B] dark:text-[#F2ECF9] focus:border-[#5B447E] focus:outline-none focus:ring-2 focus:ring-[#B9A5D6]/40';

  return (
    <div className="space-y-6">
      {/* Honest Gemini Connection Banner */}
      <div className="lavender-card-soft flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-xs text-[#4A3768] dark:text-[#DDD2EE]">
        <div className="flex items-center gap-2.5">
          <Sparkles className="h-4 w-4 shrink-0 text-[#5B447E] dark:text-[#B9A5D6]" />
          <span>
            {health === null
              ? 'Checking Gemini backend service…'
              : health.geminiConfigured
                ? `Gemini connected via server route (${health.model}). Response style: ${responseStyle}.`
                : 'Gemini API key is not configured on the server. Live calls will show an error, or you can test with clearly labeled Demo Mode.'}
          </span>
        </div>
        <select
          aria-label="AI Response Style"
          value={responseStyle}
          onChange={(e) => setResponseStyle(e.target.value as AIResponseStyle)}
          className="rounded-lg border border-[#655477]/20 dark:border-[#D8C9EE]/20 bg-white dark:bg-[#271F35] px-2.5 py-1 text-xs font-semibold text-[#2E233B] dark:text-[#F2ECF9]"
        >
          <option value="Simple">Style: Simple</option>
          <option value="Detailed">Style: Detailed</option>
          <option value="Exam-oriented">Style: Exam-oriented</option>
        </select>
      </div>

      {/* Mode Switcher */}
      <div className="flex items-center gap-1 w-fit rounded-xl bg-white/80 dark:bg-[#1F192A] p-1 border border-[#655477]/12 dark:border-[#D8C9EE]/12">
        {(
          [
            { id: 'generate', label: 'Quiz Generator' },
            { id: 'chat', label: 'Quiz Assistant' },
            { id: 'history', label: `Attempts (${attempts.length})` },
          ] as Array<{ id: QuizTab; label: string }>
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === item.id
                ? 'bg-[#D8C9EE] text-[#2E233B] dark:bg-[#3A2D4F] dark:text-[#F2ECF9]'
                : 'text-[#655477] dark:text-[#C6B9D8]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'generate' && !activeQuiz && (
        <div className="lavender-card p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
              Build a Personalized Quiz
            </h2>
            <p className="mt-1 text-xs text-[#766588] dark:text-[#9E8EB5]">
              Enter a topic, upload PDF/TXT/MD study notes, or combine both.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                  Topic (optional if uploading notes)
                </label>
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="e.g. Neural Networks & Backpropagation"
                  className={inputClass}
                />
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                    Upload PDF or Notes (.pdf, .txt, .md, .csv, .json · up to 10 MB)
                  </label>
                  {uploadedFileName && (
                    <div className="inline-flex items-center gap-2 text-xs text-[#5B447E] dark:text-[#B9A5D6]">
                      <span className="inline-flex items-center gap-1 max-w-[180px] truncate">
                        <FileText className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{uploadedFileName}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setUploadedFileName(null);
                          setExtractMeta(null);
                          setSourceText('');
                          setExtractError(null);
                        }}
                        className="font-semibold hover:underline"
                      >
                        Clear
                      </button>
                    </div>
                  )}
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.txt,.md,.csv,.json,application/pdf,text/plain,text/markdown,text/csv,application/json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={extracting}
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-1.5 flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[#B9A5D6] bg-[#F7F4FB] dark:bg-[#271F35] px-4 py-3 text-xs font-semibold text-[#4A3768] dark:text-[#DDD2EE] hover:bg-[#EFE9F8] transition-colors"
                >
                  {extracting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Extracting text from file…</span>
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4" />
                      <span>Choose Study Material</span>
                    </>
                  )}
                </button>
                {extractMeta && !extractError && (
                  <p className="mt-1.5 text-xs text-emerald-700 dark:text-emerald-300">
                    {extractMeta}
                  </p>
                )}
                {extractError && (
                  <div
                    role="alert"
                    className="mt-2 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200"
                  >
                    <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{extractError}</span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                  Extracted / pasted study notes
                </label>
                <textarea
                  rows={4}
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  placeholder="Paste lecture notes here or upload a file above…"
                  className={inputClass}
                />
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                  Question types
                </label>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {QUESTION_TYPE_OPTIONS.map((opt) => {
                    const checked = selectedTypes.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => toggleQuestionType(opt.id)}
                        className={`rounded-xl border px-3 py-2 text-xs font-semibold text-left transition-colors ${
                          checked
                            ? 'border-[#5B447E] bg-[#D8C9EE] text-[#2E233B] dark:border-[#B9A5D6] dark:bg-[#3A2D4F] dark:text-[#F2ECF9]'
                            : 'border-[#655477]/18 text-[#655477] dark:border-[#D8C9EE]/18 dark:text-[#C6B9D8]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                    Number of questions
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={15}
                    value={numQuestions}
                    onChange={(e) =>
                      setNumQuestions(Math.max(1, Math.min(15, Number(e.target.value) || 5)))
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                    Time limit (minutes)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={timeLimitMinutes}
                    onChange={(e) =>
                      setTimeLimitMinutes(Math.max(1, Math.min(60, Number(e.target.value) || 10)))
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                    Difficulty level
                  </label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                    className={inputClass}
                  >
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#655477] dark:text-[#C6B9D8]">
                    Difficulty mode
                  </label>
                  <select
                    value={adaptive ? 'adaptive' : 'fixed'}
                    onChange={(e) => setAdaptive(e.target.value === 'adaptive')}
                    className={inputClass}
                  >
                    <option value="adaptive">Adaptive</option>
                    <option value="fixed">Fixed</option>
                  </select>
                </div>
              </div>

              {genError && (
                <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{genError}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  disabled={generating}
                  onClick={() => handleGenerateQuiz(false)}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#5B447E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#493568] disabled:opacity-60 transition-colors whitespace-nowrap"
                >
                  {generating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Generating…</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      <span>Generate with Gemini</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleGenerateQuiz(true)}
                  className="rounded-xl border border-[#B9A5D6] bg-[#F4EFFB] dark:bg-[#271F35] px-4 py-2.5 text-xs font-semibold text-[#4A3768] dark:text-[#E5DCF2] hover:bg-[#E7DDF5] transition-colors whitespace-nowrap"
                >
                  Try Demo Mode
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Active Quiz Runner & Results */}
      {tab === 'generate' && activeQuiz && (
        <div className="space-y-6">
          <div className="lavender-card p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs text-[#766588] dark:text-[#9E8EB5]">
                {activeQuiz.source === 'demo' ? 'Demo Mode Quiz' : 'Generated by Gemini AI'} ·{' '}
                {activeQuiz.responseStyle} · {activeQuiz.adaptive ? 'Adaptive' : 'Fixed'}
              </div>
              <h2 className="mt-1 text-lg font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
                {activeQuiz.title}
              </h2>
            </div>

            <div className="flex items-center gap-4">
              {!submitted && (
                <div className="inline-flex items-center gap-1.5 font-mono text-sm font-semibold text-[#5B447E] dark:text-[#B9A5D6] tabular-nums">
                  <Clock className="h-4 w-4" />
                  <span>{formatTimerSeconds(secondsLeft)}</span>
                </div>
              )}
              <button
                type="button"
                onClick={() => setActiveQuiz(null)}
                className="rounded-xl border border-[#655477]/20 dark:border-[#D8C9EE]/20 px-3.5 py-2 text-xs font-semibold text-[#655477] dark:text-[#C6B9D8] hover:bg-[#EDE7F6] dark:hover:bg-[#2A203A]"
              >
                New Quiz
              </button>
            </div>
          </div>

          {submitted && results && (
            <div className="lavender-card p-6 space-y-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-medium text-[#766588] dark:text-[#9E8EB5]">
                    Final Score
                  </p>
                  <div className="mt-1 flex items-baseline gap-3">
                    <span className="font-mono text-4xl font-semibold text-[#2E233B] dark:text-[#F2ECF9] tabular-nums">
                      {results.percentage}%
                    </span>
                    <span className="text-sm text-[#655477] dark:text-[#C6B9D8] tabular-nums">
                      {results.score} / {results.total} correct
                    </span>
                  </div>
                </div>
                <p className="max-w-md text-xs leading-relaxed text-[#655477] dark:text-[#C6B9D8]">
                  {activeQuiz.studyTip}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 pt-4 border-t border-[#655477]/12 dark:border-[#D8C9EE]/12">
                <div>
                  <h3 className="text-xs font-semibold text-[#2E233B] dark:text-[#F2ECF9] mb-3">
                    Topic-wise Performance
                  </h3>
                  <div className="h-48 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={results.subtopicScores}
                        margin={{ top: 4, right: 8, left: -20, bottom: 0 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
                        <XAxis
                          dataKey="subtopic"
                          tick={{ fill: axisColor, fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis
                          domain={[0, 100]}
                          tick={{ fill: axisColor, fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                          unit="%"
                        />
                        <Tooltip />
                        <Bar
                          dataKey="pct"
                          name="Accuracy %"
                          fill={isDark ? '#B9A5D6' : '#5B447E'}
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
                    Weak Topics & Next Steps
                  </h3>
                  {results.weakTopics.length === 0 ? (
                    <p className="mt-2 text-sm text-emerald-700 dark:text-emerald-300">
                      Great accuracy across every subtopic in this quiz!
                    </p>
                  ) : (
                    <ul className="mt-3 space-y-2.5">
                      {results.weakTopics.map((wt) => (
                        <li
                          key={wt}
                          className="flex items-center justify-between gap-3 rounded-xl bg-[#F7F4FB] dark:bg-[#271F35] px-3.5 py-2.5 text-xs"
                        >
                          <span className="font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
                            {wt}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              onScheduleRevision({
                                topic: `${activeQuiz.topic}: ${wt}`,
                                subjectName: activeQuiz.topic,
                                scheduledDate: toISODate(),
                                durationMinutes: 30,
                                priority: 'High',
                                autoSuggestedPriority: 'High',
                                completed: false,
                                source: 'ai_recommended',
                                notes: 'Scheduled from AI Quiz weak-topic feedback.',
                              });
                              notify(`Added "${wt}" to Revision Planner.`);
                            }}
                            className="font-semibold text-[#5B447E] hover:underline dark:text-[#B9A5D6] whitespace-nowrap"
                          >
                            Add to planner
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Question Cards */}
          <div className="space-y-4">
            {activeQuiz.questions.map((q, index) => {
              const userVal = answers[q.id] ?? '';
              const resultItem = results?.breakdown.find((b) => b.question.id === q.id);

              return (
                <div key={q.id} className="lavender-card p-6">
                  <div className="flex items-center justify-between gap-3 text-xs text-[#766588] dark:text-[#9E8EB5]">
                    <span>
                      Question {index + 1} · {q.subtopic} · {q.difficulty}
                    </span>
                    {submitted && resultItem && (
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          resultItem.isCorrect
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-rose-700 dark:text-rose-300'
                        }`}
                      >
                        {resultItem.isCorrect ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : (
                          <XCircle className="h-4 w-4" />
                        )}
                        {resultItem.isCorrect ? 'Correct' : 'Review'}
                      </span>
                    )}
                  </div>

                  <p className="mt-2 text-sm font-semibold text-[#2E233B] dark:text-[#F2ECF9] leading-relaxed">
                    {q.question}
                  </p>

                  {q.type === 'mcq' || q.type === 'true_false' ? (
                    <div className="mt-4 space-y-2">
                      {q.options.map((opt) => {
                        const selected = userVal === opt;
                        const isAnswer = submitted && opt === q.correctAnswer;
                        return (
                          <button
                            key={opt}
                            type="button"
                            disabled={submitted}
                            onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                            className={`w-full rounded-xl border px-4 py-2.5 text-left text-sm transition-colors ${
                              isAnswer
                                ? 'border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
                                : selected
                                  ? 'border-[#5B447E] bg-[#D8C9EE] text-[#2E233B] dark:border-[#B9A5D6] dark:bg-[#3A2D4F] dark:text-[#F2ECF9]'
                                  : 'border-[#655477]/16 text-[#4A3768] hover:bg-[#F7F4FB] dark:border-[#D8C9EE]/16 dark:text-[#D5CBE4] dark:hover:bg-[#271F35]'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <input
                      type="text"
                      disabled={submitted}
                      value={userVal}
                      onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                      placeholder={
                        q.type === 'fill_blank'
                          ? 'Type the missing word or phrase…'
                          : 'Write a concise answer…'
                      }
                      className={`${inputClass} mt-3`}
                    />
                  )}

                  {submitted && (
                    <div className="mt-4 rounded-xl bg-[#F7F4FB] dark:bg-[#271F35] p-3.5 text-xs text-[#4A3768] dark:text-[#DDD2EE] space-y-1">
                      <div>
                        <span className="font-semibold">Correct answer:</span> {q.correctAnswer}
                      </div>
                      <div>
                        <span className="font-semibold">Explanation:</span> {q.explanation}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {!submitted && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleSubmitQuiz}
                className="rounded-xl bg-[#5B447E] px-6 py-3 text-sm font-semibold text-white hover:bg-[#493568] transition-colors"
              >
                Submit Quiz & View Results
              </button>
            </div>
          )}
        </div>
      )}

      {/* Chat-style Quiz Assistant */}
      {tab === 'chat' && (
        <div className="lavender-card flex h-[540px] flex-col overflow-hidden">
          <div className="border-b border-[#655477]/12 dark:border-[#D8C9EE]/12 px-5 py-3.5 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
                Quiz Assistant Chat
              </h2>
              <p className="text-xs text-[#766588] dark:text-[#9E8EB5]">
                {health?.geminiConfigured
                  ? 'Connected to Gemini'
                  : 'Running in Demo Mode until GEMINI_API_KEY is configured'}
              </p>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#5B447E] text-white'
                      : 'bg-[#F4EFFB] text-[#2E233B] dark:bg-[#271F35] dark:text-[#F2ECF9]'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}
            {chatSending && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-2xl bg-[#F4EFFB] dark:bg-[#271F35] px-4 py-2.5 text-xs text-[#655477] dark:text-[#C6B9D8]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Thinking…</span>
                </div>
              </div>
            )}
          </div>

          {chatError && (
            <div className="mx-5 mb-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2 text-xs text-rose-700 dark:text-rose-200">
              {chatError}
            </div>
          )}

          <form
            onSubmit={(e) => handleSendChat(e, false)}
            className="border-t border-[#655477]/12 dark:border-[#D8C9EE]/12 p-4 flex items-center gap-2"
          >
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask for a quick question on BCNF, Dijkstra, or your notes…"
              className="flex-1 rounded-xl border border-[#655477]/20 dark:border-[#D8C9EE]/20 bg-[#F9F7FC] dark:bg-[#271F35] px-4 py-2.5 text-sm text-[#2E233B] dark:text-[#F2ECF9] focus:border-[#5B447E] focus:outline-none"
            />
            <button
              type="submit"
              disabled={chatSending}
              aria-label="Send message"
              className="inline-flex items-center justify-center rounded-xl bg-[#5B447E] px-4 py-2.5 text-white hover:bg-[#493568] disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      )}

      {/* Attempt History */}
      {tab === 'history' && (
        <div className="lavender-card p-6">
          <h2 className="text-base font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
            Quiz History
          </h2>
          {attempts.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#766588] dark:text-[#9E8EB5]">
              No completed quizzes yet. Generate one above to begin tracking accuracy.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-[#655477]/12 dark:divide-[#D8C9EE]/12">
              {attempts.map((a) => (
                <li
                  key={a.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                >
                  <div>
                    <div className="text-sm font-semibold text-[#2E233B] dark:text-[#F2ECF9]">
                      {a.quizTitle}
                    </div>
                    <div className="mt-0.5 text-xs text-[#766588] dark:text-[#9E8EB5]">
                      {a.topic} · {formatShortDate(a.completedAt.slice(0, 10))} ·{' '}
                      {a.source === 'demo' ? 'Demo Mode' : 'Gemini AI'}
                    </div>
                  </div>
                  <div className="font-mono text-sm font-semibold text-[#5B447E] dark:text-[#B9A5D6] tabular-nums">
                    {a.score}/{a.total} ({a.percentage}%)
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};
