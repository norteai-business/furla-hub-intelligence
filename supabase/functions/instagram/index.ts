// Furla Intelligence Hub: lê perfil e publicações recentes do Instagram com o token guardado no servidor.
// O token fica no secret IG_TOKEN do Supabase e nunca vai para a página.
// shortcut: sem verificação de JWT e sem cache, qualquer pessoa com a URL dispara as chamadas à API do Instagram.
// Quando entrarem os logins reais, ativar "Verify JWT" e guardar o resultado em uma tabela com horário.
const H = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "apikey, content-type, authorization, x-client-info",
  "Content-Type": "application/json",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: H });
  const token = Deno.env.get("IG_TOKEN");
  if (!token) return new Response(JSON.stringify({ erro: "IG_TOKEN não configurado" }), { status: 500, headers: H });

  // token EAA (login do Facebook/Unified Login) usa graph.facebook.com; token IGAA (login do Instagram) usa graph.instagram.com
  const fb = token.startsWith("EAA");
  const G = fb ? "https://graph.facebook.com" : "https://graph.instagram.com";
  const get = async (path: string) => {
    const r = await fetch(`${G}/${path}${path.includes("?") ? "&" : "?"}access_token=${token}`);
    const j = await r.json();
    if (!r.ok) throw new Error(j.error?.message ?? `HTTP ${r.status}`);
    return j;
  };

  try {
    // no graph.facebook.com o "me" é a pessoa do Facebook: o id da conta do Instagram vem do secret IG_USER_ID ou da página ligada
    let eu = "me";
    if (fb) {
      eu = Deno.env.get("IG_USER_ID") ?? "";
      if (!eu) {
        const pages = (await get("me/accounts?fields=instagram_business_account")).data ?? [];
        eu = pages.find((p: { instagram_business_account?: { id: string } }) => p.instagram_business_account)?.instagram_business_account?.id ?? "";
      }
      if (!eu) throw new Error("Nenhuma conta do Instagram ligada ao token. Defina o secret IG_USER_ID com o id da conta.");
    }
    const me = await get(`${eu}?fields=username,followers_count,media_count`);
    const media = (await get(`${eu}/media?fields=id,caption,media_product_type,media_type,timestamp,like_count,comments_count&limit=6`)).data ?? [];
    // insights por publicação podem falhar em alguns formatos; a publicação aparece sem eles
    const posts = await Promise.all(media.map(async (m: Record<string, unknown>) => {
      const i: Record<string, number> = {};
      try {
        for (const x of (await get(`${m.id}/insights?metric=reach,saved,shares`)).data ?? []) {
          i[x.name] = x.values?.[0]?.value ?? x.total_value?.value;
        }
      } catch { /* sem insights */ }
      return { ...m, ...i };
    }));
    let alcance28: number | null = null;
    try {
      const agora = Math.floor(Date.now() / 1000);
      const r = await get(`${eu}/insights?metric=reach&period=day&metric_type=total_value&since=${agora - 28 * 86400}&until=${agora}`);
      alcance28 = r.data?.[0]?.total_value?.value ?? null;
    } catch { /* sem permissão de insights da conta */ }

    return new Response(JSON.stringify({
      username: me.username,
      seguidores: me.followers_count,
      publicacoes: me.media_count,
      alcance28,
      posts,
      atualizado: new Date().toISOString(),
    }), { headers: H });
  } catch (e) {
    return new Response(JSON.stringify({ erro: String((e as Error).message ?? e) }), { status: 502, headers: H });
  }
});
