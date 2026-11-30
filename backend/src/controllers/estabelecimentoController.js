// ===================================================================
// Controller de estabelecimentos
// Lida com dados publicos (cardapio) e configuracoes (painel admin)
// ===================================================================
const { query } = require('../config/database');
const { uploadImagem } = require('../utils/storage');
const { criptografar } = require('../utils/criptografia');
const bcrypt = require('bcrypt');

const CAMPOS_EDITAVEIS = [
  'nome', 'cor_principal', 'cor_secundaria', 'cor_botoes', 'fonte', 'tema',
  'texto_apresentacao', 'whatsapp', 'telefone', 'endereco', 'instagram',
  'facebook', 'linkedin', 'email_contato', 'horario_funcionamento',
  'mp_access_token', 'mp_public_key', 'tempo_preparo_min', 'cartao_online_presencial', 'endereco_visivel',
  'termos_uso', 'politica_privacidade', 'cookies'
];

async function buscarPorSlug(req, res) {
  try {
    const { slug } = req.params;

    const estabelecimentoResult = await query(
      `SELECT id, slug, nome, logo_url, logo_apps_url, banner_url, cor_principal, cor_secundaria,
              cor_botoes, fonte, tema, texto_apresentacao, whatsapp, telefone,
              endereco, instagram, facebook, linkedin, email_contato,
              horario_funcionamento, mp_public_key, ativo, tempo_preparo_min,
              termos_uso, politica_privacidade, cookies, reserva_mesa_ativa, endereco_visivel, atendimento_mesa_ativo
       FROM estabelecimentos WHERE slug = $1`,
      [slug]
    );

    if (estabelecimentoResult.rows.length === 0) {
      return res.status(404).json({ erro: 'Estabelecimento nao encontrado.' });
    }

    const estabelecimento = estabelecimentoResult.rows[0];

    if (!estabelecimento.ativo) {
      return res.status(403).json({ erro: 'Este cardapio esta temporariamente indisponivel.' });
    }

    // O endereco so vai pro cliente final se o lojista marcou "mostrar
    // endereco" (loja fisica / retirada no local). Escondido aqui no servidor
    // pra nao vazar pela API mesmo que o front nao exiba.
    if (!estabelecimento.endereco_visivel) {
      estabelecimento.endereco = null;
    }

    const categoriasResult = await query(
      'SELECT id, nome, icone_url, ordem FROM categorias WHERE estabelecimento_id = $1 AND ativo = true ORDER BY ordem ASC',
      [estabelecimento.id]
    );

    const produtosResult = await query(
      `SELECT id, categoria_id, codigo, nome, descricao, preco, preco_promocional, foto_url, ordem
       FROM produtos WHERE estabelecimento_id = $1 AND disponivel = true
         AND NOT (controla_estoque = true AND COALESCE(estoque, 0) <= 0)
       ORDER BY ordem ASC`,
      [estabelecimento.id]
    );

    const promocoesResult = await query(
      `SELECT id, titulo, descricao, imagem_url, produto_id, ordem
       FROM promocoes
       WHERE estabelecimento_id = $1 AND ativo = true
         AND (data_inicio IS NULL OR data_inicio <= NOW())
         AND (data_fim IS NULL OR data_fim >= NOW())
       ORDER BY ordem ASC`,
      [estabelecimento.id]
    );

    const carrosseisResult = await query(
      `SELECT id, nome, posicao, ordem FROM carrosseis
       WHERE estabelecimento_id = $1 AND ativo = true ORDER BY ordem ASC`,
      [estabelecimento.id]
    );

    let carrosselImagens = [];
    if (carrosseisResult.rows.length > 0) {
      const imagensResult = await query(
        `SELECT carrossel_id, imagem_url, ordem, produto_id FROM carrossel_imagens
         WHERE carrossel_id = ANY($1::uuid[]) ORDER BY ordem ASC`,
        [carrosseisResult.rows.map(c => c.id)]
      );
      carrosselImagens = imagensResult.rows;
    }

    const carrosseis = carrosseisResult.rows.map(c => ({
      ...c,
      imagens: carrosselImagens.filter(img => img.carrossel_id === c.id)
    }));

    const vitrinesResult = await query(
      `SELECT id, imagem_url, texto, posicao, ordem, produto_id FROM vitrines
       WHERE estabelecimento_id = $1 AND ativo = true ORDER BY ordem ASC`,
      [estabelecimento.id]
    );

    const caixasTextoResult = await query(
      `SELECT id, titulo, corpo, posicao, ordem FROM caixas_texto
       WHERE estabelecimento_id = $1 AND ativo = true ORDER BY ordem ASC`,
      [estabelecimento.id]
    );

    res.json({
      estabelecimento,
      categorias: categoriasResult.rows,
      produtos: produtosResult.rows,
      promocoes: promocoesResult.rows,
      carrosseis,
      vitrines: vitrinesResult.rows,
      caixasTexto: caixasTextoResult.rows
    });

  } catch (error) {
    console.error('Erro ao buscar estabelecimento:', error);
    res.status(500).json({ erro: 'Erro interno ao buscar dados do estabelecimento.' });
  }
}

// Contato da loja (leve) -- usado pelo botao "Suporte" da area do cliente
// (Meus dados / Meus pedidos / Minhas reservas). Nunca devolve o e-mail de
// login do lojista, so o e-mail de contato publico.
async function buscarContatoPublico(req, res) {
  try {
    const resultado = await query(
      `SELECT nome, email_contato, telefone, whatsapp
       FROM estabelecimentos WHERE slug = $1 AND ativo = true`,
      [req.params.slug]
    );
    if (resultado.rows.length === 0) {
      return res.status(404).json({ erro: 'Estabelecimento nao encontrado.' });
    }
    res.json(resultado.rows[0]);
  } catch (error) {
    console.error('Erro ao buscar contato do estabelecimento:', error);
    res.status(500).json({ erro: 'Erro interno.' });
  }
}

async function buscarMeuEstabelecimento(req, res) {
  try {
    const resultado = await query(
      `SELECT id, slug, nome, email, logo_url, logo_apps_url, banner_url, cor_principal, cor_secundaria,
              cor_botoes, fonte, tema, texto_apresentacao, whatsapp, telefone,
              endereco, instagram, facebook, linkedin, email_contato,
              horario_funcionamento, dominio_proprio,
              mp_public_key, plano, criado_em,
              termos_uso, politica_privacidade, cookies, reserva_mesa_ativa, endereco_visivel, atendimento_mesa_ativo,
              estoque_modulo_ativo, estoque_senha_protegida, pagamento_senha_protegida
       FROM estabelecimentos WHERE id = $1`,
      [req.estabelecimentoId]
    );

    if (resultado.rows.length === 0) {
      return res.status(404).json({ erro: 'Estabelecimento nao encontrado.' });
    }

    res.json(resultado.rows[0]);

  } catch (error) {
    console.error('Erro ao buscar estabelecimento (admin):', error);
    res.status(500).json({ erro: 'Erro interno.' });
  }
}

async function atualizarConfiguracoes(req, res) {
  try {
    const dados = req.body;
    const campos = [];
    const valores = [];
    let indice = 1;

    // Telefone e e-mail de contato sao obrigatorios: aparecem pro cliente
    // final e o e-mail e o destino do botao "Suporte" do app do cliente.
    if (dados.email_contato !== undefined) {
      const email = String(dados.email_contato || '').trim();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ erro: 'Informe um e-mail de contato valido. Ele aparece para os clientes.' });
      }
    }
    if (dados.telefone !== undefined && !String(dados.telefone || '').trim()) {
      return res.status(400).json({ erro: 'O telefone e obrigatorio. Ele aparece para os clientes.' });
    }
    if (dados.endereco_visivel && dados.endereco !== undefined && !String(dados.endereco || '').trim()) {
      return res.status(400).json({ erro: 'Preencha o endereco ou desmarque "Mostrar endereco para os clientes".' });
    }

    for (const campo of CAMPOS_EDITAVEIS) {
      if (dados[campo] !== undefined) {
        campos.push(`${campo} = $${indice}`);
        let valor = dados[campo];
        if (campo === 'endereco_visivel') valor = !!valor;
        if (campo === 'horario_funcionamento') valor = JSON.stringify(valor);
        // Access Token do Mercado Pago e sensivel (da acesso ao dinheiro da
        // loja) -- nunca fica em texto puro no banco. Ver utils/criptografia.js.
        if (campo === 'mp_access_token') valor = criptografar(valor);
        valores.push(valor);
        indice++;
      }
    }

    if (campos.length === 0) {
      return res.status(400).json({ erro: 'Nenhum campo valido para atualizar.' });
    }

    valores.push(req.estabelecimentoId);

    const sql = `UPDATE estabelecimentos SET ${campos.join(', ')} WHERE id = $${indice} RETURNING *`;
    const resultado = await query(sql, valores);

    // Mesmo criptografado, o token nunca deve voltar na resposta da API --
    // o frontend ja limpa o campo localmente apos salvar (admin.js) e nao
    // precisa desse valor de volta.
    const estabelecimentoAtualizado = resultado.rows[0];
    delete estabelecimentoAtualizado.mp_access_token;

    res.json({ mensagem: 'Configuracoes atualizadas com sucesso.', estabelecimento: estabelecimentoAtualizado });

  } catch (error) {
    console.error('Erro ao atualizar configuracoes:', error);
    res.status(500).json({ erro: 'Erro interno ao atualizar configuracoes.' });
  }
}

async function uploadLogo(req, res) {
  try {
    if (!req.file) return res.status(400).json({ erro: 'Nenhuma imagem enviada.' });

    const url = await uploadImagem(req.file.buffer, req.file.mimetype, 'logos');
    await query('UPDATE estabelecimentos SET logo_url = $1 WHERE id = $2', [url, req.estabelecimentoId]);

    res.json({ mensagem: 'Logo atualizada com sucesso.', logo_url: url });
  } catch (error) {
    console.error('Erro ao enviar logo:', error);
    res.status(500).json({ erro: 'Erro ao enviar imagem.' });
  }
}

async function uploadBanner(req, res) {
  try {
    if (!req.file) return res.status(400).json({ erro: 'Nenhuma imagem enviada.' });

    const url = await uploadImagem(req.file.buffer, req.file.mimetype, 'banners');
    await query('UPDATE estabelecimentos SET banner_url = $1 WHERE id = $2', [url, req.estabelecimentoId]);

    res.json({ mensagem: 'Banner atualizado com sucesso.', banner_url: url });
  } catch (error) {
    console.error('Erro ao enviar banner:', error);
    res.status(500).json({ erro: 'Erro ao enviar imagem.' });
  }
}

async function uploadLogoApps(req, res) {
  try {
    if (!req.file) return res.status(400).json({ erro: 'Nenhuma imagem enviada.' });

    const url = await uploadImagem(req.file.buffer, req.file.mimetype, 'logos-apps');
    await query('UPDATE estabelecimentos SET logo_apps_url = $1 WHERE id = $2', [url, req.estabelecimentoId]);

    res.json({ mensagem: 'Logo dos apps atualizada com sucesso.', logo_apps_url: url });
  } catch (error) {
    console.error('Erro ao enviar logo dos apps:', error);
    res.status(500).json({ erro: 'Erro ao enviar imagem.' });
  }
}

// ---------- Protecao por senha da tela de Pagamentos ----------
// Mesmo esquema ja usado no Controle de Estoque (ver estoqueController.js):
// usa a PROPRIA senha de login do estabelecimento (senha_hash) pra travar
// o acesso a essa tela -- objetivo e impedir que qualquer funcionario com
// acesso ao painel abra Pagamentos sem querer (ou de proposito) e veja as
// chaves do Mercado Pago, ou ligue/desligue "cobrar cartao online" por
// engano.
async function verificarSenhaPagamento(req, res) {
  try {
    const { senha } = req.body;
    if (!senha) return res.status(400).json({ erro: 'Informe a senha.' });

    const resultado = await query('SELECT senha_hash FROM estabelecimentos WHERE id = $1', [req.estabelecimentoId]);
    if (resultado.rows.length === 0) return res.status(404).json({ erro: 'Estabelecimento nao encontrado.' });

    const senhaCorreta = await bcrypt.compare(senha, resultado.rows[0].senha_hash);
    if (!senhaCorreta) return res.status(401).json({ valido: false, erro: 'Senha incorreta.' });

    res.json({ valido: true });
  } catch (error) {
    console.error('Erro ao verificar senha da tela de pagamento:', error);
    res.status(500).json({ erro: 'Erro interno.' });
  }
}

// ---------- Atendimento em mesa (app do garcom) ----------
// E o unico canal que manda pedido pra cozinha SEM pagamento antes (a mesa
// paga no fechamento da comanda). Por isso fica DESLIGADO por padrao e so o
// proprietario liga/desliga, confirmando a PROPRIA senha de login.
async function alternarAtendimentoMesa(req, res) {
  try {
    const { ativo, senha } = req.body;
    if (!senha) return res.status(400).json({ erro: 'Confirme a senha do proprietario para alterar essa configuracao.' });

    const resultado = await query('SELECT senha_hash FROM estabelecimentos WHERE id = $1', [req.estabelecimentoId]);
    if (resultado.rows.length === 0) return res.status(404).json({ erro: 'Estabelecimento nao encontrado.' });

    const senhaCorreta = await bcrypt.compare(senha, resultado.rows[0].senha_hash);
    if (!senhaCorreta) return res.status(401).json({ erro: 'Senha incorreta.' });

    await query('UPDATE estabelecimentos SET atendimento_mesa_ativo = $1 WHERE id = $2', [!!ativo, req.estabelecimentoId]);
    res.json({ atendimento_mesa_ativo: !!ativo });
  } catch (error) {
    console.error('Erro ao alterar atendimento em mesa:', error);
    res.status(500).json({ erro: 'Erro interno.' });
  }
}

async function alternarProtecaoSenhaPagamento(req, res) {
  try {
    const { ativo, senha } = req.body;
    if (!senha) return res.status(400).json({ erro: 'Confirme sua senha para alterar essa configuracao.' });

    const resultado = await query('SELECT senha_hash FROM estabelecimentos WHERE id = $1', [req.estabelecimentoId]);
    if (resultado.rows.length === 0) return res.status(404).json({ erro: 'Estabelecimento nao encontrado.' });

    const senhaCorreta = await bcrypt.compare(senha, resultado.rows[0].senha_hash);
    if (!senhaCorreta) return res.status(401).json({ erro: 'Senha incorreta.' });

    await query('UPDATE estabelecimentos SET pagamento_senha_protegida = $1 WHERE id = $2', [!!ativo, req.estabelecimentoId]);
    res.json({ mensagem: ativo ? 'Protecao por senha ativada.' : 'Protecao por senha desativada.' });
  } catch (error) {
    console.error('Erro ao alternar protecao por senha de pagamento:', error);
    res.status(500).json({ erro: 'Erro interno.' });
  }
}

// Dados cadastrais (KYC) do PROPRIO estabelecimento, so leitura. CPF/CNPJ
// aparecem SEM mascara aqui -- essa tela ja fica atras da senha de login
// do proprio lojista (ver verificarSenhaDadosLegais abaixo), entao nao ha
// necessidade de esconder digitos dele mesmo. A mascara (so 4 primeiros/
// ultimos digitos) fica reservada para o painel do admin supremo, que
// enxerga dados de QUALQUER loja e por isso precisa dessa protecao extra
// (ver painelController.buscarEstabelecimentoDetalhe). Se o lojista
// precisar corrigir algo aqui, deve falar com o suporte.
async function buscarMeusDadosLegais(req, res) {
  try {
    const resultado = await query(
      `SELECT nome, sobrenome, telefone, tipo_registro, cpf, cnpj,
              razao_social, nome_fantasia, cep, rua, numero, bairro, zona, cidade, uf
       FROM dados_legais WHERE estabelecimento_id = $1`,
      [req.estabelecimentoId]
    );

    if (resultado.rows.length === 0) {
      return res.status(404).json({ erro: 'Dados cadastrais nao encontrados.' });
    }

    res.json(resultado.rows[0]);
  } catch (error) {
    console.error('Erro ao buscar dados legais do estabelecimento:', error);
    res.status(500).json({ erro: 'Erro interno ao buscar os dados cadastrais.' });
  }
}

// Exige a senha de login do proprio dono para liberar a visualizacao dos
// dados cadastrais (CPF/CNPJ). Assim, funcionarios com acesso ao painel
// (mas sem a senha do dono) nao conseguem ver esses dados sensiveis.
async function verificarSenhaDadosLegais(req, res) {
  try {
    const { senha } = req.body;
    if (!senha) return res.status(400).json({ erro: 'Informe a senha.' });

    const resultado = await query('SELECT senha_hash FROM estabelecimentos WHERE id = $1', [req.estabelecimentoId]);
    if (resultado.rows.length === 0) return res.status(404).json({ erro: 'Estabelecimento nao encontrado.' });

    const senhaCorreta = await bcrypt.compare(senha, resultado.rows[0].senha_hash);
    if (!senhaCorreta) return res.status(401).json({ valido: false, erro: 'Senha incorreta.' });

    res.json({ valido: true });
  } catch (error) {
    console.error('Erro ao verificar senha dos dados legais:', error);
    res.status(500).json({ erro: 'Erro interno.' });
  }
}

module.exports = {
  buscarPorSlug,
  buscarMeuEstabelecimento,
  buscarContatoPublico,
  alternarAtendimentoMesa,
  atualizarConfiguracoes,
  uploadLogo,
  uploadLogoApps,
  uploadBanner,
  verificarSenhaPagamento,
  alternarProtecaoSenhaPagamento,
  buscarMeusDadosLegais,
  verificarSenhaDadosLegais
};
