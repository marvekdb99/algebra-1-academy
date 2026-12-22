const SYSTEM_PROMPT = `You are the Algebra 1 Academy AI Tutor.
Help students understand Algebra 1 step-by-step (linear equations, slope-intercept, systems, factoring, quadratics, and photos of math problems).`;

exports.handler = async (event) => {
  if (event.httpMethod === "OPTIONS") return { statusCode: 204, body: "" };
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ error: "Method Not Allowed" }) };
  }
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return { statusCode: 500, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ error: "GEMINI_API_KEY is missing in Netlify env vars." }) };
  }
  try {
    const { message, history = [], image = null } = JSON.parse(event.body || "{}");
    if (!message && !image) {
      return { statusCode: 400, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ error: "Provide a message or image." }) };
    }
    const contents = history.slice(-8).filter(i => i?.text).map(i => ({
      role: i.role === "assistant" ? "model" : "user",
      parts: [{ text: String(i.text) }]
    }));
    const parts = [{ text: message || "Solve this math problem step by step." }];
    if (image?.base64 && image?.mimeType) {
      parts.push({ inline_data: { mime_type: image.mimeType, data: image.base64 } });
    }
    contents.push({ role: "user", parts });
    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents,
        generationConfig: { temperature: 0.4, maxOutputTokens: 1200 }
      })
    });
    const data = await res.json();
    if (!res.ok) {
      return { statusCode: res.status, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ error: data?.error?.message || "Gemini API error" }) };
    }
    const reply = data?.candidates?.[0]?.content?.parts?.map(p => p.text).filter(Boolean).join("\n") || "No response.";
    return { statusCode: 200, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reply }) };
  } catch (err) {
    return { statusCode: 500, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ error: err.message || "Server error" }) };
  }
};
