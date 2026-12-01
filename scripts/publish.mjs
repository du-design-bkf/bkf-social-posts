#!/usr/bin/env node
// Publica um carrossel de imagens no Instagram e no Facebook (Graph API da Meta).
// Uso: node scripts/publish.mjs posts/AAAA-MM-DD [--dry-run]
//
// Variaveis de ambiente (nunca no repositorio):
//   META_PAGE_TOKEN  token de acesso da Pagina (permissoes de publicacao)
//   IG_USER_ID       id da conta profissional do Instagram
//   FB_PAGE_ID       id da Pagina do Facebook
//   IMAGE_BASE_URL   URL publica da pasta do post (padrao: raw do GitHub deste repo)
//   GRAPH_VERSION    versao da Graph API (padrao v23.0)
//
// --dry-run: valida tudo sem publicar nada (cria so os conteineres do Instagram,
// que expiram sozinhos, e confere o status de cada um). O Facebook so confere as URLs.

import { readFile } from 'node:fs/promises';
import path from 'node:path';

const dir = process.argv[2];
const dryRun = process.argv.includes('--dry-run');
if (!dir) {
  console.error('Uso: node scripts/publish.mjs posts/AAAA-MM-DD [--dry-run]');
  process.exit(2);
}

const V = process.env.GRAPH_VERSION || 'v23.0';
const TOKEN = process.env.META_PAGE_TOKEN;
const IG = process.env.IG_USER_ID;
const PAGE = process.env.FB_PAGE_ID;
const repo = process.env.GITHUB_REPOSITORY || 'du-design-bkf/bkf-social-posts';
const base = (process.env.IMAGE_BASE_URL || `https://raw.githubusercontent.com/${repo}/main/${dir}`).replace(/\/$/, '');

for (const [k, v] of Object.entries({ META_PAGE_TOKEN: TOKEN, IG_USER_ID: IG, FB_PAGE_ID: PAGE })) {
  if (!v) { console.error(`Falta a variavel ${k}`); process.exit(2); }
}

const post = JSON.parse(await readFile(path.join(dir, 'post.json'), 'utf8'));
const caption = (await readFile(path.join(dir, post.captionFile), 'utf8')).trim();
const urls = post.images.map((f) => `${base}/${f}`);

// Trava de data: so publica no dia do post (fuso de Sao Paulo), a menos que seja dry-run.
const today = new Intl.DateTimeFormat('en-CA', { timeZone: post.timezone || 'America/Sao_Paulo' }).format(new Date());
if (!dryRun && today !== post.date) {
  console.error(`Hoje (${today}) nao e o dia do post (${post.date}). Nada publicado.`);
  process.exit(3);
}

async function graph(method, endpoint, params = {}) {
  const url = new URL(`https://graph.facebook.com/${V}/${endpoint}`);
  const body = new URLSearchParams({ ...params, access_token: TOKEN });
  const res = method === 'GET'
    ? await fetch(`${url}?${body}`)
    : await fetch(url, { method, body });
  const json = await res.json();
  if (!res.ok || json.error) {
    const e = json.error || {};
    throw new Error(`${method} ${endpoint}: ${e.message || res.status} (code ${e.code}, subcode ${e.error_subcode})`);
  }
  return json;
}

async function checkUrl(u) {
  const r = await fetch(u, { method: 'HEAD' });
  const type = r.headers.get('content-type') || '';
  if (!r.ok || !type.startsWith('image/')) throw new Error(`URL de imagem invalida: ${u} (${r.status}, ${type})`);
}

async function waitFinished(id) {
  for (let i = 0; i < 30; i++) {
    const s = await graph('GET', id, { fields: 'status_code' });
    if (s.status_code === 'FINISHED') return;
    if (s.status_code === 'ERROR' || s.status_code === 'EXPIRED') throw new Error(`Conteiner ${id}: ${s.status_code}`);
    await new Promise((r) => setTimeout(r, 4000));
  }
  throw new Error(`Conteiner ${id}: tempo esgotado`);
}

async function instagram() {
  const children = [];
  for (const u of urls) {
    const c = await graph('POST', `${IG}/media`, { image_url: u, is_carousel_item: 'true' });
    children.push(c.id);
  }
  for (const id of children) await waitFinished(id);
  const carousel = await graph('POST', `${IG}/media`, { media_type: 'CAROUSEL', children: children.join(','), caption });
  await waitFinished(carousel.id);
  if (dryRun) return { dryRun: true, carouselContainer: carousel.id };
  const pub = await graph('POST', `${IG}/media_publish`, { creation_id: carousel.id });
  return { published: pub.id };
}

async function facebook() {
  if (dryRun) return { dryRun: true, note: 'URLs conferidas, nada enviado ao Facebook' };
  const photos = [];
  for (const u of urls) {
    const p = await graph('POST', `${PAGE}/photos`, { url: u, published: 'false' });
    photos.push({ media_fbid: p.id });
  }
  const feed = await graph('POST', `${PAGE}/feed`, { message: caption, attached_media: JSON.stringify(photos) });
  return { published: feed.id };
}

console.log(`${dryRun ? '[DRY-RUN] ' : ''}Post ${post.date}, ${urls.length} imagens, versao ${V}`);
for (const u of urls) await checkUrl(u);
console.log('URLs das imagens ok');

const out = {};
if (post.channels.instagram) {
  try { out.instagram = await instagram(); } catch (e) { out.instagram = { error: e.message }; }
}
if (post.channels.facebook) {
  try { out.facebook = await facebook(); } catch (e) { out.facebook = { error: e.message }; }
}
console.log(JSON.stringify(out, null, 2));
if (Object.values(out).some((v) => v.error)) process.exit(1);
