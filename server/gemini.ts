import { GoogleGenAI } from '@google/genai';

export type OutputLanguage = 'auto' | 'en' | 'mr' | 'hi';

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'MY_GEMINI_API_KEY');
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_NOT_CONFIGURED: Please configure GEMINI_API_KEY in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getMediaBetaClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_NOT_CONFIGURED: Please configure GEMINI_API_KEY in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      timeout: 300_000,
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

function languageInstruction(outputLanguage: OutputLanguage): string {
  if (outputLanguage === 'mr') {
    return 'Write all visible user-facing headings, copy, buttons, labels, and descriptions in natural Marathi (मराठी, Devanagari script). Keep HTML tags, CSS selectors, JS code, and technical identifiers in English.';
  }
  if (outputLanguage === 'hi') {
    return 'Write all visible user-facing headings, copy, buttons, labels, and descriptions in natural Hindi (हिंदी, Devanagari script). Keep HTML tags, CSS selectors, JS code, and technical identifiers in English.';
  }
  if (outputLanguage === 'en') {
    return 'Write all visible user-facing headings, copy, buttons, labels, and descriptions in crisp, natural English.';
  }
  return 'Automatically detect the language of the user prompt (English, Marathi Devanagari, Hindi Devanagari, or mixed Marathi/Hindi + English). Generate all visible user-facing headings, copy, buttons, labels, and descriptions in that same primary language. Keep HTML tags, CSS, JS code, and technical identifiers in English.';
}

export function formatGeminiError(err: unknown): { status: number; code: string; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('GEMINI_NOT_CONFIGURED')) {
    return {
      status: 503,
      code: 'GEMINI_NOT_CONFIGURED',
      message: 'Gemini API key is not configured yet. Please add GEMINI_API_KEY in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429') || raw.toLowerCase().includes('quota')) {
    return {
      status: 429,
      code: 'QUOTA_OR_PAID_KEY_REQUIRED',
      message: 'Quota exceeded or this model requires a billing-enabled paid Gemini API key in Settings > Secrets.',
    };
  }
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      code: 'API_KEY_ERROR',
      message: 'Gemini API rejected the configured key. Please verify your key in Settings > Secrets.',
    };
  }
  return {
    status: 502,
    code: 'AI_GENERATION_FAILED',
    message: raw.slice(0, 400),
  };
}

function parseJsonSafe<T>(text: string | undefined, fallbackMsg: string): T {
  if (!text) throw new Error(fallbackMsg);
  const cleaned = text.trim().replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  return JSON.parse(cleaned) as T;
}

export interface WebsiteFile {
  path: string;
  content: string;
  language: string;
}

export interface GeneratedWebsitePayload {
  projectName: string;
  summary: string;
  detectedLanguage: 'en' | 'mr' | 'hi';
  files: WebsiteFile[];
  previewHtml: string;
}

const WEBSITE_SCHEMA = {
  type: 'object',
  properties: {
    projectName: { type: 'string' },
    summary: { type: 'string' },
    detectedLanguage: { type: 'string', enum: ['en', 'mr', 'hi'] },
    files: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          path: { type: 'string' },
          content: { type: 'string' },
          language: { type: 'string' },
        },
        required: ['path', 'content', 'language'],
      },
    },
    previewHtml: { type: 'string' },
  },
  required: ['projectName', 'summary', 'detectedLanguage', 'files', 'previewHtml'],
};

export async function generateWebsite(params: {
  prompt: string;
  outputLanguage: OutputLanguage;
  appType?: string;
}): Promise<GeneratedWebsitePayload> {
  const ai = getAiClient();
  const systemInstruction = `You are CreateX AI Website Builder, an expert React, TypeScript, HTML, CSS, and UI engineer.
Generate a complete, responsive, visually impressive multi-section website or web application based on the user's prompt.
${languageInstruction(params.outputLanguage)}
Requirements:
1. Return clean modular files in "files" array (at minimum: "src/App.tsx", "src/components/Navbar.tsx", "src/components/Hero.tsx", "src/components/Features.tsx", "src/components/Footer.tsx", "src/styles.css", "package.json", "README.md").
2. Also return "previewHtml": a SINGLE complete, self-contained HTML5 document (<!doctype html>...) that renders the live interactive website inside a sandboxed iframe with NO external build step needed. Include Google Fonts (Plus Jakarta Sans, Noto Sans Devanagari), clean embedded CSS with responsive media queries, crisp inline SVG icons/illustrations (NO broken external image URLs), working JavaScript interactions (tabs, cart/booking/filter/forms/modals/navigation), and polished modern design matching the prompt domain.
3. For Marathi and Hindi websites, ensure crisp Devanagari rendering using font-family: 'Noto Sans Devanagari', 'Plus Jakarta Sans', sans-serif.
4. Keep HTML inside previewHtml free of unsafe external redirects or parent window access.`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction: systemInstruction,
    input: `Category: ${params.appType || 'website'}\nUser Request:\n${params.prompt}`,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: WEBSITE_SCHEMA,
    },
    store: false,
  });

  return parseJsonSafe<GeneratedWebsitePayload>(
    interaction.output_text,
    'Gemini did not return website code.'
  );
}

export async function editWebsite(params: {
  instruction: string;
  outputLanguage: OutputLanguage;
  currentFiles: WebsiteFile[];
  currentPreviewHtml: string;
  chatHistory: { role: string; text: string }[];
}): Promise<GeneratedWebsitePayload> {
  const ai = getAiClient();
  const compactFiles = params.currentFiles.map((f) => ({
    path: f.path,
    language: f.language,
    content: f.content.slice(0, 14000),
  }));

  const systemInstruction = `You are CreateX AI Website Builder performing a surgical edit on an existing website project.
Preserve all existing pages, functionality, and project files that the user did not ask to remove.
Understand edit requests in English, Marathi (मराठी), Hindi (हिंदी), or mixed languages.
${languageInstruction(params.outputLanguage)}
Return the updated full "files" array and updated complete self-contained "previewHtml" HTML5 document reflecting the requested change accurately, keeping all interactive controls working.`;

  const inputPayload = `Current project files:\n${JSON.stringify(compactFiles)}\n\nCurrent previewHtml:\n${params.currentPreviewHtml.slice(0, 26000)}\n\nRecent conversation:\n${params.chatHistory.slice(-6).map((m) => `${m.role}: ${m.text}`).join('\n')}\n\nUser edit request:\n${params.instruction}`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction: systemInstruction,
    input: inputPayload,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: WEBSITE_SCHEMA,
    },
    store: false,
  });

  return parseJsonSafe<GeneratedWebsitePayload>(
    interaction.output_text,
    'Gemini did not return updated website code.'
  );
}

export async function generateImageWithGemini(params: {
  prompt: string;
  style: string;
  aspectRatio: string;
  referenceImageBase64?: string;
  referenceMimeType?: string;
}): Promise<{ dataUrl: string; mimeType: string }> {
  const ai = getAiClient();
  const enhancedPrompt = `${params.prompt.trim()}\nStyle: ${params.style}. High craft, clean lighting, balanced composition, no distorted text.`;

  const input =
    params.referenceImageBase64 && params.referenceMimeType
      ? [
          {
            type: 'image' as const,
            data: params.referenceImageBase64,
            mime_type: params.referenceMimeType,
          },
          { type: 'text' as const, text: enhancedPrompt },
        ]
      : enhancedPrompt;

  const allowedRatios = new Set(['1:1', '16:9', '9:16', '4:5', '3:2', '2:3', '3:4', '4:3']);
  const safeRatio = allowedRatios.has(params.aspectRatio) ? params.aspectRatio : '1:1';

  const interaction = await ai.interactions.create({
    model: 'gemini-3.1-flash-lite-image',
    input,
    response_format: {
      type: 'image',
      aspect_ratio: safeRatio,
    },
    store: false,
  });

  const img = interaction.output_image;
  if (!img?.data) {
    throw new Error('No image data returned by gemini-3.1-flash-lite-image.');
  }
  const mimeType = img.mime_type || 'image/png';
  return {
    dataUrl: `data:${mimeType};base64,${img.data}`,
    mimeType,
  };
}

export async function generateVideoWithGemini(params: {
  prompt: string;
  style: string;
  aspectRatio: '16:9' | '9:16';
  duration: string;
  referenceImageBase64?: string;
  referenceMimeType?: string;
}): Promise<{ buffer: Buffer; mimeType: string }> {
  const mediaBetaAi = getMediaBetaClient();
  const fullPrompt = `${params.prompt.trim()}\nStyle: ${params.style}. Cinematic motion, coherent lighting, smooth camera movement.`;

  const input =
    params.referenceImageBase64 && params.referenceMimeType
      ? [
          {
            type: 'image' as const,
            data: params.referenceImageBase64,
            mime_type: params.referenceMimeType,
          },
          { type: 'text' as const, text: fullPrompt },
        ]
      : fullPrompt;

  const durNum = Math.min(15, Math.max(3, Number.parseInt(params.duration, 10) || 6));

  const interaction = await mediaBetaAi.interactions.create(
    {
      model: 'gemini-omni-1.2-flash',
      input,
      background: false,
      store: false,
      stream: false,
      response_format: {
        type: 'video',
        aspect_ratio: params.aspectRatio === '9:16' ? '9:16' : '16:9',
        duration: `${durNum}s`,
        resolution: '720p',
      },
    },
    { timeout: 300_000 }
  );

  const videoPart = interaction.output_video;
  if (videoPart?.data) {
    return {
      buffer: Buffer.from(videoPart.data, 'base64'),
      mimeType: videoPart.mime_type || 'video/mp4',
    };
  }
  if (videoPart?.uri) {
    const parsedUri = new URL(videoPart.uri);
    if (
      parsedUri.protocol !== 'https:' ||
      parsedUri.hostname !== 'generativelanguage.googleapis.com'
    ) {
      throw new Error(`Unexpected video output host: ${parsedUri.origin}`);
    }
    const upstream = await fetch(parsedUri, {
      headers: { 'x-goog-api-key': process.env.GEMINI_API_KEY ?? '' },
    });
    if (!upstream.ok) {
      throw new Error(`Video download failed: HTTP ${upstream.status}`);
    }
    return {
      buffer: Buffer.from(await upstream.arrayBuffer()),
      mimeType: upstream.headers.get('content-type') || 'video/mp4',
    };
  }
  throw new Error(`No video output returned (status: ${interaction.status ?? 'unknown'}).`);
}

export async function generatePosterBlueprint(params: {
  prompt: string;
  category: string;
  outputLanguage: OutputLanguage;
  aspectRatio: string;
}) {
  const ai = getAiClient();
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction: `You are a graphic design director creating a structured Canva-style poster layout blueprint.
${languageInstruction(params.outputLanguage)}
Output clean, impactful headline, subheadline, call-to-action, event/offer details, a cohesive palette (hex colors), and positioned elements (coordinates in 0-100 percentage of canvas).`,
    input: `Category: ${params.category}\nAspect Ratio: ${params.aspectRatio}\nPrompt: ${params.prompt}`,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          backgroundColor: { type: 'string' },
          accentColor: { type: 'string' },
          secondaryColor: { type: 'string' },
          textColor: { type: 'string' },
          headline: { type: 'string' },
          subheadline: { type: 'string' },
          bodyText: { type: 'string' },
          ctaText: { type: 'string' },
          footerNote: { type: 'string' },
          badgeText: { type: 'string' },
        },
        required: [
          'title',
          'backgroundColor',
          'accentColor',
          'secondaryColor',
          'textColor',
          'headline',
          'subheadline',
          'bodyText',
          'ctaText',
          'footerNote',
          'badgeText',
        ],
      },
    },
    store: false,
  });

  return parseJsonSafe(interaction.output_text, 'Failed to generate poster layout.');
}

export async function generateLogoConcepts(params: {
  brandName: string;
  industry: string;
  style: string;
  prompt: string;
  outputLanguage: OutputLanguage;
}) {
  const ai = getAiClient();
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction: `You are a brand identity designer. Generate 3 distinct, minimal, crisp geometric SVG logo concepts (viewBox="0 0 120 120", NO external fonts or scripts, clean <svg> primitives only) plus color palettes and brand identity guidance.
${languageInstruction(params.outputLanguage)}`,
    input: `Brand Name: ${params.brandName}\nIndustry: ${params.industry}\nStyle: ${params.style}\nNotes: ${params.prompt}`,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          brandVoice: { type: 'string' },
          taglineSuggestions: { type: 'array', items: { type: 'string' } },
          typographyPair: { type: 'string' },
          colorPalette: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                hex: { type: 'string' },
                role: { type: 'string' },
              },
              required: ['name', 'hex', 'role'],
            },
          },
          concepts: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                name: { type: 'string' },
                rationale: { type: 'string' },
                svgMarkup: { type: 'string' },
                primaryHex: { type: 'string' },
                backgroundHex: { type: 'string' },
              },
              required: ['name', 'rationale', 'svgMarkup', 'primaryHex', 'backgroundHex'],
            },
          },
        },
        required: ['brandVoice', 'taglineSuggestions', 'typographyPair', 'colorPalette', 'concepts'],
      },
    },
    store: false,
  });

  return parseJsonSafe(interaction.output_text, 'Failed to generate logo concepts.');
}

export async function generateSocialDesign(params: {
  platformFormat: string;
  prompt: string;
  tone: string;
  outputLanguage: OutputLanguage;
}) {
  const ai = getAiClient();
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction: `You are a social media creative director. Generate high-converting visual design copy, color palette, hashtags, and posting caption for the requested format.
${languageInstruction(params.outputLanguage)}`,
    input: `Format: ${params.platformFormat}\nTone: ${params.tone}\nPrompt: ${params.prompt}`,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          headline: { type: 'string' },
          subheadline: { type: 'string' },
          ctaText: { type: 'string' },
          caption: { type: 'string' },
          hashtags: { type: 'array', items: { type: 'string' } },
          backgroundColor: { type: 'string' },
          accentColor: { type: 'string' },
          textColor: { type: 'string' },
          hookLine: { type: 'string' },
        },
        required: [
          'headline',
          'subheadline',
          'ctaText',
          'caption',
          'hashtags',
          'backgroundColor',
          'accentColor',
          'textColor',
          'hookLine',
        ],
      },
    },
    store: false,
  });

  return parseJsonSafe(interaction.output_text, 'Failed to generate social design.');
}

export async function generateDocumentContent(params: {
  docType: string;
  prompt: string;
  outputLanguage: OutputLanguage;
}) {
  const ai = getAiClient();
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction: `You are an expert document designer producing crisp, ready-to-export structured documents (Resume, CV, Business Proposal, Brochure, Report, Certificate, Invitation, Business Card, or Infographic).
${languageInstruction(params.outputLanguage)}`,
    input: `Document Type: ${params.docType}\nDetails:\n${params.prompt}`,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          subtitle: { type: 'string' },
          accentColor: { type: 'string' },
          headerMeta: { type: 'string' },
          sections: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                heading: { type: 'string' },
                body: { type: 'string' },
                bullets: { type: 'array', items: { type: 'string' } },
              },
              required: ['heading', 'body', 'bullets'],
            },
          },
          footerNote: { type: 'string' },
        },
        required: ['title', 'subtitle', 'accentColor', 'headerMeta', 'sections', 'footerNote'],
      },
    },
    store: false,
  });

  return parseJsonSafe(interaction.output_text, 'Failed to generate document.');
}

export async function generatePresentationDeck(params: {
  prompt: string;
  slideCount: number;
  theme: string;
  outputLanguage: OutputLanguage;
}) {
  const ai = getAiClient();
  const count = Math.min(12, Math.max(3, params.slideCount || 6));
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction: `You are a presentation architect. Create exactly ${count} polished, concise, executive-ready slides with strong titles, 3-4 punchy bullet points per slide, and helpful speaker notes.
${languageInstruction(params.outputLanguage)}`,
    input: `Theme: ${params.theme}\nTopic & requirements:\n${params.prompt}`,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          deckTitle: { type: 'string' },
          subtitle: { type: 'string' },
          slides: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                subtitle: { type: 'string' },
                bullets: { type: 'array', items: { type: 'string' } },
                speakerNotes: { type: 'string' },
              },
              required: ['title', 'subtitle', 'bullets', 'speakerNotes'],
            },
          },
        },
        required: ['deckTitle', 'subtitle', 'slides'],
      },
    },
    store: false,
  });

  return parseJsonSafe(interaction.output_text, 'Failed to generate presentation.');
}

export async function generateWrittenContent(params: {
  contentType: string;
  topic: string;
  tone: string;
  outputLanguage: OutputLanguage;
}): Promise<{ title: string; content: string; keyTakeaways: string[] }> {
  const ai = getAiClient();
  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    system_instruction: `You are a senior copywriter and strategist. Produce engaging, polished, ready-to-publish copy with clear structure and zero fluff.
${languageInstruction(params.outputLanguage)}`,
    input: `Format: ${params.contentType}\nTone: ${params.tone}\nBrief:\n${params.topic}`,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          content: { type: 'string' },
          keyTakeaways: { type: 'array', items: { type: 'string' } },
        },
        required: ['title', 'content', 'keyTakeaways'],
      },
    },
    store: false,
  });

  return parseJsonSafe(interaction.output_text, 'Failed to generate content.');
}
