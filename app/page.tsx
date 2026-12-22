"use client";

import { FormEvent, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type ChatMessage = { role: "user" | "assistant"; text: string };
type Tab = "chat" | "image" | "video";

const STORAGE_KEY = "alifah-ai-chat-v1";

export default function Home() {
  const [tab, setTab] = useState<Tab>("chat");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [image, setImage] = useState("");
  const [videoOperation, setVideoOperation] = useState("");
  const [videoUrl, setVideoUrl] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setMessages(JSON.parse(saved));
    } catch {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
  }, [messages]);

  async function callFunction(payload: Record<string, unknown>) {
    const { data, error } = await supabase.functions.invoke("gemini-chat", { body: payload });
    if (error) {
      let detail = error.message || "Tidak dapat menghubungi server AI.";
      try {
        const context = (error as any).context;
        if (context && typeof context.json === "function") {
          const body = await context.json();
          if (body?.error) detail = body.error;
        }
      } catch {}
      throw new Error(detail);
    }
    if (!data || data.error) throw new Error(data?.error || "Server mengirim respons kosong.");
    return data;
  }

  async function sendChat(event: FormEvent) {
    event.preventDefault();
    const text = prompt.trim();
    if (!text || busy) return;
    const next = [...messages, { role: "user" as const, text }];
    setMessages(next);
    setPrompt("");
    setBusy(true);
    setNotice("");
    try {
      const data = await callFunction({
        action: "chat",
        message: text,
        history: next.slice(-12).map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
      });
      setMessages([...next, { role: "assistant", text: data.text || "Saya belum menerima jawaban." }]);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Terjadi kesalahan.");
      setMessages(next);
    } finally {
      setBusy(false);
    }
  }

  async function generateImage(event: FormEvent) {
    event.preventDefault();
    if (!prompt.trim() || busy) return;
    setBusy(true); setNotice(""); setImage("");
    try {
      const data = await callFunction({ action: "image", prompt: prompt.trim() });
      setImage(data.image || "");
      if (data.text) setNotice(data.text);
      if (!data.image) setNotice(data.text || "Model tidak mengembalikan gambar. Coba prompt lain.");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Gagal membuat gambar.");
    } finally { setBusy(false); }
  }

  async function startVideo(event: FormEvent) {
    event.preventDefault();
    if (!prompt.trim() || busy) return;
    setBusy(true); setNotice(""); setVideoUrl(""); setVideoOperation("");
    try {
      const data = await callFunction({ action: "video_start", prompt: prompt.trim() });
      setVideoOperation(data.operationName || "");
      setNotice(data.message || "Permintaan video dikirim. Pembuatan video dapat memerlukan beberapa menit.");
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Gagal memulai video.");
    } finally { setBusy(false); }
  }

  async function checkVideo() {
    if (!videoOperation || busy) return;
    setBusy(true); setNotice("");
    try {
      const data = await callFunction({ action: "video_status", operationName: videoOperation });
      if (data.done && data.videoUrl) {
        setVideoUrl(data.videoUrl);
        setNotice("Video selesai dibuat.");
      } else {
        setNotice(data.message || "Video masih diproses. Periksa lagi sebentar.");
      }
    } catch (err) {
      setNotice(err instanceof Error ? err.message : "Gagal memeriksa video.");
    } finally { setBusy(false); }
  }

  function clearChat() {
    setMessages([]);
    localStorage.removeItem(STORAGE_KEY);
    setNotice("Riwayat percakapan di perangkat ini sudah dibersihkan.");
  }

  return (
    <main className="shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark">A</div><div><b>ALIFAH</b><span>AI STUDIO</span></div></div>
        <button className={`nav-item ${tab === "chat" ? "active" : ""}`} onClick={() => { setTab("chat"); setNotice(""); }}>◉ <span>Chat AI</span></button>
        <button className={`nav-item ${tab === "image" ? "active" : ""}`} onClick={() => { setTab("image"); setNotice(""); }}>▧ <span>Generate Foto</span></button>
        <button className={`nav-item ${tab === "video" ? "active" : ""}`} onClick={() => { setTab("video"); setNotice(""); }}>▷ <span>Generate Video</span></button>
        <div className="side-bottom"><div className="status-dot" /> Gemini AI <span className="online">● Online*</span><small>*Status mengikuti konfigurasi API</small></div>
      </aside>

      <section className="workspace">
        <header className="topbar"><div className="mobile-brand"><span className="brand-mark small">A</span> ALIFAH AI</div><span className="secure">✦ AI WORKSPACE</span><button className="clear-btn" onClick={clearChat}>Hapus chat</button></header>
        <div className="content">
          {tab === "chat" && <>
            <div className="intro"><div className="eyebrow">ASISTEN AI PRIBADI</div><h1>Halo, selamat datang di <em>Alifah AI.</em></h1><p>Tanyakan apa saja. Saya siap membantu ide, belajar, menulis, dan banyak hal lainnya.</p></div>
            <div className="chat-list">
              {messages.length === 0 && <div className="empty-state"><div className="spark">✧</div><b>Apa yang ingin kamu lakukan hari ini?</b><p>Mulai percakapan dengan Alifah.</p><div className="suggestions"><button onClick={() => setPrompt("Bantu saya membuat rencana belajar yang teratur.")}>Buat rencana belajar</button><button onClick={() => setPrompt("Jelaskan teknologi AI dengan bahasa sederhana.")}>Belajar tentang AI</button><button onClick={() => setPrompt("Bantu saya menulis ide konten kreatif.")}>Cari ide konten</button></div></div>}
              {messages.map((m, i) => <div className={`message ${m.role}`} key={i}><div className="avatar">{m.role === "user" ? "K" : "A"}</div><div className="bubble"><span className="speaker">{m.role === "user" ? "Kamu" : "Alifah AI"}</span><p>{m.text}</p></div></div>)}
              {busy && tab === "chat" && <div className="typing"><span/><span/><span/> Alifah sedang berpikir...</div>}
            </div>
            <form className="composer" onSubmit={sendChat}><textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Tulis pesan untuk Alifah..." rows={1} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); (e.currentTarget.form as HTMLFormElement)?.requestSubmit(); } }} /><button className="send-btn" disabled={busy || !prompt.trim()} aria-label="Kirim">↑</button></form>
            <p className="disclaimer">Alifah AI dapat membuat kesalahan. Periksa kembali informasi penting.</p>
          </>}

          {tab === "image" && <div className="tool-page"><div className="eyebrow">KREASI VISUAL</div><h1>Ubah ide jadi <em>gambar.</em></h1><p>Deskripsikan gambar yang ingin kamu buat dengan detail.</p><form className="tool-form" onSubmit={generateImage}><label>Deskripsi gambar</label><textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Contoh: pemandangan pegunungan saat matahari terbit, gaya fotografi sinematik..." rows={4}/><button className="primary-btn" disabled={busy || !prompt.trim()}>{busy ? "Sedang membuat..." : "✧ Buat gambar"}</button></form>{image && <div className="result-card"><img src={image} alt="Hasil gambar AI"/><a className="download" href={image} download="alifah-ai-image.png">Unduh gambar ↓</a></div>}</div>}

          {tab === "video" && <div className="tool-page"><div className="eyebrow">KREASI VIDEO</div><h1>Hidupkan <em>ceritamu.</em></h1><p>Tulis adegan yang ingin kamu ubah menjadi video pendek.</p><form className="tool-form" onSubmit={startVideo}><label>Deskripsi video</label><textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Contoh: kamera bergerak perlahan melewati hutan berkabut saat cahaya pagi masuk..." rows={4}/><button className="primary-btn" disabled={busy || !prompt.trim()}>{busy ? "Mengirim permintaan..." : "▷ Buat video"}</button></form>{videoOperation && <button className="secondary-btn" onClick={checkVideo} disabled={busy}>Periksa status video</button>}{videoUrl && <div className="result-card"><video src={videoUrl} controls playsInline/><a className="download" href={videoUrl} target="_blank" rel="noreferrer">Buka / unduh video ↗</a></div>}<div className="hint">Pembuatan video memerlukan akses model Veo pada Gemini API dan dapat memerlukan waktu serta kuota khusus.</div></div>}

          {notice && <div className="notice" role="status">{notice}</div>}
        </div>
      </section>
    </main>
  );
}
