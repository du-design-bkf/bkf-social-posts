# bkf-social-posts

> **Estado (01/12/2026): pausado.** Falta acesso à conta que administra a Página e o Instagram da Bike Fácil para criar o app da Meta. Plano de retomada no vault da Bike Fácil (`automacao-publicacao-posts`). Sem segredos configurados, o disparo agendado não publica nada.

Imagens e script de publicação automática dos posts de feed da Bike Fácil (Instagram e Facebook, Graph API da Meta). Repositório **público** de propósito: a Meta busca as imagens por URL pública. Não colocar aqui nada confidencial nem token.

## Estrutura
- `posts/AAAA-MM-DD/`: `post.json`, `caption.txt` e os PNGs 1080x1440 do carrossel, na ordem.
- `scripts/publish.mjs`: publica ou valida (`--dry-run`).
- `.github/workflows/`: disparo agendado e teste manual.
- `docs/decisions/`: decisões de stack (ADR).

## Segredos (Settings > Secrets and variables > Actions)
`META_PAGE_TOKEN`, `IG_USER_ID`, `FB_PAGE_ID`. Nunca no repositório.

## Liberar a publicação agendada
O disparo agendado só publica se a variável de repositório `APPROVED_2026_12_02` for `yes`.

## Teste sem publicar
Actions > "Publicar post 2026-12-02" > Run workflow com `dry_run` marcado.

## Preparar os segredos da Meta
Depois de criar o app e gerar o token no Graph API Explorer, guardar o token e o segredo do app no Keychain e rodar:
```
scripts/meta-setup.sh <APP_ID> "<nome da Pagina>"
```
O script troca o token por um de longa duracao, pega o token da Pagina e grava os 3 segredos no GitHub sem imprimir nenhum.
