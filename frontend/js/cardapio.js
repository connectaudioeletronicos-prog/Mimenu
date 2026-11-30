let DADOS = null;
// Instancia do SDK do Mercado Pago -- so' fica pronta se a loja tiver
// Public Key configurada (Configuracoes > Pagamento). Sem ela, a opcao
// "Cartao (online)" continua aparecendo mas avisa que nao esta disponivel.
let mpSDK = null;
let PRODUTO_SELECIONADO = null;
let QUANTIDADE_MODAL = 1;
let INTERVALO_ACOMPANHAMENTO = null;

const FONTES_GOOGLE = {
  'Poppins': 'Poppins:wght@400;600;700;800',
  'Playfair Display': 'Playfair+Display:wght@500;700;800',
  'Roboto': 'Roboto:wght@400;500;700;900',
  'Montserrat': 'Montserrat:wght@400;600;700;800',
  'Lato': 'Lato:wght@400;700;900',
  'Inter': 'Inter:wght@400;500;600;700;800',
  'Nunito': 'Nunito:wght@400;600;700;800',
  'Quicksand': 'Quicksand:wght@400;600;700',
  'Raleway': 'Raleway:wght@400;600;700;800',
  'Work Sans': 'Work+Sans:wght@400;500;600;700',
  'DM Sans': 'DM+Sans:wght@400;500;700',
  'Merriweather': 'Merriweather:wght@400;700;900',
  'Oswald': 'Oswald:wght@400;500;600;700'
};

document.addEventListener('DOMContentLoaded', iniciar);

async function iniciar() {
  if (!SLUG_ESTABELECIMENTO) {
    mostrarErro('Endereco de cardapio nao identificado. Verifique o link.');
    return;
  }
  try {
    DADOS = await buscarDadosEstabelecimento(SLUG_ESTABELECIMENTO);
    if (DADOS.estabelecimento.mp_public_key && typeof MercadoPago !== 'undefined') {
      try {
        mpSDK = new MercadoPago(DADOS.estabelecimento.mp_public_key, { locale: 'pt-BR' });
      } catch (erroSdk) {
        console.error('Erro ao iniciar SDK do Mercado Pago:', erroSdk);
      }
    }
    aplicarIdentidadeVisual(DADOS.estabelecimento);
    montarCabecalho(DADOS.estabelecimento);
    montarPromocoes(DADOS.promocoes, DADOS.produtos);
    montarCategorias(DADOS.categorias);
    montarProdutos(DADOS.categorias, DADOS.produtos);
    montarBlocosDinamicos(DADOS.carrosseis, DADOS.vitrines, DADOS.caixasTexto);
    montarRodape(DADOS.estabelecimento);
    configurarEventosGlobais();
    configurarReserva();
    Carrinho.atualizarContador();
    document.getElementById('tela-carregando').classList.add('oculto');
    document.getElementById('app').classList.remove('oculto');

    // Se o cliente foi mandado pro login/cadastro no meio do checkout, ao
    // voltar (ja logado) reabre o carrinho direto na tela de finalizar.
    if (sessionStorage.getItem('palatos_retomar_checkout') === '1') {
      sessionStorage.removeItem('palatos_retomar_checkout');
      if (sessionStorage.getItem('palatos_token_cliente') && Carrinho.listar().length > 0) {
        abrirModalCarrinho();
        irParaCheckout();
      }
    }
  } catch (erro) {
    mostrarErro(erro.message);
  }
}

function mostrarErro(mensagem) {
  document.getElementById('tela-carregando').classList.add('oculto');
  document.getElementById('tela-erro__mensagem').textContent = mensagem;
  document.getElementById('tela-erro').classList.remove('oculto');
}

function aplicarIdentidadeVisual(estabelecimento) {
  document.title = estabelecimento.nome;
  if (estabelecimento.logo_url) {
    document.getElementById('favicon').setAttribute('href', estabelecimento.logo_url);
  }
  const raiz = document.documentElement.style;
  raiz.setProperty('--cor-principal', estabelecimento.cor_secundaria);
  raiz.setProperty('--cor-secundaria', estabelecimento.cor_principal);
  raiz.setProperty('--cor-botoes', estabelecimento.cor_botoes);
  raiz.setProperty('--cor-principal-escura', escurecerCor(estabelecimento.cor_principal, 0.15));
  raiz.setProperty('--cor-botoes-escura', escurecerCor(estabelecimento.cor_botoes, 0.15));
  const fonteEscolhida = estabelecimento.fonte || 'Poppins';
  if (FONTES_GOOGLE[fonteEscolhida]) {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${FONTES_GOOGLE[fonteEscolhida]}&display=swap`;
    document.head.appendChild(link);
  }
  raiz.setProperty('--fonte-principal', `'${fonteEscolhida}', sans-serif`);
  const temaValido = ['classico', 'elegante', 'moderno', 'minimalista', 'premium'].includes(estabelecimento.tema)
    ? estabelecimento.tema : 'classico';
  document.getElementById('tema-css').setAttribute('href', `css/temas/${temaValido}.css`);
}

function escurecerCor(hex, fator) {
  const cor = hex.replace('#', '');
  const r = Math.max(0, parseInt(cor.substring(0, 2), 16) * (1 - fator));
  const g = Math.max(0, parseInt(cor.substring(2, 4), 16) * (1 - fator));
  const b = Math.max(0, parseInt(cor.substring(4, 6), 16) * (1 - fator));
  return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
}

function montarCabecalho(estabelecimento) {
  const banner = document.getElementById('topo-banner');
  if (estabelecimento.banner_url) {
    banner.style.backgroundImage = `url('${escaparAspas(estabelecimento.banner_url)}')`;
  }
  const logo = document.getElementById('logo-estabelecimento');
  logo.src = estabelecimento.logo_url || gerarLogoPlaceholder(estabelecimento.nome);
  logo.alt = estabelecimento.nome;
  document.getElementById('nome-estabelecimento').textContent = estabelecimento.nome;
  document.getElementById('texto-apresentacao').textContent = estabelecimento.texto_apresentacao || '';
  montarStatusFuncionamento(estabelecimento.horario_funcionamento);
}

function gerarLogoPlaceholder(nome) {
  const inicial = (nome || '?').trim().charAt(0).toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
    <rect width="100" height="100" fill="#cccccc"/>
    <text x="50" y="62" font-size="42" text-anchor="middle" fill="#ffffff" font-family="sans-serif">${inicial}</text>
  </svg>`;
  return `data:image/svg+xml;base64,${btoa(svg)}`;
}

const DIAS_SEMANA = { dom: 'Domingo', seg: 'Segunda', ter: 'Terca', qua: 'Quarta', qui: 'Quinta', sex: 'Sexta', sab: 'Sabado' };
const ORDEM_DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];

function montarStatusFuncionamento(horarios) {
  const elemento = document.getElementById('status-funcionamento');
  if (!horarios || Object.keys(horarios).length === 0) { elemento.textContent = ''; return; }
  const diaAtual = ORDEM_DIAS[new Date().getDay()];
  const horarioHoje = horarios[diaAtual];
  if (!horarioHoje || horarioHoje.toLowerCase() === 'fechado') {
    elemento.textContent = 'Fechado hoje';
    elemento.className = 'apresentacao__status apresentacao__status--fechado';
    return;
  }
  const [abertura, fechamento] = horarioHoje.split('-');
  const agora = new Date();
  const minutosAgora = agora.getHours() * 60 + agora.getMinutes();
  const minAbertura = converterParaMinutos(abertura);
  const minFechamento = converterParaMinutos(fechamento);
  const passaDaMeiaNoite = minFechamento < minAbertura;
  const aberto = passaDaMeiaNoite
    ? (minutosAgora >= minAbertura || minutosAgora <= minFechamento)
    : (minutosAgora >= minAbertura && minutosAgora <= minFechamento);
  elemento.textContent = aberto ? `Aberto agora - ate ${fechamento}` : `Fechado agora - abre as ${abertura}`;
  elemento.className = `apresentacao__status apresentacao__status--${aberto ? 'aberto' : 'fechado'}`;
}

function converterParaMinutos(horaTexto) {
  const [h, m] = horaTexto.trim().split(':').map(Number);
  return h * 60 + m;
}

function montarPromocoes(promocoes, produtos) {
  const secao = document.getElementById('secao-promocoes');
  const lista = document.getElementById('lista-promocoes');
  if (!promocoes || promocoes.length === 0) { secao.classList.add('oculto'); return; }
  lista.innerHTML = promocoes.map(promo => {
    const produtoVinculado = produtos.find(p => p.id === promo.produto_id);
    return `
      <button class="promocao-card" data-promocao-id="${promo.id}" data-promocao-produto="${produtoVinculado ? produtoVinculado.id : ''}">
        ${promo.imagem_url ? `<img src="${escaparAspas(promo.imagem_url)}" alt="${escaparHtml(promo.titulo)}">` : ''}
        <div class="promocao-card__texto">
          <div class="promocao-card__titulo">${escaparHtml(promo.titulo)}</div>
          ${promo.descricao ? `<div class="promocao-card__descricao">${escaparHtml(promo.descricao)}</div>` : ''}
        </div>
      </button>
    `;
  }).join('');
  lista.querySelectorAll('[data-promocao-produto]').forEach(botao => {
    const produtoId = botao.getAttribute('data-promocao-produto');
    if (produtoId) botao.addEventListener('click', () => abrirModalProduto(produtoId));
  });
  secao.classList.remove('oculto');
  destacarPromocaoDaUrl();
}

// Se o link foi aberto com "?promocao=<id>" (gerado na pagina de Divulgacao
// do painel do lojista), rola ate o card da promocao e destaca ele por
// alguns segundos, pra chamar a atencao de quem clicou no link/QR Code.
function destacarPromocaoDaUrl() {
  const idPromocao = new URLSearchParams(window.location.search).get('promocao');
  if (!idPromocao) return;

  const card = document.querySelector(`[data-promocao-id="${idPromocao}"]`);
  if (!card) return;

  setTimeout(() => {
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card.style.transition = 'box-shadow 0.3s ease';
    card.style.boxShadow = '0 0 0 3px #E63946';
    setTimeout(() => { card.style.boxShadow = ''; }, 3500);
  }, 300);
}

function montarCategorias(categorias) {
  const lista = document.getElementById('lista-categorias');
  lista.innerHTML = categorias.map(cat => `
    <button class="categoria-card" data-categoria-id="${cat.id}">
      <span class="categoria-card__icone">
        ${cat.icone_url ? `<img src="${escaparAspas(cat.icone_url)}" alt="">` : obterEmojiCategoria(cat.nome)}
      </span>
      <span class="categoria-card__nome">${escaparHtml(cat.nome)}</span>
    </button>
  `).join('');
  lista.querySelectorAll('[data-categoria-id]').forEach(botao => {
    botao.addEventListener('click', () => {
      const destino = document.getElementById(`categoria-secao-${botao.getAttribute('data-categoria-id')}`);
      if (destino) destino.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });
}

function obterEmojiCategoria(nome) {
  const n = nome.toLowerCase();
  if (n.includes('pizza')) return '🍕';
  if (n.includes('esfiha') || n.includes('esfirra')) return '🥙';
  if (n.includes('bebida') || n.includes('suco') || n.includes('refri')) return '🥤';
  if (n.includes('lanche') || n.includes('burger') || n.includes('hamb')) return '🍔';
  if (n.includes('doce') || n.includes('sobremesa')) return '🍰';
  if (n.includes('salada')) return '🥗';
  if (n.includes('massa') || n.includes('macarrao')) return '🍝';
  return '🍽️';
}

function montarProdutos(categorias, produtos) {
  const secao = document.getElementById('secao-produtos');
  const html = categorias.map(categoria => {
    const produtosDaCategoria = produtos.filter(p => p.categoria_id === categoria.id);
    if (produtosDaCategoria.length === 0) return '';
    return `
      <div class="produtos-grupo" id="categoria-secao-${categoria.id}">
        <h3 class="produtos-grupo__titulo">${escaparHtml(categoria.nome)}</h3>
        ${produtosDaCategoria.map(produto => montarCardProduto(produto)).join('')}
      </div>
      <div class="slot-dinamico" id="slot-apos-categoria:${categoria.id}"></div>
    `;
  }).join('');
  const semCategoria = produtos.filter(p => !p.categoria_id);
  const htmlSemCategoria = semCategoria.length > 0 ? `
    <div class="produtos-grupo">
      <h3 class="produtos-grupo__titulo">Outros</h3>
      ${semCategoria.map(p => montarCardProduto(p)).join('')}
    </div>
  ` : '';
  secao.innerHTML = html + htmlSemCategoria;
  secao.querySelectorAll('[data-produto-id]').forEach(card => {
    card.addEventListener('click', () => abrirModalProduto(card.getAttribute('data-produto-id')));
  });
}

function montarCardProduto(produto) {
  const temPromocao = produto.preco_promocional && parseFloat(produto.preco_promocional) < parseFloat(produto.preco);
  const precoExibido = temPromocao ? produto.preco_promocional : produto.preco;
  return `
    <button class="produto-card" data-produto-id="${produto.id}">
      <div class="produto-card__info">
        ${produto.codigo ? `<div class="produto-card__codigo">#${escaparHtml(produto.codigo)}</div>` : ''}
        <div class="produto-card__nome">${escaparHtml(produto.nome)}</div>
        ${produto.descricao ? `<div class="produto-card__descricao">${escaparHtml(produto.descricao)}</div>` : ''}
        <div class="produto-card__preco-linha">
          <span class="produto-card__preco">${formatarMoeda(precoExibido)}</span>
          ${temPromocao ? `<span class="produto-card__preco-original">${formatarMoeda(produto.preco)}</span>` : ''}
        </div>
      </div>
      ${produto.foto_url
        ? `<img class="produto-card__foto" src="${escaparAspas(produto.foto_url)}" alt="${escaparHtml(produto.nome)}">`
        : `<div class="produto-card__foto produto-card__foto--vazia">🍽️</div>`}
    </button>
  `;
}

function montarBlocosDinamicos(carrosseis, vitrines, caixasTexto) {
  const blocos = [
    ...(carrosseis || []).map(c => ({ tipo: 'carrossel', dado: c })),
    ...(vitrines || []).map(v => ({ tipo: 'vitrine', dado: v })),
    ...(caixasTexto || []).map(t => ({ tipo: 'caixaTexto', dado: t }))
  ];

  // Limpa slots antes de montar (evita duplicar se a funcao rodar de novo)
  document.querySelectorAll('.slot-dinamico').forEach(slot => { slot.innerHTML = ''; });

  blocos
    .sort((a, b) => (a.dado.ordem || 0) - (b.dado.ordem || 0))
    .forEach(bloco => {
      const slot = document.getElementById(`slot-${bloco.dado.posicao}`);
      if (!slot) return;
      if (bloco.tipo === 'carrossel' && bloco.dado.imagens && bloco.dado.imagens.length > 0) {
        slot.appendChild(criarElementoCarrossel(bloco.dado));
      } else if (bloco.tipo === 'vitrine') {
        slot.appendChild(criarElementoVitrine(bloco.dado));
      } else if (bloco.tipo === 'caixaTexto') {
        slot.appendChild(criarElementoCaixaTexto(bloco.dado));
      }
    });
}

function criarElementoCarrossel(carrossel) {
  const imagens = carrossel.imagens.slice().sort((a, b) => (a.ordem || 0) - (b.ordem || 0));
  const container = document.createElement('div');
  container.className = 'carrossel-extra';
  container.innerHTML = `
    <div class="carrossel-extra__trilho">
      ${imagens.map((img, i) => `
        <div class="carrossel-extra__slide ${i === 0 ? 'ativo' : ''} ${img.produto_id ? 'carrossel-extra__slide--clicavel' : ''}"
             style="background-image:url('${escaparAspas(img.imagem_url)}')"
             ${img.produto_id ? `data-produto-id="${img.produto_id}"` : ''}></div>
      `).join('')}
    </div>
    ${imagens.length > 1 ? `
      <div class="carrossel-extra__pontos">
        ${imagens.map((_, i) => `<button class="carrossel-extra__ponto ${i === 0 ? 'ativo' : ''}" data-indice="${i}"></button>`).join('')}
      </div>
    ` : ''}
  `;

  container.querySelectorAll('.carrossel-extra__slide--clicavel').forEach(slide => {
    slide.addEventListener('click', () => abrirModalProduto(slide.getAttribute('data-produto-id')));
  });

  if (imagens.length > 1) {
    let indiceAtual = 0;
    const slides = container.querySelectorAll('.carrossel-extra__slide');
    const pontos = container.querySelectorAll('.carrossel-extra__ponto');

    function mostrarSlide(indice) {
      slides.forEach(s => s.classList.remove('ativo'));
      pontos.forEach(p => p.classList.remove('ativo'));
      slides[indice].classList.add('ativo');
      pontos[indice].classList.add('ativo');
      indiceAtual = indice;
    }

    pontos.forEach(ponto => {
      ponto.addEventListener('click', () => mostrarSlide(parseInt(ponto.getAttribute('data-indice'), 10)));
    });

    setInterval(() => mostrarSlide((indiceAtual + 1) % slides.length), 5000);
  }

  return container;
}

function criarElementoVitrine(vitrine) {
  const container = document.createElement('div');
  container.className = `vitrine-card ${vitrine.produto_id ? 'vitrine-card--clicavel' : ''}`;
  container.innerHTML = `
    <img class="vitrine-card__imagem" src="${escaparAspas(vitrine.imagem_url)}" alt="">
    ${vitrine.texto ? `<div class="vitrine-card__texto">${escaparHtml(vitrine.texto)}</div>` : ''}
  `;
  if (vitrine.produto_id) {
    container.addEventListener('click', () => abrirModalProduto(vitrine.produto_id));
  }
  return container;
}

function criarElementoCaixaTexto(caixa) {
  const container = document.createElement('div');
  container.className = 'caixa-texto-extra';
  container.innerHTML = `
    <h3 class="caixa-texto-extra__titulo">${escaparHtml(caixa.titulo)}</h3>
    <p class="caixa-texto-extra__corpo">${escaparHtml(caixa.corpo)}</p>
  `;
  return container;
}

function montarRodape(estabelecimento) {
  const info = document.getElementById('rodape-info');
  const redes = document.getElementById('rodape-redes');

  const telefone = estabelecimento.telefone || '';
  const whatsapp = (estabelecimento.whatsapp || '').replace(/\D/g, '');
  const endereco = estabelecimento.endereco || '';
  const email = estabelecimento.email_contato || '';
  const corPrincipal = estabelecimento.cor_principal || '#E63946';

  const linkMapa = endereco
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(endereco)}`
    : '#';

  const SVG = {
    localizacao: `<svg viewBox="0 0 24 24" fill="currentColor" width="26" height="26"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>`,
    telefone: `<svg viewBox="0 0 24 24" fill="currentColor" width="26" height="26"><path d="M6.62 10.79a15.05 15.05 0 006.59 6.59l2.2-2.2a1 1 0 011.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 011 1V20a1 1 0 01-1 1C10.61 21 3 13.39 3 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.57a1 1 0 01-.25 1.02l-2.2 2.2z"/></svg>`,
    whatsapp: `<svg viewBox="0 0 24 24" fill="currentColor" width="26" height="26"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/><path d="M12 2C6.477 2 2 6.477 2 12c0 1.89.525 3.66 1.438 5.168L2 22l4.978-1.41A9.962 9.962 0 0012 22c5.523 0 10-4.477 10-10S17.523 2 12 2zm0 18a7.946 7.946 0 01-4.337-1.287l-.31-.184-3.233.915.876-3.154-.202-.323A7.944 7.944 0 014 12c0-4.418 3.582-8 8-8s8 3.582 8 8-3.582 8-8 8z"/></svg>`,
    email: `<svg viewBox="0 0 24 24" fill="currentColor" width="26" height="26"><path d="M20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z"/></svg>`,
    instagram: `<svg viewBox="0 0 24 24" fill="currentColor" width="26" height="26"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/></svg>`,
    facebook: `<svg viewBox="0 0 24 24" fill="currentColor" width="26" height="26"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>`,
    linkedin: `<svg viewBox="0 0 24 24" fill="currentColor" width="26" height="26"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg>`
  };

  const cores = {
    localizacao: '#EA4335',
    telefone: '#34A853',
    whatsapp: '#25D366',
    email: '#4285F4',
    instagram: '#E1306C',
    facebook: '#1877F2',
    linkedin: '#0A66C2'
  };

  let icones = '';

  if (endereco) {
    icones += `
      <a href="${linkMapa}" target="_blank" class="rodape-icone" title="Ver no mapa"
         style="color:${cores.localizacao};box-shadow:0 2px 8px rgba(0,0,0,0.2);">
        ${SVG.localizacao}
        <span>Localização</span>
      </a>`;
  }

  if (telefone) {
    icones += `
      <a href="tel:${telefone.replace(/\D/g,'')}" class="rodape-icone" title="Ligar"
         style="color:${cores.telefone};box-shadow:0 2px 8px rgba(0,0,0,0.2);">
        ${SVG.telefone}
        <span>Telefone</span>
      </a>`;
  }

  if (whatsapp) {
    icones += `
      <a href="${linkWhatsapp(whatsapp)}" target="_blank" class="rodape-icone" title="WhatsApp"
         style="color:${cores.whatsapp};box-shadow:0 2px 8px rgba(0,0,0,0.2);">
        ${SVG.whatsapp}
        <span>WhatsApp</span>
      </a>`;
  }

  if (email) {
    icones += `
      <a href="mailto:${email}" class="rodape-icone" title="E-mail"
         style="color:${cores.email};box-shadow:0 2px 8px rgba(0,0,0,0.2);">
        ${SVG.email}
        <span>E-mail</span>
      </a>`;
  }

  if (estabelecimento.instagram) {
    let insta = estabelecimento.instagram.trim();
    if (!insta.startsWith('http')) insta = `https://instagram.com/${insta.replace('@','')}`;
    icones += `
      <a href="${insta}" target="_blank" class="rodape-icone" title="Instagram"
         style="color:${cores.instagram};box-shadow:0 2px 8px rgba(0,0,0,0.2);">
        ${SVG.instagram}
        <span>Instagram</span>
      </a>`;
  }

  if (estabelecimento.facebook) {
    icones += `
      <a href="${estabelecimento.facebook}" target="_blank" class="rodape-icone" title="Facebook"
         style="color:${cores.facebook};box-shadow:0 2px 8px rgba(0,0,0,0.2);">
        ${SVG.facebook}
        <span>Facebook</span>
      </a>`;
  }

  if (estabelecimento.linkedin) {
    icones += `
      <a href="${estabelecimento.linkedin}" target="_blank" class="rodape-icone" title="LinkedIn"
         style="color:${cores.linkedin};box-shadow:0 2px 8px rgba(0,0,0,0.2);">
        ${SVG.linkedin}
        <span>LinkedIn</span>
      </a>`;
  }

  info.innerHTML = `<div class="rodape-icones">${icones}</div>`;

  redes.innerHTML = `
    <div class="rodape-links">
      <a href="pagina-legal.html?slug=${encodeURIComponent(SLUG_ESTABELECIMENTO)}&tipo=termos" target="_blank">Termos de Uso</a>
      <span>•</span>
      <a href="pagina-legal.html?slug=${encodeURIComponent(SLUG_ESTABELECIMENTO)}&tipo=cookies" target="_blank">Cookies</a>
      <span>•</span>
      <a href="pagina-legal.html?slug=${encodeURIComponent(SLUG_ESTABELECIMENTO)}&tipo=privacidade" target="_blank">Política de Privacidade</a>
    </div>
  `;
}
function abrirModalProduto(produtoId) {
  const produto = DADOS.produtos.find(p => p.id === produtoId);
  if (!produto) return;
  PRODUTO_SELECIONADO = produto;
  QUANTIDADE_MODAL = 1;
  const temPromocao = produto.preco_promocional && parseFloat(produto.preco_promocional) < parseFloat(produto.preco);
  const precoExibido = temPromocao ? produto.preco_promocional : produto.preco;
  const foto = document.getElementById('produto-modal-foto');
  if (produto.foto_url) { foto.src = produto.foto_url; foto.classList.remove('oculto'); }
  else foto.classList.add('oculto');
  document.getElementById('produto-modal-codigo').textContent = produto.codigo ? `#${produto.codigo}` : '';
  document.getElementById('produto-modal-nome').textContent = produto.nome;
  document.getElementById('produto-modal-descricao').textContent = produto.descricao || '';
  document.getElementById('produto-modal-preco').textContent = formatarMoeda(precoExibido);
  document.getElementById('produto-modal-preco-original').textContent = temPromocao ? formatarMoeda(produto.preco) : '';
  document.getElementById('produto-modal-qtd').textContent = '1';
  document.getElementById('produto-modal-obs').value = '';
  document.getElementById('modal-produto').classList.remove('oculto');
}

// Etapa "Seus dados" do carrinho: o botao voltar do celular volta pra lista
// de itens (em vez de sair do site).
function empilharEtapaCheckout() {
  if (!window.VoltarCelular) return;
  VoltarCelular.empilhar('carrinho-checkout', () => {
    document.getElementById('carrinho-etapa-checkout').classList.add('oculto');
    document.getElementById('carrinho-etapa-itens').classList.remove('oculto');
  });
}

function fecharModais() {
  // Fechar o carrinho (X) com um Pix/cartao ainda aguardando pagamento =
  // desistir da compra: o pedido escondido e descartado e nada chega pro lojista.
  cancelarPagamentoPendenteCliente();
  document.querySelectorAll('.modal').forEach(m => m.classList.add('oculto'));
}

// Atualiza o numerozinho vermelho de notificacoes nao lidas nos botoes
// "☰ Reserva" (avisos de reserva confirmada/recusada) e "Minha conta"
// (avisos de pedido, ja que nao ha um botao dedicado de pedidos nesta
// tela -- o acesso a "Meus pedidos" e' via "Minha conta"). So funciona
// pra quem ja esta logado numa conta (a mesma conta global usada em
// minha-conta.html/meus-pedidos.html), pois e' o telefone dela que
// identifica as notificacoes -- convidado (sem login) simplesmente nao
// ve os badges, sem erro nenhum na tela.
async function atualizarBadgeNotificacoes() {
  if (!SLUG_ESTABELECIMENTO) return;
  const token = sessionStorage.getItem('palatos_token_cliente');

  const badgePedido = document.getElementById('badge-notificacoes-nao-lidas');
  const badgeReserva = document.getElementById('badge-reserva-nao-lidas');
  if (!token) {
    if (badgePedido) badgePedido.classList.add('oculto');
    if (badgeReserva) badgeReserva.classList.add('oculto');
    return;
  }

  let telefone = null;
  try {
    const resposta = await fetch(`${API_BASE_URL}/clientes/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
    if (resposta.ok) telefone = (await resposta.json()).telefone;
  } catch (erro) { /* trata como sem telefone abaixo */ }

  const aplicar = async (badge, tipo) => {
    if (!badge) return;
    if (!telefone) { badge.classList.add('oculto'); return; }
    try {
      const { nao_lidas } = await contarNotificacoesNaoLidas(SLUG_ESTABELECIMENTO, telefone, tipo);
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

  await aplicar(badgePedido, 'pedido');
  await aplicar(badgeReserva, 'reserva');
}

function configurarEventosGlobais() {
  if (window.VoltarCelular) VoltarCelular.observarModais('.modal');
  verificarBloqueioHorario();
  const linkMinhaConta = document.getElementById('link-minha-conta');
  if (linkMinhaConta) linkMinhaConta.setAttribute('href', linkComSlug('minha-conta.html'));
  atualizarBadgeNotificacoes();
  document.querySelectorAll('[data-fechar-modal]').forEach(el => el.addEventListener('click', fecharModais));
  document.getElementById('produto-modal-menos').addEventListener('click', () => {
    if (QUANTIDADE_MODAL > 1) QUANTIDADE_MODAL--;
    document.getElementById('produto-modal-qtd').textContent = QUANTIDADE_MODAL;
  });
  document.getElementById('produto-modal-mais').addEventListener('click', () => {
    if (QUANTIDADE_MODAL < 50) QUANTIDADE_MODAL++;
    document.getElementById('produto-modal-qtd').textContent = QUANTIDADE_MODAL;
  });
  document.getElementById('produto-modal-adicionar').addEventListener('click', () => {
    if (!PRODUTO_SELECIONADO) return;
    const temPromocao = PRODUTO_SELECIONADO.preco_promocional &&
      parseFloat(PRODUTO_SELECIONADO.preco_promocional) < parseFloat(PRODUTO_SELECIONADO.preco);
    Carrinho.adicionar({
      produto_id: PRODUTO_SELECIONADO.id,
      nome: PRODUTO_SELECIONADO.nome,
      preco_unitario: parseFloat(temPromocao ? PRODUTO_SELECIONADO.preco_promocional : PRODUTO_SELECIONADO.preco),
      quantidade: QUANTIDADE_MODAL,
      observacao: document.getElementById('produto-modal-obs').value.trim(),
      foto_url: PRODUTO_SELECIONADO.foto_url
    });
    fecharModais();
  });
  document.getElementById('botao-carrinho').addEventListener('click', abrirModalCarrinho);
  document.getElementById('botao-ir-checkout').addEventListener('click', irParaCheckout);
  document.getElementById('form-checkout').addEventListener('submit', finalizarPedido);
  configurarEventosTipoPedido();
  configurarEventosGorjeta();
  configurarEventosPagamentoCartao();
}

// Mostra/esconde os campos de cartao conforme a forma de pagamento
// escolhida. Se a loja nao tiver SDK/Public Key configurada, a opcao
// "Cartao" ainda aparece, mas o envio do pedido avisa que nao esta
// disponivel (ver finalizarPedido).
function configurarEventosPagamentoCartao() {
  document.querySelectorAll('input[name="pagamento"]').forEach(radio => {
    radio.addEventListener('change', () => {
      const ehCartao = radio.value === 'cartao' && radio.checked;
      document.getElementById('checkout-campos-cartao').classList.toggle('oculto', !ehCartao);
      document.getElementById('checkout-cartao-parcelas-grupo').classList.toggle('oculto', !ehCartao);
    });
  });

  const selectParcelas = document.getElementById('checkout-cartao-parcelas');
  if (selectParcelas && selectParcelas.options.length === 0) {
    selectParcelas.innerHTML = Array.from({ length: 12 }, (_, i) => i + 1)
      .map(n => `<option value="${n}">${n}x</option>`).join('');
  }
}

let GORJETA_ATUAL = 0;

function configurarEventosTipoPedido() {
  document.querySelectorAll('input[name="tipo_pedido"]').forEach(radio => {
    radio.addEventListener('change', atualizarCamposTipoPedido);
  });
}

function atualizarCamposTipoPedido() {
  const tipo = document.querySelector('input[name="tipo_pedido"]:checked').value;
  const ehRetirada = tipo === 'retirada';
  const camposEntrega = document.getElementById('checkout-campos-entrega');
  const camposObrigatorios = camposEntrega.querySelectorAll('input');

  camposEntrega.classList.toggle('oculto', ehRetirada);
  camposObrigatorios.forEach(campo => { campo.required = !ehRetirada; });

  const tempoPreparo = document.getElementById('checkout-tempo-preparo');
  const minutos = (DADOS.estabelecimento && DADOS.estabelecimento.tempo_preparo_min) || 30;
  if (ehRetirada) {
    tempoPreparo.textContent = `⏱️ Tempo estimado de preparo: ~${minutos} min. Você retira no balcão.`;
    tempoPreparo.classList.remove('oculto');
  } else {
    tempoPreparo.textContent = `⏱️ Tempo estimado de preparo + entrega: ~${minutos + 20} min.`;
    tempoPreparo.classList.remove('oculto');
  }
}

function configurarEventosGorjeta() {
  document.querySelectorAll('.gorjeta-botao').forEach(botao => {
    botao.addEventListener('click', () => {
      document.querySelectorAll('.gorjeta-botao').forEach(b => b.classList.remove('ativo'));
      botao.classList.add('ativo');
      const valorCampo = document.getElementById('checkout-gorjeta-valor');
      const percentual = botao.getAttribute('data-gorjeta-percentual');
      if (percentual === 'outro') {
        valorCampo.classList.remove('oculto');
        valorCampo.value = '';
        valorCampo.focus();
        GORJETA_ATUAL = 0;
      } else {
        valorCampo.classList.add('oculto');
        GORJETA_ATUAL = Carrinho.calcularSubtotal() * (parseFloat(percentual) / 100);
      }
      atualizarResumoCheckout();
    });
  });

  document.getElementById('checkout-gorjeta-valor').addEventListener('input', function () {
    let numeros = this.value.replace(/\D/g, '');
    const valor = numeros ? parseInt(numeros, 10) / 100 : 0;
    this.value = valor > 0 ? formatarMoeda(valor) : '';
    GORJETA_ATUAL = valor;
    atualizarResumoCheckout();
  });
}

function atualizarResumoCheckout() {
  const subtotal = Carrinho.calcularSubtotal();
  document.getElementById('checkout-subtotal').textContent = formatarMoeda(subtotal);
  document.getElementById('checkout-gorjeta-exibida').textContent = formatarMoeda(GORJETA_ATUAL);
  document.getElementById('checkout-total').textContent = formatarMoeda(subtotal + GORJETA_ATUAL);
}

function abrirModalCarrinho() {
  renderizarCarrinho();
  document.getElementById('carrinho-etapa-itens').classList.remove('oculto');
  document.getElementById('carrinho-etapa-checkout').classList.add('oculto');
  document.getElementById('carrinho-etapa-confirmacao').classList.add('oculto');
  document.getElementById('modal-carrinho').classList.remove('oculto');
}

function renderizarCarrinho() {
  const itens = Carrinho.listar();
  const lista = document.getElementById('carrinho-lista');
  const vazio = document.getElementById('carrinho-vazio');
  const botaoContinuar = document.getElementById('botao-ir-checkout');
  if (itens.length === 0) {
    lista.innerHTML = '';
    vazio.classList.remove('oculto');
    botaoContinuar.disabled = true;
  } else {
    vazio.classList.add('oculto');
    botaoContinuar.disabled = false;
    lista.innerHTML = itens.map((item, indice) => `
      <div class="carrinho-item">
        <div class="carrinho-item__info">
          <div class="carrinho-item__nome">${escaparHtml(item.nome)}</div>
          ${item.observacao ? `<div class="carrinho-item__obs">${escaparHtml(item.observacao)}</div>` : ''}
          <div class="carrinho-item__preco">${formatarMoeda(item.preco_unitario * item.quantidade)}</div>
        </div>
        <div class="carrinho-item__controles">
          <button data-acao="menos" data-indice="${indice}">−</button>
          <span>${item.quantidade}</span>
          <button data-acao="mais" data-indice="${indice}">+</button>
        </div>
      </div>
    `).join('');
    lista.querySelectorAll('[data-acao]').forEach(botao => {
      botao.addEventListener('click', () => {
        const indice = parseInt(botao.getAttribute('data-indice'), 10);
        const delta = botao.getAttribute('data-acao') === 'mais' ? 1 : -1;
        Carrinho.alterarQuantidade(indice, delta);
        renderizarCarrinho();
      });
    });
  }
  document.getElementById('carrinho-subtotal').textContent = formatarMoeda(Carrinho.calcularSubtotal());
}

async function irParaCheckout() {
  if (Carrinho.listar().length === 0) return;

  const token = sessionStorage.getItem('palatos_token_cliente');
  if (!token) {
    sessionStorage.setItem('palatos_retomar_checkout', '1');
    window.location.href = `cliente-login.html?slug=${encodeURIComponent(SLUG_ESTABELECIMENTO)}`;
    return;
  }

  const dados = obterDadosCliente();
  let contaLogada = null;
  {
    try {
      const resposta = await fetch(`${API_BASE_URL}/clientes/auth/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (resposta.ok) {
        contaLogada = await resposta.json();
      } else if (resposta.status === 401) {
        // Sessao expirada: manda pro login de novo pra renovar o token.
        sessionStorage.removeItem('palatos_token_cliente');
        sessionStorage.setItem('palatos_retomar_checkout', '1');
        window.location.href = `cliente-login.html?slug=${encodeURIComponent(SLUG_ESTABELECIMENTO)}`;
        return;
      }
    } catch (erro) {
      // Sem conexao: segue com os dados salvos localmente (se houver).
    }
  }

  // Prioridade: dados da conta (se logado) > dados salvos localmente de um
  // pedido anterior como convidado.
  const nomeCompleto = contaLogada ? `${contaLogada.nome} ${contaLogada.sobrenome || ''}`.trim() : dados.nome;
  const telefonePreenchido = contaLogada ? contaLogada.telefone : dados.telefone;
  const ruaPreenchida = contaLogada ? contaLogada.logradouro : dados.rua;
  const numeroPreenchido = contaLogada ? contaLogada.numero : dados.numero;
  const cepPreenchido = contaLogada ? contaLogada.cep : dados.cep;

  if (nomeCompleto) document.getElementById('checkout-nome').value = nomeCompleto;
  if (telefonePreenchido) document.getElementById('checkout-telefone').value = telefonePreenchido;

  const campoTelefone = document.getElementById('checkout-telefone');
  if (campoTelefone && !campoTelefone.dataset.mascara) {
    campoTelefone.dataset.mascara='1';
    campoTelefone.addEventListener('input', function(){
      let numeros=this.value.replace(/\D/g,'').substring(0,11);
      if(numeros.length===0)this.value='';
      else if(numeros.length<=2)this.value='('+numeros;
      else this.value='('+numeros.substring(0,2)+') '+numeros.substring(2);
    });
    campoTelefone.dispatchEvent(new Event('input'));
  }
  if (ruaPreenchida) document.getElementById('checkout-rua').value = ruaPreenchida;
  if (numeroPreenchido) document.getElementById('checkout-numero').value = numeroPreenchido;
  if (cepPreenchido) document.getElementById('checkout-cep').value = cepPreenchido;
  aplicarMascaraCep(document.getElementById('checkout-cep'));

  document.getElementById('carrinho-etapa-itens').classList.add('oculto');
  document.getElementById('carrinho-etapa-checkout').classList.remove('oculto');
  empilharEtapaCheckout();

  // Sempre comeca em "Entrega" e "Sem gorjeta", pra nao herdar escolha de
  // um pedido anterior por engano.
  document.querySelector('input[name="tipo_pedido"][value="entrega"]').checked = true;
  atualizarCamposTipoPedido();
  GORJETA_ATUAL = 0;
  document.querySelectorAll('.gorjeta-botao').forEach(b => b.classList.remove('ativo'));
  document.querySelector('.gorjeta-botao[data-gorjeta-percentual="0"]').classList.add('ativo');
  document.getElementById('checkout-gorjeta-valor').classList.add('oculto');
  atualizarResumoCheckout();
}

async function finalizarPedido(evento) {
  evento.preventDefault();

  const tipoPedido = document.querySelector('input[name="tipo_pedido"]:checked').value;
  const ehRetirada = tipoPedido === 'retirada';

  const nome = document.getElementById('checkout-nome').value.trim();
  const telefone = document.getElementById('checkout-telefone').value.trim();
  const rua = document.getElementById('checkout-rua').value.trim();
  const numero = document.getElementById('checkout-numero').value.trim();
  const cep = document.getElementById('checkout-cep').value.trim();

  const nomePartes = nome.split(/\s+/).filter(p => p.length > 0);
  if (nomePartes.length < 2) {
    alert('Por favor, informe seu nome completo (nome e sobrenome).');
    return;
  }

  const regexTelefone = /^\(\d{2}\)\s\d{9}$/;
  if (!regexTelefone.test(telefone)) {
    alert('Telefone invalido. Use o formato: (11) 999999999');
    return;
  }

  if (!ehRetirada) {
    if (!rua || !numero) {
      alert('Por favor, informe rua e numero para entrega.');
      return;
    }

    const regexCep = /^\d{5}-\d{3}$/;
    if (!regexCep.test(cep)) {
      alert('CEP invalido. Use o formato: 99999-999');
      return;
    }
  }

  const endereco = ehRetirada ? '' : `${rua}, ${numero}`;

  const botao = document.getElementById('botao-finalizar-pedido');
  botao.disabled = true;
  botao.textContent = 'Enviando...';

  try {
    const formaPagamento = document.querySelector('input[name="pagamento"]:checked').value;

    // Cartao precisa ser tokenizado ANTES de mandar o pedido -- numero,
    // validade e CVV nunca saem do navegador em direcao ao nosso backend,
    // so' o token seguro que o Mercado Pago devolve.
    let dadosCartao = {};
    if (formaPagamento === 'cartao') {
      const erroEl = document.getElementById('checkout-cartao-erro');
      erroEl.classList.add('oculto');

      if (!mpSDK) {
        alert('Pagamento com cartão não está disponível para esta loja no momento. Escolha Pix ou Dinheiro.');
        botao.disabled = false;
        botao.textContent = 'Finalizar pedido';
        return;
      }

      const numeroCartao = document.getElementById('checkout-cartao-numero').value.replace(/\s+/g, '');
      const nomeCartao = document.getElementById('checkout-cartao-nome').value.trim();
      const validade = document.getElementById('checkout-cartao-validade').value.trim();
      const cvv = document.getElementById('checkout-cartao-cvv').value.trim();
      const cpf = document.getElementById('checkout-cartao-cpf').value.replace(/\D/g, '');
      const [mes, ano] = validade.split('/');

      if (!numeroCartao || !nomeCartao || !mes || !ano || !cvv || cpf.length !== 11) {
        alert('Preencha todos os campos do cartão corretamente.');
        botao.disabled = false;
        botao.textContent = 'Finalizar pedido';
        return;
      }

      try {
        const tokenResp = await mpSDK.createCardToken({
          cardNumber: numeroCartao,
          cardholderName: nomeCartao,
          cardExpirationMonth: mes.padStart(2, '0'),
          cardExpirationYear: ano.length === 2 ? `20${ano}` : ano,
          securityCode: cvv,
          identificationType: 'CPF',
          identificationNumber: cpf
        });
        if (!tokenResp || !tokenResp.id) throw new Error('Cartão inválido.');

        const metodosResp = await mpSDK.getPaymentMethods({ bin: numeroCartao.slice(0, 6) });
        const metodoPagamentoId = metodosResp?.results?.[0]?.id;
        if (!metodoPagamentoId) throw new Error('Bandeira do cartão não reconhecida.');

        dadosCartao = {
          token_cartao: tokenResp.id,
          parcelas_cartao: Number(document.getElementById('checkout-cartao-parcelas').value) || 1,
          metodo_pagamento_id: metodoPagamentoId
        };
      } catch (erroToken) {
        alert(erroToken.message || 'Não foi possível validar o cartão. Confira os dados e tente novamente.');
        botao.disabled = false;
        botao.textContent = 'Finalizar pedido';
        return;
      }
    }

    const dadosPedido = {
      cliente_nome: nome,
      cliente_telefone: telefone,
      cliente_endereco: ehRetirada ? null : endereco,
      cliente_cep: ehRetirada ? null : cep,
      observacoes: document.getElementById('checkout-observacoes').value.trim(),
      forma_pagamento: formaPagamento,
      taxa_entrega: 0,
      gorjeta: GORJETA_ATUAL || 0,
      tipo_pedido: tipoPedido,
      itens: Carrinho.listar().map(item => ({
        produto_id: item.produto_id,
        quantidade: item.quantidade,
        observacao: item.observacao
      })),
      ...dadosCartao
    };

    if (!ehRetirada) {
      salvarDadosCliente({ nome, telefone, rua, numero, cep });
    }

    const resultado = await enviarPedido(SLUG_ESTABELECIMENTO, dadosPedido);
    const aguardandoPagamento = resultado.pedido.status_pedido === 'aguardando_pagamento';
    mostrarConfirmacao(resultado, formaPagamento);
    // Pix/cartao em analise: o carrinho so esvazia quando o pagamento
    // confirmar -- se o cliente desistir, as compras continuam la.
    if (!aguardandoPagamento) Carrinho.limpar();
  } catch (erro) {
    alert(erro.message || 'Nao foi possivel enviar o pedido. Tente novamente.');
  } finally {
    botao.disabled = false;
    botao.textContent = 'Finalizar pedido';
  }
}

// Monta o link do WhatsApp (wa.me) a partir do numero cadastrado pela loja.
// O campo do painel guarda o numero como "(11) 98765-4321" (DDD + numero, SEM
// o 55 do Brasil). O wa.me exige o codigo do pais: sem o 55, o WhatsApp le o
// "11" inicial como se fosse o codigo dos EUA (+1) e o numero "vira" outro
// (ex.: aparece com DDD 19 e diz que nao existe no WhatsApp). Por isso, se o
// numero tem 10 ou 11 digitos (DDD + telefone), o 55 e acrescentado aqui.
function normalizarNumeroWhatsapp(numero) {
  let digitos = String(numero || '').replace(/\D/g, '').replace(/^0+/, '');
  if (digitos.length === 10 || digitos.length === 11) digitos = '55' + digitos;
  return digitos;
}
function linkWhatsapp(numero) {
  return `https://wa.me/${normalizarNumeroWhatsapp(numero)}`;
}

// Pagamento online (Pix / cartao em analise) aguardando confirmacao.
// Enquanto isso o pedido NAO existe pro lojista -- so passa a existir
// quando o pagamento for confirmado.
let PAGAMENTO_PENDENTE = null; // { pedidoId, intervalo }

// Desiste do pagamento pendente. Se o servidor avisar que o Pix ja tinha
// sido pago, devolve { pago: true } (o pedido foi emitido normalmente).
async function cancelarPagamentoPendenteCliente() {
  if (!PAGAMENTO_PENDENTE) return null;
  const { pedidoId, intervalo } = PAGAMENTO_PENDENTE;
  PAGAMENTO_PENDENTE = null;
  clearInterval(intervalo);
  try {
    const resultado = await cancelarPagamentoPedido(SLUG_ESTABELECIMENTO, pedidoId);
    if (resultado && resultado.pago) {
      Carrinho.limpar();
      alert('Seu pagamento foi identificado! Seu pedido foi enviado para a loja.');
    }
    return resultado;
  } catch (erro) {
    return null;
  }
}

// Fechou a aba/navegador no meio do Pix: avisa o servidor pra descartar.
window.addEventListener('pagehide', () => {
  if (!PAGAMENTO_PENDENTE) return;
  navigator.sendBeacon(`${API_BASE_URL}/publico/${encodeURIComponent(SLUG_ESTABELECIMENTO)}/pedidos/${PAGAMENTO_PENDENTE.pedidoId}/cancelar-pagamento`);
});

function textoCodigoPedido(pedido) {
  return pedido.numero_pedido ? `#${pedido.numero_pedido}` : `#${String(pedido.id).substring(0, 8)}`;
}

function mostrarConfirmacao(resultado, formaPagamento) {
  document.getElementById('carrinho-etapa-checkout').classList.add('oculto');
  document.getElementById('carrinho-etapa-confirmacao').classList.remove('oculto');
  if (window.VoltarCelular) VoltarCelular.fechar('carrinho-checkout');
  const titulo = document.querySelector('#carrinho-etapa-confirmacao .modal__titulo');
  const conteudo = document.getElementById('confirmacao-conteudo');
  const whatsapp = DADOS.estabelecimento.whatsapp;
  const ehRetirada = resultado.pedido.tipo_pedido === 'retirada';
  const minutos = resultado.tempo_preparo_min || 30;
  const textoTempo = ehRetirada
    ? `Tempo estimado de preparo: ~${minutos} min. Assim que ficar pronto, avisamos por aqui.`
    : `Tempo estimado de preparo + entrega: ~${minutos + 20} min.`;
  const botaoWhatsapp = whatsapp ? `
    <a class="botao-primario" style="display:block;text-align:center;text-decoration:none;margin-top:14px;"
       href="${linkWhatsapp(whatsapp)}" target="_blank" rel="noopener">
      Falar no WhatsApp
    </a>` : '';

  const htmlSucesso = (pedido, abertura) => `
    <div class="confirmacao-sucesso">
      <div class="confirmacao-sucesso__icone">✅</div>
      <p>${abertura}Pedido <strong>${textoCodigoPedido(pedido)}</strong> recebido!</p>
      <p style="margin-top:8px;color:var(--cor-texto-claro);">⏱️ ${textoTempo}</p>
      ${botaoWhatsapp}
    </div>`;

  const aguardando = resultado.pedido.status_pedido === 'aguardando_pagamento';
  const botaoCancelar = `<button type="button" id="botao-cancelar-pagamento" class="botao-primario"
      style="display:block;width:100%;margin-top:14px;background:transparent;color:var(--cor-texto);border:1px solid var(--cor-borda, #ccc);">
      Cancelar pagamento</button>`;

  if (aguardando) {
    if (titulo) titulo.textContent = 'Aguardando pagamento';
    if (formaPagamento === 'pix' && resultado.pagamento?.qr_code_base64) {
      conteudo.innerHTML = `
        <div class="confirmacao-pix">
          <p>Escaneie o QR Code para pagar via Pix:</p>
          <img src="data:image/png;base64,${resultado.pagamento.qr_code_base64}" alt="QR Code Pix">
          <p style="font-size:0.8rem;color:var(--cor-texto-claro);">Ou copie o codigo:</p>
          <textarea class="confirmacao-pix__copiar" readonly rows="3">${resultado.pagamento.qr_code || ''}</textarea>
          <div class="confirmacao-status" id="status-pagamento-pix">Aguardando pagamento...</div>
          <p style="font-size:0.78rem;color:var(--cor-texto-claro);margin-top:6px;">Seu pedido so e enviado para a loja depois que o pagamento for confirmado.</p>
          ${botaoCancelar}
        </div>`;
    } else {
      conteudo.innerHTML = `
        <div class="confirmacao-pix">
          <div class="confirmacao-status" id="status-pagamento-pix">⏳ Pagamento em analise pela operadora...</div>
          <p style="font-size:0.78rem;color:var(--cor-texto-claro);margin-top:6px;">Seu pedido so e enviado para a loja depois que o pagamento for aprovado.</p>
          ${botaoCancelar}
        </div>`;
    }

    document.getElementById('botao-cancelar-pagamento').addEventListener('click', async () => {
      const r = await cancelarPendenteEVoltar();
      if (r && r.pago && r.pedido) {
        if (titulo) titulo.textContent = 'Pedido recebido!';
        conteudo.innerHTML = htmlSucesso(r.pedido, 'Pagamento confirmado! ');
      }
    });
    monitorarPagamento(resultado.pedido.id, (pedidoPago) => {
      if (titulo) titulo.textContent = 'Pedido recebido!';
      conteudo.innerHTML = htmlSucesso(pedidoPago, 'Pagamento confirmado! ');
    });
    return;
  }

  if (titulo) titulo.textContent = 'Pedido recebido!';
  const abertura = formaPagamento === 'dinheiro'
    ? 'Pagamento em dinheiro na entrega/retirada. '
    : (formaPagamento === 'cartao' ? 'Pagamento aprovado! ' : '');
  conteudo.innerHTML = htmlSucesso(resultado.pedido, abertura);
}

// Botao "Cancelar pagamento": descarta o pagamento pendente e volta pro
// checkout com o carrinho intacto (se o Pix ja tinha caido, devolve o
// resultado pra tela mostrar a confirmacao).
async function cancelarPendenteEVoltar() {
  const resultado = await cancelarPagamentoPendenteCliente();
  if (resultado && resultado.pago) return resultado;
  document.getElementById('carrinho-etapa-confirmacao').classList.add('oculto');
  document.getElementById('carrinho-etapa-checkout').classList.remove('oculto');
  empilharEtapaCheckout();
  return resultado;
}

// Fica consultando o servidor ate o pagamento cair (ou ser recusado).
function monitorarPagamento(pedidoId, aoPagar) {
  let tentativas = 0;
  const intervalo = setInterval(async () => {
    tentativas++;
    const elementoStatus = document.getElementById('status-pagamento-pix');
    if (!elementoStatus) { clearInterval(intervalo); return; }
    if (tentativas > 180) { // ~15 min
      clearInterval(intervalo);
      elementoStatus.textContent = 'Ainda nao identificamos o pagamento. Se ja pagou, aguarde um instante ou fale com a loja.';
      return;
    }
    try {
      const status = await consultarStatusPedido(SLUG_ESTABELECIMENTO, pedidoId);
      if (status.status_pagamento === 'pago') {
        clearInterval(intervalo);
        PAGAMENTO_PENDENTE = null;
        Carrinho.limpar();
        aoPagar(status);
      } else if (status.status_pagamento === 'recusado') {
        clearInterval(intervalo);
        PAGAMENTO_PENDENTE = null;
        elementoStatus.textContent = '❌ Pagamento nao foi concluido.';
        elementoStatus.style.color = 'var(--cor-erro)';
      }
    } catch (erro) {}
  }, 5000);
  PAGAMENTO_PENDENTE = { pedidoId, intervalo };
}

function escaparHtml(texto) {
  const div = document.createElement('div');
  div.textContent = texto ?? '';
  return div.innerHTML;
}

function escaparAspas(texto) {
  return (texto ?? '').replace(/'/g, '%27').replace(/"/g, '%22');
}

function verificarBloqueioHorario() {
  const horarios = DADOS?.estabelecimento?.horario_funcionamento;
  if (!horarios || Object.keys(horarios).length === 0) return;
  const ORDEM_DIAS_LOCAL = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sab'];
  const diaAtual = ORDEM_DIAS_LOCAL[new Date().getDay()];
  const horarioHoje = horarios[diaAtual];
  if (!horarioHoje || horarioHoje.toLowerCase() === 'fechado') {
    bloquearPedidos('Estabelecimento fechado hoje. Pedidos nao sao aceitos no momento.');
    return;
  }
  const [abertura, fechamento] = horarioHoje.split('-');
  const agora = new Date();
  const minutosAgora = agora.getHours() * 60 + agora.getMinutes();
  const minAbertura = converterParaMinutos(abertura);
  const minFechamento = converterParaMinutos(fechamento);
  const passaDaMeiaNoite = minFechamento < minAbertura;
  const dentroDoHorario = passaDaMeiaNoite
    ? (minutosAgora >= minAbertura || minutosAgora <= minFechamento)
    : (minutosAgora >= minAbertura && minutosAgora <= minFechamento);
  if (!dentroDoHorario) {
    bloquearPedidos(`Estabelecimento fechado agora. Funcionamento: ${abertura.trim()} ate ${fechamento.trim()}.`);
  }
}

function bloquearPedidos(mensagem) {
  const botaoCarrinho = document.getElementById('botao-carrinho');
  if (botaoCarrinho) {
    botaoCarrinho.disabled = true;
    botaoCarrinho.title = mensagem;
    botaoCarrinho.style.opacity = '0.4';
    botaoCarrinho.style.cursor = 'not-allowed';
  }
  const botaoFinalizar = document.getElementById('botao-finalizar-pedido');
  if (botaoFinalizar) botaoFinalizar.disabled = true;
  const botaoContinuar = document.getElementById('botao-ir-checkout');
  if (botaoContinuar) botaoContinuar.disabled = true;
  const aviso = document.createElement('div');
  aviso.style.cssText = 'background:#fef2f2;color:#b00;padding:10px 20px;font-size:0.85rem;font-weight:600;text-align:center;';
  aviso.textContent = mensagem;
  const app = document.getElementById('app');
  if (app) app.insertBefore(aviso, app.firstChild);
}

// Reserva de mesa: recurso opcional (so aparece se a loja tiver ativado em
// Configuracoes). Botao discreto no canto superior esquerdo -> abre um
// formulario simples (dia, hora, quantidade de pessoas) -> POST publico.
function configurarReserva() {
  const botaoAbrir = document.getElementById('botao-abrir-reserva');
  const modal = document.getElementById('modal-reserva');
  const form = document.getElementById('form-reserva');
  const botaoFechar = document.getElementById('botao-fechar-reserva');
  const erroEl = document.getElementById('reserva-erro');
  const saudacaoLogado = document.getElementById('reserva-saudacao-logado');
  const saudacaoLogadoTexto = document.getElementById('reserva-saudacao-logado-texto');

  if (!DADOS.estabelecimento.reserva_mesa_ativa) return;
  botaoAbrir.classList.remove('oculto');
  const logoEl = document.getElementById('reserva-logo-estabelecimento');
  if (logoEl) logoEl.src = DADOS.estabelecimento.logo_url || '';

  // Reserva exige login: todo cliente que reserva ja tem cadastro, entao o
  // nome/telefone vem direto da conta -- nunca se pede de novo no formulario.
  let dadosClienteLogado = null;
  async function garantirClienteLogado() {
    const token = sessionStorage.getItem('palatos_token_cliente');
    if (!token) return false;
    try {
      const resposta = await fetch(`${API_BASE_URL}/clientes/auth/me`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!resposta.ok) return false;
      dadosClienteLogado = await resposta.json();
      saudacaoLogadoTexto.textContent = `Reservando como ${dadosClienteLogado.nome}`;
      saudacaoLogado.classList.remove('oculto');
      return true;
    } catch (erro) {
      // Sem conexao: trata como nao logado, o botao manda pro login.
      return false;
    }
  }

  // Manda pro login guardando a intencao de voltar direto pra reserva.
  function irParaLoginComReserva() {
    const parametros = new URLSearchParams();
    if (SLUG_ESTABELECIMENTO) parametros.set('slug', SLUG_ESTABELECIMENTO);
    parametros.set('depoisReserva', '1');
    window.location.href = `cliente-login.html?${parametros.toString()}`;
  }

  // Guarda "estou com a reserva aberta" no sessionStorage -- assim, se a
  // pagina for recarregada enquanto o modal esta aberto, ela reabre
  // sozinha (regra geral: reload preserva a tela em que a pessoa estava).
  // So e' apagado quando a pessoa realmente fecha o modal (clique no X).
  function marcarReservaAberta() { sessionStorage.setItem('palatos_reserva_aberta', '1'); }
  function marcarReservaFechada() { sessionStorage.removeItem('palatos_reserva_aberta'); }

  function abrirModalReserva() {
    erroEl.classList.add('oculto');
    document.getElementById('reserva-confirmada').classList.add('oculto');
    form.classList.remove('oculto');
    modal.classList.remove('oculto');
    marcarReservaAberta();
  }

  botaoAbrir.addEventListener('click', async () => {
    const logado = await garantirClienteLogado();
    if (!logado) { irParaLoginComReserva(); return; }
    abrirModalReserva();
  });
  botaoFechar.addEventListener('click', () => {
    modal.classList.add('oculto');
    marcarReservaFechada();
  });

  // Veio do login apos clicar em "Reserva" sem estar logado: abre o modal
  // direto assim que confirmar que a sessao esta valida. O parametro na
  // URL e' de uso unico (removido logo depois de lido), mas a partir daqui
  // quem controla se o modal deve reabrir num reload e' o sessionStorage
  // acima -- assim reload MANTEM a tela de reserva aberta enquanto a
  // pessoa nao fechar o modal, e nao muda de tela sozinho em nenhum caso.
  const parametros = new URLSearchParams(window.location.search);
  const veioDoLogin = parametros.get('abrirReserva') === '1';
  if (veioDoLogin) {
    const urlLimpa = new URL(window.location.href);
    urlLimpa.searchParams.delete('abrirReserva');
    window.history.replaceState({}, '', urlLimpa);
  }

  if (veioDoLogin || sessionStorage.getItem('palatos_reserva_aberta') === '1') {
    garantirClienteLogado().then((logado) => {
      if (!logado) { marcarReservaFechada(); return; }
      erroEl.classList.add('oculto');
      modal.classList.remove('oculto');
      marcarReservaAberta();
    });
  }

  form.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    erroEl.classList.add('oculto');
    if (!dadosClienteLogado) { irParaLoginComReserva(); return; }
    const botaoEnviar = form.querySelector('button[type="submit"]');
    botaoEnviar.disabled = true;
    try {
      const reserva = await criarReserva(SLUG_ESTABELECIMENTO, {
        cliente_nome: `${dadosClienteLogado.nome} ${dadosClienteLogado.sobrenome || ''}`.trim(),
        cliente_telefone: dadosClienteLogado.telefone || '',
        data_reserva: document.getElementById('reserva-data').value,
        horario_reserva: document.getElementById('reserva-hora').value,
        quantidade_pessoas: document.getElementById('reserva-pessoas').value,
        observacoes: document.getElementById('reserva-observacoes').value.trim() || null
      });
      form.reset();
      document.getElementById('reserva-pessoas').value = 2;

      // Em vez de alert(), mostra o card de confirmacao com o codigo da
      // reserva na propria tela, igual ao design de referencia.
      document.getElementById('reserva-confirmada-codigo').textContent = `#${reserva.id.substring(0, 8).toUpperCase()}`;
      form.classList.add('oculto');
      document.getElementById('reserva-confirmada').classList.remove('oculto');
    } catch (erro) {
      erroEl.textContent = erro.message;
      erroEl.classList.remove('oculto');
    } finally {
      botaoEnviar.disabled = false;
    }
  });
}
