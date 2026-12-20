const CATEGORIES = ["Sales", "Support", "Appointment", "Billing", "Spam", "Needs Manual Review"];
const URGENCIES = ["Low", "Medium", "High"];

const fallback = {
  category: "Needs Manual Review",
  urgency: "Medium",
  summary: "AI processing was unavailable. This inquiry needs manual review.",
  suggested_reply: "Thank you for contacting us. Our team has received your message and will review it shortly."
};

function extractJson(text) {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try { return JSON.parse(cleaned); } catch {}
  const first = cleaned.indexOf("{");
  const last = cleaned.lastIndexOf("}");
  if (first >= 0 && last > first) return JSON.parse(cleaned.slice(first, last + 1));
  throw new Error("The AI response did not contain valid JSON.");
}

export async function triageInquiry(message) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return { ...fallback, aiFallback: true };

  const model = process.env.GEMINI_MODEL || "gemini-2.0-flash";
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{
            parts: [{
              text: `Classify this customer inquiry. Return ONLY one valid JSON object, no markdown.
Schema: {"category":"Sales|Support|Appointment|Billing|Spam|Needs Manual Review","urgency":"Low|Medium|High","summary":"short summary","suggested_reply":"polite customer-facing reply"}
Choose exactly one allowed category and urgency. Do not invent facts or promise availability.
Inquiry: ${message}`
            }]
          }],
          generationConfig: { temperature: 0.2, responseMimeType: "application/json" }
        })
      }
    );

    if (!response.ok) {
      const detail = await response.text();
      throw new Error(`Gemini API returned ${response.status}: ${detail.slice(0, 300)}`);
    }

    const payload = await response.json();
    const raw = payload?.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("");
    if (!raw) throw new Error("Gemini returned an empty response.");

    const parsed = extractJson(raw);
    if (
      !CATEGORIES.includes(parsed.category) ||
      !URGENCIES.includes(parsed.urgency) ||
      typeof parsed.summary !== "string" || !parsed.summary.trim() ||
      typeof parsed.suggested_reply !== "string" || !parsed.suggested_reply.trim()
    ) {
      throw new Error("Gemini response failed schema validation.");
    }

    return {
      category: parsed.category,
      urgency: parsed.urgency,
      summary: parsed.summary.trim().slice(0, 1000),
      suggested_reply: parsed.suggested_reply.trim().slice(0, 2000),
      aiFallback: false
    };
  } catch (error) {
    console.error("[AI triage] Falling back to manual review:", error.message);
    return { ...fallback, aiFallback: true };
  } finally {
    clearTimeout(timeout);
  }
}
