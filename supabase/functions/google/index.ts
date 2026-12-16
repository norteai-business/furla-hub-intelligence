// Furla Intelligence Hub: Agenda e Drive com a conta conectada pela função google-auth.
//   GET  ?acao=agenda&de=AAAA-MM-DD&ate=AAAA-MM-DD   eventos do período
//   POST {acao:"remarcar", id, data, hora, duracao}    muda o horário de um evento
//   POST {acao:"pastas", nome}                          cria a produção e as cinco pastas no Drive
// Secrets: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET e, opcional, GOOGLE_CALENDAR_ID (padrão: agenda principal).
// shortcut: sem verificação de JWT, quem tiver a URL lê os eventos da agenda escolhida. Use uma agenda
// separada para o Hub (GOOGLE_CALENDAR_ID) até entrarem os logins reais; aí, ativar "Verify JWT".
const SUPA = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const FUSO = "America/Sao_Paulo";
const PASTAS = ["01_Briefing", "02_Brutos", "03_Edicao", "04_Aprovados", "05_Publicados"];
const H = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, content-type, authorization, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Content-Type": "application/json",
};
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: H });
const DIA = /^\d{4}-\d{2}-\d{2}$/, HORA = /^\d{2}:\d{2}$/;

// troca o refresh token guardado por um access token de uma hora
async function acesso(): Promise<string> {
  const r = await fetch(`${SUPA}/rest/v1/google_token?id=eq.1&select=refresh_token`, { headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` } });
  const l = await r.json();
  if (!r.ok || !l.length) throw new Error("Google não conectado. Abra o link de conexão da função google-auth.");
  const t = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: Deno.env.get("GOOGLE_CLIENT_ID")!, client_secret: Deno.env.get("GOOGLE_CLIENT_SECRET")!, refresh_token: l[0].refresh_token, grant_type: "refresh_token" }),
  });
  const k = await t.json();
  if (!t.ok) throw new Error(k.error === "invalid_grant" ? "O acesso ao Google expirou. Abra o link de conexão de novo." : (k.error_description ?? k.error));
  return k.access_token;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: H });
  try {
    const tok = await acesso();
    const g = async (url: string, init: RequestInit = {}) => {
      const r = await fetch(url, { ...init, headers: { Authorization: `Bearer ${tok}`, "Content-Type": "application/json" } });
      const j = r.status === 204 ? {} : await r.json();
      if (!r.ok) throw new Error(j.error?.message ?? `HTTP ${r.status}`);
      return j;
    };
    const cal = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(Deno.env.get("GOOGLE_CALENDAR_ID") ?? "primary")}/events`;
    const p = new URL(req.url).searchParams;
    const b = req.method === "POST" ? await req.json() : {};
    const acao = b.acao ?? p.get("acao");

    if (acao === "agenda") {
      const de = p.get("de") ?? "", ate = p.get("ate") ?? "";
      if (!DIA.test(de) || !DIA.test(ate)) return json({ erro: "Período inválido" }, 400);
      const q = new URLSearchParams({ timeMin: `${de}T00:00:00-03:00`, timeMax: `${ate}T00:00:00-03:00`, singleEvents: "true", orderBy: "startTime", maxResults: "100", timeZone: FUSO });
      const itens = (await g(`${cal}?${q}`)).items ?? [];
      return json({
        eventos: itens.map((ev: { id: string; summary?: string; start: { dateTime?: string; date?: string }; end: { dateTime?: string }; attendees?: { self?: boolean; displayName?: string; email: string }[] }) => ({
          id: ev.id,
          titulo: ev.summary ?? "Sem título",
          data: (ev.start.dateTime ?? ev.start.date ?? "").slice(0, 10),
          hora: ev.start.dateTime ? ev.start.dateTime.slice(11, 16) : null, // null = dia inteiro
          duracao: ev.start.dateTime && ev.end.dateTime ? Math.round((Date.parse(ev.end.dateTime) - Date.parse(ev.start.dateTime)) / 60000) : null,
          convidados: (ev.attendees ?? []).filter((a) => !a.self).map((a) => a.displayName ?? a.email),
        })),
        atualizado: new Date().toISOString(),
      });
    }

    if (acao === "remarcar") {
      const dur = Number(b.duracao);
      if (typeof b.id !== "string" || !DIA.test(b.data) || !HORA.test(b.hora) || !(dur > 0)) return json({ erro: "Dados inválidos" }, 400);
      const ini = new Date(`${b.data}T${b.hora}:00Z`);
      const fim = new Date(ini.getTime() + dur * 60000).toISOString().slice(0, 19);
      // sendUpdates=none: os convidados não recebem e-mail do Google; trocar para "all" quando os avisos forem reais
      await g(`${cal}/${encodeURIComponent(b.id)}?sendUpdates=none`, {
        method: "PATCH",
        body: JSON.stringify({ start: { dateTime: `${b.data}T${b.hora}:00`, timeZone: FUSO }, end: { dateTime: fim, timeZone: FUSO } }),
      });
      return json({ ok: true });
    }

    if (acao === "pastas") {
      const nome = String(b.nome ?? "").trim().slice(0, 120);
      if (!nome) return json({ erro: "Nome da produção vazio" }, 400);
      const API = "https://www.googleapis.com/drive/v3/files";
      const pasta = (n: string, pai?: string) =>
        g(`${API}?fields=id,webViewLink`, { method: "POST", body: JSON.stringify({ name: n, mimeType: "application/vnd.google-apps.folder", ...(pai ? { parents: [pai] } : {}) }) });
      // com drive.file o app só enxerga o que ele mesmo criou, então a pasta raiz é encontrada ou criada aqui
      const q = encodeURIComponent("name='Furla Intelligence Hub' and mimeType='application/vnd.google-apps.folder' and trashed=false");
      const raiz = (await g(`${API}?q=${q}&fields=files(id)`)).files?.[0]?.id ?? (await pasta("Furla Intelligence Hub")).id;
      const prod = await pasta(nome, raiz);
      for (const n of PASTAS) await pasta(n, prod.id);
      return json({ link: prod.webViewLink });
    }

    return json({ erro: "Ação desconhecida" }, 400);
  } catch (e) {
    return json({ erro: String((e as Error).message ?? e) }, 502);
  }
});
