// Furla Intelligence Hub: lê o canal e os vídeos recentes do YouTube com a chave guardada no servidor.
// Secrets: YT_KEY (chave da YouTube Data API v3) e YT_CHANNEL (@handle do canal ou id que começa com UC).
// shortcut: sem verificação de JWT e sem cache, cada abertura do Hub gasta 3 unidades da cota diária (10.000).
// Quando entrarem os logins reais, ativar "Verify JWT" e guardar o resultado em uma tabela com horário.
const H = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, content-type, authorization, x-client-info",
  "Content-Type": "application/json",
};
const G = "https://www.googleapis.com/youtube/v3";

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
    const ch = (await get(`channels?part=snippet,statistics,contentDetails&${filtro}`)).items?.[0];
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
      atualizado: new Date().toISOString(),
    }), { headers: H });
  } catch (e) {
    return new Response(JSON.stringify({ erro: String((e as Error).message ?? e) }), { status: 502, headers: H });
  }
});
