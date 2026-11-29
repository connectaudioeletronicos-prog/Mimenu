// ===================================================================
// Codigo compartilhado entre as 3 paginas da area do cliente:
// minha-conta.html (Meus dados), meus-pedidos.html (Meus pedidos) e
// minhas-reservas.html (Minhas reservas). Antes essas 3 telas eram uma
// unica pagina com "abas" que so escondiam/mostravam divs -- agora sao
// paginas de verdade, e este arquivo cuida do que e' igual nas 3:
// carregar a conta logada e montar a navegacao do topo (Voltar, Sair,
// e os 3 botoes Meus dados / Meus pedidos / Minhas reservas).
// Precisa ser carregado DEPOIS de config.js e utils.js, e ANTES do
// script especifico de cada pagina (minha-conta.js, meus-pedidos.js
// ou minhas-reservas.js).
// ===================================================================

const CHAVE_TOKEN_CLIENTE_CONTA = 'palatos_token_cliente';
const CHAVE_CONTA_CLIENTE_CONTA = 'palatos_conta_cliente';

let CONTA_ATUAL = null;

// Busca a conta logada em /clientes/auth/me. Se nao tiver token ou o
// token for invalido, manda pro login e devolve null (quem chamou deve
// parar a propria inicializacao nesse caso).
async function carregarContaCliente() {
  const token = sessionStorage.getItem(CHAVE_TOKEN_CLIENTE_CONTA);
  if (!token) {
    window.location.href = linkComSlug('cliente-login.html');
    return null;
  }

  try {
    const resposta = await fetch(`${API_BASE_URL}/clientes/auth/me`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!resposta.ok) {
      sessionStorage.removeItem(CHAVE_TOKEN_CLIENTE_CONTA);
      sessionStorage.removeItem(CHAVE_CONTA_CLIENTE_CONTA);
      window.location.href = linkComSlug('cliente-login.html');
      return null;
    }
    CONTA_ATUAL = await resposta.json();
    return CONTA_ATUAL;
  } catch (erro) {
    document.getElementById('tela-carregando').innerHTML =
      '<p style="padding:20px;text-align:center;">Nao foi possivel carregar sua conta agora. Verifique sua conexao e tente novamente.</p>';
    return null;
  }
}

// Monta a navegacao do topo, igual nas 3 paginas:
// - Botao "Voltar": em "dados" volta pro cardapio; em "pedidos"/"reservas"
//   volta para "Meus dados" (minha-conta.html), que e' a tela inicial.
// - Link "Suporte": abre o e-mail de suporte.
// - Os 3 botoes de navegacao (Meus dados / Meus pedidos / Minhas reservas):
//   marca o botao da paginaAtual como ativo e liga os outros dois para
//   navegar de verdade (mudar de pagina), sem esconder/mostrar div.
// - Botao "Sair da conta".
function configurarNavegacaoConta(paginaAtual) {
  const botaoVoltar = document.getElementById('botao-voltar-cardapio');
  if (botaoVoltar) {
    botaoVoltar.addEventListener('click', () => {
      if (paginaAtual === 'dados') {
        window.location.href = linkComSlug('index.html');
      } else {
        window.location.href = linkComSlug('minha-conta.html');
      }
    });
  }

  // "Suporte" = contato da PROPRIA loja onde o cliente esta (e-mail de
  // contato que o lojista cadastrou; se nao tiver, cai pro WhatsApp dele).
  // Nao existe mais um e-mail de suporte unico da plataforma.
  configurarLinkSuporteDaLoja();

  document.querySelectorAll('[data-aba-cliente]').forEach(botao => {
    const destino = botao.dataset.abaCliente;
    if (destino === paginaAtual) {
      botao.classList.add('ativo');
      return;
    }
    botao.classList.remove('ativo');
    const paginas = { dados: 'minha-conta.html', pedidos: 'meus-pedidos.html', reservas: 'minhas-reservas.html' };
    botao.addEventListener('click', () => {
      window.location.href = linkComSlug(paginas[destino]);
    });
  });

  const botaoSair = document.getElementById('botao-sair-conta');
  if (botaoSair) {
    botaoSair.addEventListener('click', () => {
      sessionStorage.removeItem(CHAVE_TOKEN_CLIENTE_CONTA);
      sessionStorage.removeItem(CHAVE_CONTA_CLIENTE_CONTA);
      window.location.href = linkComSlug('index.html');
    });
  }
}

async function configurarLinkSuporteDaLoja() {
  const linkSuporte = document.getElementById('link-suporte');
  if (!linkSuporte) return;

  // Enquanto nao carrega (ou se nao der pra descobrir a loja), o link fica
  // escondido em vez de apontar pra um e-mail que nao existe.
  linkSuporte.style.display = 'none';
  if (typeof SLUG_ESTABELECIMENTO === 'undefined' || !SLUG_ESTABELECIMENTO) return;

  try {
    const resposta = await fetch(`${API_BASE_URL}/publico/${encodeURIComponent(SLUG_ESTABELECIMENTO)}/contato`);
    if (!resposta.ok) return;
    const contato = await resposta.json();

    const email = (contato.email_contato || '').trim();
    const digitos = String(contato.whatsapp || contato.telefone || '').replace(/\D/g, '').replace(/^0+/, '');
    if (email) {
      const assunto = encodeURIComponent(`Suporte - ${contato.nome || 'Pedido'}`);
      linkSuporte.setAttribute('href', `mailto:${email}?subject=${assunto}`);
    } else if (digitos) {
      // wa.me exige o codigo do pais (55) -- o numero do painel vem so com DDD.
      const comPais = (digitos.length === 10 || digitos.length === 11) ? `55${digitos}` : digitos;
      linkSuporte.setAttribute('href', `https://wa.me/${comPais}`);
      linkSuporte.setAttribute('target', '_blank');
      linkSuporte.setAttribute('rel', 'noopener');
    } else {
      return;
    }
    linkSuporte.style.display = '';
  } catch (erro) {
    // sem rede: o link continua escondido, o resto da pagina funciona normal
  }
}

// Preenche a saudacao "Ola, <nome>" no topo -- igual nas 3 paginas.
function preencherSaudacaoConta(conta) {
  const elemento = document.getElementById('conta-nome-topo');
  if (elemento) elemento.textContent = conta.nome || 'usuário';
}

// Numerozinho vermelho de notificacoes nao lidas DIRETO nos botoes "Meus
// pedidos" e "Minhas reservas" (nada de botao dedicado de notificacao --
// cada aviso pertence ao botao da secao correspondente). Chamado nas 3
// paginas da conta. Se a pessoa estiver justamente na pagina de
// pedidos/reservas, marca as notificacoes daquele tipo como lidas
// primeiro (ela acabou de ver a informacao ali mesmo, na propria lista).
async function atualizarBadgesNavegacaoConta(paginaAtual) {
  if (!SLUG_ESTABELECIMENTO || !CONTA_ATUAL || !CONTA_ATUAL.telefone) return;

  if (paginaAtual === 'pedidos') {
    await marcarNotificacoesComoLidas(SLUG_ESTABELECIMENTO, CONTA_ATUAL.telefone, 'pedido').catch(() => {});
  } else if (paginaAtual === 'reservas') {
    await marcarNotificacoesComoLidas(SLUG_ESTABELECIMENTO, CONTA_ATUAL.telefone, 'reserva').catch(() => {});
  }

  const aplicarBadge = async (seletorBotao, tipo) => {
    const botao = document.querySelector(seletorBotao);
    if (!botao) return;
    let badge = botao.querySelector('.badge-notificacao');
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'badge-notificacao oculto';
      botao.appendChild(badge);
    }
    try {
      const { nao_lidas } = await contarNotificacoesNaoLidas(SLUG_ESTABELECIMENTO, CONTA_ATUAL.telefone, tipo);
      if (nao_lidas > 0) {
        badge.textContent = nao_lidas > 99 ? '99+' : String(nao_lidas);
        badge.classList.remove('oculto');
      } else {
        badge.classList.add('oculto');
      }
    } catch (erro) {
      badge.classList.add('oculto');
    }
  };

  await aplicarBadge('[data-aba-cliente="pedidos"]', 'pedido');
  await aplicarBadge('[data-aba-cliente="reservas"]', 'reserva');
}
