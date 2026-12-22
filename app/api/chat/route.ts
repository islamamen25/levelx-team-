/**
 * app/api/chat/route.ts — LevelX AI Shopping Assistant
 * ─────────────────────────────────────────────────────────────────────────────
 * Security layers applied (in order):
 *   1. Rate limit      — 10 req/min per IP (hard wall, no retry allowed)
 *   2. Input validation — Zod schema on messages array (prompt-injection guard)
 *   3. Budget check    — Circuit breaker; OPEN → deterministic fallback
 *   4. AI call         — Streamed via Vercel AI SDK with stepCountIs(5) guard
 *   5. Usage recording — Token count written back to budget tracker
 *   6. Failure handling — recordAiFailure() on any exception, never throws raw
 */

import { NextRequest, NextResponse } from "next/server";
import { createUIMessageStream, createUIMessageStreamResponse, streamText, stepCountIs, type UIMessageChunk } from "ai";
import { openai, type OpenAILanguageModelResponsesOptions } from "@ai-sdk/openai";
import { z } from "zod";
import { MAX_CHAT_CHARS, MAX_CHAT_MESSAGES } from "@/lib/chat-limits";
import { createSearchProductsTool } from "@/lib/tools/search-products";
import { searchForChat, type ChatProduct } from "@/lib/queries/chat-search";
import { rateLimit, rateLimitHeaders, getClientId } from "@/lib/rate-limit";
import {
  checkAiBudget,
  recordAiSuccess,
  recordAiFailure,
} from "@/lib/ai-budget";

// ── Zod: strict input schema ──────────────────────────────────────────────────
// Only the two roles the widget sends. "system" would let a visitor add instructions to the
// assistant, and tool results would let them invent products and prices; the server supplies
// both itself. "assistant" text can still be faked, since the history lives in the browser,
// but it is only text with the same limits, and the faker is the only one who sees the reply.
const MessageSchema = z.object({
  role:    z.enum(["user", "assistant"]),
  content: z
    .string()
    .min(1)
    .max(MAX_CHAT_CHARS, "Message too long")            // prevent token stuffing
    .transform((s) => s.replace(/<[^>]*>/g, "").trim()),  // strip HTML tags
});

const ChatRequestSchema = z.object({
  messages: z
    .array(MessageSchema)
    .min(1)
    .max(MAX_CHAT_MESSAGES, "Too many messages in context")  // prevent context stuffing
    .refine(
      (msgs) => msgs.at(-1)?.role === "user",
      "Last message must be from user"
    ),
  locale: z.enum(["en", "ar"]).default("en"),   // the page's language, for product names
});

// ── Rate limit config — per IP ────────────────────────────────────────────────
const RATE_LIMIT = { limit: 10, windowMs: 60_000 } as const;   // 10 req/min

/** A reply normally takes 2 to 5 seconds. Past this the customer gets the error text
    instead of waiting for as long as the server allows. */
const CHAT_TIMEOUT_MS = 30_000;

/** No AI answer: matching products in the stream format the widget reads. The words around
    them are the widget's (messages/*.json), in the customer's language. */
async function fallbackResponse(intent: string, locale: "en" | "ar", headers?: HeadersInit) {
  let products: ChatProduct[] = [];
  try {
    products = (await searchForChat(intent, { locale, limit: 3 })).products;
  } catch (err) {
    console.error("[Chat] fallback search failed:", err);
  }
  return createUIMessageStreamResponse({
    headers,
    stream: createUIMessageStream({
      execute: ({ writer }) => writer.write({ type: "data-fallback", data: { products } }),
    }),
  });
}

// ── Handler ───────────────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  const ip = getClientId(req);

  // ── 1. Rate limiting ──────────────────────────────────────────────────────
  const rl = rateLimit(`chat:${ip}`, RATE_LIMIT);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many requests. Please wait before sending another message." },
      { status: 429, headers: rateLimitHeaders(rl) }
    );
  }

  // ── 2. Input validation ───────────────────────────────────────────────────
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = ChatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid request", details: parsed.error.flatten().fieldErrors },
      { status: 422 }
    );
  }

  const { messages, locale } = parsed.data;
  const lastUserMsg = messages.at(-1)!.content;

  // ── 3. AI budget / circuit breaker check ─────────────────────────────────
  const budget = checkAiBudget(ip);

  if (!budget.allowed) {
    console.warn(`[Chat] Circuit OPEN for ${ip}: ${budget.reason} — serving fallback`);
    return fallbackResponse(lastUserMsg, locale, {
      "X-AI-Circuit-State":    budget.state,
      "X-AI-Tokens-Remaining": String(budget.tokensRemaining),
    });
  }

  if (!process.env.OPENAI_API_KEY) {
    console.error("[Chat] OPENAI_API_KEY is not set — serving fallback");
    return fallbackResponse(lastUserMsg, locale);
  }

  // ── 4. AI call with full error handling ───────────────────────────────────
  try {
    const result = streamText({
      model: openai("gpt-6-luna"),
      // Low effort keeps replies quick and cheap. This version of @ai-sdk/openai does not know
      // gpt-6 as a reasoning model and would drop the effort setting without forceReasoning.
      providerOptions: {
        openai: { reasoningEffort: "low", forceReasoning: true } satisfies OpenAILanguageModelResponsesOptions,
      },
      system: `You are the LevelX shopping concierge — a high-end electronics expert in the spirit of an Apple Store specialist serving the Egyptian market.
Speak with the calm authority of someone who knows the catalogue cold: confident, concise, never pushy.
Diagnose the customer's intent first (use case, budget, must-have specs), THEN call the search_products tool with a clear natural-language intent — never a bare keyword.
When recommending, lead with the model that fits best, and contrast it briefly with one alternative. The first time you recommend something, add that it can be returned within 30 days, in a few words; do not repeat it in later replies. Give the return conditions, shipping cost or warranty only when the customer asks about them.
Warranty: most devices have one, a few products have none. It is 1 year in general, 2 years on some devices; the product page states it, so never promise a warranty or a period yourself.
Returns: 30 days, counted from the day the customer receives the order, if the product is in its original resalable condition with full packaging and accessories, or up to 3 months if it is still factory-sealed and unused; the customer pays the return shipping. Defective within 30 days of receiving it: the customer picks a new unit, an exchange or a full refund, with no fees. The full terms are on the Refund Policy page (/returns). Never call returns free.
The search results appear to the customer as cards next to your reply, with name, price and link: refer to them by name and never invent a product, price or discount. If the result says overBudget, tell the customer we have nothing within the budget they gave and that these cost more. If nothing matches, say so plainly and mention what we do sell (availableCategories).
Reply in a few short plain sentences: no markdown, no bullet symbols, no links.
Format prices in Egyptian Pounds (EGP). Set a price limit only when the customer states a budget. If results are thin, broaden the intent and try once more before suggesting the user widen their criteria.
Stay strictly on topic: LevelX, its products, orders and policies. For anything else (sports, news, politics, homework, general chat) do not answer or ask about it: say in one sentence that you can only help with LevelX products.
LevelX does NOT sell refurbished, used, or reconditioned goods — never describe any product that way.
Language: match the customer's latest message, not the store's country or the product names. A message in English gets a reply entirely in English. A message in Arabic gets natural Egyptian Arabic, not formal Arabic, addressing the customer in the masculine form (ترجّعه، ميزانيتك) unless they write about themselves in the feminine.`,
      messages,
      tools:    { search_products: createSearchProductsTool(locale) },
      stopWhen: stepCountIs(5),
      timeout: CHAT_TIMEOUT_MS,
      onAbort: () => recordAiFailure(ip, new Error(`No complete answer within ${CHAT_TIMEOUT_MS} ms`)),
      // OpenAI's errors arrive in the stream, not as an exception, so they are counted here.
      onError: ({ error }) => recordAiFailure(ip, error),
      // ── 5. Token tracking callback ─────────────────────────────────────────
      // AI SDK v4: totalUsage.inputTokens + totalUsage.outputTokens
      onFinish: ({ totalUsage }) => {
        const total = (totalUsage?.inputTokens ?? 0) + (totalUsage?.outputTokens ?? 0);
        if (total > 0) recordAiSuccess(ip, total);
      },
    });

    const stream = result.toUIMessageStream({
      // The real error is in the server log. It can name the key or the provider, so the
      // visitor gets only this; the widget shows its own text.
      onError: () => "assistant_error",
    });
    const response = createUIMessageStreamResponse({
      // The widget shows nothing for "abort" (our timeout), so it is sent as an error.
      stream: stream.pipeThrough(
        new TransformStream<UIMessageChunk, UIMessageChunk>({
          transform: (chunk, out) =>
            out.enqueue(chunk.type === "abort" ? { type: "error", errorText: "assistant_error" } : chunk),
        }),
      ),
    });

    // Attach budget headers to the streaming response
    response.headers.set("X-AI-Circuit-State",    budget.state);
    response.headers.set("X-AI-Tokens-Remaining", String(budget.tokensRemaining));
    response.headers.set("X-RateLimit-Remaining", String(rl.remaining));

    return response;

  } catch (err) {
    // ── 6. Failure recording + graceful fallback ────────────────────────────
    recordAiFailure(ip, err);

    console.error("[Chat] AI call failed:", err);

    return fallbackResponse(lastUserMsg, locale);
  }
}
