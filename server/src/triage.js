const CATEGORIES = [
  "Sales",
  "Support",
  "Appointment",
  "Billing",
  "Spam",
  "Needs Manual Review"
];

const URGENCIES = ["Low", "Medium", "High"];

const fallback = {
  category: "Needs Manual Review",
  urgency: "Medium",
  summary:
    "AI processing was unavailable. The customer's inquiry requires manual review to identify the request and determine the appropriate action.",
  suggested_reply:
    "Thank you for contacting us. We have successfully received your inquiry. Our team will review your message and understand your requirements. We will get back to you with the appropriate information or assistance shortly.",
  aiFallback: true
};

function extractJson(text) {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");

  try {
    return JSON.parse(cleaned);
  } catch {}

  const first = cleaned.indexOf("{");
  const last = cleaned.lastIndexOf("}");

  if (first >= 0 && last > first) {
    return JSON.parse(cleaned.slice(first, last + 1));
  }

  throw new Error("Invalid JSON response from Gemini.");
}

export async function triageInquiry(message) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    console.error("[AI triage] GEMINI_API_KEY is missing.");
    return fallback;
  }

  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);

  try {
    const prompt = `
You are an expert customer support inquiry classification assistant.

Analyze the customer's message and return ONLY valid JSON.

ALLOWED CATEGORIES:
${CATEGORIES.join(", ")}

ALLOWED URGENCY LEVELS:
${URGENCIES.join(", ")}

URGENCY CLASSIFICATION:

HIGH:
- Website or application completely down.
- Payment system failure.
- Security-related problems.
- Critical service disruption.
- Urgent appointment requests.
- Issues requiring immediate attention.

MEDIUM:
- Normal technical support issues.
- Billing disputes or payment questions.
- Appointment booking requests.
- Customer problems requiring timely assistance.

LOW:
- General product inquiries.
- Pricing and feature questions.
- Suggestions and feedback.
- Non-urgent business inquiries.
- General information requests.

IMPORTANT INSTRUCTIONS:

1. Select the category that best matches the customer's actual message.
2. Do not assign Medium urgency to every inquiry.
3. Use High only when the situation genuinely requires immediate attention.
4. Use Low for routine inquiries without urgency.
5. Do not invent customer details or make unsupported promises.

SUMMARY REQUIREMENTS:
- Write 2-3 complete sentences.
- Clearly explain what the customer needs.
- Include important details from the message.
- Avoid generic or one-line summaries.

SUGGESTED REPLY REQUIREMENTS:
- Write a complete professional response in 4-6 sentences.
- Acknowledge the customer's concern.
- Address their actual request.
- Explain the appropriate next step.
- Maintain a polite and helpful tone.
- Do not invent information or promise unconfirmed actions.

RETURN THIS JSON STRUCTURE:

{
  "category": "Support",
  "urgency": "High",
  "summary": "A detailed explanation of the customer's inquiry in 2-3 sentences.",
  "suggested_reply": "A complete professional customer-facing response in 4-6 sentences."
}

CUSTOMER INQUIRY:
${message}
`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: prompt }]
            }
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
            maxOutputTokens: 700
          }
        })
      }
    );

    if (!response.ok) {
      const detail = await response.text();

      throw new Error(
        `Gemini API returned ${response.status}: ${detail.slice(0, 300)}`
      );
    }

    const payload = await response.json();

    const raw = payload?.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("");

    if (!raw) {
      throw new Error("Gemini returned an empty response.");
    }

    const parsed = extractJson(raw);

    if (
      !CATEGORIES.includes(parsed.category) ||
      !URGENCIES.includes(parsed.urgency) ||
      typeof parsed.summary !== "string" ||
      !parsed.summary.trim() ||
      typeof parsed.suggested_reply !== "string" ||
      !parsed.suggested_reply.trim()
    ) {
      throw new Error("Gemini response failed schema validation.");
    }

    console.log("[AI triage] Successfully classified inquiry.");

    return {
      category: parsed.category,
      urgency: parsed.urgency,
      summary: parsed.summary.trim().slice(0, 1000),
      suggested_reply: parsed.suggested_reply.trim().slice(0, 2000),
      aiFallback: false
    };

  } catch (error) {
    console.error("[AI triage] Error:", {
      name: error.name,
      message: error.message
    });

    if (error.name === "AbortError") {
      console.error("[AI triage] Request timed out after 20 seconds.");
    }

    return fallback;

  } finally {
    clearTimeout(timeout);
  }
}