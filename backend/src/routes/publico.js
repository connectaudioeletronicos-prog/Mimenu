// ===================================================================
// Rotas PUBLICAS - acessadas pelos clientes finais (sem necessidade de login)
// ===================================================================
const express = require('express');
const router = express.Router();
const rateLimit = require('express-rate-limit');

const estabelecimentoController = require('../controllers/estabelecimentoController');
const pedidoController = require('../controllers/pedidoController');
const reservaController = require('../controllers/reservaController');

const limitadorPedidos = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  message: { erro: 'Muitas tentativas de pedido. Aguarde alguns minutos e tente novamente.' }
});

router.get('/:slug', estabelecimentoController.buscarPorSlug);
router.get('/:slug/contato', estabelecimentoController.buscarContatoPublico);
router.post('/:slug/pedidos', limitadorPedidos, pedidoController.criarPedido);
router.post('/:slug/pedidos/:id/cancelar-pagamento', limitadorPedidos, pedidoController.cancelarPagamentoPublico);
router.get('/:slug/pedidos/:id/status', pedidoController.consultarStatusPedido);
router.get('/:slug/pedidos/cliente/:telefone', pedidoController.listarPedidosCliente);
router.put('/:slug/pedidos/:id/avaliar-entregador', pedidoController.avaliarEntregador);
router.post('/:slug/reservas', limitadorPedidos, reservaController.criar);
router.get('/:slug/reservas/cliente/:telefone', reservaController.listarReservasCliente);
router.put('/:slug/reservas/:id/cancelar', reservaController.cancelarPropria);

module.exports = router;
