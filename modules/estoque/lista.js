// ── ESTOQUE: tela principal (lista por categoria + busca) ──
var _estBusca='';
var _estCatFiltro='todas';

function renderEstoque(){
  var el=document.getElementById('estoque-ui');if(!el)return;
  var e=estoqueDados();
  var cats=e.categorias;
  var topo='<div class="est-topo">'+
      '<div class="est-cod-linha"><input id="est-busca" class="form-input" type="search" placeholder="🔍 Buscar: peça, código, modelo, gaveta" value="'+esc(_estBusca)+'" oninput="estBuscar(this.value)" autocomplete="off">'+
      '<button class="btn btn-close" onclick="estBuscarPorQR()" title="Ler o QR da peça">📷</button></div>'+
    '</div>'+
    (estSoLeitura()?'':'<button class="btn est-voz-rapido" onclick="abrirDitadoEstoque(true)">🎙️ Falar peça<span>toque, fale e pronto: cadastra sozinho</span></button>'+
    estRodadaBarraHTML()+
    '<div class="est-acoes">'+
      '<button class="btn btn-cyan" onclick="abrirCadastroPeca()">➕ Nova peça</button>'+
      '<button class="btn btn-primary" onclick="abrirDitadoEstoque()">📝 Ditar várias</button>'+
      '<button class="btn btn-close" onclick="abrirCategoriasEstoque()">🗂️ Categorias</button>'+
    '</div>')+
    '<div class="est-filtros">'+
      '<button class="est-filtro'+(_estCatFiltro==='todas'?' sel':'')+'" onclick="estFiltrarCat(\'todas\')">Todas</button>'+
      cats.map(function(c){
        return '<button class="est-filtro'+(_estCatFiltro===c.id?' sel':'')+'" onclick="estFiltrarCat(\''+c.id+'\')">'+esc(c.nome)+'</button>';
      }).join('')+
    '</div>'+
    '<div id="est-lista"></div>';
  el.innerHTML=topo;
  renderEstoqueLista();
}

function estBuscar(v){_estBusca=v||'';renderEstoqueLista();}

function estFiltrarCat(id){_estCatFiltro=id;renderEstoque();}

function estPecaCombina(p,q){
  if(!q)return true;
  var alvo=[p.nome,p.codigo,p.local,p.obs,estoqueNomeCategoria(p.cat)].concat(p.compat||[]).concat(p.codigos||[]).concat(p.qrs||[]).map(estoqueNorm).join(' | ');
  return q.split(' ').every(function(parte){return alvo.indexOf(parte)!==-1;});
}

function renderEstoqueLista(){
  var el=document.getElementById('est-lista');if(!el)return;
  var e=estoqueDados(),q=estoqueNorm(_estBusca);
  var pecas=e.pecas.filter(function(p){return (_estCatFiltro==='todas'||p.cat===_estCatFiltro)&&estPecaCombina(p,q);});
  if(!e.pecas.length){
    el.innerHTML='<div class="empty-state"><div class="empty-icon">📦</div><p>Nenhuma peça cadastrada ainda.'+(estSoLeitura()?'':'<br>Toque em ➕ Nova peça ou 🎙️ Falar peças.')+'</p></div>';return;
  }
  if(!pecas.length){el.innerHTML='<div class="empty-state"><div class="empty-icon">🔍</div><p>Nenhuma peça encontrada.</p></div>';return;}
  // Agrupa na ordem das categorias; peça com categoria apagada vai para o fim.
  var grupos=[],porCat={};
  pecas.forEach(function(p){var k=estoqueCategoria(p.cat)?p.cat:'_sem';(porCat[k]=porCat[k]||[]).push(p);});
  e.categorias.forEach(function(c){if(porCat[c.id])grupos.push({nome:c.nome,itens:porCat[c.id]});});
  if(porCat._sem)grupos.push({nome:'🔩 Sem categoria',itens:porCat._sem});
  el.innerHTML=grupos.map(function(g){
    g.itens.sort(function(a,b){return String(a.nome).localeCompare(String(b.nome),'pt-BR');});
    var total=g.itens.reduce(function(s,p){return s+estoqueQtd(p.id);},0);
    return '<div class="section-title">'+esc(g.nome)+' <span class="est-cat-cont">'+g.itens.length+' peça'+(g.itens.length===1?'':'s')+' · '+total+' un.</span></div>'+
      g.itens.map(estCardPeca).join('');
  }).join('');
}

function estCardPeca(p){
  var qtd=estoqueQtd(p.id),min=Number(p.minimo)||0;
  var cls=qtd<=0?'zero':(min&&qtd<=min?'baixo':'ok');
  var compat=(p.compat||[]).slice(0,6).map(function(m){return '<span class="est-mini-chip">'+esc(m)+'</span>';}).join('')+((p.compat||[]).length>6?'<span class="est-mini-chip">+'+((p.compat||[]).length-6)+'</span>':'');
  return '<div class="card est-card" onclick="abrirFichaPeca(\''+p.id+'\')">'+
    '<div class="est-card-linha">'+
      '<div class="est-card-info">'+
        '<div class="est-card-nome">'+esc(p.nome)+'</div>'+
        '<div class="est-card-sub">'+
          (p.codigo?'🏷️ '+esc(p.codigo)+'  ':'')+
          (p.local?'📍 '+esc(p.local)+'  ':'')+
          (p.preco!==''&&p.preco!=null?'💰 '+estoqueFmtValor(p.preco):'')+
        '</div>'+
        (estForaHTML(p)?'<div class="est-fora">'+estForaHTML(p)+'</div>':'')+
        (compat?'<div class="est-card-compat">'+compat+'</div>':'')+
      '</div>'+
      '<div class="est-qtd '+cls+'"><div class="est-qtd-num">'+qtd+'</div><div class="est-qtd-un">'+(cls==='zero'?'zerado':cls==='baixo'?'baixo':'un.')+'</div></div>'+
    '</div>'+
  '</div>';
}
