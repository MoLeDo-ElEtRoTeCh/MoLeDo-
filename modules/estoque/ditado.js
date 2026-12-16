// ── ESTOQUE: cadastro falando (IA) ──
// Ex.: "tenho 3 turbinas do S20, 2 turbinas do X20, a turbina do X20 Max modelo D180".
// Toca no microfone do app (voz.js), fala, toca em "Pronto": a IA (mesmo Worker do app, só para o
// dono logado) separa as peças e já salva. Peça que já existe (mesmo código, ou mesmo nome e mesmo
// equipamento) só soma a quantidade. Aparece o resumo com "Desfazer" caso a IA tenha errado.
var _estDitadoItens=[];
var _estDitadoUltimo=null; // o que o último cadastro por voz fez, para desfazer

// rapido=true (v3.14): já começa a ouvir e cadastra sozinho quando você para de falar.
function abrirDitadoEstoque(rapido){
  if(estSoLeitura())return;
  if(_estVozLigada||_estVoz){_estVozProcessar=false;estVozParar();}
  var temVoz=estVozDisponivel();
  _estVozAuto=!!(rapido&&temVoz);
  openModal('<div class="modal-title">🎙️ Falar peças</div>'+
    '<div class="est-dica" style="margin-bottom:9px;">Fale do seu jeito, quantas quiser. Ex.: “Tenho 3 turbinas do S20, 2 turbinas do X20. A turbina do X20 Max, modelo D180. 4 escovas laterais do Roomba i3, gaveta 2.” Ao terminar, toque em Pronto: ele cadastra sozinho ou soma na peça que já existe.</div>'+
    (temVoz?'<button id="est-voz-btn" class="btn est-voz-btn" onclick="estVozAlternar()">🎙️ Tocar e falar</button>'+
      '<div id="est-voz-sinal" class="est-voz-sinal" style="display:none;">● Ouvindo… pode falar</div>':'')+
    '<textarea id="est-dit-in" class="form-input" style="min-height:110px;margin-top:8px;" placeholder="'+(temVoz?'O que você falar aparece aqui (dá para corrigir digitando)':'Use o microfone do teclado ou digite aqui...')+'"></textarea>'+
    '<div id="est-dit-status" class="est-dica" style="margin-top:7px;"></div>'+
    '<div class="modal-actions"><button class="btn btn-close" onclick="estVozParar();closeModal()">Cancelar</button><button class="btn btn-primary" onclick="estVozParar();processarDitadoEstoque()">✨ Cadastrar</button></div>');
  if(!temVoz)setTimeout(function(){var t=document.getElementById('est-dit-in');if(t)t.focus();},50);
  else if(_estVozAuto)setTimeout(function(){if(estVozTelaAberta()&&!_estVozLigada)estVozIniciar();},150);
}

function processarDitadoEstoque(){
  var el=document.getElementById('est-dit-in'),texto=el?el.value.trim():'';
  if(!texto){showToast('⚠️ Fale ou digite as peças primeiro.');return;}
  var e=estoqueDados();
  var cats=e.categorias.map(function(c){return {id:c.id,nome:c.nome};});
  var modelos=estoqueSugestoesModelos().slice(0,200);
  var system='Você organiza o estoque de peças de uma assistência técnica de robôs aspiradores e outros eletrônicos. '+
    'Do texto falado, extraia cada peça. Retorne APENAS JSON válido, sem markdown, neste formato: '+
    '{"pecas":[{"acao":"entrada","nome":"","categoria":"","codigo":"","compativeis":[],"quantidade":1,"local":"","especificacao":""}]}. '+
    'acao = "entrada" quando a peça chegou/entrou/tem; "saida" quando foi usada/tirada/substituída/saiu do estoque (ex.: "saiu a R do S40C", "usei uma turbina do X20"). '+
    'PAR: peça falada como "par" (ex.: "par de rodas do S40C") vira DOIS itens: "Roda esquerda (L)" e "Roda direita (R)", cada um com quantidade = número de pares. '+
    'Lado falado como "R", "direita", "L" ou "esquerda" vai no nome assim: "Roda direita (R)", "Roda esquerda (L)". '+
    'Regras: nome = nome curto da peça com inicial maiúscula, sem o modelo do equipamento (ex.: "Turbina", "Roda esquerda", "Escova lateral"). '+
    'categoria = o id de uma das categorias da lista (escolha a mais adequada; na dúvida use "cat-out"). '+
    'codigo = código/modelo da própria peça quando for falado (ex.: "modelo D180" -> "D180"); junte letras e números sem espaço e em maiúsculas (ex.: "BL 241 316 13" -> "BL24131613"); voltagem NÃO é código; se não falou, "". '+
    'especificacao = voltagem, potência, medida ou outro dado técnico falado (ex.: "DC 14.4 V" -> "DC 14,4V"); se não falou, "". '+
    'compativeis = modelos de equipamento citados para essa peça (ex.: ["X20 Max"]); escreva como na lista de modelos conhecidos quando for claramente o mesmo. '+
    'quantidade = número inteiro falado; se não falou quantidade, 1. local = gaveta/caixa se falada, senão "". '+
    'Cada combinação diferente de peça + equipamento + código é um item separado. Não invente nada que não foi falado. '+
    'Categorias: '+JSON.stringify(cats)+'. Modelos conhecidos: '+JSON.stringify(modelos);
  var st=document.getElementById('est-dit-status');if(st)st.textContent='⏳ Separando as peças...';
  chamarWorkerIA({system:system,input:texto})
  .then(function(r){return r.text().then(function(raw){if(!r.ok)throw new Error(raw.substring(0,220));try{var d=JSON.parse(raw);return d.text||raw;}catch(x){return raw;}});})
  .then(function(raw){
    var clean=String(raw||'').replace(/```json/gi,'').replace(/```/g,'').trim();
    var m=clean.match(/\{[\s\S]*\}/);if(!m)throw new Error('A IA não devolveu a lista. Tente falar de novo.');
    var d=JSON.parse(m[0]);
    var itens=(Array.isArray(d.pecas)?d.pecas:[]).map(estDitadoLimpar).filter(function(x){return x.nome;});
    if(!itens.length)throw new Error('Não achei nenhuma peça no texto.');
    _estDitadoItens=itens;
    salvarDitadoEstoque();
  })
  .catch(function(err){if(st)st.innerHTML='<span style="color:#ff6b6b;">⚠️ '+esc(err.message||'Erro ao separar')+'</span>';});
}

function estDitadoLimpar(x){
  x=x||{};
  var cat=estoqueCategoria(x.categoria)?x.categoria:'cat-out';
  if(!estoqueCategoria(cat))cat=(estoqueDados().categorias[0]||{}).id||'';
  var compat=(Array.isArray(x.compativeis)?x.compativeis:[]).map(function(s){return String(s||'').trim();}).filter(Boolean);
  var item={
    nome:String(x.nome||'').trim(),
    cat:cat,
    codigo:String(x.codigo||'').trim(),
    compat:compat,
    qtd:Math.max(1,Math.round(Number(x.quantidade)||1)),
    local:String(x.local||'').trim(),
    espec:String(x.especificacao||'').trim(),
    saida:String(x.acao||'').toLowerCase().indexOf('said')===0
  };
  // código: tira espaços de "BL 24131613" e deixa maiúsculo
  if(/\d/.test(item.codigo)&&/^[A-Za-z0-9 .\-\/]+$/.test(item.codigo))item.codigo=item.codigo.replace(/\s+/g,'').toUpperCase();
  var ex=estAcharPecaIgual(item);
  item.existenteId=ex?ex.id:null;
  return item;
}

// Peça igual = mesmo código; ou mesmo nome e (mesmo equipamento ou os dois sem equipamento).
function estAcharPecaIgual(item){
  var nome=estoqueNorm(item.nome),cod=estoqueNorm(item.codigo);
  var compat=item.compat.map(estoqueNorm);
  var pecas=estoqueDados().pecas;
  if(cod){
    var porCod=pecas.find(function(p){return estoqueNorm(p.codigo)===cod;});
    if(porCod)return porCod;
  }
  return pecas.find(function(p){
    if(estoqueNorm(p.nome)!==nome)return false;
    if(cod&&p.codigo&&estoqueNorm(p.codigo)!==cod)return false;
    var pc=(p.compat||[]).map(estoqueNorm);
    if(!pc.length&&!compat.length)return true;
    return compat.some(function(c){return pc.indexOf(c)!==-1;});
  })||null;
}

function salvarDitadoEstoque(){
  var e=estoqueDados(),agora=new Date().toISOString();
  var desfazer={novas:[],movs:[],antes:{}},resumo=[];
  var novasParaPesquisar=[];
  _estDitadoItens.forEach(function(it){
    // confere na hora: a mesma peça pode ter aparecido duas vezes na mesma fala
    var p=it.existenteId?estoquePeca(it.existenteId):estAcharPecaIgual(it);
    var m;
    if(it.saida){ // v3.15: baixa falada ("saiu a R do S40C")
      if(!p){resumo.push({erro:'Não achei no estoque: '+it.nome+(it.compat.length?' · '+it.compat.join(', '):'')});return;}
      m=estoqueMovimentar(p.id,-it.qtd,'saida',{origem:'fala'});
      if(m)desfazer.movs.push(m.id);
      resumo.push({p:p,qtd:it.qtd,saida:true});
      return;
    }
    if(p){
      if(!desfazer.antes[p.id]&&desfazer.novas.indexOf(p.id)===-1)desfazer.antes[p.id]={compat:(p.compat||[]).slice(),codigo:p.codigo,local:p.local,obs:p.obs,atualizado:p.atualizado};
      // junta os modelos novos e o código, sem apagar o que já tinha
      p.compat=p.compat||[];
      it.compat.forEach(function(x){if(!p.compat.some(function(y){return estoqueNorm(y)===estoqueNorm(x);}))p.compat.push(x);});
      if(!p.codigo&&it.codigo)p.codigo=it.codigo;
      if(!p.local&&it.local)p.local=it.local;
      if(it.espec&&estoqueNorm(p.obs||'').indexOf(estoqueNorm(it.espec))===-1)p.obs=(p.obs?p.obs+' · ':'')+it.espec;
      estBancoCompletar(p);estBancoAprender(p);
      p.atualizado=agora;
      m=estoqueMovimentar(p.id,it.qtd,'entrada',{origem:'fala'});
      var ja=resumo.find(function(r){return r.p===p&&!r.saida;});
      if(ja)ja.qtd+=it.qtd;else resumo.push({p:p,qtd:it.qtd,nova:false});
    }else{
      p={id:genId(),criado:agora,atualizado:agora,nome:it.nome,cat:it.cat,codigo:it.codigo,compat:it.compat.slice(),minimo:'',custo:'',preco:'',local:it.local,obs:it.espec||''};
      e.pecas.push(p);desfazer.novas.push(p.id);
      // v3.15: código conhecido no banco completa "serve em"; código novo vai para a pesquisa na internet
      var conhecido=estBancoCompletar(p);estBancoAprender(p);
      if(p.codigo&&(!conhecido||!(estBancoAchar(p.codigo)||{}).resumo))novasParaPesquisar.push(p.id);
      m=estoqueMovimentar(p.id,it.qtd,'inicial',{origem:'fala'});
      resumo.push({p:p,qtd:it.qtd,nova:true});
    }
    if(m)desfazer.movs.push(m.id);
  });
  _estDitadoItens=[];
  if(!resumo.length){showToast('⚠️ Nenhuma peça para salvar.');return;}
  desfazer.rodada=resumo.filter(function(r){return r.p&&!r.saida;}).map(function(r){return {pecaId:r.p.id,qtd:r.qtd};});
  desfazer.rodada.forEach(function(x){estRodadaSomar(x.pecaId,x.qtd);});
  _estDitadoUltimo=desfazer;
  saveDB();renderEstoque();
  mostrarResumoDitado(resumo);
  // pesquisa na internet as peças de código novo, uma de cada vez, sem travar a tela
  novasParaPesquisar.reduce(function(prom,id){return prom.then(function(){return estPesquisarPeca(id,true);});},Promise.resolve())
  .then(function(){resumo.forEach(function(r){if(r.p&&!r.saida)estAgendarPublicacao(r.p.id);});});
}

function mostrarResumoDitado(resumo){
  var linhas=resumo.map(function(r){
    if(r.erro)return '<div class="est-conf"><div class="est-conf-topo"><span class="est-conf-tag erro">⚠️</span> '+esc(r.erro)+'</div></div>';
    var p=r.p;
    if(r.saida)return '<div class="est-conf">'+
      '<div class="est-conf-topo"><span class="est-conf-tag saida">➖ Saiu</span> <b>'+esc(p.nome)+'</b>'+((p.compat||[]).length?' · '+esc(p.compat.join(', ')):'')+'</div>'+
      '<div class="est-dica">−'+r.qtd+' → agora tem <b>'+estoqueQtd(p.id)+'</b>'+esc(estAvisoOutroLado(p))+'</div>'+
    '</div>';
    return '<div class="est-conf">'+
      '<div class="est-conf-topo"><span class="est-conf-tag '+(r.nova?'nova':'soma')+'">'+(r.nova?'🆕 Nova':'➕ Somou')+'</span> '+
      '<b>'+esc(p.nome)+'</b>'+((p.compat||[]).length?' · '+esc(p.compat.join(', ')):'')+(p.codigo?' · 🏷️ '+esc(p.codigo):'')+'</div>'+
      '<div class="est-dica">+'+r.qtd+' → agora tem <b>'+estoqueQtd(p.id)+'</b> · '+esc(estoqueNomeCategoria(p.cat))+(p.obs?' · '+esc(p.obs):'')+'</div>'+
    '</div>';
  }).join('');
  openModal('<div class="modal-title">✅ Estoque atualizado</div>'+linhas+
    '<div class="est-dica" style="margin:6px 0 2px;">Para completar custo, preço ou gaveta, toque na peça na lista.</div>'+
    '<div class="modal-actions"><button class="btn btn-del" onclick="desfazerDitadoEstoque()">↩️ Desfazer</button><button class="btn btn-cyan" onclick="abrirDitadoEstoque(true)">🎙️ Falar outra</button><button class="btn btn-primary" onclick="closeModal()">OK</button></div>');
}

// Volta tudo que o último cadastro por voz fez (peças novas, quantidades e modelos acrescentados).
function desfazerDitadoEstoque(){
  var d=_estDitadoUltimo;if(!d){closeModal();return;}
  var e=estoqueDados();
  e.movs=e.movs.filter(function(m){return d.movs.indexOf(m.id)===-1;});
  e.pecas=e.pecas.filter(function(p){return d.novas.indexOf(p.id)===-1;});
  Object.keys(d.antes).forEach(function(id){
    var p=estoquePeca(id),a=d.antes[id];if(!p)return;
    p.compat=a.compat;p.codigo=a.codigo;p.local=a.local;p.obs=a.obs;p.atualizado=a.atualizado;
  });
  (d.rodada||[]).forEach(function(x){estRodadaTirar(x.pecaId,x.qtd);});
  _estDitadoUltimo=null;
  saveDB();closeModal();renderEstoque();showToast('↩️ Desfeito.');
}

// ── v3.14: "Desta desmontagem" ──
// Toda peça que entra falando vai para esta lista (fica salva no aparelho).
// No final: marca o que quer e manda tudo de uma vez para a etiqueta Zebra.
var EST_RODADA_CHAVE='moledo_est_rodada';
function estRodadaLer(){try{var r=JSON.parse(localStorage.getItem(EST_RODADA_CHAVE)||'[]');return Array.isArray(r)?r:[];}catch(e){return [];}}
function estRodadaGravar(r){try{localStorage.setItem(EST_RODADA_CHAVE,JSON.stringify(r));}catch(e){}}
// Só as que ainda existem no estoque.
function estRodadaPecas(){return estRodadaLer().filter(function(x){return x&&estoquePeca(x.pecaId);});}
function estRodadaSomar(pecaId,qtd){
  var r=estRodadaLer(),ja=r.find(function(x){return x.pecaId===pecaId;});
  if(ja)ja.qtd+=qtd;else r.push({pecaId:pecaId,qtd:qtd,marcada:true});
  estRodadaGravar(r);
}
function estRodadaTirar(pecaId,qtd){
  var r=estRodadaLer(),ja=r.find(function(x){return x.pecaId===pecaId;});
  if(!ja)return;
  ja.qtd-=qtd;
  if(ja.qtd<=0)r=r.filter(function(x){return x!==ja;});
  estRodadaGravar(r);
}
function estRodadaBarraHTML(){
  if(estSoLeitura())return '';
  var r=estRodadaPecas();if(!r.length)return '';
  var un=r.reduce(function(s,x){return s+x.qtd;},0);
  return '<div class="est-rodada" onclick="abrirRodadaEstoque()">🧾 <b>Desta desmontagem:</b> '+r.length+' peça'+(r.length===1?'':'s')+' ('+un+' un.)<span>🏷️ Imprimir etiquetas</span></div>';
}
function abrirRodadaEstoque(){
  var r=estRodadaPecas();
  if(!r.length){showToast('Nenhuma peça nesta desmontagem.');renderEstoque();return;}
  var linhas=r.map(function(x){
    var p=estoquePeca(x.pecaId);
    return '<div class="est-rodada-item">'+
      '<label><input type="checkbox" '+(x.marcada!==false?'checked':'')+' onchange="estRodadaMarcar(\''+x.pecaId+'\',this.checked)"> '+
      '<b>'+esc(p.nome)+'</b>'+((p.compat||[]).length?' · '+esc(p.compat.join(', ')):'')+(p.codigo?' · 🏷️ '+esc(p.codigo):'')+'</label>'+
      '<div class="est-rodada-qtd"><button class="btn btn-close" onclick="estRodadaCopias(\''+x.pecaId+'\',-1)">−</button>'+
      '<b id="est-rod-c-'+x.pecaId+'">'+estRodadaCopiasDe(x)+'</b><button class="btn btn-close" onclick="estRodadaCopias(\''+x.pecaId+'\',1)">+</button></div>'+
    '</div>';
  }).join('');
  openModal('<div class="modal-title">🧾 Desta desmontagem</div>'+
    '<div class="est-dica" style="margin-bottom:8px;">Marque as peças e quantas etiquetas de cada. Já vem 1 etiqueta por unidade que entrou.</div>'+
    linhas+
    '<div class="modal-actions">'+
      '<button class="btn btn-del" onclick="limparRodadaEstoque()">🧹 Limpar lista</button>'+
      '<button class="btn btn-close" onclick="closeModal()">Fechar</button>'+
      '<button class="btn btn-primary" onclick="imprimirRodadaEstoque()">🖨️ Imprimir marcadas</button>'+
    '</div>');
}
function estRodadaCopiasDe(x){return x.copias!=null?x.copias:Math.min(20,Math.max(1,x.qtd));}
function estRodadaMarcar(id,v){var r=estRodadaLer(),x=r.find(function(y){return y.pecaId===id;});if(x){x.marcada=!!v;estRodadaGravar(r);}}
function estRodadaCopias(id,d){
  var r=estRodadaLer(),x=r.find(function(y){return y.pecaId===id;});if(!x)return;
  x.copias=Math.max(1,Math.min(20,estRodadaCopiasDe(x)+d));estRodadaGravar(r);
  var el=document.getElementById('est-rod-c-'+id);if(el)el.textContent=x.copias;
}
function limparRodadaEstoque(){
  if(!confirm('Limpar a lista desta desmontagem? (as peças continuam no estoque)'))return;
  estRodadaGravar([]);closeModal();renderEstoque();
}
// Lista pronta para a impressão em lote: [{pecaId, copias}]
function estRodadaParaImprimir(){
  return estRodadaPecas().filter(function(x){return x.marcada!==false;}).map(function(x){return {pecaId:x.pecaId,copias:estRodadaCopiasDe(x)};});
}
function imprimirRodadaEstoque(){
  var lista=estRodadaParaImprimir();
  if(!lista.length){showToast('⚠️ Marque pelo menos uma peça.');return;}
  if(typeof estEtqImprimirLote!=='function'){showToast('🏷️ A impressão em lote da Zebra chega na próxima versão. A lista fica guardada.',6000);return;}
  estEtqImprimirLote(lista);
}
