// ── ESTOQUE: ficha da peça (tudo que precisa saber) ──
// Esta é a tela que o QR Code da etiqueta Zebra da peça abre (#peca=id, v3.14).
function abrirFichaPeca(id){
  var p=estoquePeca(id);if(!p){showToast('⚠️ Peça não encontrada.');return;}
  var qtd=estoqueQtd(p.id),min=Number(p.minimo)||0;
  var cls=qtd<=0?'zero':(min&&qtd<=min?'baixo':'ok');
  function linha(rot,val){return val?'<div class="est-ficha-linha"><span>'+rot+'</span><b>'+val+'</b></div>':'';}
  // v3.15: modelo com "?" = ainda não testado; toque para confirmar.
  var compat=(p.compat||[]).map(function(m,i){
    var duv=estModeloDuvida(m);
    return '<span class="est-chip est-chip-ro'+(duv?' duvida':'')+'"'+(duv&&!estSoLeitura()?' onclick="estConfirmarModelo(\''+p.id+'\','+i+')" title="Toque para confirmar que serve"':'')+'>'+esc(m)+'</span>';
  }).join('');
  var lado=estLadoPeca(p);
  openModal('<div class="modal-title" id="est-ficha-'+p.id+'">📦 '+esc(p.nome)+'</div>'+
    '<div class="est-ficha-topo">'+
      '<div class="est-qtd grande '+cls+'"><div class="est-qtd-num">'+qtd+'</div><div class="est-qtd-un">em estoque</div></div>'+
      '<div class="est-ficha-dados">'+
        linha('Categoria',esc(estoqueNomeCategoria(p.cat)))+
        linha('Código',esc(p.codigo))+
        linha('Local',esc(p.local))+
        linha('Mínimo',min?String(min):'')+
      '</div>'+
    '</div>'+
    '<div class="est-ficha-valores">'+
      linha('Custo',p.custo!==''&&p.custo!=null?estoqueFmtValor(p.custo):'')+
      linha('Preço de venda',p.preco!==''&&p.preco!=null?estoqueFmtValor(p.preco):'')+
      linha('🌎 Preço lá fora',p.precoFora!==''&&p.precoFora!=null?estoqueFmtValor(p.precoFora):'')+
    '</div>'+
    (estLinkSeguro(p.linkFora)?'<div class="est-fora" style="margin-top:6px;">🌎 <a href="'+esc(estLinkSeguro(p.linkFora))+'" target="_blank" rel="noopener noreferrer">Ver anúncio lá fora</a></div>':'')+
    (lado&&lado.par?'<div class="est-dica" style="margin-top:8px;">↔️ O outro lado ('+esc(lado.par.nome)+') tem <b>'+estoqueQtd(lado.par.id)+'</b></div>':'')+
    (compat?'<div class="form-label" style="margin-top:10px;">Serve nos equipamentos</div><div class="est-ficha-compat">'+compat+'</div>'+
      ((p.compat||[]).some(estModeloDuvida)?'<div class="est-dica">"?" = achado na internet, ainda não testado. Toque no modelo para confirmar que serviu.</div>':''):'')+
    ((p.qrs||[]).length?'<div class="est-dica" style="margin-top:6px;word-break:break-all;">📷 QR: '+p.qrs.map(function(q){return esc(q.slice(0,60));}).join(' · ')+'</div>':'')+
    estPesquisaHTML(p)+
    estLinksMercadosHTML(p)+
    (estSoLeitura()?'':'<div class="est-ficha-acoes">'+
      '<button class="btn btn-close" onclick="estUsarUma(\''+p.id+'\')">➖ Usei 1</button>'+
      '<button class="btn btn-close" onclick="estLerQRDaPeca(\''+p.id+'\')">📷 QR da peça</button>'+
      '<button class="btn btn-close" onclick="estPesquisarPeca(\''+p.id+'\')">🌐 Pesquisar (IA)</button>'+
      '<button class="btn btn-close" onclick="estVerFichaCliente(\''+p.id+'\')">👤 Ver como cliente</button>'+
    '</div>')+
    (p.obs?'<div class="form-label" style="margin-top:10px;">Observação</div><div class="est-ficha-obs">'+esc(p.obs)+'</div>':'')+
    '<div class="modal-actions">'+
      '<button class="btn btn-close" onclick="closeModal()">Fechar</button>'+
      '<button class="btn btn-primary" onclick="abrirEtiquetaPeca(\''+p.id+'\')">🏷️ Etiqueta</button>'+
      (estSoLeitura()?'':'<button class="btn btn-cyan" onclick="abrirCadastroPeca(\''+p.id+'\')">✏️ Editar</button>')+
    '</div>');
  estAgendarPublicacao(p.id); // v3.15: mantém a ficha do cliente (QR) atualizada
}

// v3.15: dar baixa manual de 1 (peça usada). Em peça com lado (L/R), avisa quanto sobrou do outro lado.
function estUsarUma(id){
  if(estSoLeitura())return;
  var p=estoquePeca(id);if(!p)return;
  var q=estoqueQtd(p.id);
  if(q<=0&&!confirm('Esta peça está zerada no estoque. Dar baixa mesmo assim?'))return;
  estoqueMovimentar(p.id,-1,'saida',{origem:'ficha'});
  saveDB();renderEstoque();abrirFichaPeca(p.id);
  showToast('➖ Baixa de 1: '+p.nome+' (agora '+estoqueQtd(p.id)+')'+estAvisoOutroLado(p),7000);
}
