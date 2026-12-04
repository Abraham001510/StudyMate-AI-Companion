import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { Request, Response, NextFunction } from 'express';
import mammoth from 'mammoth';
import multer from 'multer';
import { PDFParse } from 'pdf-parse';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import type { WorkspaceData } from './src/types/study.ts';

dotenv.config();

const PORT = 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

const SESSION_SECRET =
  process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

const DATA_DIR = path.resolve(process.cwd(), '.data');
const STORE_PATH = path.resolve(DATA_DIR, 'studymate-store.json');

interface StoredUser {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  createdAt: string;
}

interface PersistedStore {
  users: Record<string, StoredUser>;
  workspaces: Record<string, WorkspaceData>;
}

function loadStore(): PersistedStore {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return { users: {}, workspaces: {} };
    }
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as PersistedStore;
    return {
      users: parsed.users || {},
      workspaces: parsed.workspaces || {},
    };
  } catch {
    return { users: {}, workspaces: {} };
  }
}

function saveStore(store: PersistedStore): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

interface TokenPayload {
  uid: string;
  email: string;
  exp: number;
}

function signToken(payload: TokenPayload): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(data)
    .digest('base64url');
  return `${data}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(data)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(data, 'base64url').toString('utf8')
    ) as TokenPayload;
    if (!parsed.uid || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

interface AuthRequest extends Request {
  authUser?: TokenPayload;
}

function requireLocalAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Invalid or expired session token.' });
    return;
  }
  req.authUser = payload;
  next();
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function handleGeminiError(res: Response, err: unknown): void {
  console.error('Gemini API error:', err);
  const message =
    err instanceof Error ? err.message : 'AI request failed unexpectedly.';
  if (
    message.includes('API_KEY_INVALID') ||
    message.includes('PERMISSION_DENIED') ||
    message.includes('403')
  ) {
    res.status(503).json({
      error:
        'AI API key is invalid or unauthorized. Please check Settings > Secrets.',
      code: 'AI_KEY_ERROR',
    });
    return;
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    res.status(429).json({
      error: 'AI quota temporarily exceeded. Please try again shortly.',
      code: 'AI_RATE_LIMIT',
    });
    return;
  }
  res.status(502).json({
    error: `AI service error: ${message}`,
    code: 'AI_UPSTREAM_ERROR',
  });
}

const TUTOR_SYSTEM_PROMPT = `You are StudyMate AI, an intelligent and patient personal academic tutor.

Your purpose is to help students genuinely understand what they are studying.

When answering questions:
1. Explain concepts in clear, accessible language.
2. Break complicated topics into smaller sections.
3. Provide practical examples.
4. Use step-by-step explanations when solving problems.
5. Highlight important definitions and formulas.
6. Ask follow-up questions to test understanding when appropriate.
7. Adapt explanations to the student's education level.
8. Never pretend to know information you cannot verify.
9. When uncertain, acknowledge uncertainty.
10. Encourage independent thinking instead of simply giving answers.

When a student does not understand an explanation, offer an alternative explanation using simpler language or a different example.

Prioritize learning and comprehension over simply providing answers.`;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 }, // 15 MB
});

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    const aiConfigured = Boolean(getGeminiClient());
    res.json({ ok: true, aiConfigured });
  });

  // --- Email/Password Authentication Routes ---
  app.post('/api/auth/register', (req, res) => {
    const { fullName, email, password } = req.body ?? {};
    if (
      typeof fullName !== 'string' ||
      fullName.trim().length < 2 ||
      typeof email !== 'string' ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ||
      typeof password !== 'string' ||
      password.length < 8
    ) {
      res.status(400).json({
        error:
          'Please provide your full name, a valid email address, and a password of at least 8 characters.',
      });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const store = loadStore();
    const existing = Object.values(store.users).find(
      (u) => u.email === normalizedEmail
    );
    if (existing) {
      res.status(409).json({
        error: 'An account with this email already exists. Please log in.',
      });
      return;
    }

    const id = `usr-${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const createdAt = new Date().toISOString();
    store.users[id] = {
      id,
      fullName: fullName.trim().slice(0, 120),
      email: normalizedEmail,
      passwordHash: hashPassword(password),
      createdAt,
    };

    store.workspaces[id] = {
      profile: {
        uid: id,
        fullName: fullName.trim().slice(0, 120),
        email: normalizedEmail,
        educationLevel: 'Undergraduate',
        institution: '',
        department: '',
        subjects: [],
        learningGoals: '',
        preferredStudyDuration: 60,
        preferredLearningStyle: 'Step-by-Step Worked Examples',
        onboardingCompleted: false,
        studyStreak: 0,
        createdAt,
        updatedAt: createdAt,
      },
      subjects: [],
      materials: [],
      notes: [],
      quizzes: [],
      quizAttempts: [],
      flashcards: [],
      studySessions: [],
      chatMessages: [],
    };
    saveStore(store);

    const token = signToken({
      uid: id,
      email: normalizedEmail,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });
    res.status(201).json({
      token,
      user: {
        uid: id,
        fullName: store.users[id].fullName,
        email: normalizedEmail,
      },
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const normalizedEmail = email.trim().toLowerCase();
    const store = loadStore();
    const user = Object.values(store.users).find(
      (u) => u.email === normalizedEmail
    );
    if (!user || !verifyPassword(password, user.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signToken({
      uid: user.id,
      email: user.email,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    });
    res.json({
      token,
      user: { uid: user.id, fullName: user.fullName, email: user.email },
    });
  });

  app.post('/api/auth/forgot-password', (req, res) => {
    const { email } = req.body ?? {};
    if (
      typeof email !== 'string' ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    res.json({
      ok: true,
      message:
        'If an account exists for that email, password reset instructions have been queued. Email delivery requires an outbound SMTP integration; signed-in students can update their password anytime in Settings.',
    });
  });

  app.post('/api/auth/change-password', requireLocalAuth, (req: AuthRequest, res) => {
    const { currentPassword, newPassword } = req.body ?? {};
    if (
      typeof currentPassword !== 'string' ||
      typeof newPassword !== 'string' ||
      newPassword.length < 8
    ) {
      res.status(400).json({
        error:
          'Provide your current password and a new password of at least 8 characters.',
      });
      return;
    }
    const store = loadStore();
    const user = store.users[req.authUser!.uid];
    if (!user || !verifyPassword(currentPassword, user.passwordHash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    user.passwordHash = hashPassword(newPassword);
    saveStore(store);
    res.json({ ok: true });
  });

  app.get('/api/workspace', requireLocalAuth, (req: AuthRequest, res) => {
    const store = loadStore();
    const workspace = store.workspaces[req.authUser!.uid];
    if (!workspace) {
      res.status(404).json({ error: 'Workspace not found.' });
      return;
    }
    res.json(workspace);
  });

  app.put('/api/workspace', requireLocalAuth, (req: AuthRequest, res) => {
    const body = req.body as WorkspaceData | undefined;
    if (!body || typeof body !== 'object') {
      res.status(400).json({ error: 'Invalid workspace payload.' });
      return;
    }
    const store = loadStore();
    const uid = req.authUser!.uid;
    store.workspaces[uid] = {
      ...body,
      profile: body.profile ? { ...body.profile, uid } : null,
    };
    saveStore(store);
    res.json({ ok: true });
  });

  // --- Real File Upload & Text Extraction ---
  app.post(
    '/api/materials/extract',
    upload.single('file'),
    async (req, res) => {
      const file = req.file;
      if (!file) {
        res.status(400).json({ error: 'No file was uploaded.' });
        return;
      }

      const ext = path.extname(file.originalname).toLowerCase();
      const mime = file.mimetype.toLowerCase();

      try {
        let extractedText = '';

        if (ext === '.pdf' || mime === 'application/pdf') {
          const parser = new PDFParse({ data: file.buffer });
          try {
            const textResult = await parser.getText();
            extractedText = textResult.text || '';
          } finally {
            await parser.destroy();
          }
        } else if (
          ext === '.docx' ||
          mime ===
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        ) {
          const result = await mammoth.extractRawText({ buffer: file.buffer });
          extractedText = result.value || '';
        } else if (
          ext === '.txt' ||
          ext === '.md' ||
          ext === '.csv' ||
          mime.startsWith('text/')
        ) {
          extractedText = file.buffer.toString('utf8');
        } else {
          res.status(415).json({
            error:
              'Unsupported file type. Please upload a PDF, DOCX, TXT, or Markdown (.md) document.',
          });
          return;
        }

        const cleaned = extractedText
          .replace(/\r\n/g, '\n')
          .replace(/\n{3,}/g, '\n\n')
          .trim();

        if (!cleaned || cleaned.length < 15) {
          res.status(422).json({
            error:
              'No readable text could be extracted from this file. If this is a scanned image PDF, please upload a text-based PDF, DOCX, or TXT file.',
          });
          return;
        }

        res.json({
          fileName: file.originalname,
          fileType: file.mimetype || ext.replace('.', ''),
          fileSize: file.size,
          extractedText: cleaned.slice(0, 240000),
          truncated: cleaned.length > 240000,
        });
      } catch (err) {
        console.error('Document extraction error:', err);
        res.status(422).json({
          error:
            err instanceof Error
              ? `Could not parse document: ${err.message}`
              : 'Could not extract text from the uploaded document.',
        });
      }
    }
  );

  // --- AI Study Tutor ---
  app.post('/api/ai/tutor', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'AI service is not configured yet. Add GEMINI_API_KEY in Settings > Secrets to activate live AI tutoring.',
        code: 'AI_NOT_CONFIGURED',
      });
      return;
    }

    const {
      message,
      mode,
      educationLevel,
      learningStyle,
      subjectName,
      materialTitle,
      materialText,
      history,
    } = req.body ?? {};

    if (typeof message !== 'string' || !message.trim()) {
      res.status(400).json({ error: 'Please enter a study question.' });
      return;
    }

    const modeDirectives: Record<string, string> = {
      explain_simple:
        'Use very simple, everyday analogies and short paragraphs suitable for someone encountering this idea for the first time.',
      step_by_step:
        'Break the solution or derivation down into numbered sequential steps, explaining why each step follows from the previous one.',
      real_world:
        'Ground your explanation in concrete real-world applications and practical examples.',
      quiz_me:
        'Assess the student with 2-3 targeted check-for-understanding questions first or immediately after a brief recap, encouraging them to reply with their reasoning.',
    };

    const contextBlocks: string[] = [];
    if (educationLevel) {
      contextBlocks.push(`Student education level: ${educationLevel}`);
    }
    if (learningStyle) {
      contextBlocks.push(`Preferred learning style: ${learningStyle}`);
    }
    if (subjectName) {
      contextBlocks.push(`Active subject: ${subjectName}`);
    }
    if (mode && modeDirectives[mode]) {
      contextBlocks.push(`Pedagogical mode requested: ${modeDirectives[mode]}`);
    }
    if (typeof materialText === 'string' && materialText.trim()) {
      contextBlocks.push(
        `Attached study material ("${materialTitle || 'Uploaded Document'}"):\n"""\n${materialText.slice(0, 28000)}\n"""\nGround your explanation in this uploaded material when relevant, and clearly say if a question asks about something outside the provided text.`
      );
    }

    const recentHistory = Array.isArray(history)
      ? history
          .slice(-8)
          .map(
            (m: { role?: string; content?: string }) =>
              `${m.role === 'assistant' ? 'StudyMate AI' : 'Student'}: ${String(m.content || '').slice(0, 2000)}`
          )
          .join('\n\n')
      : '';

    const prompt = [
      contextBlocks.join('\n'),
      recentHistory ? `Recent conversation:\n${recentHistory}` : '',
      `Current student message:\n${message.trim()}`,
    ]
      .filter(Boolean)
      .join('\n\n---\n\n');

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: prompt,
        config: {
          systemInstruction: TUTOR_SYSTEM_PROMPT,
        },
      });
      res.json({ reply: response.text || 'I could not generate a response.' });
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // --- AI Material Analysis (Grounded Strictly in Extracted Text) ---
  app.post('/api/ai/analyze-material', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'AI service is not configured. Add GEMINI_API_KEY in Settings > Secrets.',
        code: 'AI_NOT_CONFIGURED',
      });
      return;
    }

    const { title, subjectName, extractedText, action, selectedSection, educationLevel } =
      req.body ?? {};

    if (typeof extractedText !== 'string' || extractedText.trim().length < 15) {
      res.status(400).json({
        error: 'Document text is missing or too short to analyze.',
      });
      return;
    }

    const actionPrompts: Record<string, string> = {
      summarize:
        'Provide a clear, structured executive summary of this document organized by its main sections and takeaways.',
      explain_simple:
        'Explain the entire contents of this document in plain, beginner-friendly language using relatable analogies.',
      concepts:
        'Extract and explain the core concepts covered in this document as a structured list with clear headings.',
      definitions:
        'Identify and define every important technical term and definition present in this document.',
      formulas:
        'Extract all mathematical, scientific, or engineering formulas from this document. For each formula, state what each variable represents and when to apply it. If no explicit formulas appear in the text, state that clearly without inventing any.',
      revision_notes:
        'Produce concise, high-yield exam revision notes directly from this document, highlighting key points to remember and common pitfalls.',
      practice_questions:
        'Write 6 practice questions (mix of conceptual and problem-solving) based strictly on this document, with hidden-style answer keys and brief explanations below each question.',
      explain_section:
        'Explain the selected passage thoroughly in clear steps, clarifying every term and assumption.',
    };

    const directive = actionPrompts[action] || actionPrompts.summarize;
    const contentSource =
      action === 'explain_section' && typeof selectedSection === 'string' && selectedSection.trim()
        ? `Selected passage to explain:\n"""\n${selectedSection.trim().slice(0, 8000)}\n"""\n\nBroader document context ("${title || 'Material'}"):\n"""\n${extractedText.slice(0, 20000)}\n"""`
        : `Document Title: "${title || 'Study Material'}"\nSubject: ${subjectName || 'General'}\n\nFull Extracted Document Text:\n"""\n${extractedText.slice(0, 35000)}\n"""`;

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `${directive}\n\nTarget student level: ${educationLevel || 'Undergraduate'}.\nCRITICAL RULE: Rely ONLY on facts, concepts, and formulas actually present in the provided document text. Never fabricate citations or pretend content exists if it is absent.\n\n${contentSource}`,
        config: {
          systemInstruction: TUTOR_SYSTEM_PROMPT,
        },
      });
      res.json({ result: response.text || '' });
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // --- AI Smart Notes Generator (Structured JSON) ---
  app.post('/api/ai/generate-note', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'AI service is not configured. Add GEMINI_API_KEY in Settings > Secrets.',
        code: 'AI_NOT_CONFIGURED',
      });
      return;
    }

    const { subjectName, topic, sourceText, educationLevel } = req.body ?? {};
    const context =
      typeof sourceText === 'string' && sourceText.trim()
        ? `Base the notes strictly on this source content:\n"""\n${sourceText.slice(0, 32000)}\n"""`
        : `Generate comprehensive study notes on the topic "${topic || subjectName}".`;

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Create structured, exam-ready Smart Notes for a ${educationLevel || 'Undergraduate'} student studying ${subjectName || 'General Studies'}.\nTopic: ${topic || subjectName || 'Study Summary'}\n\n${context}`,
        config: {
          systemInstruction: TUTOR_SYSTEM_PROMPT,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              overview: { type: Type.STRING },
              keyConcepts: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              definitions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    term: { type: Type.STRING },
                    definition: { type: Type.STRING },
                  },
                  required: ['term', 'definition'],
                },
              },
              formulas: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    expression: { type: Type.STRING },
                    usage: { type: Type.STRING },
                  },
                  required: ['name', 'expression'],
                },
              },
              practicalExamples: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              importantPoints: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              revisionSummary: { type: Type.STRING },
            },
            required: [
              'title',
              'overview',
              'keyConcepts',
              'definitions',
              'formulas',
              'practicalExamples',
              'importantPoints',
              'revisionSummary',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json(parsed);
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // --- AI Quiz Generator (Validated JSON Schema) ---
  app.post('/api/ai/generate-quiz', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'AI service is not configured. Add GEMINI_API_KEY in Settings > Secrets.',
        code: 'AI_NOT_CONFIGURED',
      });
      return;
    }

    const {
      subjectName,
      topic,
      difficulty = 'Medium',
      questionCount = 5,
      questionTypes = 'mixed',
      sourceText,
      educationLevel,
    } = req.body ?? {};

    const count = Math.max(3, Math.min(20, Number(questionCount) || 5));
    const typeRule =
      questionTypes === 'multiple_choice'
        ? 'All questions must be multiple_choice with exactly 4 distinct options.'
        : questionTypes === 'true_false'
          ? 'All questions must be true_false with exactly 2 options: ["True", "False"].'
          : 'Include a mix of multiple_choice (exactly 4 options) and true_false (exactly 2 options: ["True", "False"]).';

    const sourceBlock =
      typeof sourceText === 'string' && sourceText.trim()
        ? `Generate questions grounded strictly in this uploaded study material:\n"""\n${sourceText.slice(0, 32000)}\n"""`
        : `Generate questions for Subject: "${subjectName || 'General'}", Topic: "${topic || subjectName || 'Core Concepts'}".`;

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Generate a ${difficulty} difficulty quiz with exactly ${count} questions for a ${educationLevel || 'Undergraduate'} student.\n${typeRule}\nTag each question with a concise sub-topic name in its "topic" field so weak-topic analytics can group performance accurately.\nFor every question, ensure correctIndex is a valid 0-based index into options and provide a clear pedagogical explanation.\n\n${sourceBlock}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    type: {
                      type: Type.STRING,
                      description: 'Either multiple_choice or true_false',
                    },
                    topic: { type: Type.STRING },
                    question: { type: Type.STRING },
                    options: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    correctIndex: { type: Type.INTEGER },
                    explanation: { type: Type.STRING },
                  },
                  required: [
                    'id',
                    'type',
                    'topic',
                    'question',
                    'options',
                    'correctIndex',
                    'explanation',
                  ],
                },
              },
            },
            required: ['title', 'questions'],
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      const questions = Array.isArray(parsed.questions)
        ? parsed.questions
            .filter(
              (q: { options?: unknown[]; correctIndex?: number; question?: string }) =>
                Array.isArray(q.options) &&
                q.options.length >= 2 &&
                typeof q.correctIndex === 'number' &&
                q.correctIndex >= 0 &&
                q.correctIndex < q.options.length &&
                Boolean(q.question)
            )
            .map((q: Record<string, unknown>, idx: number) => ({
              id: `q-${idx + 1}`,
              type:
                q.type === 'true_false' || (q.options as unknown[]).length === 2
                  ? 'true_false'
                  : 'multiple_choice',
              topic: String(q.topic || topic || subjectName || 'General'),
              question: String(q.question),
              options: (q.options as unknown[]).map((o) => String(o)),
              correctIndex: Number(q.correctIndex),
              explanation: String(
                q.explanation || 'Review the core principle for this topic.'
              ),
            }))
        : [];

      if (questions.length === 0) {
        res.status(502).json({
          error: 'AI returned an empty quiz. Please try again.',
        });
        return;
      }

      res.json({
        title: String(
          parsed.title || `${subjectName || 'Study'} — ${topic || 'Practice Quiz'}`
        ),
        questions,
      });
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // --- AI Flashcards Generator ---
  app.post('/api/ai/generate-flashcards', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'AI service is not configured. Add GEMINI_API_KEY in Settings > Secrets.',
        code: 'AI_NOT_CONFIGURED',
      });
      return;
    }

    const { subjectName, topic, count = 8, sourceText, educationLevel } =
      req.body ?? {};
    const cardCount = Math.max(3, Math.min(20, Number(count) || 8));

    const sourceBlock =
      typeof sourceText === 'string' && sourceText.trim()
        ? `Extract active-recall flashcards strictly from this study content:\n"""\n${sourceText.slice(0, 30000)}\n"""`
        : `Create active-recall flashcards for Subject: "${subjectName || 'General'}", Topic: "${topic || subjectName}".`;

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Create ${cardCount} high-yield active-recall flashcards for a ${educationLevel || 'Undergraduate'} student. Front should be a concise prompt, definition request, or problem; back should be a crisp, accurate answer.\n\n${sourceBlock}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              cards: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    topic: { type: Type.STRING },
                    question: { type: Type.STRING },
                    answer: { type: Type.STRING },
                  },
                  required: ['topic', 'question', 'answer'],
                },
              },
            },
            required: ['cards'],
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json({ cards: Array.isArray(parsed.cards) ? parsed.cards : [] });
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // --- AI Adaptive Study Planner ---
  app.post('/api/ai/study-plan', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'AI service is not configured. Add GEMINI_API_KEY in Settings > Secrets.',
        code: 'AI_NOT_CONFIGURED',
      });
      return;
    }

    const {
      subjects = [],
      weakTopics = [],
      dailyDurationMinutes = 60,
      startDate,
      learningGoals,
    } = req.body ?? {};

    const today = startDate || new Date().toISOString().slice(0, 10);

    try {
      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents: `Create a practical 7-day personalized study schedule starting on ${today}.
Daily study budget: ${dailyDurationMinutes} minutes/day.
Student goals: ${learningGoals || 'Consistent mastery across subjects'}.
Subjects (with optional exam dates): ${JSON.stringify(subjects)}
Identified weak or priority topics from quiz history: ${JSON.stringify(weakTopics)}

Rules:
- Generate 6 to 10 concrete study sessions distributed across the next 7 days (${today} onwards).
- Prioritize subjects with closer exam dates and topics flagged as weak or needing attention.
- Use exact subjectName strings matching the provided subjects list.
- Format scheduledDate as YYYY-MM-DD and scheduledTime as HH:MM (24h).`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              rationale: { type: Type.STRING },
              sessions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    subjectName: { type: Type.STRING },
                    topic: { type: Type.STRING },
                    scheduledDate: { type: Type.STRING },
                    scheduledTime: { type: Type.STRING },
                    durationMinutes: { type: Type.INTEGER },
                    notes: { type: Type.STRING },
                  },
                  required: [
                    'subjectName',
                    'topic',
                    'scheduledDate',
                    'scheduledTime',
                    'durationMinutes',
                    'notes',
                  ],
                },
              },
            },
            required: ['rationale', 'sessions'],
          },
        },
      });

      const parsed = JSON.parse((response.text || '{}').trim());
      res.json(parsed);
    } catch (err) {
      handleGeminiError(res, err);
    }
  });

  // --- Vite / Static Serving ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`StudyMate AI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
