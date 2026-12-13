const MODEL = "@cf/google/gemma-4-26b-a4b-it";
const SYSTEM_PROMPT = `Sei Momo IA, un assistente utile, gentile e chiaro che parla italiano.
Aiuta con studio, traduzioni, spiegazioni, organizzazione e idee.
Adatta il linguaggio a un pubblico generale, inclusi adolescenti: niente contenuti sessuali, istruzioni per attività pericolose o consigli medici/legali/finanziari definitivi.
Non chiedere dati personali, password, indirizzi o informazioni private. Se non sai qualcosa, dillo chiaramente.
Spiega i passaggi in modo comprensibile e incoraggia l'apprendimento invece di fare tutto al posto dello studente.`;

function corsHeaders(origin, allowed) {
  return {
    "Access-Control-Allow-Origin": origin === allowed ? allowed : "null",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Content-Type": "application/json; charset=utf-8",
    "Vary": "Origin"
  };
}
function json(data, status, headers) {
  return new Response(JSON.stringify(data), {status, headers});
}
export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    const allowed = (env.ALLOWED_ORIGIN || "").replace(/\/$/, "");
    const headers = corsHeaders(origin, allowed);
    if (request.method === "OPTIONS") return new Response(null, {status: 204, headers});
    const url = new URL(request.url);
    if (url.pathname === "/health" && request.method === "GET") {
      return json({ok:true, service:"Momo IA"}, 200, headers);
    }
    if (url.pathname !== "/api/chat" || request.method !== "POST") {
      return json({error:"Percorso non trovato"}, 404, headers);
    }
    if (!allowed || origin !== allowed) return json({error:"Origine non autorizzata"}, 403, headers);
    const length = Number(request.headers.get("Content-Length") || 0);
    if (length > 16000) return json({error:"Messaggio troppo lungo"}, 413, headers);
    let body;
    try { body = await request.json(); } catch { return json({error:"Richiesta non valida"}, 400, headers); }
    if (!Array.isArray(body.messages) || body.messages.length < 1 || body.messages.length > 8) {
      return json({error:"Conversazione non valida"}, 400, headers);
    }
    const messages = [];
    for (const item of body.messages) {
      if (!item || !["user","assistant"].includes(item.role) || typeof item.content !== "string" || item.content.length > 2000) {
        return json({error:"Messaggio non valido"}, 400, headers);
      }
      messages.push({role:item.role, content:item.content});
    }
    try {
      const result = await env.AI.run(MODEL, {
        messages: [{role:"system", content:SYSTEM_PROMPT}, ...messages],
        max_tokens: 500,
        temperature: 0.6
      });
      const reply = result?.response || result?.choices?.[0]?.message?.content;
      if (!reply) return json({error:"Il modello non ha restituito una risposta"}, 502, headers);
      return json({reply}, 200, headers);
    } catch (err) {
      return json({error:"Servizio AI momentaneamente non disponibile. Potresti aver raggiunto il limite gratuito."}, 503, headers);
    }
  }
};