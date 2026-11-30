// ===================================================================
// Botao "voltar" do celular / do navegador DENTRO do app.
// Caminho no projeto: frontend/js/voltar-celular.js
// ---------------------------------------------------------------
// Problema: o app troca de tela/aba/janela sem mudar de pagina, entao o
// navegador so tem UMA entrada de historico -- ao apertar "voltar" no
// celular ele saia do site. Aqui cada janela/tela/aba aberta ganha a sua
// entrada de historico; o "voltar" fecha a ultima aberta (ou volta pra aba
// anterior) e so sai do site quando nao ha mais nada pra voltar.
//
// Uso:
//   VoltarCelular.empilhar(id, aoVoltar)  -> ao ABRIR uma janela/tela.
//        aoVoltar() e a funcao que FECHA essa janela/tela.
//   VoltarCelular.fechar(id)              -> quando o proprio app fecha (botao X/Voltar).
//   VoltarCelular.observarModais(seletor) -> faz o acima sozinho pra modais que
//        abrem/fecham pela classe "oculto".
//   VoltarCelular.configurarAbas(mostrar) / registrarAba(nome) -> abas do painel.
// ===================================================================
(function () {
  const pilha = [];        // janelas/telas abertas, a ultima e a do topo
  let ignorarPops = 0;     // popstates provocados pelo proprio app (nao sao o "voltar" do usuario)
  const abas = { atual: null, mostrar: null };

  function empilhar(id, aoVoltar) {
    if (pilha.some(e => e.id === id)) return;
    history.pushState({ vcPilha: id }, '');
    pilha.push({ id, aoVoltar });
  }

  // O app fechou sozinho (botao X, Voltar, salvar...). Remove a entrada e
  // tudo que estava empilhado acima dela, e consome as entradas do historico.
  function fechar(id) {
    const i = pilha.findIndex(e => e.id === id);
    if (i === -1) return;
    const quantas = pilha.length - i;
    pilha.splice(i);
    ignorarPops++;
    history.go(-quantas);
  }

  function configurarAbas(mostrar) { abas.mostrar = mostrar; }

  // Chamado a cada troca de aba feita pelo usuario. A primeira aba apenas
  // "marca" a entrada atual (nao cria uma entrada extra).
  function registrarAba(nome) {
    if (abas.atual === nome) return;
    if (abas.atual === null) history.replaceState({ vcAba: nome }, '');
    else history.pushState({ vcAba: nome }, '');
    abas.atual = nome;
  }

  window.addEventListener('popstate', (evento) => {
    if (ignorarPops > 0) { ignorarPops--; return; }
    if (pilha.length > 0) {
      const topo = pilha.pop();
      try { topo.aoVoltar(); } catch (erro) { console.error('Erro ao voltar:', erro); }
      return;
    }
    if (evento.state && evento.state.vcAba && abas.mostrar) {
      abas.atual = evento.state.vcAba;
      abas.mostrar(evento.state.vcAba);
    }
  });

  // Fecha um elemento de janela usando o proprio botao de fechar dele (assim
  // roda a mesma limpeza do app: parar camera, cancelar Pix etc.).
  function fecharElemento(el, botoesFechar) {
    const seletorProprio = botoesFechar && el.id && botoesFechar[el.id];
    const botao = (seletorProprio && document.querySelector(seletorProprio))
      || el.querySelector('[data-fechar-modal], [data-fechar-modal-admin], .modal__fechar, .modal-admin__fechar');
    if (botao) botao.click();
    if (!el.classList.contains('oculto')) el.classList.add('oculto');
  }

  // opcoes.botoesFechar: { idDaJanela: 'seletor do botao que fecha ela' } --
  // pra janelas cujo fechar tem limpeza propria (ex: cancelar Pix).
  function observarModais(seletor, opcoes) {
    const botoesFechar = (opcoes && opcoes.botoesFechar) || null;
    let seq = 0;
    const idDe = (el) => el.id || el.__vcId || (el.__vcId = 'modal-' + (++seq));
    const verificar = (el) => {
      if (!el.classList.contains('oculto')) empilhar(idDe(el), () => fecharElemento(el, botoesFechar));
      else fechar(idDe(el));
    };
    document.querySelectorAll(seletor).forEach((el) => {
      new MutationObserver(() => verificar(el)).observe(el, { attributes: true, attributeFilter: ['class'] });
      if (!el.classList.contains('oculto')) verificar(el);
    });
  }

  window.VoltarCelular = { empilhar, fechar, configurarAbas, registrarAba, observarModais };
})();
