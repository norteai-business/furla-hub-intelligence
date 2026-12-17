// Furla Intelligence Hub: Agenda, Drive e Opus Clip, com a conta Google conectada pela função google-auth.
//   GET  ?acao=agenda&de=AAAA-MM-DD&ate=AAAA-MM-DD   eventos do período
//   POST {acao:"remarcar", id, data, hora, duracao}    muda o horário de um evento
//   POST {acao:"pastas", nome}                          cria a produção e as cinco pastas no Drive
// Opus Clip (secrets OPUS_API_KEY e, opcional, OPUS_ORG_ID):
//   POST {acao:"subida", prod, nome, tipo, tamanho}     abre o envio do vídeo bruto direto para 02_Brutos
//   POST {acao:"opus", arquivo}                         libera o link do bruto e cria o projeto na Opus
//   GET  ?acao=cortes&projeto=&arquivo=                 cortes prontos (lista vazia enquanto edita); fecha o link do bruto
//   POST {acao:"copiar", url, prod, nome}               baixa um corte da Opus para 03_Edicao
//   POST {acao:"mover", arquivo, prod, pasta}           move o corte para 04_Aprovados ou 05_Publicados
//   GET  ?acao=contas                                   redes conectadas na Opus
//   POST {acao:"publicar", projeto, clip, conta, sub, titulo, descricao, quando}  publica ou agenda um corte aprovado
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
const DRIVE = "https://www.googleapis.com/drive/v3/files";
const PASTA = "application/vnd.google-apps.folder";
const ID = /^[\w.-]+$/;

async function opus(path: string, init: RequestInit = {}) {
  const org = Deno.env.get("OPUS_ORG_ID");
  const r = await fetch(`https://api.opus.pro/api${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${Deno.env.get("OPUS_API_KEY")}`, "Content-Type": "application/json", ...(org ? { "x-opus-org-id": org } : {}) },
  });
  const t = await r.text();
  let j: any = {};
  try { j = JSON.parse(t); } catch { /* resposta sem JSON */ }
  if (!r.ok) {
    // a Opus explica o 403/429 no corpo (ex.: API_MONTHLY_CAP_REACHED) e no cabeçalho X-Cap-Reason
    const motivo = [j.errorName ?? j.code, j.errorMessage ?? j.message ?? j.error?.message ?? (typeof j.error === "string" ? j.error : ""), r.headers.get("x-cap-reason")].filter(Boolean).join(" · ") || t.slice(0, 300);
    throw new Error(`Opus HTTP ${r.status}${motivo ? `: ${motivo}` : ""}`);
  }
  return j;
}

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

    // acha ou cria a pasta pelo nome; com drive.file o app só enxerga o que ele mesmo criou
    const achar = async (nome: string, pai?: string): Promise<string> => {
      const q = encodeURIComponent(`name='${nome.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}' and mimeType='${PASTA}' and trashed=false${pai ? ` and '${pai}' in parents` : ""}`);
      return (await g(`${DRIVE}?q=${q}&fields=files(id)`)).files?.[0]?.id ??
        (await g(`${DRIVE}?fields=id`, { method: "POST", body: JSON.stringify({ name: nome, mimeType: PASTA, ...(pai ? { parents: [pai] } : {}) }) })).id;
    };
    const pastaDe = async (prod: string, sub: string) => achar(sub, await achar(prod, await achar("Furla Intelligence Hub")));
    const prod = String(b.prod ?? "").trim().slice(0, 120);
    // abre um envio retomável no Drive; o navegador manda o arquivo direto para essa URL
    const envio = async (nome: string, tipo: string, tamanho: number, pai: string, origem: string) => {
      const r = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,webViewLink", {
        method: "POST",
        headers: { Authorization: `Bearer ${tok}`, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": tipo, "X-Upload-Content-Length": String(tamanho), ...(origem ? { Origin: origem } : {}) },
        body: JSON.stringify({ name: nome, parents: [pai] }),
      });
      if (!r.ok) throw new Error(`Drive recusou o envio (HTTP ${r.status})`);
      return r.headers.get("location")!;
    };

    if (acao === "subida") {
      const tam = Number(b.tamanho), tipo = String(b.tipo ?? "");
      if (!prod || !b.nome || !(tam > 0) || !tipo.startsWith("video/")) return json({ erro: "Escolha um arquivo de vídeo e a produção" }, 400);
      return json({ url: await envio(String(b.nome).slice(0, 200), tipo, tam, await pastaDe(prod, "02_Brutos"), req.headers.get("origin") ?? "") });
    }

    if (acao === "opus") {
      if (!ID.test(b.arquivo ?? "")) return json({ erro: "Arquivo inválido" }, 400);
      // a Opus só importa link público: o bruto fica aberto até os cortes chegarem (ação cortes)
      await g(`${DRIVE}/${b.arquivo}/permissions`, { method: "POST", body: JSON.stringify({ role: "reader", type: "anyone" }) });
      let pj;
      try {
        pj = await opus("/clip-projects", { method: "POST", body: JSON.stringify({ videoUrl: `https://drive.google.com/file/d/${b.arquivo}/view` }) });
      } catch (e) {
        // a Opus recusou: o bruto não fica público à toa
        await fetch(`${DRIVE}/${b.arquivo}/permissions/anyoneWithLink`, { method: "DELETE", headers: { Authorization: `Bearer ${tok}` } });
        throw e;
      }
      const projeto = pj.projectId ?? pj.id ?? pj.data?.projectId ?? pj.data?.id;
      if (!projeto) throw new Error("A Opus não devolveu o código do projeto");
      return json({ projeto });
    }

    if (acao === "cortes") {
      const projeto = p.get("projeto") ?? "", arq = p.get("arquivo") ?? "";
      if (!ID.test(projeto) || (arq && !ID.test(arq))) return json({ erro: "Projeto inválido" }, 400);
      const j = await opus(`/exportable-clips?q=findByProjectId&projectId=${encodeURIComponent(projeto)}&pageSize=50`);
      const bruto = Array.isArray(j) ? j : Array.isArray(j.data) ? j.data : j.data?.list ?? j.data?.items ?? j.list ?? j.items ?? [];
      const lista = bruto.filter((c: { uriForExport?: string; uriForPreview?: string }) => c.uriForExport || c.uriForPreview);
      // diag: mostra o formato recebido enquanto a resposta real da Opus não estiver confirmada
      if (!lista.length) return json({ pronto: false, diag: { chaves: Object.keys(j), data: j.data && typeof j.data === "object" ? Object.keys(j.data) : null, itens: bruto.length, campos: bruto[0] ? Object.keys(bruto[0]) : null } });
      if (arq) await fetch(`${DRIVE}/${arq}/permissions/anyoneWithLink`, { method: "DELETE", headers: { Authorization: `Bearer ${tok}` } });
      return json({
        pronto: true,
        cortes: lista.map((c: { id: string; curationId?: string; title?: string; description?: string; hashtags?: string; durationMs?: number; uriForExport?: string; uriForPreview?: string }) => ({
          clip: c.curationId ?? String(c.id).split(".").pop(),
          titulo: c.title ?? "Corte sem título",
          descricao: [c.description, c.hashtags].filter(Boolean).join("\n\n"),
          duracao: Math.round((c.durationMs ?? 0) / 1000),
          url: c.uriForExport ?? c.uriForPreview,
        })),
      });
    }

    if (acao === "copiar") {
      const u = new URL(String(b.url ?? ""));
      // só baixa da Opus, para a função não virar proxy de qualquer endereço
      if (u.protocol !== "https:" || !/(^|\.)opus\.pro$|^storage\.googleapis\.com$/.test(u.hostname) || !prod) return json({ erro: "Endereço do corte inválido" }, 400);
      const v = await fetch(u);
      if (!v.ok) throw new Error(`Não foi possível baixar o corte (HTTP ${v.status})`);
      const buf = await v.arrayBuffer(); // shortcut: o corte inteiro passa pela memória; cortes de minutos cabem, vídeo longo não
      const url = await envio(String(b.nome ?? "corte.mp4").slice(0, 200), "video/mp4", buf.byteLength, await pastaDe(prod, "03_Edicao"), "");
      const up = await fetch(url, { method: "PUT", headers: { "Content-Type": "video/mp4" }, body: buf });
      const f = await up.json();
      if (!up.ok) throw new Error(f.error?.message ?? `HTTP ${up.status}`);
      return json({ arquivo: f.id, link: f.webViewLink });
    }

    if (acao === "mover") {
      if (!ID.test(b.arquivo ?? "") || !prod || !["04_Aprovados", "05_Publicados"].includes(b.pasta)) return json({ erro: "Dados inválidos" }, 400);
      const atual = (await g(`${DRIVE}/${b.arquivo}?fields=parents`)).parents ?? [];
      await g(`${DRIVE}/${b.arquivo}?addParents=${await pastaDe(prod, b.pasta)}&removeParents=${atual.join(",")}`, { method: "PATCH", body: "{}" });
      return json({ ok: true });
    }

    if (acao === "contas") {
      const j = await opus("/social-accounts?q=mine");
      return json({ contas: (j.data ?? []).map((a: { postAccountId: string; subAccountId?: string; platform: string; extUserName: string }) => ({ conta: a.postAccountId, sub: a.subAccountId ?? null, rede: a.platform, nome: a.extUserName })) });
    }

    if (acao === "publicar") {
      if (!ID.test(b.projeto ?? "") || !ID.test(b.clip ?? "") || !b.conta || !String(b.titulo ?? "").trim()) return json({ erro: "Dados inválidos" }, 400);
      // confere no estado salvo do Hub que o corte foi aprovado por uma pessoa antes de postar
      const lido = await fetch(`${SUPA}/rest/v1/hub_estado?id=eq.1&select=dados`, { headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` } });
      const est = await lido.json();
      if (!lido.ok) throw new Error(`Não foi possível conferir a aprovação no banco (HTTP ${lido.status}). Rode o grant de hub_estado do schema.sql`);
      const ok = (est[0]?.dados?.pecas ?? []).some((x: { st: number; opus?: { projeto: string; clip: string } }) => x.opus?.projeto === b.projeto && x.opus?.clip === b.clip && x.st >= 3);
      if (!ok) return json({ erro: "Só cortes aprovados no Hub podem ser publicados" }, 403);
      const corpo: Record<string, unknown> = {
        projectId: b.projeto, clipId: b.clip, postAccountId: b.conta, ...(b.sub ? { subAccountId: b.sub } : {}),
        postDetail: { title: String(b.titulo).slice(0, 100), custom: { description: String(b.descricao ?? "") } },
      };
      if (b.quando) {
        const t = new Date(b.quando);
        if (!(t.getTime() > Date.now())) return json({ erro: "Escolha um horário no futuro" }, 400);
        const j = await opus("/publish-schedules", { method: "POST", body: JSON.stringify({ ...corpo, publishAt: t.toISOString() }) });
        return json({ id: j.data?.scheduleId, agendado: true });
      }
      const j = await opus("/post-tasks", { method: "POST", body: JSON.stringify(corpo) });
      return json({ id: j.data?.postId, agendado: false });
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
