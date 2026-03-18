// netlify/edge-functions/chat.js
// Netlify Edge Function — runs on Deno, 50s timeout even on free tier

export default async (request, context) => {
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
  };

  if (request.method === "OPTIONS") {
    return new Response("", { status: 200, headers });
  }

  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers });
  }

  const apiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!apiKey) {
    return new Response(JSON.stringify({
      error: "ANTHROPIC_API_KEY not set. Go to Netlify → Site configuration → Environment variables → add ANTHROPIC_API_KEY → redeploy."
    }), { status: 500, headers });
  }

  let body;
  try {
    body = await request.json();
  } catch (e) {
    return new Response(JSON.stringify({ error: "Invalid request body" }), { status: 400, headers });
  }

  let anthropicRes;
  try {
    anthropicRes = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-haiku-4-5-20251001",
        max_tokens: 900,
        messages: body.messages || [],
      }),
    });
  } catch (e) {
    return new Response(JSON.stringify({ error: "Failed to reach Anthropic: " + e.message }), { status: 502, headers });
  }

  const responseText = await anthropicRes.text();

  if (!responseText || responseText.trim() === "") {
    return new Response(JSON.stringify({ error: "Empty response from Anthropic API. Please retry." }), { status: 502, headers });
  }

  let data;
  try {
    data = JSON.parse(responseText);
  } catch (e) {
    return new Response(JSON.stringify({ error: "Non-JSON from Anthropic: " + responseText.slice(0, 200) }), { status: 502, headers });
  }

  return new Response(JSON.stringify(data), {
    status: anthropicRes.ok ? 200 : anthropicRes.status,
    headers,
  });
};
