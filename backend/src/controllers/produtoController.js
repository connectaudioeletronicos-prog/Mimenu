// ===================================================================
// Controller de produtos (gerenciados pelo painel admin)
// ===================================================================
const { query } = require('../config/database');
const { uploadImagem } = require('../utils/storage');

// Foto vinda da busca por codigo de barras: so' aceita estes servidores
function fotoExternaValida(url) {
  try {
    const u = new URL(url);
    const permitidos = ['cdn-cosmos.bluesoft.com.br', 'images.openfoodfacts.org'];
    return u.protocol === 'https:' && permitidos.includes(u.hostname) ? u.href : null;
  } catch (e) {
    return null;
  }
}

async function listar(req, res) {
  try {
    const resultado = await query(
      `SELECT p.*, c.nome as categoria_nome
       FROM produtos p
       LEFT JOIN categorias c ON c.id = p.categoria_id
       WHERE p.estabelecimento_id = $1
       ORDER BY p.ordem ASC`,
      [req.estabelecimentoId]
    );
    res.json(resultado.rows);
  } catch (error) {
    console.error('Erro ao listar produtos:', error);
    res.status(500).json({ erro: 'Erro interno ao listar produtos.' });
  }
}

async function criar(req, res) {
  try {
    const {
      categoria_id, codigo, nome, descricao, preco, preco_promocional, ordem, estoque,
      controla_estoque, estoque_minimo, custo_compra, fornecedor_id
    } = req.body;

    if (!nome || nome.trim() === '') {
      return res.status(400).json({ erro: 'O nome do produto e obrigatorio.' });
    }
    if (preco === undefined || isNaN(parseFloat(preco)) || parseFloat(preco) < 0) {
      return res.status(400).json({ erro: 'O preco informado e invalido.' });
    }

    let fotoUrl = fotoExternaValida(req.body.foto_url_externa);
    if (req.file) {
      fotoUrl = await uploadImagem(req.file.buffer, req.file.mimetype, 'produtos');
    }

    // controla_estoque e opcional por produto -- quando ligado e o estoque
    // nao foi informado, comeca em 0 em vez de ficar nulo.
    const controlaEstoqueFinal = controla_estoque === true || controla_estoque === 'true';
    const estoqueFinal = controlaEstoqueFinal
      ? (estoque !== undefined && estoque !== '' ? parseInt(estoque, 10) : 0)
      : (estoque !== undefined && estoque !== '' ? parseInt(estoque, 10) : null);

    const resultado = await query(
      `INSERT INTO produtos
        (estabelecimento_id, categoria_id, codigo, nome, descricao, preco, preco_promocional, foto_url, ordem, estoque,
         controla_estoque, estoque_minimo, custo_compra, fornecedor_id, disponivel)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) RETURNING *`,
      [
        req.estabelecimentoId,
        categoria_id || null,
        codigo || null,
        nome.trim(),
        descricao || null,
        parseFloat(preco),
        preco_promocional ? parseFloat(preco_promocional) : null,
        fotoUrl,
        ordem || 0,
        estoqueFinal,
        controlaEstoqueFinal,
        estoque_minimo !== undefined && estoque_minimo !== '' ? parseInt(estoque_minimo, 10) : 0,
        custo_compra !== undefined && custo_compra !== '' ? parseFloat(custo_compra) : null,
        fornecedor_id || null,
        // Regra absoluta: produto esgotado (controla estoque e tem 0) nunca
        // nasce ativo -- o lojista precisa incluir estoque primeiro.
        !(controlaEstoqueFinal && (estoqueFinal || 0) <= 0)
      ]
    );

    res.status(201).json(resultado.rows[0]);
  } catch (error) {
    console.error('Erro ao criar produto:', error);
    res.status(500).json({ erro: 'Erro interno ao criar produto.' });
  }
}

async function atualizar(req, res) {
  try {
    const { id } = req.params;
    const {
      categoria_id, codigo, nome, descricao, preco, preco_promocional, ordem, disponivel, estoque,
      controla_estoque, estoque_minimo, custo_compra, fornecedor_id
    } = req.body;

    const verificacao = await query(
      'SELECT id, foto_url, estoque, controla_estoque, estoque_minimo, custo_compra, fornecedor_id, disponivel FROM produtos WHERE id = $1 AND estabelecimento_id = $2',
      [id, req.estabelecimentoId]
    );
    if (verificacao.rows.length === 0) {
      return res.status(404).json({ erro: 'Produto nao encontrado.' });
    }
    const produtoAtual = verificacao.rows[0];

    let fotoUrl = produtoAtual.foto_url || fotoExternaValida(req.body.foto_url_externa);
    if (req.file) {
      fotoUrl = await uploadImagem(req.file.buffer, req.file.mimetype, 'produtos');
    }

    // REGRA ABSOLUTA: produto esgotado (controla estoque e tem 0) nao pode
    // ser ativado -- nem na loja, nem no balcao, nem no app do garcom. Quem
    // tenta ativar recebe o aviso; se so editou outros dados, ele e mantido
    // desativado.
    const controlaFinal = controla_estoque !== undefined ? (controla_estoque === true || controla_estoque === 'true') : produtoAtual.controla_estoque;
    const estoqueNovo = estoque !== undefined ? (estoque !== '' ? parseInt(estoque, 10) : null) : produtoAtual.estoque;
    const esgotadoFinal = !!controlaFinal && (Number(estoqueNovo) || 0) <= 0;
    const quisAtivar = disponivel === true || disponivel === 'true';
    if (esgotadoFinal && quisAtivar) {
      return res.status(400).json({ erro: 'Produto esgotado: inclua estoque no Controle de Estoque antes de ativar.' });
    }
    const disponivelFinal = esgotadoFinal ? false : disponivel;

    const resultado = await query(
      `UPDATE produtos SET
        categoria_id = COALESCE($1, categoria_id),
        codigo = COALESCE($2, codigo),
        nome = COALESCE($3, nome),
        descricao = COALESCE($4, descricao),
        preco = COALESCE($5, preco),
        preco_promocional = $6,
        foto_url = $7,
        ordem = COALESCE($8, ordem),
        disponivel = COALESCE($9, disponivel),
        estoque = $10,
        controla_estoque = $11,
        estoque_minimo = $12,
        custo_compra = $13,
        fornecedor_id = $14
       WHERE id = $15 RETURNING *`,
      [
        categoria_id, codigo, nome, descricao,
        preco !== undefined ? parseFloat(preco) : undefined,
        preco_promocional !== undefined ? (preco_promocional ? parseFloat(preco_promocional) : null) : produtoAtual.preco_promocional,
        fotoUrl, ordem, disponivelFinal,
        estoque !== undefined ? (estoque !== '' ? parseInt(estoque, 10) : null) : produtoAtual.estoque,
        controla_estoque !== undefined ? (controla_estoque === true || controla_estoque === 'true') : produtoAtual.controla_estoque,
        estoque_minimo !== undefined ? (estoque_minimo !== '' ? parseInt(estoque_minimo, 10) : 0) : produtoAtual.estoque_minimo,
        custo_compra !== undefined ? (custo_compra !== '' ? parseFloat(custo_compra) : null) : produtoAtual.custo_compra,
        fornecedor_id !== undefined ? (fornecedor_id || null) : produtoAtual.fornecedor_id,
        id
      ]
    );

    res.json(resultado.rows[0]);
  } catch (error) {
    console.error('Erro ao atualizar produto:', error);
    res.status(500).json({ erro: 'Erro interno ao atualizar produto.' });
  }
}

async function excluir(req, res) {
  try {
    const { id } = req.params;

    const resultado = await query(
      'DELETE FROM produtos WHERE id = $1 AND estabelecimento_id = $2 RETURNING id',
      [id, req.estabelecimentoId]
    );

    if (resultado.rows.length === 0) {
      return res.status(404).json({ erro: 'Produto nao encontrado.' });
    }

    res.json({ mensagem: 'Produto excluido com sucesso.' });
  } catch (error) {
    console.error('Erro ao excluir produto:', error);
    res.status(500).json({ erro: 'Erro interno ao excluir produto.' });
  }
}

// ===================================================================
// Consulta de produto por codigo de barras (GTIN/EAN) na base Cosmos
// (Bluesoft) -- usado pra preencher automaticamente nome/preco/embalagem
// quando o lojista le um codigo de barras (camera ou leitor fisico).
// O token FICA SO AQUI no backend (variavel de ambiente COSMOS_API_TOKEN);
// nunca deve ir pro frontend, que e' hospedado publico no GitHub Pages.
// Plano gratuito do Cosmos: ate 25 consultas por dia.
// ===================================================================
// Cache em memoria: evita gastar outra consulta com o mesmo codigo.
// E' zerado quando o servidor reinicia.
const CACHE_CODIGOS = new Map();

async function buscarNoCosmos(codigo) {
  if (!process.env.COSMOS_API_TOKEN) return { falha: 'sem_token' };
  try {
    const resposta = await fetch(`https://cosmos.bluesoft.com.br/api/gtins/${codigo}.json`, {
      headers: {
        'X-Cosmos-Token': process.env.COSMOS_API_TOKEN,
        'User-Agent': process.env.COSMOS_USER_AGENT || 'Cosmos-API-Request'
      },
      signal: AbortSignal.timeout(8000)
    });
    if (resposta.status === 404) return {};
    if (!resposta.ok) {
      const detalhe = (await resposta.text()).slice(0, 300);
      console.error('Cosmos respondeu com erro:', resposta.status, detalhe);
      return { falha: resposta.status === 429 ? 'limite' : 'erro' };
    }
    const dados = await resposta.json();
    const gramas = Number(dados.net_weight);
    let conteudo = null;
    if (gramas) {
      conteudo = gramas >= 1000
        ? `${(gramas / 1000).toFixed(gramas % 1000 === 0 ? 0 : 2)} kg`
        : `${gramas} g`;
    }
    return {
      produto: {
        nome: dados.description || null,
        preco_sugerido: dados.avg_price || null,
        marca: dados.brand?.name || null,
        conteudo_embalagem: conteudo,
        foto_url: dados.thumbnail || null
      }
    };
  } catch (error) {
    console.error('Erro ao consultar Cosmos:', error);
    return { falha: 'erro' };
  }
}

// Reserva gratuita (alimentos e bebidas). Nao informa preco.
async function buscarNoOpenFoodFacts(codigo) {
  try {
    const resposta = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${codigo}.json?fields=product_name,product_name_pt,brands,quantity,image_url`,
      { headers: { 'User-Agent': 'MiMenu/1.0 (https://palatos.com.br)' }, signal: AbortSignal.timeout(8000) }
    );
    if (!resposta.ok) return null;
    const dados = await resposta.json();
    const p = dados.product;
    const nome = p && (p.product_name_pt || p.product_name);
    if (!nome) return null;
    return {
      nome,
      preco_sugerido: null,
      marca: p.brands || null,
      conteudo_embalagem: p.quantity || null,
      foto_url: p.image_url || null
    };
  } catch (error) {
    console.error('Erro ao consultar Open Food Facts:', error);
    return null;
  }
}

async function consultarCodigoBarras(req, res) {
  const codigo = (req.params.codigo || '').replace(/\D/g, '');
  if (codigo.length < 8 || codigo.length > 14) {
    return res.status(400).json({ erro: 'Codigo de barras invalido.' });
  }

  if (CACHE_CODIGOS.has(codigo)) return res.json(CACHE_CODIGOS.get(codigo));

  const cosmos = await buscarNoCosmos(codigo);
  const produto = cosmos.produto || await buscarNoOpenFoodFacts(codigo);
  const resultado = produto
    ? { encontrado: true, ...produto }
    : { encontrado: false };

  if (cosmos.falha === 'limite') resultado.aviso = 'Cosmos recusou a consulta por excesso de uso (429).';
  else if (cosmos.falha === 'erro') resultado.aviso = 'Falha ao consultar o Cosmos.';
  else if (cosmos.falha === 'sem_token') resultado.aviso = 'Token do Cosmos nao configurado no servidor.';

  if (cosmos.produto) CACHE_CODIGOS.set(codigo, resultado);
  res.json(resultado);
}

module.exports = { listar, criar, atualizar, excluir, consultarCodigoBarras };
