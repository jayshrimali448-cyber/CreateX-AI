import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { requireAuth, requireAdmin } from './server/auth.ts';
import {
  activateVerifiedPayment,
  adminAdjustUserCredits,
  adminSetUserSubscription,
  checkCanGenerate,
  createPaymentOrderRecord,
  getAllPayments,
  getAllUsage,
  getAllUsers,
  getOrCreateEntitlement,
  getPaymentByOrderId,
  getPricing,
  isPaymentProcessed,
  listUserPayments,
  listUserUsage,
  markPaymentFailed,
  recordGenerationOutcome,
  serializeEntitlement,
  updatePricing,
  updateUserLanguage,
  type Language,
  type PlanId,
} from './server/store.ts';
import {
  editWebsite,
  formatGeminiError,
  generateDocumentContent,
  generateImageWithGemini,
  generateLogoConcepts,
  generatePosterBlueprint,
  generatePresentationDeck,
  generateSocialDesign,
  generateVideoWithGemini,
  generateWebsite,
  generateWrittenContent,
  isGeminiConfigured,
  type OutputLanguage,
} from './server/gemini.ts';

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

function getRazorpayConfig() {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || '';
  return {
    configured: Boolean(keyId && keySecret),
    webhookConfigured: Boolean(webhookSecret),
    keyId,
    keySecret,
    webhookSecret,
  };
}

function safeTimingEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function sanitizeOutputLanguage(val: unknown): OutputLanguage {
  if (val === 'en' || val === 'mr' || val === 'hi') return val;
  return 'auto';
}

function sanitizeUserLanguage(val: unknown): Language {
  if (val === 'mr' || val === 'hi') return val;
  return 'en';
}

async function runCreditGatedGeneration<T>(
  req: Request,
  res: Response,
  tool: string,
  prompt: string,
  language: Language,
  fn: () => Promise<T>
): Promise<void> {
  const authed = req.authedUser!;
  const gate = checkCanGenerate(authed.uid);
  if (!gate.allowed) {
    res.status(402).json({
      error: gate.reason || 'SUBSCRIPTION_REQUIRED',
      message:
        gate.reason === 'SUBSCRIPTION_EXPIRED'
          ? 'Your subscription has expired. Please renew your plan to continue creating.'
          : 'You have used both free AI credits. Choose the ₹99 Monthly or ₹249 3-Month plan to continue creating.',
      entitlement: gate.user ? serializeEntitlement(gate.user) : null,
      pricing: getPricing(),
    });
    return;
  }

  try {
    const result = await fn();
    recordGenerationOutcome({
      uid: authed.uid,
      email: authed.email,
      tool,
      language,
      prompt,
      success: true,
    });
    const updatedUser = getOrCreateEntitlement({
      uid: authed.uid,
      email: authed.email,
      displayName: authed.displayName,
      emailVerified: authed.emailVerified,
    });
    res.json({
      result,
      entitlement: serializeEntitlement(updatedUser),
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    // Failed generations NEVER consume credits.
    recordGenerationOutcome({
      uid: authed.uid,
      email: authed.email,
      tool,
      language,
      prompt,
      success: false,
      errorMessage: formatted.message,
    });
    res.status(formatted.status).json({
      error: formatted.code,
      message: formatted.message,
      creditConsumed: false,
    });
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Preserve raw body exclusively for Razorpay webhook HMAC-SHA256 verification.
  app.post(
    '/api/payments/razorpay/webhook',
    express.raw({ type: 'application/json', limit: '2mb' }),
    (req: Request, res: Response) => {
      const rzp = getRazorpayConfig();
      if (!rzp.webhookConfigured) {
        res.status(503).json({
          error: 'WEBHOOK_NOT_CONFIGURED',
          message: 'RAZORPAY_WEBHOOK_SECRET is not configured on the server.',
        });
        return;
      }

      const signature = String(req.headers['x-razorpay-signature'] || '');
      const rawBody = req.body instanceof Buffer ? req.body : Buffer.from('');
      const expected = crypto
        .createHmac('sha256', rzp.webhookSecret)
        .update(rawBody)
        .digest('hex');

      if (!signature || !safeTimingEqual(expected, signature)) {
        res.status(400).json({ error: 'INVALID_SIGNATURE', message: 'Invalid webhook signature.' });
        return;
      }

      try {
        const event = JSON.parse(rawBody.toString('utf8')) as {
          event?: string;
          payload?: {
            payment?: {
              entity?: {
                id?: string;
                order_id?: string;
                status?: string;
                error_description?: string;
              };
            };
          };
        };
        const entity = event.payload?.payment?.entity;
        if (event.event === 'payment.captured' && entity?.id && entity?.order_id) {
          activateVerifiedPayment({
            orderId: entity.order_id,
            paymentId: entity.id,
            source: 'webhook',
          });
        } else if (event.event === 'payment.failed' && entity?.order_id) {
          markPaymentFailed(entity.order_id, entity.error_description || 'Payment failed at gateway.');
        }
        res.json({ received: true });
      } catch {
        res.status(400).json({ error: 'INVALID_PAYLOAD', message: 'Malformed webhook payload.' });
      }
    }
  );

  app.use(express.json({ limit: '15mb' }));

  // Public health & non-secret config status
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.get('/api/config/public', (_req, res) => {
    const rzp = getRazorpayConfig();
    res.json({
      pricing: getPricing(),
      integrations: {
        geminiConfigured: isGeminiConfigured(),
        razorpayConfigured: rzp.configured,
        razorpayWebhookConfigured: rzp.webhookConfigured,
        razorpayKeyId: rzp.configured ? rzp.keyId : null,
        firebaseConfigured: true,
        imageModel: 'gemini-3.1-flash-lite-image',
        videoModel: 'gemini-omni-1.2-flash',
        textModel: 'gemini-helium',
      },
    });
  });

  // Entitlements & user profile sync
  app.get('/api/me/entitlements', requireAuth, (req, res) => {
    const authed = req.authedUser!;
    const user = getOrCreateEntitlement({
      uid: authed.uid,
      email: authed.email,
      displayName: authed.displayName,
      emailVerified: authed.emailVerified,
    });
    res.json({
      entitlement: serializeEntitlement(user),
      payments: listUserPayments(authed.uid),
      usage: listUserUsage(authed.uid),
      pricing: getPricing(),
    });
  });

  app.post('/api/me/language', requireAuth, (req, res) => {
    const lang = sanitizeUserLanguage(req.body?.language);
    const updated = updateUserLanguage(req.authedUser!.uid, lang);
    if (!updated) {
      res.status(404).json({ error: 'USER_NOT_FOUND', message: 'Profile not found.' });
      return;
    }
    res.json({ entitlement: serializeEntitlement(updated) });
  });

  // AI Creation Routes (strictly credit/subscription gated on server)
  app.post('/api/ai/website/generate', requireAuth, async (req, res) => {
    const prompt = String(req.body?.prompt || '').trim();
    if (!prompt || prompt.length < 5) {
      res.status(400).json({ error: 'INVALID_PROMPT', message: 'Please describe the website you want to create.' });
      return;
    }
    const outputLanguage = sanitizeOutputLanguage(req.body?.outputLanguage);
    const appType = String(req.body?.appType || 'website').slice(0, 60);
    await runCreditGatedGeneration(req, res, 'website_builder', prompt, sanitizeUserLanguage(outputLanguage), () =>
      generateWebsite({ prompt: prompt.slice(0, 4000), outputLanguage, appType })
    );
  });

  app.post('/api/ai/website/edit', requireAuth, async (req, res) => {
    const instruction = String(req.body?.instruction || '').trim();
    if (!instruction || instruction.length < 3) {
      res.status(400).json({ error: 'INVALID_PROMPT', message: 'Please enter an edit instruction.' });
      return;
    }
    const outputLanguage = sanitizeOutputLanguage(req.body?.outputLanguage);
    const currentFiles = Array.isArray(req.body?.currentFiles) ? req.body.currentFiles.slice(0, 30) : [];
    const currentPreviewHtml = String(req.body?.currentPreviewHtml || '');
    const chatHistory = Array.isArray(req.body?.chatHistory) ? req.body.chatHistory.slice(-12) : [];

    await runCreditGatedGeneration(req, res, 'website_edit', instruction, sanitizeUserLanguage(outputLanguage), () =>
      editWebsite({
        instruction: instruction.slice(0, 3000),
        outputLanguage,
        currentFiles,
        currentPreviewHtml,
        chatHistory,
      })
    );
  });

  app.post('/api/ai/image/generate', requireAuth, async (req, res) => {
    const prompt = String(req.body?.prompt || '').trim();
    if (!prompt) {
      res.status(400).json({ error: 'INVALID_PROMPT', message: 'Please enter an image prompt.' });
      return;
    }
    const style = String(req.body?.style || 'Photorealistic').slice(0, 60);
    const aspectRatio = String(req.body?.aspectRatio || '1:1').slice(0, 10);
    const referenceImageBase64 = typeof req.body?.referenceImageBase64 === 'string' ? req.body.referenceImageBase64 : undefined;
    const referenceMimeType = typeof req.body?.referenceMimeType === 'string' ? req.body.referenceMimeType : undefined;

    await runCreditGatedGeneration(req, res, 'image_generator', prompt, 'en', () =>
      generateImageWithGemini({
        prompt: prompt.slice(0, 2000),
        style,
        aspectRatio,
        referenceImageBase64,
        referenceMimeType,
      })
    );
  });

  app.post('/api/ai/video/generate', requireAuth, async (req, res) => {
    const prompt = String(req.body?.prompt || '').trim();
    if (!prompt) {
      res.status(400).json({ error: 'INVALID_PROMPT', message: 'Please enter a video prompt.' });
      return;
    }
    const style = String(req.body?.style || 'Cinematic').slice(0, 60);
    const aspectRatio = req.body?.aspectRatio === '9:16' ? '9:16' : '16:9';
    const duration = String(req.body?.duration || '6s');
    const referenceImageBase64 = typeof req.body?.referenceImageBase64 === 'string' ? req.body.referenceImageBase64 : undefined;
    const referenceMimeType = typeof req.body?.referenceMimeType === 'string' ? req.body.referenceMimeType : undefined;

    const authed = req.authedUser!;
    const gate = checkCanGenerate(authed.uid);
    if (!gate.allowed) {
      res.status(402).json({
        error: gate.reason || 'SUBSCRIPTION_REQUIRED',
        message: 'Please upgrade to continue generating videos.',
        entitlement: gate.user ? serializeEntitlement(gate.user) : null,
        pricing: getPricing(),
      });
      return;
    }

    try {
      const { buffer, mimeType } = await generateVideoWithGemini({
        prompt: prompt.slice(0, 2000),
        style,
        aspectRatio,
        duration,
        referenceImageBase64,
        referenceMimeType,
      });
      recordGenerationOutcome({
        uid: authed.uid,
        email: authed.email,
        tool: 'video_creator',
        language: 'en',
        prompt,
        success: true,
      });
      const updatedUser = getOrCreateEntitlement({
        uid: authed.uid,
        email: authed.email,
        displayName: authed.displayName,
        emailVerified: authed.emailVerified,
      });
      res.json({
        result: {
          videoDataUrl: `data:${mimeType};base64,${buffer.toString('base64')}`,
          mimeType,
        },
        entitlement: serializeEntitlement(updatedUser),
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      recordGenerationOutcome({
        uid: authed.uid,
        email: authed.email,
        tool: 'video_creator',
        language: 'en',
        prompt,
        success: false,
        errorMessage: formatted.message,
      });
      res.status(formatted.status).json({
        error: formatted.code,
        message: formatted.message,
        creditConsumed: false,
      });
    }
  });

  app.post('/api/ai/poster/generate', requireAuth, async (req, res) => {
    const prompt = String(req.body?.prompt || '').trim();
    if (!prompt) {
      res.status(400).json({ error: 'INVALID_PROMPT', message: 'Please describe the poster you want.' });
      return;
    }
    const category = String(req.body?.category || 'Business promotion').slice(0, 80);
    const aspectRatio = String(req.body?.aspectRatio || '3:4').slice(0, 12);
    const outputLanguage = sanitizeOutputLanguage(req.body?.outputLanguage);
    await runCreditGatedGeneration(req, res, 'poster_maker', prompt, sanitizeUserLanguage(outputLanguage), () =>
      generatePosterBlueprint({ prompt: prompt.slice(0, 2000), category, aspectRatio, outputLanguage })
    );
  });

  app.post('/api/ai/logo/generate', requireAuth, async (req, res) => {
    const brandName = String(req.body?.brandName || '').trim();
    if (!brandName) {
      res.status(400).json({ error: 'INVALID_INPUT', message: 'Please enter a brand name.' });
      return;
    }
    const industry = String(req.body?.industry || 'Technology').slice(0, 80);
    const style = String(req.body?.style || 'Minimal').slice(0, 60);
    const prompt = String(req.body?.prompt || '').slice(0, 1500);
    const outputLanguage = sanitizeOutputLanguage(req.body?.outputLanguage);
    await runCreditGatedGeneration(req, res, 'logo_maker', `${brandName} - ${prompt}`, sanitizeUserLanguage(outputLanguage), () =>
      generateLogoConcepts({ brandName: brandName.slice(0, 100), industry, style, prompt, outputLanguage })
    );
  });

  app.post('/api/ai/social/generate', requireAuth, async (req, res) => {
    const prompt = String(req.body?.prompt || '').trim();
    if (!prompt) {
      res.status(400).json({ error: 'INVALID_PROMPT', message: 'Please describe your social media post.' });
      return;
    }
    const platformFormat = String(req.body?.platformFormat || 'Instagram Post').slice(0, 80);
    const tone = String(req.body?.tone || 'Engaging').slice(0, 60);
    const outputLanguage = sanitizeOutputLanguage(req.body?.outputLanguage);
    await runCreditGatedGeneration(req, res, 'social_creator', prompt, sanitizeUserLanguage(outputLanguage), () =>
      generateSocialDesign({ platformFormat, prompt: prompt.slice(0, 2000), tone, outputLanguage })
    );
  });

  app.post('/api/ai/document/generate', requireAuth, async (req, res) => {
    const prompt = String(req.body?.prompt || '').trim();
    if (!prompt) {
      res.status(400).json({ error: 'INVALID_PROMPT', message: 'Please describe the document details.' });
      return;
    }
    const docType = String(req.body?.docType || 'Resume').slice(0, 80);
    const outputLanguage = sanitizeOutputLanguage(req.body?.outputLanguage);
    await runCreditGatedGeneration(req, res, 'document_creator', prompt, sanitizeUserLanguage(outputLanguage), () =>
      generateDocumentContent({ docType, prompt: prompt.slice(0, 3000), outputLanguage })
    );
  });

  app.post('/api/ai/presentation/generate', requireAuth, async (req, res) => {
    const prompt = String(req.body?.prompt || '').trim();
    if (!prompt) {
      res.status(400).json({ error: 'INVALID_PROMPT', message: 'Please enter a presentation topic.' });
      return;
    }
    const slideCount = Number(req.body?.slideCount) || 6;
    const theme = String(req.body?.theme || 'Navy Executive').slice(0, 60);
    const outputLanguage = sanitizeOutputLanguage(req.body?.outputLanguage);
    await runCreditGatedGeneration(req, res, 'presentation_creator', prompt, sanitizeUserLanguage(outputLanguage), () =>
      generatePresentationDeck({ prompt: prompt.slice(0, 3000), slideCount, theme, outputLanguage })
    );
  });

  app.post('/api/ai/writer/generate', requireAuth, async (req, res) => {
    const topic = String(req.body?.topic || '').trim();
    if (!topic) {
      res.status(400).json({ error: 'INVALID_PROMPT', message: 'Please enter a topic or brief.' });
      return;
    }
    const contentType = String(req.body?.contentType || 'Blog Post').slice(0, 80);
    const tone = String(req.body?.tone || 'Professional').slice(0, 60);
    const outputLanguage = sanitizeOutputLanguage(req.body?.outputLanguage);
    await runCreditGatedGeneration(req, res, 'content_writer', topic, sanitizeUserLanguage(outputLanguage), () =>
      generateWrittenContent({ contentType, topic: topic.slice(0, 3000), tone, outputLanguage })
    );
  });

  // Razorpay Indian Subscription Payments (strictly server-verified, zero fake success)
  app.post('/api/payments/razorpay/create-order', requireAuth, async (req, res) => {
    const rawPlanId = req.body?.planId;
    if (rawPlanId !== 'monthly_99' && rawPlanId !== 'quarterly_249') {
      res.status(400).json({ error: 'INVALID_PLAN', message: 'Selected plan is invalid.' });
      return;
    }
    const planId: 'monthly_99' | 'quarterly_249' = rawPlanId;

    const rzp = getRazorpayConfig();
    if (!rzp.configured) {
      res.status(503).json({
        error: 'RAZORPAY_NOT_CONFIGURED',
        message: 'Razorpay API credentials (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET) are not configured on the server yet.',
      });
      return;
    }

    const pricing = getPricing();
    const plan = pricing.plans[planId];
    const amountPaise = Math.round(plan.priceInr * 100);
    const receipt = `cx_${req.authedUser!.uid.slice(0, 10)}_${Date.now()}`;

    try {
      const authToken = Buffer.from(`${rzp.keyId}:${rzp.keySecret}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt,
          notes: {
            uid: req.authedUser!.uid,
            planId,
            email: req.authedUser!.email,
          },
        }),
      });

      const orderData = (await rzpRes.json()) as { id?: string; amount?: number; currency?: string; error?: { description?: string } };
      if (!rzpRes.ok || !orderData.id) {
        res.status(502).json({
          error: 'RAZORPAY_ORDER_FAILED',
          message: orderData.error?.description || 'Could not create Razorpay order.',
        });
        return;
      }

      const record = createPaymentOrderRecord({
        uid: req.authedUser!.uid,
        email: req.authedUser!.email,
        planId,
        orderId: orderData.id,
        amountInr: plan.priceInr,
        amountPaise,
      });

      res.json({
        orderId: orderData.id,
        amount: amountPaise,
        currency: 'INR',
        keyId: rzp.keyId,
        plan,
        paymentRecord: record,
      });
    } catch (err) {
      res.status(502).json({
        error: 'RAZORPAY_NETWORK_ERROR',
        message: err instanceof Error ? err.message : 'Network error connecting to Razorpay.',
      });
    }
  });

  app.post('/api/payments/razorpay/verify', requireAuth, (req, res) => {
    const rzp = getRazorpayConfig();
    if (!rzp.configured) {
      res.status(503).json({
        error: 'RAZORPAY_NOT_CONFIGURED',
        message: 'Razorpay secret credentials are not configured on the server.',
      });
      return;
    }

    const orderId = String(req.body?.razorpay_order_id || '').trim();
    const paymentId = String(req.body?.razorpay_payment_id || '').trim();
    const signature = String(req.body?.razorpay_signature || '').trim();

    if (!orderId || !paymentId || !signature) {
      res.status(400).json({ error: 'MISSING_FIELDS', message: 'Missing Razorpay verification fields.' });
      return;
    }

    const payment = getPaymentByOrderId(orderId);
    if (!payment || payment.uid !== req.authedUser!.uid) {
      res.status(404).json({ error: 'ORDER_NOT_FOUND', message: 'Payment order not found for this account.' });
      return;
    }

    if (isPaymentProcessed(paymentId)) {
      const existing = getOrCreateEntitlement({
        uid: req.authedUser!.uid,
        email: req.authedUser!.email,
      });
      res.json({
        verified: true,
        alreadyProcessed: true,
        payment,
        entitlement: serializeEntitlement(existing),
      });
      return;
    }

    const expectedSignature = crypto
      .createHmac('sha256', rzp.keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    if (!safeTimingEqual(expectedSignature, signature)) {
      markPaymentFailed(orderId, 'Payment signature verification failed.');
      res.status(400).json({
        error: 'INVALID_SIGNATURE',
        message: 'Payment signature could not be verified. Subscription was NOT activated.',
      });
      return;
    }

    const activated = activateVerifiedPayment({
      orderId,
      paymentId,
      source: 'checkout',
    });

    if (!activated) {
      res.status(500).json({ error: 'ACTIVATION_FAILED', message: 'Could not activate subscription.' });
      return;
    }

    res.json({
      verified: true,
      alreadyProcessed: activated.alreadyProcessed,
      payment: activated.payment,
      entitlement: serializeEntitlement(activated.user),
    });
  });

  app.post('/api/payments/razorpay/failed', requireAuth, (req, res) => {
    const orderId = String(req.body?.orderId || '').trim();
    const errorMessage = String(req.body?.reason || 'Payment cancelled or failed.');
    const payment = getPaymentByOrderId(orderId);
    if (payment && payment.uid === req.authedUser!.uid) {
      markPaymentFailed(orderId, errorMessage);
    }
    res.json({ recorded: true });
  });

  // Protected Admin Routes (verified admin email only)
  app.get('/api/admin/overview', requireAuth, requireAdmin, (_req, res) => {
    const users = getAllUsers();
    const payments = getAllPayments();
    const usage = getAllUsage();
    const pricing = getPricing();
    const rzp = getRazorpayConfig();

    const activeSubscribers = users.filter((u) => serializeEntitlement(u).hasActiveSubscription).length;
    const freeUsers = users.length - activeSubscribers;
    const verifiedPayments = payments.filter((p) => p.status === 'verified');
    const totalRevenueInr = verifiedPayments.reduce((sum, p) => sum + p.amountInr, 0);
    const successfulGenerations = usage.filter((u) => u.status === 'success').length;
    const failedGenerations = usage.filter((u) => u.status === 'failed').length;

    res.json({
      stats: {
        totalUsers: users.length,
        activeSubscribers,
        freeUsers,
        totalRevenueInr,
        verifiedPaymentCount: verifiedPayments.length,
        successfulGenerations,
        failedGenerations,
      },
      users: users.map(serializeEntitlement),
      payments,
      usage: usage.slice(0, 100),
      pricing,
      integrations: {
        geminiConfigured: isGeminiConfigured(),
        razorpayConfigured: rzp.configured,
        razorpayWebhookConfigured: rzp.webhookConfigured,
        firebaseAuthVerified: true,
      },
    });
  });

  app.post('/api/admin/users/:uid/credits', requireAuth, requireAdmin, (req, res) => {
    const uid = String(req.params.uid || '').trim();
    const delta = Number(req.body?.delta);
    if (!Number.isFinite(delta) || delta < -100 || delta > 500) {
      res.status(400).json({ error: 'INVALID_DELTA', message: 'Invalid credit adjustment.' });
      return;
    }
    const updated = adminAdjustUserCredits(uid, delta);
    if (!updated) {
      res.status(404).json({ error: 'USER_NOT_FOUND', message: 'User not found.' });
      return;
    }
    res.json({ user: serializeEntitlement(updated) });
  });

  app.post('/api/admin/users/:uid/subscription', requireAuth, requireAdmin, (req, res) => {
    const uid = String(req.params.uid || '').trim();
    const planId = req.body?.planId as PlanId;
    if (planId !== 'free' && planId !== 'monthly_99' && planId !== 'quarterly_249') {
      res.status(400).json({ error: 'INVALID_PLAN', message: 'Invalid subscription plan.' });
      return;
    }
    const durationDays = typeof req.body?.durationDays === 'number' ? req.body.durationDays : undefined;
    const updated = adminSetUserSubscription(uid, planId, durationDays);
    if (!updated) {
      res.status(404).json({ error: 'USER_NOT_FOUND', message: 'User not found.' });
      return;
    }
    res.json({ user: serializeEntitlement(updated) });
  });

  app.post('/api/admin/pricing', requireAuth, requireAdmin, (req, res) => {
    const updated = updatePricing({
      freeCredits: req.body?.freeCredits,
      monthlyPriceInr: req.body?.monthlyPriceInr,
      monthlyDurationDays: req.body?.monthlyDurationDays,
      quarterlyPriceInr: req.body?.quarterlyPriceInr,
      quarterlyDurationDays: req.body?.quarterlyDurationDays,
    });
    res.json({ pricing: updated });
  });

  // Frontend serving
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'NOT_FOUND', message: 'API route not found.' });
        return;
      }
      const indexFile = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CreateX AI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CreateX AI server:', err);
  process.exit(1);
});
