import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { AiTagsSchema, cleanTags, type AiTags } from "./item-schema";
import { CATEGORIES, TYPE_FIELDS } from "./taxonomy";

export const TAGGING_MODEL = "claude-opus-5-5";

// Frozen system prompt (no dates or per-request values) so it can be cached.
const SYSTEM = `You tag photos of clothes, shoes, bags, accessories and jewellery for a personal wardrobe app.
The photo has had its background removed and been placed on a flat grey backdrop; ignore the grey.

Rules:
- Pick "type" first, then a "category" that belongs to that type:
${Object.entries(CATEGORIES)
  .map(([t, cs]) => `  ${t}: ${cs.join(", ")}`)
  .join("\n")}
- Colours: you are given colour candidates measured from the photo's pixels, with their share of the item.
  Return the item's real colours as hex codes chosen from those candidates, main colour first. Drop candidates
  that are shadows, highlights, labels, hangers or leftover background. Only add a hex not in the list if a clear
  colour of the item is missing (e.g. a small but distinct print colour). Give a plain colour name for each.
- Type-specific fields: set them only where they apply, otherwise null.
${Object.entries(TYPE_FIELDS)
  .filter(([, fs]) => fs.length)
  .map(([t, fs]) => `  ${t}: ${fs.join(", ")}`)
  .join("\n")}
- formality and warmth are integers 1-5. walkability is an integer 1-5 for shoes only.
- metal: the visible metal of buttons, zips, buckles, chains or the piece itself; "none" if there is none.
- brand only if a label or logo is clearly readable; otherwise null. Never guess.
- If unsure, choose the most likely value; the owner reviews every tag.`;

let client: Anthropic | null = null;
function getClient() {
  client ??= new Anthropic();
  return client;
}

export type TagRequest = {
  imageBase64: string; // JPEG, no data: prefix
  candidates: { hex: string; share: number }[];
};

export async function tagItem({ imageBase64, candidates }: TagRequest): Promise<AiTags> {
  const candidateText = candidates.length
    ? candidates.map((c) => `${c.hex} (${Math.round(c.share * 100)}%)`).join(", ")
    : "none measured";

  const response = await getClient().beta.messages.parse({
    model: TAGGING_MODEL,
    max_tokens: 16000,
    // Opus 5.5 always thinks; low effort is plenty for tagging and keeps cost down.
    output_config: { effort: "low", format: betaZodOutputFormat(AiTagsSchema) },
    // On a (very unlikely) policy decline, the API retries on a fallback model.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: "image/jpeg", data: imageBase64 } },
          { type: "text", text: `Measured colour candidates: ${candidateText}\n\nTag this item.` },
        ],
      },
    ],
  });

  if (response.stop_reason === "refusal") {
    throw new TaggingError("Claude declined to tag this photo. Fill the tags in by hand.");
  }
  if (response.stop_reason === "max_tokens" || !response.parsed_output) {
    throw new TaggingError("Claude's reply was incomplete. Try again, or fill the tags in by hand.");
  }
  return cleanTags(
    response.parsed_output,
    candidates.map((c) => c.hex),
  );
}

export class TaggingError extends Error {}
