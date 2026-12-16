// Furla Intelligence Hub: conecta uma conta Google (Agenda e Drive) e guarda o refresh token no servidor.
// Uso: abra uma vez  <SUPABASE_URL>/functions/v1/google-auth?k=<GOOGLE_CONNECT_KEY>  e autorize.
// O Google volta para esta mesma URL com ?code=..., que é a "URL de redirecionamento autorizada".
// Secrets: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_CONNECT_KEY (senha só para iniciar a conexão).
// O token fica na tabela google_token, sem acesso pela chave publishable (RLS sem políticas).
const SUPA = Deno.env.get("SUPABASE_URL")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const REDIRECT = `${SUPA}/functions/v1/google-auth`;
const SCOPES = [
  "https://www.googleapis.com/auth/calendar.events", // ler e mudar eventos da agenda
  "https://www.googleapis.com/auth/drive.file", // só as pastas e arquivos que o Hub criar
].join(" ");

const texto = (msg: string, status = 200) =>
  new Response(msg, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });

Deno.serve(async (req) => {
  const id = Deno.env.get("GOOGLE_CLIENT_ID"), segredo = Deno.env.get("GOOGLE_CLIENT_SECRET"), chave = Deno.env.get("GOOGLE_CONNECT_KEY");
  if (!id || !segredo || !chave) return texto("Faltam os secrets GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET ou GOOGLE_CONNECT_KEY.", 500);

  const u = new URL(req.url), p = u.searchParams;
  if (p.get("error")) return texto(`O Google recusou a conexão: ${p.get("error")}`, 400);

  // 1. início: confere a chave e manda para a tela de consentimento do Google
  if (!p.get("code")) {
    if (p.get("k") !== chave) return texto("Chave de conexão inválida.", 403);
    const auth = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    auth.search = new URLSearchParams({
      client_id: id, redirect_uri: REDIRECT, response_type: "code", scope: SCOPES,
      access_type: "offline", prompt: "consent", include_granted_scopes: "true", state: chave,
    }).toString();
    return Response.redirect(auth.toString(), 302);
  }

  // 2. retorno: o state precisa ser a chave, para ninguém trocar a conta conectada por outra
  if (p.get("state") !== chave) return texto("Retorno do Google sem a chave de conexão.", 403);
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code: p.get("code")!, client_id: id, client_secret: segredo, redirect_uri: REDIRECT, grant_type: "authorization_code" }),
  });
  const t = await r.json();
  if (!r.ok) return texto(`Falha ao trocar o código: ${t.error_description ?? t.error ?? r.status}`, 502);
  if (!t.refresh_token) return texto("O Google não devolveu refresh token. Remova o acesso do app em myaccount.google.com/permissions e conecte de novo.", 502);

  const s = await fetch(`${SUPA}/rest/v1/google_token`, {
    method: "POST",
    headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify({ id: 1, refresh_token: t.refresh_token, escopo: t.scope, atualizado_em: new Date().toISOString() }),
  });
  if (!s.ok) return texto(`Token recebido, mas não foi salvo no banco (HTTP ${s.status}). Rode o schema.sql de novo.`, 500);
  return texto("Google conectado ao Furla Intelligence Hub. Pode fechar esta aba.");
});
