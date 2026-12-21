// Furla Intelligence Hub: lê o canal do YouTube.
// Público (chave YT_KEY): inscritos, visualizações, vídeos e os vídeos recentes do canal em YT_CHANNEL.
// YouTube Analytics (conta autorizada pelo dono do canal com o link da função google-auth, linha 2 de google_token):
//   dia a dia dos últimos 2 anos e os vídeos mais vistos dos últimos 28 dias. Se a autorização faltar ou vencer,
//   a resposta traz só a parte pública e o motivo em analiticoErro.
// Secrets: YT_KEY, YT_CHANNEL, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET.
// shortcut: sem verificação de JWT e sem cache; cada abertura do Hub gasta 3 unidades da cota diária (10.000) e
// quem tiver a URL lê os números do canal. Quando entrarem os logins reais, ativar "Verify JWT" e guardar em tabela.
const SUPA = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const H = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, content-type, authorization, x-client-info",
  "Content-Type": "application/json",
};
const G = "https://www.googleapis.com/youtube/v3";
const dia = (d: Date) => d.toISOString().slice(0, 10);

// access token de uma hora a partir do refresh token do dono do canal (linha 2)
async function acesso(): Promise<string> {
  const r = await fetch(`${SUPA}/rest/v1/google_token?id=eq.2&select=refresh_token`, { headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}` } });
  const l = await r.json();
  if (!r.ok || !l.length) throw new Error("Canal ainda não autorizado (falta abrir o link de conexão do YouTube).");
  const t = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: Deno.env.get("GOOGLE_CLIENT_ID")!, client_secret: Deno.env.get("GOOGLE_CLIENT_SECRET")!, refresh_token: l[0].refresh_token, grant_type: "refresh_token" }),
  });
  const k = await t.json();
  if (!t.ok) throw new Error(k.error === "invalid_grant" ? "A autorização do canal venceu. Peça ao dono do canal para abrir o link de conexão de novo." : (k.error_description ?? k.error));
  return k.access_token;
}

async function analitico(key: string) {
  const tok = await acesso();
  const rel = async (q: Record<string, string>) => {
    const r = await fetch(`https://youtubeanalytics.googleapis.com/v2/reports?${new URLSearchParams({ ids: "channel==MINE", ...q })}`, { headers: { Authorization: `Bearer ${tok}` } });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error?.message ?? `HTTP ${r.status}`);
    return (j.rows ?? []) as (string | number)[][];
  };
  const hoje = new Date(), d28 = new Date(hoje.getTime() - 28 * 864e5), d730 = new Date(hoje.getTime() - 730 * 864e5);
  const [dias, top, ret] = await Promise.all([
    rel({ startDate: dia(d730), endDate: dia(hoje), dimensions: "day", sort: "day", metrics: "views,estimatedMinutesWatched,subscribersGained,subscribersLost,likes,comments,shares" }),
    rel({ startDate: dia(d28), endDate: dia(hoje), dimensions: "video", sort: "-views", maxResults: "5", metrics: "views,estimatedMinutesWatched,averageViewPercentage" }),
    rel({ startDate: dia(d28), endDate: dia(hoje), metrics: "averageViewPercentage" }),
  ]);
  // títulos e duração dos vídeos mais vistos, pela chave pública
  const info: Record<string, { titulo: string; segundos: number }> = {};
  if (top.length) {
    const r = await fetch(`${G}/videos?part=snippet,contentDetails&id=${top.map((x) => x[0]).join(",")}&key=${key}`);
    const j = await r.json();
    for (const v of j.items ?? []) {
      const m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(v.contentDetails.duration) ?? [];
      info[v.id] = { titulo: v.snippet.title, segundos: (+(m[1] ?? 0)) * 3600 + (+(m[2] ?? 0)) * 60 + (+(m[3] ?? 0)) };
    }
  }
  return {
    // [dia, visualizações, minutos assistidos, inscritos ganhos, inscritos perdidos, curtidas, comentários, compartilhamentos]
    dias,
    top: top.map((x) => ({ id: x[0], titulo: info[x[0] as string]?.titulo ?? "Vídeo", segundos: info[x[0] as string]?.segundos ?? null, views: x[1], minutos: x[2], retencao: x[3] })),
    retencao: ret[0]?.[0] ?? null,
  };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: H });
  const key = Deno.env.get("YT_KEY"), canal = Deno.env.get("YT_CHANNEL")?.trim();
  if (!key || !canal) return new Response(JSON.stringify({ erro: "YT_KEY ou YT_CHANNEL não configurado" }), { status: 500, headers: H });

  const get = async (path: string) => {
    const r = await fetch(`${G}/${path}&key=${key}`);
    const j = await r.json();
    if (!r.ok) throw new Error(j.error?.message ?? `HTTP ${r.status}`);
    return j;
  };

  try {
    const filtro = canal.startsWith("@") ? `forHandle=${encodeURIComponent(canal)}` : `id=${encodeURIComponent(canal)}`;
    const [ch, an] = await Promise.all([
      get(`channels?part=snippet,statistics,contentDetails&${filtro}`).then((j) => j.items?.[0]),
      analitico(key).then((a) => ({ a }), (e) => ({ erro: String((e as Error).message ?? e) })),
    ]);
    if (!ch) throw new Error(`Canal ${canal} não encontrado`);
    // canal sem vídeos públicos não tem a playlist de envios: segue com a lista vazia
    let ids: string[] = [];
    try {
      ids = ((await get(`playlistItems?part=contentDetails&maxResults=6&playlistId=${ch.contentDetails.relatedPlaylists.uploads}`)).items ?? [])
        .map((i: { contentDetails: { videoId: string } }) => i.contentDetails.videoId);
    } catch { /* sem vídeos */ }
    const videos = ids.length ? (await get(`videos?part=snippet,statistics&id=${ids.join(",")}`)).items ?? [] : [];
    const n = (v?: string) => (v == null ? null : Number(v));

    return new Response(JSON.stringify({
      canal: ch.snippet.title,
      handle: ch.snippet.customUrl ?? canal,
      inscritos: n(ch.statistics.subscriberCount), // null quando o canal oculta o número
      visualizacoes: n(ch.statistics.viewCount),
      videos: n(ch.statistics.videoCount),
      posts: videos.map((v: { snippet: { title: string; publishedAt: string }; statistics: Record<string, string> }) => ({
        titulo: v.snippet.title,
        publicado: v.snippet.publishedAt,
        views: n(v.statistics.viewCount),
        likes: n(v.statistics.likeCount),
        comentarios: n(v.statistics.commentCount),
      })),
      analitico: "a" in an ? an.a : null,
      analiticoErro: "erro" in an ? an.erro : null,
      atualizado: new Date().toISOString(),
    }), { headers: H });
  } catch (e) {
    return new Response(JSON.stringify({ erro: String((e as Error).message ?? e) }), { status: 502, headers: H });
  }
});
