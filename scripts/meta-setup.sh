#!/usr/bin/env bash
# Prepara os segredos do GitHub a partir do token de usuario da Meta, sem imprimir nenhum segredo.
# Uso: scripts/meta-setup.sh <APP_ID> "<nome da Pagina do Facebook>"
#
# Antes, guarde no Keychain (o Terminal pede o valor, nada vai para o historico):
#   security add-generic-password -a "$USER" -s meta-user-token -w
#   security add-generic-password -a "$USER" -s meta-app-secret -w
#
# O que faz:
#  1. troca o token de usuario (curto) por um de longa duracao
#  2. com ele, lista as Paginas e pega o token da Pagina escolhida (nao expira)
#  3. descobre o id do Instagram ligado a Pagina
#  4. grava META_PAGE_TOKEN, IG_USER_ID e FB_PAGE_ID como segredos do repositorio no GitHub
set -euo pipefail

APP_ID="${1:?informe o APP_ID}"
PAGE_NAME="${2:?informe o nome da Pagina}"
REPO="${REPO:-du-design-bkf/bkf-social-posts}"
V="${GRAPH_VERSION:-v23.0}"

USER_TOKEN="$(security find-generic-password -a "$USER" -s meta-user-token -w)"
APP_SECRET="$(security find-generic-password -a "$USER" -s meta-app-secret -w)"

json() { python3 -c "import sys,json; d=json.load(sys.stdin); $1"; }

LONG="$(curl -s -G "https://graph.facebook.com/$V/oauth/access_token" \
  --data-urlencode "grant_type=fb_exchange_token" \
  --data-urlencode "client_id=$APP_ID" \
  --data-urlencode "client_secret=$APP_SECRET" \
  --data-urlencode "fb_exchange_token=$USER_TOKEN" | json "print(d.get('access_token') or ('ERRO: '+json.dumps(d.get('error',d))), end='')")"
case "$LONG" in ERRO:*) echo "$LONG"; exit 1;; esac

ACCOUNTS="$(curl -s -G "https://graph.facebook.com/$V/me/accounts" \
  --data-urlencode "fields=id,name,access_token,instagram_business_account" \
  --data-urlencode "access_token=$LONG")"

echo "$ACCOUNTS" | json "
if 'error' in d: print('ERRO:', d['error'].get('message')); sys.exit(1)
print('Paginas encontradas:', [p['name'] for p in d.get('data', [])])"

PAGE_ID="$(echo "$ACCOUNTS" | PAGE_NAME="$PAGE_NAME" json "
import os
p=[x for x in d.get('data',[]) if x['name'].strip().lower()==os.environ['PAGE_NAME'].strip().lower()]
print(p[0]['id'] if p else '', end='')")"
[ -n "$PAGE_ID" ] || { echo "Pagina '$PAGE_NAME' nao encontrada entre as listadas acima."; exit 1; }

PAGE_TOKEN="$(echo "$ACCOUNTS" | PAGE_ID="$PAGE_ID" json "
import os
p=[x for x in d['data'] if x['id']==os.environ['PAGE_ID']][0]
print(p['access_token'], end='')")"
IG_ID="$(echo "$ACCOUNTS" | PAGE_ID="$PAGE_ID" json "
import os
p=[x for x in d['data'] if x['id']==os.environ['PAGE_ID']][0]
print((p.get('instagram_business_account') or {}).get('id',''), end='')")"
[ -n "$IG_ID" ] || { echo "A Pagina nao tem conta do Instagram profissional ligada."; exit 1; }

printf %s "$PAGE_TOKEN" | gh secret set META_PAGE_TOKEN --repo "$REPO"
printf %s "$IG_ID"     | gh secret set IG_USER_ID      --repo "$REPO"
printf %s "$PAGE_ID"    | gh secret set FB_PAGE_ID      --repo "$REPO"
echo "Segredos gravados em $REPO: META_PAGE_TOKEN, IG_USER_ID ($IG_ID), FB_PAGE_ID ($PAGE_ID)."
