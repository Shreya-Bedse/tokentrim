import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  IntakeLLMResponseSchema,
  MAX_INTAKE_DESCRIPTION_LENGTH,
  buildIntakeSystemPrompt,
  normalizeExtractedLines,
} from '@/lib/intake-schema';
import {
  checkAndReserveDailyLlmBudget,
  checkRateLimit,
  extractClientIp,
} from '@/lib/rate-limit';

const RequestBodySchema = z.object({
  description: z
    .string()
    .trim()
    .min(10, 'Please describe your LLM workload in at least 10 characters.')
    .max(
      MAX_INTAKE_DESCRIPTION_LENGTH,
      `Description must be ${MAX_INTAKE_DESCRIPTION_LENGTH} characters or fewer.`
    ),
});

const GEMINI_TIMEOUT_MS = 12_000;
const INTAKE_RATE_LIMIT_PER_HOUR = 12;

export async function POST(request: NextRequest) {
  const clientIp = extractClientIp(request.headers);
  const rateCheck = checkRateLimit(
    `intake:${clientIp}`,
    INTAKE_RATE_LIMIT_PER_HOUR,
    60 * 60 * 1000
  );

  if (!rateCheck.allowed) {
    return NextResponse.json(
      {
        error: 'Rate limit reached for AI parsing. You can enter your workload manually below.',
        fallbackToManual: true,
        code: 'RATE_LIMITED',
      },
      {
        status: 429,
        headers: { 'Retry-After': String(rateCheck.retryAfterSeconds) },
      }
    );
  }

  let parsedBody: z.infer<typeof RequestBodySchema>;
  try {
    const json = await request.json();
    const validation = RequestBodySchema.safeParse(json);
    if (!validation.success) {
      return NextResponse.json(
        {
          error: validation.error.issues[0]?.message ?? 'Invalid description input.',
          fallbackToManual: false,
          code: 'VALIDATION_ERROR',
        },
        { status: 400 }
      );
    }
    parsedBody = validation.data;
  } catch {
    return NextResponse.json(
      { error: 'Malformed JSON request body.', fallbackToManual: false, code: 'BAD_JSON' },
      { status: 400 }
    );
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        error:
          'Plain-English AI parser is currently offline (no Gemini API key configured). Please use the manual workload editor below.',
        fallbackToManual: true,
        code: 'AI_DISABLED',
      },
      { status: 503 }
    );
  }

  const budgetCheck = checkAndReserveDailyLlmBudget();
  if (!budgetCheck.allowed) {
    return NextResponse.json(
      {
        error:
          'Daily AI parsing budget cap reached to protect service costs. Please fill in your workload manually below.',
        fallbackToManual: true,
        code: 'DAILY_CAP_REACHED',
      },
      { status: 503 }
    );
  }

  const modelName = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    modelName
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    const geminiResponse = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: buildIntakeSystemPrompt() }],
        },
        contents: [
          {
            role: 'user',
            parts: [{ text: parsedBody.description }],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 1200,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!geminiResponse.ok) {
  const errorDetails = await geminiResponse.text();

  console.error('Gemini API Error:', geminiResponse.status, errorDetails);

  return NextResponse.json(
    {
      error: 'Gemini API request failed. Check the server terminal.',
      fallbackToManual: true,
      code: 'UPSTREAM_ERROR',
    },
    { status: 502 }
  );
}

    const payload = (await geminiResponse.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };

    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return NextResponse.json(
        {
          error: 'AI returned an empty response. Please use the manual form below.',
          fallbackToManual: true,
          code: 'EMPTY_OUTPUT',
        },
        { status: 502 }
      );
    }

    let candidateJson: unknown;
    try {
      const cleaned = rawText
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/\s*```$/, '')
        .trim();
      candidateJson = JSON.parse(cleaned);
    } catch {
      return NextResponse.json(
        {
          error: 'AI response was not valid JSON. Please enter your workload manually below.',
          fallbackToManual: true,
          code: 'INVALID_JSON',
        },
        { status: 422 }
      );
    }

    const schemaResult = IntakeLLMResponseSchema.safeParse(candidateJson);
    if (!schemaResult.success) {
      return NextResponse.json(
        {
          error:
            'AI output failed schema validation. Please adjust or fill in your workload manually below.',
          fallbackToManual: true,
          code: 'SCHEMA_MISMATCH',
        },
        { status: 422 }
      );
    }

    const normalized = normalizeExtractedLines(schemaResult.data);
    return NextResponse.json({
      lines: normalized.lines,
      notes: normalized.notes,
      modelUsed: modelName,
    });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return NextResponse.json(
      {
        error: isAbort
          ? 'AI parsing timed out. Please use the manual form below.'
          : 'Unexpected error while parsing description. Please use the manual form below.',
        fallbackToManual: true,
        code: isAbort ? 'TIMEOUT' : 'UNKNOWN_ERROR',
      },
      { status: isAbort ? 504 : 500 }
    );
  } finally {
    clearTimeout(timeout);
  }
}
