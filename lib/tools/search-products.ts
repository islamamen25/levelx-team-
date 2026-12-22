/**
 * lib/tools/search-products.ts — AI SDK v6 tool: product search for the chat assistant.
 * The search itself is lib/queries/chat-search.ts. `locale` is the language of the page, so
 * the product cards in the chat carry the same names as the rest of the site.
 */

import { tool } from "ai";
import { z } from "zod";
import { searchForChat } from "@/lib/queries/chat-search";

export const createSearchProductsTool = (locale: "en" | "ar") =>
  tool({
    description:
      "Search the products LevelX has in stock. Matches product names, brands and categories, " +
      "in English or Arabic. The customer sees the results as cards with name, price and link.",
    inputSchema: z.object({
      intent: z
        .string()
        .min(2)
        .max(500)
        .describe(
          'Two to six words: the kind of product plus brand or key specs, e.g. "wireless power bank 10000mAh" ' +
            'or "car charger"; for an iPhone cable, "Lightning cable iPhone". Only what the customer asked for: no specs they did not mention, no prices or explanations.',
        ),
      // Not just optional: OpenAI makes every field required, and with no way to say
      // "none" the model invents a price (0.015 EGP), which hides every product.
      maxPrice: z
        .number()
        .positive()
        .nullish()
        .describe("The customer's budget in EGP, only if they stated one. Otherwise null."),
    }),
    execute: ({ intent, maxPrice }) => searchForChat(intent, { locale, maxPrice: maxPrice ?? undefined }),
  });
