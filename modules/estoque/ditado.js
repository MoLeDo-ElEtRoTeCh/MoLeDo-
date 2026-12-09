// ── ESTOQUE: cadastro falando (IA) ──
// Ex.: "tenho 3 turbinas do S20, 2 turbinas do X20, a turbina do X20 Max modelo D180".
// Toca no microfone do app (voz.js), fala, toca em "Pronto": a IA (mesmo Worker do app, só para o
// dono logado) separa as peças e já salva. Peça que já existe (mesmo código, ou mesmo nome e mesmo
// equipamento) só soma a quantidade. Aparece o resumo com "Desfazer" caso a IA tenha errado.
var _estDitadoItens=[];
var _estDitadoUltimo=null; // o que o último cadastro por voz fez, para desfazer

function abrirDitadoEstoque(){
  if(estSoLeitura())return;
  if(_estVozLigada||_estVoz){_estVozProcessar=false;estVozParar();}
  var temVoz=estVozDisponivel();
  openModal('<div class="modal-title">🎙️ Falar peças</div>'+
    '<div class="est-dica" style="margin-bottom:9px;">Fale do seu jeito, quantas quiser. Ex.: “Tenho 3 turbinas do S20, 2 turbinas do X20. A turbina do X20 Max, modelo D180. 4 escovas laterais do Roomba i3, gaveta 2.” Ao terminar, toque em Pronto: ele cadastra sozinho ou soma na peça que já existe.</div>'+
    (temVoz?'<button id="est-voz-btn" class="btn est-voz-btn" onclick="estVozAlternar()">🎙️ Tocar e falar</button>'+
      '<div id="est-voz-sinal" class="est-voz-sinal" style="display:none;">● Ouvindo… pode falar</div>':'')+
    '<textarea id="est-dit-in" class="form-input" style="min-height:110px;margin-top:8px;" placeholder="'+(temVoz?'O que você falar aparece aqui (dá para corrigir digitando)':'Use o microfone do teclado ou digite aqui...')+'"></textarea>'+
    '<div id="est-dit-status" class="est-dica" style="margin-top:7px;"></div>'+
    '<div class="modal-actions"><button class="btn btn-close" onclick="estVozParar();closeModal()">Cancelar</button><button class="btn btn-primary" onclick="estVozParar();processarDitadoEstoque()">✨ Cadastrar</button></div>');
  if(!temVoz)setTimeout(function(){var t=document.getElementById('est-dit-in');if(t)t.focus();},50);
}

function processarDitadoEstoque(){
  var el=document.getElementById('est-dit-in'),texto=el?el.value.trim():'';
  if(!texto){showToast('⚠️ Fale ou digite as peças primeiro.');return;}
  var e=estoqueDados();
  var cats=e.categorias.map(function(c){return {id:c.id,nome:c.nome};});
  var modelos=estoqueSugestoesModelos().slice(0,200);
  var system='Você organiza o estoque de peças de uma assistência técnica de robôs aspiradores e outros eletrônicos. '+
    'Do texto falado, extraia cada peça. Retorne APENAS JSON válido, sem markdown, neste formato: '+
    '{"pecas":[{"nome":"","categoria":"","codigo":"","compativeis":[],"quantidade":1,"local":""}]}. '+
    'Regras: nome = nome curto da peça com inicial maiúscula, sem o modelo do equipamento (ex.: "Turbina", "Roda esquerda", "Escova lateral"). '+
    'categoria = o id de uma das categorias da lista (escolha a mais adequada; na dúvida use "cat-out"). '+
    'codigo = código/modelo da própria peça quando for falado (ex.: "modelo D180" -> "D180"); se não falou, "". '+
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
    local:String(x.local||'').trim()
  };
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
  _estDitadoItens.forEach(function(it){
    // confere na hora: a mesma peça pode ter aparecido duas vezes na mesma fala
    var p=it.existenteId?estoquePeca(it.existenteId):estAcharPecaIgual(it);
    var m;
    if(p){
      if(!desfazer.antes[p.id]&&desfazer.novas.indexOf(p.id)===-1)desfazer.antes[p.id]={compat:(p.compat||[]).slice(),codigo:p.codigo,local:p.local,atualizado:p.atualizado};
      // junta os modelos novos e o código, sem apagar o que já tinha
      p.compat=p.compat||[];
      it.compat.forEach(function(x){if(!p.compat.some(function(y){return estoqueNorm(y)===estoqueNorm(x);}))p.compat.push(x);});
      if(!p.codigo&&it.codigo)p.codigo=it.codigo;
      if(!p.local&&it.local)p.local=it.local;
      p.atualizado=agora;
      m=estoqueMovimentar(p.id,it.qtd,'entrada',{origem:'fala'});
      var ja=resumo.find(function(r){return r.p===p;});
      if(ja)ja.qtd+=it.qtd;else resumo.push({p:p,qtd:it.qtd,nova:false});
    }else{
      p={id:genId(),criado:agora,atualizado:agora,nome:it.nome,cat:it.cat,codigo:it.codigo,compat:it.compat.slice(),minimo:'',custo:'',preco:'',local:it.local,obs:''};
      e.pecas.push(p);desfazer.novas.push(p.id);
      m=estoqueMovimentar(p.id,it.qtd,'inicial',{origem:'fala'});
      resumo.push({p:p,qtd:it.qtd,nova:true});
    }
    if(m)desfazer.movs.push(m.id);
  });
  _estDitadoItens=[];
  if(!resumo.length){showToast('⚠️ Nenhuma peça para salvar.');return;}
  _estDitadoUltimo=desfazer;
  saveDB();renderEstoque();
  mostrarResumoDitado(resumo);
}

function mostrarResumoDitado(resumo){
  var linhas=resumo.map(function(r){
    var p=r.p;
    return '<div class="est-conf">'+
      '<div class="est-conf-topo"><span class="est-conf-tag '+(r.nova?'nova':'soma')+'">'+(r.nova?'🆕 Nova':'➕ Somou')+'</span> '+
      '<b>'+esc(p.nome)+'</b>'+((p.compat||[]).length?' · '+esc(p.compat.join(', ')):'')+(p.codigo?' · 🏷️ '+esc(p.codigo):'')+'</div>'+
      '<div class="est-dica">+'+r.qtd+' → agora tem <b>'+estoqueQtd(p.id)+'</b> · '+esc(estoqueNomeCategoria(p.cat))+'</div>'+
    '</div>';
  }).join('');
  openModal('<div class="modal-title">✅ Estoque atualizado</div>'+linhas+
    '<div class="est-dica" style="margin:6px 0 2px;">Para completar custo, preço ou gaveta, toque na peça na lista.</div>'+
    '<div class="modal-actions"><button class="btn btn-del" onclick="desfazerDitadoEstoque()">↩️ Desfazer</button><button class="btn btn-cyan" onclick="abrirDitadoEstoque()">🎙️ Falar mais</button><button class="btn btn-primary" onclick="closeModal()">OK</button></div>');
}

// Volta tudo que o último cadastro por voz fez (peças novas, quantidades e modelos acrescentados).
function desfazerDitadoEstoque(){
  var d=_estDitadoUltimo;if(!d){closeModal();return;}
  var e=estoqueDados();
  e.movs=e.movs.filter(function(m){return d.movs.indexOf(m.id)===-1;});
  e.pecas=e.pecas.filter(function(p){return d.novas.indexOf(p.id)===-1;});
  Object.keys(d.antes).forEach(function(id){
    var p=estoquePeca(id),a=d.antes[id];if(!p)return;
    p.compat=a.compat;p.codigo=a.codigo;p.local=a.local;p.atualizado=a.atualizado;
  });
  _estDitadoUltimo=null;
  saveDB();closeModal();renderEstoque();showToast('↩️ Desfeito.');
}
