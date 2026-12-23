const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
  });

async function googleRequest(path: string, apiKey: string, body: unknown) {
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/${path}?key=${apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = data?.error?.message || `Google API error (${response.status})`;
    throw new Error(message);
  }
  return data;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Gunakan metode POST." }, 405);

  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) return json({ error: "Secret GEMINI_API_KEY belum dipasang di Supabase." }, 500);

  let body: any;
  try {
    const raw = await req.text();
    if (!raw.trim()) return json({ error: "Body permintaan kosong. Kirim JSON yang valid." }, 400);
    body = JSON.parse(raw);
  } catch {
    return json({ error: "Request body harus berupa JSON yang valid." }, 400);
  }

  const action = typeof body?.action === "string" ? body.action : "chat";

  try {
    if (action === "chat") {
      const message = typeof body.message === "string" ? body.message.trim() : "";
      if (!message) return json({ error: "Pesan tidak boleh kosong." }, 400);
      const history = Array.isArray(body.history) ? body.history.slice(-12) : [];
      const contents = history
        .filter((item: any) => ["user", "assistant"].includes(item?.role) && Array.isArray(item?.parts))
        .map((item: any) => ({
          role: item.role === "assistant" ? "model" : "user",
          parts: item.parts.filter((p: any) => typeof p?.text === "string").map((p: any) => ({ text: p.text.slice(0, 8000) })),
        }))
        .filter((item: any) => item.parts.length > 0);
      if (!contents.length || contents[contents.length - 1].role !== "user") {
        contents.push({ role: "user", parts: [{ text: message }] });
      }
      const data = await googleRequest("models/gemini-2.5-flash:generateContent", apiKey, {
        systemInstruction: { parts: [{ text: "Kamu adalah Alifah AI, asisten yang ramah, akurat, ringkas, dan menjawab dalam bahasa yang digunakan pengguna. Jika tidak yakin, katakan dengan jujur." }] },
        contents,
        generationConfig: { temperature: 0.7, maxOutputTokens: 2048 },
      });
      const text = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || "").join("").trim();
      if (!text) return json({ error: "Gemini tidak mengembalikan teks. Coba kirim ulang." }, 502);
      return json({ text });
    }

    if (action === "image") {
      const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
      if (!prompt) return json({ error: "Deskripsi gambar tidak boleh kosong." }, 400);
      const data = await googleRequest("models/gemini-2.5-flash-image:generateContent", apiKey, {
        contents: [{ role: "user", parts: [{ text: `Buat gambar berdasarkan deskripsi berikut: ${prompt}` }] }],
        generationConfig: { responseModalities: ["TEXT", "IMAGE"] },
      });
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const imagePart = parts.find((p: any) => p?.inlineData?.data);
      const text = parts.filter((p: any) => p?.text).map((p: any) => p.text).join("\n");
      if (!imagePart) return json({ error: text || "Model tidak mengembalikan gambar. Periksa akses model dan kuota Gemini API." }, 502);
      const mime = imagePart.inlineData.mimeType || "image/png";
      return json({ image: `data:${mime};base64,${imagePart.inlineData.data}`, text });
    }

    if (action === "video_start") {
      const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
      if (!prompt) return json({ error: "Deskripsi video tidak boleh kosong." }, 400);
      const data = await googleRequest("models/veo-3.1-generate-preview:predictLongRunning", apiKey, {
        instances: [{ prompt }],
        parameters: { aspectRatio: "16:9", sampleCount: 1 },
      });
      if (!data?.name) return json({ error: "Google API tidak mengembalikan ID operasi video." }, 502);
      return json({ operationName: data.name, message: "Permintaan video diterima. Proses dapat memerlukan beberapa menit." });
    }

    if (action === "video_status") {
      const operationName = typeof body.operationName === "string" ? body.operationName : "";
      if (!operationName || !/^operations\/[A-Za-z0-9._-]+$/.test(operationName)) {
        return json({ error: "ID operasi video tidak valid." }, 400);
      }
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/${operationName}?key=${apiKey}`);
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data?.error?.message || `Gagal memeriksa video (${response.status})`);
      if (!data.done) return json({ done: false, message: "Video masih diproses. Silakan periksa lagi." });
      if (data.error) return json({ error: data.error.message || "Pembuatan video gagal." }, 502);
      const uri = data?.response?.generateVideoResponse?.generatedSamples?.[0]?.video?.uri;
      if (!uri) return json({ error: "Operasi selesai tetapi URL video tidak ditemukan." }, 502);
      const videoResponse = await fetch(`${uri}${uri.includes("?") ? "&" : "?"}key=${apiKey}`);
      if (!videoResponse.ok) throw new Error("Video selesai tetapi file tidak dapat diambil.");
      const bytes = new Uint8Array(await videoResponse.arrayBuffer());
      let binary = "";
      for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      const base64 = btoa(binary);
      return json({ done: true, videoUrl: `data:video/mp4;base64,${base64}` });
    }

    return json({ error: "Action tidak dikenal. Gunakan chat, image, video_start, atau video_status." }, 400);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Terjadi kesalahan pada server AI.";
    console.error("gemini-chat:", message);
    return json({ error: message }, 502);
  }
});
