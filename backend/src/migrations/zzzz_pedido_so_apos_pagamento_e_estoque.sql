-- 1) Pedido pago online so existe depois de pago: o pedido "escondido"
--    ('aguardando_pagamento') ainda nao tem numero -- o numero so e gerado
--    quando o pagamento e confirmado (sem buracos na numeracao).
ALTER TABLE pedidos ALTER COLUMN numero_pedido DROP NOT NULL;

-- Pedidos Pix/cartao que estavam visiveis no painel sem estar pagos passam a
-- ficar escondidos (nao contam em relatorio nem aparecem pro lojista).
UPDATE pedidos SET status_pedido = 'aguardando_pagamento'
WHERE status_pedido = 'novo'
  AND forma_pagamento IN ('pix', 'cartao')
  AND status_pagamento <> 'pago'
  AND comanda_id IS NULL;

-- 2) Atendimento em mesa (app do garcom): unico canal que manda pedido sem
--    pagamento antes. Desligado por padrao; o proprietario liga em
--    Configuracoes (confirmando a senha dele).
ALTER TABLE estabelecimentos ADD COLUMN IF NOT EXISTS atendimento_mesa_ativo BOOLEAN NOT NULL DEFAULT false;

-- 3) Regra absoluta de estoque: produto com controle de estoque e zerado
--    nao pode ficar ativo em canal nenhum.
UPDATE produtos SET disponivel = false
WHERE controla_estoque = true AND COALESCE(estoque, 0) <= 0 AND disponivel = true;
