// ── ESTOQUE: ficha da peça (tudo que precisa saber) ──
// Esta é a tela que o QR Code da etiqueta Zebra da peça abre (#peca=id, v3.14).
function abrirFichaPeca(id){
  var p=estoquePeca(id);if(!p){showToast('⚠️ Peça não encontrada.');return;}
  var qtd=estoqueQtd(p.id),min=Number(p.minimo)||0;
  var cls=qtd<=0?'zero':(min&&qtd<=min?'baixo':'ok');
  function linha(rot,val){return val?'<div class="est-ficha-linha"><span>'+rot+'</span><b>'+val+'</b></div>':'';}
  var compat=(p.compat||[]).map(function(m){return '<span class="est-chip est-chip-ro">'+esc(m)+'</span>';}).join('');
  openModal('<div class="modal-title">📦 '+esc(p.nome)+'</div>'+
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
    (compat?'<div class="form-label" style="margin-top:10px;">Serve nos equipamentos</div><div class="est-ficha-compat">'+compat+'</div>':'')+
    (p.obs?'<div class="form-label" style="margin-top:10px;">Observação</div><div class="est-ficha-obs">'+esc(p.obs)+'</div>':'')+
    '<div class="modal-actions">'+
      '<button class="btn btn-close" onclick="closeModal()">Fechar</button>'+
      '<button class="btn btn-primary" onclick="abrirEtiquetaPeca(\''+p.id+'\')">🏷️ Etiqueta</button>'+
      (estSoLeitura()?'':'<button class="btn btn-cyan" onclick="abrirCadastroPeca(\''+p.id+'\')">✏️ Editar</button>')+
    '</div>');
}
