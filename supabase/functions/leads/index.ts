// Furla Intelligence Hub: inscrições do site para o Programa de ligações.
//   GET                      inscrições e funil (visitas, início, envio) por origem e campanha
//   POST {id, etapa?, nota?} muda a etapa ou a nota de uma inscrição
// Secret HUB_CHAVE: o Hub manda a mesma chave no cabeçalho x-hub-chave. Sem ela, nada é lido.
// shortcut: uma chave para toda a equipe, digitada uma vez no Hub; trocar por login de verdade depois da apresentação.
const SUPA = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const H = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, content-type, authorization, x-client-info, x-hub-chave",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Content-Type": "application/json",
};
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: H });
const db = async (path: string, init: RequestInit = {}) => {
  const r = await fetch(`${SUPA}/rest/v1/${path}`, { ...init, headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json" } });
  if (!r.ok) throw new Error(`Banco respondeu ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.status === 204 ? null : r.json();
};
// origem da visita: utm_source, senão o site que mandou o visitante, senão "direto"
const origem = (x: { utm_source?: string; referrer?: string }) => {
  if (x.utm_source) return x.utm_source;
  try { return x.referrer ? new URL(x.referrer).hostname.replace(/^www\./, "") : "direto"; } catch { return "direto"; }
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: H });
  const chave = Deno.env.get("HUB_CHAVE") ?? "";
  if (chave.length < 8 || req.headers.get("x-hub-chave") !== chave) return json({ erro: "Chave do Hub inválida" }, 401);
  try {
    if (req.method === "POST") {
      const b = await req.json();
      const id = Number(b.id), mud: Record<string, unknown> = {};
      if (b.etapa !== undefined) { const et = Number(b.etapa); if (!(et >= 0 && et <= 5)) return json({ erro: "Etapa inválida" }, 400); mud.etapa = et; }
      if (b.nota !== undefined) mud.nota = String(b.nota).slice(0, 1000);
      if (!(id > 0) || !Object.keys(mud).length) return json({ erro: "Dados inválidos" }, 400);
      await db(`inscricoes?id=eq.${id}`, { method: "PATCH", body: JSON.stringify(mud) });
      return json({ ok: true });
    }
    const desde = new Date(Date.now() - 90 * 864e5).toISOString();
    const [leads, ev] = await Promise.all([
      db("inscricoes?select=*&order=criado_em.desc&limit=500"),
      db(`site_eventos?select=sessao,tipo,utm_source,utm_campaign,referrer&criado_em=gte.${desde}&limit=50000`),
    ]);
    // conta sessões distintas por origem, campanha e tipo de evento
    const f = new Map<string, { origem: string; campanha: string; visita: Set<string>; inicio: Set<string>; envio: Set<string> }>();
    for (const x of ev as { sessao: string; tipo: "visita" | "inicio" | "envio"; utm_source?: string; utm_campaign?: string; referrer?: string }[]) {
      const o = origem(x), c = x.utm_campaign || "—", k = `${o}|${c}`;
      if (!f.has(k)) f.set(k, { origem: o, campanha: c, visita: new Set(), inicio: new Set(), envio: new Set() });
      f.get(k)![x.tipo].add(x.sessao);
    }
    const funil = [...f.values()].map((x) => ({ origem: x.origem, campanha: x.campanha, visitas: x.visita.size, inicios: x.inicio.size, envios: x.envio.size }))
      .sort((a, b) => b.envios - a.envios || b.visitas - a.visitas);
    return json({ leads: (leads as Record<string, unknown>[]).map((l) => ({ ...l, origem: origem(l) })), funil, atualizado: new Date().toISOString() });
  } catch (e) {
    return json({ erro: String((e as Error).message ?? e) }, 502);
  }
});
