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
  // a Marketing API recusa a versão padrão antiga do app, então as chamadas ao Facebook fixam a versão
  const G = fb ? "https://graph.facebook.com/v27.0" : "https://graph.instagram.com";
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
    // insights podem falhar (permissão ou formato); a publicação aparece sem eles e o motivo vai em diag
    const diag: { permissoes?: string[]; insights?: string; midia?: string } = {};
    const posts = await Promise.all(media.map(async (m: Record<string, unknown>) => {
      const i: Record<string, number> = {};
      try {
        for (const x of (await get(`${m.id}/insights?metric=reach,saved,shares`)).data ?? []) {
          i[x.name] = x.values?.[0]?.value ?? x.total_value?.value;
        }
      } catch (e) { diag.insights ??= (e as Error).message; }
      return { ...m, ...i };
    }));
    let alcance28: number | null = null;
    try {
      const agora = Math.floor(Date.now() / 1000);
      const r = await get(`${eu}/insights?metric=reach&period=day&metric_type=total_value&since=${agora - 28 * 86400}&until=${agora}`);
      alcance28 = r.data?.[0]?.total_value?.value ?? null;
    } catch (e) { diag.insights ??= (e as Error).message; }
    if (fb) {
      try { diag.permissoes = ((await get("me/permissions")).data ?? []).filter((x: { status: string }) => x.status === "granted").map((x: { permission: string }) => x.permission); } catch { /* sem lista */ }
    }

    // mídia paga (Marketing API): só com token EAA e permissão ads_read; conta em META_AD_ACCOUNT ou a primeira do token
    let midia: Record<string, unknown> | null = null;
    if (fb) {
      try {
        let conta = Deno.env.get("META_AD_ACCOUNT")?.trim() ?? "";
        if (!conta) conta = (await get("me/adaccounts?fields=account_id&limit=1")).data?.[0]?.id ?? "";
        if (!conta) throw new Error("Nenhuma conta de anúncios ligada ao token. Defina o secret META_AD_ACCOUNT (act_...).");
        if (!conta.startsWith("act_")) conta = `act_${conta}`;
        const campos = "reach,frequency,impressions,clicks,ctr,cpc,spend,actions";
        const total = (await get(`${conta}/insights?fields=${campos}&date_preset=last_30d`)).data?.[0] ?? {};
        const camp = (await get(`${conta}/insights?level=campaign&fields=campaign_name,${campos}&date_preset=last_30d&limit=10`)).data ?? [];
        // "inscrição" = lead ou cadastro completo; custo = gasto dividido pelas inscrições
        const insc = (l?: { action_type: string; value: string }[]) =>
          (l ?? []).filter((a) => /^(lead|complete_registration|offsite_conversion\.fb_pixel_(lead|complete_registration))$/.test(a.action_type)).reduce((t, a) => t + Number(a.value), 0);
        const linha = (x: Record<string, unknown>) => {
          const n = insc(x.actions as { action_type: string; value: string }[]), gasto = Number(x.spend ?? 0);
          return { nome: x.campaign_name, alcance: Number(x.reach ?? 0), frequencia: Number(x.frequency ?? 0), ctr: Number(x.ctr ?? 0), cpc: x.cpc == null ? null : Number(x.cpc), gasto, inscricoes: n, custoInscricao: n ? gasto / n : null };
        };
        midia = { conta, ...linha(total), campanhas: camp.map(linha) };
      } catch (e) { diag.midia = (e as Error).message; }
    }

    return new Response(JSON.stringify({
      username: me.username,
      seguidores: me.followers_count,
      publicacoes: me.media_count,
      alcance28,
      posts,
      midia,
      diag,
      atualizado: new Date().toISOString(),
    }), { headers: H });
  } catch (e) {
    return new Response(JSON.stringify({ erro: String((e as Error).message ?? e) }), { status: 502, headers: H });
  }
});
