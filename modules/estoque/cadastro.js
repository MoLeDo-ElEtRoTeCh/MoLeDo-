// ── ESTOQUE: cadastrar / editar / apagar peça ──
var _estEditId=null;

function abrirCadastroPeca(id){
  if(estSoLeitura())return;
  var e=estoqueDados(),p=id?estoquePeca(id):null;
  _estEditId=p?p.id:null;
  var catSel=p?p.cat:(_estCatFiltro!=='todas'?_estCatFiltro:(e.categorias[0]?e.categorias[0].id:''));
  var opcoes=e.categorias.map(function(c){return '<option value="'+c.id+'"'+(c.id===catSel?' selected':'')+'>'+esc(c.nome)+'</option>';}).join('');
  var qtdAtual=p?estoqueQtd(p.id):0;
  function v(x){return x==null?'':esc(String(x));}
  openModal('<div class="modal-title">'+(p?'✏️ Editar peça':'➕ Nova peça')+'</div>'+
    '<div class="form-group"><label class="form-label">Nome da peça *</label><input id="est-f-nome" class="form-input" placeholder="Ex.: Turbina, Roda esquerda, Bateria 14.4V" value="'+v(p&&p.nome)+'"></div>'+
    '<div class="form-group"><label class="form-label">Categoria</label><select id="est-f-cat" class="form-input">'+opcoes+'</select></div>'+
    '<div class="form-group"><label class="form-label">Código / modelo da peça</label><div class="est-cod-linha"><input id="est-f-codigo" class="form-input" placeholder="Ex.: D180, CC102 (o que vem escrito na peça)" value="'+v(p&&p.codigo)+'" onchange="estCadastroAposCodigo()"><button type="button" class="btn btn-close" onclick="estLerCodigoImpresso()" title="Ler o código pela câmera">📷</button></div></div>'+
    '<div class="form-group"><label class="form-label">Serve nos equipamentos</label>'+
      estTagsHTML('est-f-compat',p?p.compat:[],'Digite o modelo e aperte Enter',estoqueSugestoesModelos)+
      '<div class="est-dica">Toque no × para tirar um modelo que não serve.</div></div>'+
    '<div class="est-grid2">'+
      '<div class="form-group"><label class="form-label">'+(p?'Quantidade (hoje: '+qtdAtual+')':'Quantidade')+'</label><input id="est-f-qtd" class="form-input" type="number" inputmode="numeric" min="0" step="1" value="'+qtdAtual+'"></div>'+
      '<div class="form-group"><label class="form-label">Mínimo (avisa)</label><input id="est-f-min" class="form-input" type="number" inputmode="numeric" min="0" step="1" value="'+v(p?p.minimo:'')+'" placeholder="0"></div>'+
      '<div class="form-group"><label class="form-label">Custo (R$)</label><input id="est-f-custo" class="form-input" type="number" inputmode="decimal" min="0" step="0.01" value="'+v(p?p.custo:'')+'"></div>'+
      '<div class="form-group"><label class="form-label">Preço de venda (R$)</label><input id="est-f-preco" class="form-input" type="number" inputmode="decimal" min="0" step="0.01" value="'+v(p?p.preco:'')+'"></div>'+
    '</div>'+
    '<div class="est-grid2">'+
      '<div class="form-group"><label class="form-label">🌎 Preço lá fora (R$)</label><input id="est-f-pfora" class="form-input" type="number" inputmode="decimal" min="0" step="0.01" value="'+v(p?p.precoFora:'')+'" placeholder="AliExpress, Alibaba…"></div>'+
      '<div class="form-group"><label class="form-label">Link do anúncio</label><input id="est-f-lfora" class="form-input" type="url" inputmode="url" value="'+v(p&&p.linkFora)+'" placeholder="https://…"></div>'+
    '</div>'+
    '<div class="form-group"><label class="form-label">Local / gaveta</label><input id="est-f-local" class="form-input" placeholder="Ex.: Gaveta 3, Caixa azul" value="'+v(p&&p.local)+'"></div>'+
    '<div class="form-group"><label class="form-label">Observação</label><textarea id="est-f-obs" class="form-input" placeholder="Opcional">'+v(p&&p.obs)+'</textarea></div>'+
    '<div class="form-group"><label class="form-label" style="display:flex;justify-content:space-between;align-items:center;gap:8px;">👤 Explicação para o cliente (QR da peça)<button type="button" class="btn btn-close" style="padding:4px 10px;font-size:12px;" onclick="estRefazerDescCampo()">🔄 Refazer</button></label><textarea id="est-f-desc" class="form-input" placeholder="Deixe vazio: a IA escreve sozinha">'+v(p&&p.descCliente)+'</textarea></div>'+
    '<div class="modal-actions">'+
      (p?'<button class="btn btn-del" onclick="apagarPeca(\''+p.id+'\')">🗑️ Apagar</button>':'')+
      '<button class="btn btn-close" onclick="closeModal()">Cancelar</button>'+
      '<button class="btn btn-primary" onclick="salvarPeca()">💾 Salvar</button>'+
    '</div>');
  setTimeout(function(){var n=document.getElementById('est-f-nome');if(n&&!p)n.focus();},50);
}

function estNumCampo(id){
  var el=document.getElementById(id);if(!el||el.value==='')return '';
  var n=Number(String(el.value).replace(',','.'));return isNaN(n)?'':n;
}

function salvarPeca(){
  if(estSoLeitura())return;
  var nome=(document.getElementById('est-f-nome').value||'').trim();
  if(!nome){showToast('⚠️ Coloque o nome da peça.');return;}
  var e=estoqueDados(),agora=new Date().toISOString();
  var p=_estEditId?estoquePeca(_estEditId):null;
  var novo=!p;
  if(novo){p={id:genId(),criado:agora};e.pecas.push(p);}
  p.nome=nome;
  p.cat=document.getElementById('est-f-cat').value;
  p.codigo=(document.getElementById('est-f-codigo').value||'').trim();
  p.compat=estTagsValor('est-f-compat');
  p.minimo=estNumCampo('est-f-min');
  p.custo=estNumCampo('est-f-custo');
  p.preco=estNumCampo('est-f-preco');
  p.precoFora=estNumCampo('est-f-pfora');
  p.linkFora=(document.getElementById('est-f-lfora').value||'').trim();
  p.local=(document.getElementById('est-f-local').value||'').trim();
  p.obs=(document.getElementById('est-f-obs').value||'').trim();
  var dEl=document.getElementById('est-f-desc');
  if(dEl){var dNova=(dEl.value||'').trim();if(dNova!==(p.descCliente||'')){
    var auto=dNova&&dNova===dEl.getAttribute('data-auto'); // veio do 🔄 Refazer sem mexer
    p.descCliente=dNova;p.descManual=!!dNova&&!auto;p.descAuto=!!auto;}}
  p.atualizado=agora;
  // Quantidade: grava a diferença como movimento (cadastro inicial ou ajuste).
  var qNova=estNumCampo('est-f-qtd');
  if(qNova!==''){
    qNova=Math.max(0,Math.round(qNova));
    var dif=qNova-estoqueQtd(p.id);
    if(dif)estoqueMovimentar(p.id,dif,novo?'inicial':'ajuste');
  }
  // v3.15: banco de códigos completa e aprende; código novo vai para a pesquisa na internet
  var conhecido=estBancoCompletar(p);estBancoAprender(p);
  var pesquisar=!!(p.codigo&&!p.pesquisa&&(!conhecido||!(estBancoAchar(p.codigo)||{}).resumo));
  saveDB();closeModal();renderEstoque();
  showToast(novo?'📦 Peça cadastrada!':'💾 Peça atualizada!');
  if(pesquisar)estPesquisarPeca(p.id,true).then(function(){estAgendarPublicacao(p.id);});
  else estAgendarPublicacao(p.id);
}

function apagarPeca(id){
  if(estSoLeitura())return;
  var p=estoquePeca(id);if(!p)return;
  if(!confirm('Apagar a peça "'+p.nome+'" e o histórico dela?'))return;
  var e=estoqueDados();
  e.pecas=e.pecas.filter(function(x){return x.id!==id;});
  estDespublicarPeca(id);
  e.movs=e.movs.filter(function(m){return m.pecaId!==id;});
  saveDB();closeModal();renderEstoque();showToast('🗑️ Peça apagada.');
}
