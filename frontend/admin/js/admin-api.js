const ChaveSessao = 'cardapio_admin_token';
const ChaveEstabelecimento = 'cardapio_admin_estabelecimento';

// Evita que varias chamadas 401 em paralelo (ex: as 7 requisicoes de
// carregarTudo() disparadas juntas) acionem varios limparSessao()/reload()
// ao mesmo tempo, o que fazia a tela piscar/recarregar em rajada.
let _sessaoExpiradaTratada = false;
function tratarSessaoExpirada() {
  if (_sessaoExpiradaTratada) return;
  _sessaoExpiradaTratada = true;
  limparSessao();
  window.location.reload();
}

function obterToken() {
  return sessionStorage.getItem(ChaveSessao);
}

function salvarSessao(token, estabelecimento) {
  sessionStorage.setItem(ChaveSessao, token);
  sessionStorage.setItem(ChaveEstabelecimento, JSON.stringify({
    ...estabelecimento,
    estabelecimentoNome: estabelecimento.nome
  }));
}

// Mesma sessao, mas para quando quem entrou foi um funcionario (nao o dono)
function salvarSessaoFuncionario(token, funcionario) {
  sessionStorage.setItem(ChaveSessao, token);
  sessionStorage.setItem(ChaveEstabelecimento, JSON.stringify({
    nome: funcionario.nome,
    slug: funcionario.slug,
    cargo: funcionario.cargo,
    permissoes: funcionario.permissoes || [],
    estabelecimentoNome: funcionario.estabelecimentoNome || '',
    funcionarioId: funcionario.id,
    tipo: 'funcionario'
  }));
}

function obterEstabelecimentoSessao() {
  const dados = sessionStorage.getItem(ChaveEstabelecimento);
  return dados ? JSON.parse(dados) : null;
}

function limparSessao() {
  sessionStorage.removeItem(ChaveSessao);
  sessionStorage.removeItem(ChaveEstabelecimento);
}

async function chamarApiAdmin(caminho, { method = 'GET', body = null, isFormData = false } = {}) {
  const headers = { 'Authorization': `Bearer ${obterToken()}` };
  if (!isFormData) headers['Content-Type'] = 'application/json';

  const resposta = await fetch(`${API_BASE_URL}/admin${caminho}`, {
    method,
    headers,
    body: isFormData ? body : (body ? JSON.stringify(body) : undefined)
  });

  if (resposta.status === 401) {
    tratarSessaoExpirada();
    throw new Error('Sessao expirada. Faca login novamente.');
  }

  const dados = await resposta.json();
  if (!resposta.ok) {
    throw new Error(dados.erro || 'Ocorreu um erro ao processar a solicitacao.');
  }
  return dados;
}

async function apiLogin(email, senha) {
  const resposta = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, senha })
  });
  const dados = await resposta.json();
  if (!resposta.ok) throw new Error(dados.erro || 'Nao foi possivel entrar.');
  return dados;
}

async function apiTrocarSenha(senhaAtual, novaSenha) {
  const resposta = await fetch(`${API_BASE_URL}/auth/trocar-senha`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${obterToken()}` },
    body: JSON.stringify({ senhaAtual, novaSenha })
  });
  const dados = await resposta.json();
  if (!resposta.ok) throw new Error(dados.erro || 'Nao foi possivel trocar a senha.');
  return dados;
}

async function apiSolicitarRecuperacaoSenha(email) {
  const resposta = await fetch(`${API_BASE_URL}/auth/esqueci-senha`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email })
  });
  const dados = await resposta.json();
  if (!resposta.ok) throw new Error(dados.erro || 'Nao foi possivel enviar o link de recuperacao.');
  return dados;
}

const apiBuscarEstabelecimento = () => chamarApiAdmin('/estabelecimento');
const apiAtualizarEstabelecimento = (dados) => chamarApiAdmin('/estabelecimento', { method: 'PUT', body: dados });
const apiUploadLogo = (formData) => chamarApiAdmin('/estabelecimento/logo', { method: 'POST', body: formData, isFormData: true });
const apiUploadLogoApps = (formData) => chamarApiAdmin('/estabelecimento/logo-apps', { method: 'POST', body: formData, isFormData: true });
const apiUploadBanner = (formData) => chamarApiAdmin('/estabelecimento/banner', { method: 'POST', body: formData, isFormData: true });
const apiAlternarReservaMesa = (ativo) => chamarApiAdmin('/configuracoes/reserva-mesa', { method: 'PUT', body: { ativo } });
const apiListarReservas = () => chamarApiAdmin('/reservas');
const apiAtualizarStatusReserva = (id, status) => chamarApiAdmin(`/reservas/${id}/status`, { method: 'PUT', body: { status } });

const apiListarCategorias = () => chamarApiAdmin('/categorias');
const apiCriarCategoria = (formData) => chamarApiAdmin('/categorias', { method: 'POST', body: formData, isFormData: true });
const apiAtualizarCategoria = (id, formData) => chamarApiAdmin(`/categorias/${id}`, { method: 'PUT', body: formData, isFormData: true });
const apiExcluirCategoria = (id) => chamarApiAdmin(`/categorias/${id}`, { method: 'DELETE' });

const apiListarProdutos = () => chamarApiAdmin('/produtos');
const apiCriarProduto = (formData) => chamarApiAdmin('/produtos', { method: 'POST', body: formData, isFormData: true });
const apiAtualizarProduto = (id, formData) => chamarApiAdmin(`/produtos/${id}`, { method: 'PUT', body: formData, isFormData: true });
const apiExcluirProduto = (id) => chamarApiAdmin(`/produtos/${id}`, { method: 'DELETE' });
const apiConsultarCodigoBarras = (codigo) => chamarApiAdmin(`/produtos/consulta-codigo-barras/${encodeURIComponent(codigo)}`);

const apiListarPromocoes = () => chamarApiAdmin('/promocoes');
const apiCriarPromocao = (formData) => chamarApiAdmin('/promocoes', { method: 'POST', body: formData, isFormData: true });
const apiAtualizarPromocao = (id, formData) => chamarApiAdmin(`/promocoes/${id}`, { method: 'PUT', body: formData, isFormData: true });
const apiExcluirPromocao = (id) => chamarApiAdmin(`/promocoes/${id}`, { method: 'DELETE' });

const apiListarCarrosseis = () => chamarApiAdmin('/carrosseis');
const apiCriarCarrossel = (dados) => chamarApiAdmin('/carrosseis', { method: 'POST', body: dados });
const apiAtualizarCarrossel = (id, dados) => chamarApiAdmin(`/carrosseis/${id}`, { method: 'PUT', body: dados });
const apiExcluirCarrossel = (id) => chamarApiAdmin(`/carrosseis/${id}`, { method: 'DELETE' });
const apiAdicionarImagemCarrossel = (id, formData) => chamarApiAdmin(`/carrosseis/${id}/imagens`, { method: 'POST', body: formData, isFormData: true });
const apiAtualizarImagemCarrossel = (imagemId, dados) => chamarApiAdmin(`/carrosseis/imagens/${imagemId}`, { method: 'PUT', body: dados });
const apiRemoverImagemCarrossel = (imagemId) => chamarApiAdmin(`/carrosseis/imagens/${imagemId}`, { method: 'DELETE' });

const apiListarVitrines = () => chamarApiAdmin('/vitrines');
const apiCriarVitrine = (formData) => chamarApiAdmin('/vitrines', { method: 'POST', body: formData, isFormData: true });
const apiAtualizarVitrine = (id, formData) => chamarApiAdmin(`/vitrines/${id}`, { method: 'PUT', body: formData, isFormData: true });
const apiExcluirVitrine = (id) => chamarApiAdmin(`/vitrines/${id}`, { method: 'DELETE' });

const apiListarCaixasTexto = () => chamarApiAdmin('/caixas-texto');
const apiCriarCaixaTexto = (dados) => chamarApiAdmin('/caixas-texto', { method: 'POST', body: dados });
const apiAtualizarCaixaTexto = (id, dados) => chamarApiAdmin(`/caixas-texto/${id}`, { method: 'PUT', body: dados });
const apiExcluirCaixaTexto = (id) => chamarApiAdmin(`/caixas-texto/${id}`, { method: 'DELETE' });

async function chamarApiFuncionarios(caminho, { method = 'GET', body = null } = {}) {
  const headers = { 'Authorization': `Bearer ${obterToken()}`, 'Content-Type': 'application/json' };
  const resposta = await fetch(`${API_BASE_URL}/funcionarios${caminho}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined
  });

  if (resposta.status === 401) {
    tratarSessaoExpirada();
    throw new Error('Sessao expirada. Faca login novamente.');
  }

  const dados = await resposta.json();
  if (!resposta.ok) throw new Error((dados.erro || 'Ocorreu um erro ao processar a solicitacao.') + (dados.detalhe ? ` [${dados.detalhe}]` : ''));
  return dados;
}

async function apiLoginFuncionario(slug, login, senha) {
  const resposta = await fetch(`${API_BASE_URL}/funcionarios/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ slug, login, senha })
  });
  const dados = await resposta.json();
  if (!resposta.ok) throw new Error(dados.erro || 'Nao foi possivel entrar.');
  return dados;
}

const apiObterQrcodeEntregador = () => chamarApiFuncionarios('/qrcode-entregador');
const apiListarFuncionarios = () => chamarApiFuncionarios('/');
const apiCriarFuncionario = (dados) => chamarApiFuncionarios('/', { method: 'POST', body: dados });
const apiAtualizarFuncionario = (id, dados) => chamarApiFuncionarios(`/${id}`, { method: 'PUT', body: dados });
const apiAtualizarCadastroCompletoFuncionario = (id, dados) => chamarApiFuncionarios(`/${id}/cadastro-completo`, { method: 'PUT', body: dados });
const apiTrocarSenhaFuncionario = (id, dados) => chamarApiFuncionarios(`/${id}/senha`, { method: 'PUT', body: dados });
const apiExcluirFuncionario = (id, senhaConfirmacao) => chamarApiFuncionarios(`/${id}`, { method: 'DELETE', body: { senhaConfirmacao } });
const apiListarEquipeOperacional = () => chamarApiFuncionarios('/equipe');
const apiHistoricoPlantoesEntregador = (funcionarioId) => chamarApiFuncionarios(`/plantao/historico?funcionario_id=${funcionarioId}`);
const apiMarcarPlantoesComoPago = (funcionarioId) => chamarApiFuncionarios(`/${funcionarioId}/plantao/marcar-pago`, { method: 'PUT' });
const apiAlternarDisponibilidadeEntregador = (id, disponivel_entrega) => chamarApiFuncionarios(`/${id}/disponibilidade`, { method: 'PUT', body: { disponivel_entrega } });
const apiVerificarSenhaAdministrador = (senha) => chamarApiFuncionarios('/verificar-senha-administrador', { method: 'POST', body: { senha } });
const apiVerificarSenhaAtendimento = (login, senha) => chamarApiFuncionarios('/verificar-senha-atendimento', { method: 'POST', body: { login, senha } });
const apiVerificarSenhaAtendimentoProprietario = (senha) => chamarApiFuncionarios('/verificar-senha-atendimento-proprietario', { method: 'POST', body: { senha } });
// intervalo: 'hoje' (padrao) | 'ontem' | 'semana' | 'mes_atual' | 'trimestre'
// | 'semestre' | 'geral' | 'personalizado' (junto com dataInicio/dataFim).
const apiResumoFuncionario = (id, intervalo = 'hoje', dataInicio = '', dataFim = '') => {
  const parametros = new URLSearchParams();
  if (intervalo) parametros.set('intervalo', intervalo);
  if (dataInicio) parametros.set('data_inicio', dataInicio);
  if (dataFim) parametros.set('data_fim', dataFim);
  return chamarApiAdmin(`/funcionarios/${id}/resumo?${parametros.toString()}`);
};
const apiCorrigirValoresComanda = (id, dados) => chamarApiAdmin(`/comandas/${id}/corrigir`, { method: 'PUT', body: dados });
// "todas" traz aberta + fechada juntas (cada item com seu proprio status),
// pra aba "Historico completo" nao esconder mais as comandas ainda em
// aberto -- so cair de fora depois que fechar de verdade.
const apiHistoricoComandasFuncionario = (funcionarioId, pagina, limite = 50) =>
  chamarApiAdmin(`/comandas?status=todas&funcionario_id=${funcionarioId}&pagina=${pagina}&limite=${limite}`);
const apiObterComanda = (id) => chamarApiAdmin(`/comandas/${id}`);
const apiListarComandasAbertas = () => chamarApiAdmin('/comandas?status=aberta&limite=200');
// operador_atendimento_id: quem autenticou no gate do Atendimento (o
// backend revalida esse id antes de usar -- nunca confia soh nisso). Sem
// ele, o servidor usa a sessao normal (funcionario logado direto).
const apiFecharComandaNoCaixa = (id, dados) => chamarApiAdmin(`/comandas/${id}/fechar`, { method: 'POST', body: { ...dados, pago_no_caixa: true, operador_atendimento_id: atendimentoAutenticado?.id || null } });

const apiCorrigirValoresPedido = (id, dados) => chamarApiAdmin(`/pedidos/${id}/valores`, { method: 'PUT', body: dados });

const apiListarPedidos = (status = '') => chamarApiAdmin(`/pedidos${status ? `?status=${status}` : ''}`);
const apiListarHistoricoCompletoEntregas = () => chamarApiAdmin('/entregas/historico-completo');
const apiContarPedidos = () => chamarApiAdmin('/pedidos/contagem');
const apiAtualizarStatusPedido = (id, status_pedido) => chamarApiAdmin(`/pedidos/${id}/status`, { method: 'PUT', body: { status_pedido } });
// Historico detalhado (rotas + caixinha) de um entregador especifico, visto
// pelo admin -- mesmo dado/formula do proprio app do entregador.
const apiEntregasDetalhadasAdmin = (id, params = {}) => chamarApiAdmin(`/funcionarios/${id}/entregas-detalhadas?${new URLSearchParams(params).toString()}`);
const apiCaixinhasAdmin = (id, params = {}) => chamarApiAdmin(`/funcionarios/${id}/caixinhas?${new URLSearchParams(params).toString()}`);
const apiCriarPedidoManual = (dados) => chamarApiAdmin('/pedidos', { method: 'POST', body: dados });
// Pix no balcao: o pedido so existe depois de pago -- a tela do QR consulta o
// status e, se o atendente desistir, cancela a cobranca.
const apiStatusPagamentoPedido = (id) => chamarApiAdmin(`/pedidos/${id}/status-pagamento`);
const apiCancelarPagamentoPedido = (id) => chamarApiAdmin(`/pedidos/${id}/cancelar-pagamento`, { method: 'POST' });
const apiAlternarAtendimentoMesa = (ativo, senha) => chamarApiAdmin('/configuracoes/atendimento-mesa', { method: 'PUT', body: { ativo, senha } });

// intervalo: 'hoje' | 'ontem' | 'semana' | 'mes_atual' | 'trimestre' |
// 'semestre' | 'geral' | 'personalizado' (junto com dataInicio/dataFim).
// Sem nenhum parametro, o backend devolve o historico geral (sem limite de data).
const apiObterCaixaGeral = (intervalo = '', dataInicio = '', dataFim = '') => {
  const parametros = new URLSearchParams();
  if (intervalo) parametros.set('intervalo', intervalo);
  if (dataInicio) parametros.set('data_inicio', dataInicio);
  if (dataFim) parametros.set('data_fim', dataFim);
  const query = parametros.toString();
  return chamarApiAdmin(`/caixa-geral${query ? `?${query}` : ''}`);
};

// ===================================================================
// CONTROLE DE ESTOQUE
// ===================================================================
const apiEstoqueConfig = () => chamarApiAdmin('/estoque/config');
const apiEstoqueAlternarModulo = (ativo) => chamarApiAdmin('/estoque/config/modulo', { method: 'PUT', body: { ativo } });
const apiEstoqueAlternarSenha = (ativo, senha) => chamarApiAdmin('/estoque/config/senha', { method: 'PUT', body: { ativo, senha } });
const apiEstoqueAtualizarAlertas = (dados) => chamarApiAdmin('/estoque/config/alertas', { method: 'PUT', body: dados });
const apiEstoqueVerificarSenha = (senha) => chamarApiAdmin('/estoque/verificar-senha', { method: 'POST', body: { senha } });

const apiEstoqueListarProdutos = () => chamarApiAdmin('/estoque/produtos');
const apiEstoqueIndicadores = () => chamarApiAdmin('/estoque/indicadores');
const apiEstoqueRegistrarCompra = (dados) => chamarApiAdmin('/estoque/compra', { method: 'POST', body: dados });
const apiEstoqueAjustarManual = (dados) => chamarApiAdmin('/estoque/ajuste', { method: 'PUT', body: dados });
const apiEstoqueMovimentacoes = (produtoId = '') => chamarApiAdmin(`/estoque/movimentacoes${produtoId ? `?produto_id=${produtoId}` : ''}`);
const apiEstoqueNotificacoes = () => chamarApiAdmin('/estoque/notificacoes');

// ===================================================================
// PAGAMENTO -- protecao por senha da tela (mesmo esquema do Estoque)
// ===================================================================
const apiPagamentoVerificarSenha = (senha) => chamarApiAdmin('/pagamento/verificar-senha', { method: 'POST', body: { senha } });
const apiPagamentoAlternarSenha = (ativo, senha) => chamarApiAdmin('/pagamento/config/senha', { method: 'PUT', body: { ativo, senha } });

const apiFornecedoresListar = () => chamarApiAdmin('/fornecedores');
const apiFornecedoresCriar = (dados) => chamarApiAdmin('/fornecedores', { method: 'POST', body: dados });
const apiFornecedoresAtualizar = (id, dados) => chamarApiAdmin(`/fornecedores/${id}`, { method: 'PUT', body: dados });
const apiFornecedoresExcluir = (id) => chamarApiAdmin(`/fornecedores/${id}`, { method: 'DELETE' });

// ---------- Vendas & Inteligencia ----------
function montarQueryPeriodo({ intervalo, data_inicio, data_fim }) {
  const params = new URLSearchParams({ intervalo: intervalo || 'hoje' });
  if (intervalo === 'personalizado') {
    if (data_inicio) params.append('data_inicio', data_inicio);
    if (data_fim) params.append('data_fim', data_fim);
  }
  return params.toString();
}

const apiEstoqueVendasPeriodo = (filtro) => chamarApiAdmin(`/estoque/vendas/periodo?${montarQueryPeriodo(filtro)}`);
const apiEstoqueVendasCanal = (filtro) => chamarApiAdmin(`/estoque/vendas/canal?${montarQueryPeriodo(filtro)}`);
const apiEstoqueVendasProdutos = (filtro) => chamarApiAdmin(`/estoque/vendas/produtos?${montarQueryPeriodo(filtro)}`);
const apiEstoqueLucroProdutos = (filtro) => chamarApiAdmin(`/estoque/vendas/lucro-produtos?${montarQueryPeriodo(filtro)}`);
const apiEstoqueInteligencia = () => chamarApiAdmin('/estoque/inteligencia');
