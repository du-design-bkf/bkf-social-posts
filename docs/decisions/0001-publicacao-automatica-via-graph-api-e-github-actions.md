# 0001 - Publicação automática de posts via Graph API da Meta e GitHub Actions

- **Status:** aceita (teste com o post de 02/12/2026)
- **Data:** 2026-12-01

## Contexto
A Bike Fácil publica um post de feed por semana (quarta, 10:00) no Instagram, no Facebook e no LinkedIn PT. A arte e a legenda já saem prontas do fluxo `/post-semana`, mas a publicação é manual. O Eduardo quer automatizar a publicação, com solução **gratuita**, e testar já com o post de 02/12/2026.

## Decisão
- **Instagram e Facebook** pela Graph API da Meta, com app próprio, token de Página e publicação direta (carrossel no Instagram em dois passos, contêiner e `media_publish`; várias fotos no Facebook).
- **Imagens** em URL pública, porque a Meta busca o arquivo pelo servidor dela: repositório público dedicado (`bkf-social-posts`), separado do repositório privado do site.
- **Disparo** por GitHub Actions agendado (cron), já que a API de publicação do Instagram descreve publicação imediata e não achei parâmetro de agendamento.
- **Trava humana:** o disparo agendado só publica se a variável de repositório `APPROVED_<data>` for `yes`; o Eduardo define na hora de liberar. O `--dry-run` valida URLs e contêineres sem publicar.
- **LinkedIn PT fica manual** por enquanto.

## Alternativas consideradas
- **Agendador de terceiros (Metricool, Buffer, Later):** já têm as aprovações da Meta e do LinkedIn, mas o plano gratuito é limitado e a API costuma ser paga.
- **Business Suite da Meta:** gratuito e agenda IG e FB, mas é manual.
- **API do LinkedIn:** a página da empresa exige acesso aprovado à API de gestão de comunidade, o que não sai a tempo do teste.

## Trade-off aceito
Setup do app da Meta e renovação de token ficam por conta do Eduardo (tokens de longa duração vencem). O repositório de imagens é público e o disparo do GitHub Actions pode atrasar alguns minutos. A publicação direta pela API pode quebrar com mudança de versão ou de permissão da Meta, por isso o `--dry-run` roda antes de cada liberação e o plano B é agendar à mão no Business Suite.

Pontos da API conferidos na documentação da Meta em 01/12/2026: imagem por URL pública, carrossel em contêineres, conta profissional ligada a uma Página. Não confirmei por texto oficial: isenção de App Review para app que só publica na própria conta, e agendamento nativo no Facebook.
