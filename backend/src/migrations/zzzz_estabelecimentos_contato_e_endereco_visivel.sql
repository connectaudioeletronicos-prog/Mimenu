-- Contato publico da loja + endereco opcional.
-- 1) endereco_visivel: o lojista escolhe se o endereco aparece pro cliente
--    final (loja fisica / retirada no local). Padrao: escondido.
-- 2) Lojas que ja tinham endereco preenchido continuam mostrando (nao muda
--    nada pra elas); o lojista pode desmarcar no painel.
-- 3) Telefone e e-mail de contato sao obrigatorios e aparecem pro cliente:
--    lojas antigas sem esses dados herdam os do cadastro (e-mail de login e
--    telefone informado no cadastro).
ALTER TABLE estabelecimentos ADD COLUMN IF NOT EXISTS endereco_visivel BOOLEAN NOT NULL DEFAULT false;

UPDATE estabelecimentos SET endereco_visivel = true WHERE COALESCE(TRIM(endereco), '') <> '';

UPDATE estabelecimentos SET email_contato = email WHERE COALESCE(TRIM(email_contato), '') = '';

UPDATE estabelecimentos e SET telefone = d.telefone
FROM dados_legais d
WHERE d.estabelecimento_id = e.id
  AND COALESCE(TRIM(e.telefone), '') = ''
  AND COALESCE(TRIM(d.telefone), '') <> '';

UPDATE estabelecimentos e SET whatsapp = d.telefone
FROM dados_legais d
WHERE d.estabelecimento_id = e.id
  AND COALESCE(TRIM(e.whatsapp), '') = ''
  AND COALESCE(TRIM(d.telefone), '') <> '';
