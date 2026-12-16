// ── ESTOQUE DE PEÇAS: dados ──
// Tudo fica em DB.estoque. Na nuvem, desde a v3.15, o estoque tem gaveta própria (moledo/estoque), com as mesmas regras e o mesmo backup.
// DB.estoque = { categorias:[{id,nome}], pecas:[{id,...}], movs:[{id,pecaId,q,tipo,data,...}] }
// A quantidade da peça NÃO é um campo: é a soma dos movimentos (entrada +, saída −).
// Assim, dois aparelhos mexendo ao mesmo tempo juntam certo (cada movimento tem id).
// Categorias padrão têm id fixo para não duplicar quando dois aparelhos criam ao mesmo tempo.
var ESTOQUE_CATS_PAD=[
  {id:'cat-bat',nome:'🔋 Baterias'},
  {id:'cat-esc',nome:'🧹 Escovas e mops'},
  {id:'cat-rod',nome:'⚙️ Rodas e motores'},
  {id:'cat-pla',nome:'🧠 Placas'},
  {id:'cat-sen',nome:'🧲 Sensores'},
  {id:'cat-fil',nome:'🌬️ Filtros'},
  {id:'cat-car',nome:'🔌 Carregadores e bases'},
  {id:'cat-out',nome:'🔩 Outros'}
];

function estoqueDados(){
  if(!DB.estoque||typeof DB.estoque!=='object')DB.estoque={};
  var e=DB.estoque;
  if(!Array.isArray(e.categorias))e.categorias=ESTOQUE_CATS_PAD.map(function(c){return {id:c.id,nome:c.nome};});
  if(!Array.isArray(e.pecas))e.pecas=[];
  if(!Array.isArray(e.movs))e.movs=[];
  return e;
}

function estoquePeca(id){return estoqueDados().pecas.find(function(p){return p.id===id;})||null;}

function estoqueCategoria(id){return estoqueDados().categorias.find(function(c){return c.id===id;})||null;}

function estoqueNomeCategoria(id){var c=estoqueCategoria(id);return c?c.nome:'🔩 Sem categoria';}

function estoqueQtd(pecaId){
  var t=0;
  estoqueDados().movs.forEach(function(m){if(m.pecaId===pecaId)t+=Number(m.q)||0;});
  return t;
}

// Registra um movimento. q positivo = entrada, negativo = saída. Não salva sozinho.
function estoqueMovimentar(pecaId,q,tipo,extra){
  q=Number(q)||0;if(!q)return null;
  var m={id:genId(),pecaId:pecaId,q:q,tipo:tipo||'ajuste',data:new Date().toISOString()};
  if(extra)Object.keys(extra).forEach(function(k){m[k]=extra[k];});
  estoqueDados().movs.push(m);
  return m;
}

// Texto sem acento e minúsculo, para busca e para comparar nomes.
function estoqueNorm(s){
  return String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\s+/g,' ').trim();
}

// Sugestões de modelos/equipamentos para as etiquetas de "compatível com".
// Vem da lista padrão do app, dos modelos já cadastrados em equipamentos e do próprio estoque.
function estoqueSugestoesModelos(){
  var vistos={},saida=[];
  function add(m){m=String(m||'').trim();if(!m||m==='—')return;var k=estoqueNorm(m);if(vistos[k])return;vistos[k]=true;saida.push(m);}
  estoqueDados().pecas.forEach(function(p){(p.compat||[]).forEach(add);});
  (DB.modelosCustom||[]).forEach(add);
  (DB.robos||[]).forEach(function(r){add(r.modelo);});
  (typeof MODELOS_PAD!=='undefined'?MODELOS_PAD:[]).forEach(add);
  return saida;
}

function estoqueFmtValor(v){return v===''||v==null||isNaN(Number(v))?'—':fmtVal(v);}

// v3.13: a Ana (login dela) só vê o estoque, não edita.
function estSoLeitura(){return window.MOLEDO_PERFIL==='ana';}

// v3.13: preço achado lá fora (AliExpress, Alibaba...). Mostra só link http/https.
function estLinkSeguro(u){u=String(u||'').trim();return /^https?:\/\//i.test(u)?u:'';}
function estForaHTML(p){
  var temPreco=p.precoFora!==''&&p.precoFora!=null;
  if(!temPreco&&!p.linkFora)return '';
  var link=estLinkSeguro(p.linkFora);
  var h='🌎 Lá fora: '+(temPreco?'<b>'+estoqueFmtValor(p.precoFora)+'</b>':'—');
  if(p.preco!==''&&p.preco!=null)h+=' · vendemos <b>'+estoqueFmtValor(p.preco)+'</b>';
  if(link)h+=' · <a href="'+esc(link)+'" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation();">ver anúncio</a>';
  return h;
}

// ── v3.15: peças com lado (par L/R) ──
// "Roda esquerda (L)" e "Roda direita (R)" são peças separadas; o par é achado pelo nome sem o lado
// e pelos mesmos equipamentos.
function estLadoDoNome(nome){
  var n=estoqueNorm(nome);
  if(/\(l\)|\besquerd/.test(n))return 'L';
  if(/\(r\)|\bdireit/.test(n))return 'R';
  return '';
}
function estNomeSemLado(nome){
  return estoqueNorm(nome).replace(/\((l|r)\)/g,'').replace(/\b(esquerd[oa]s?|direit[oa]s?|lado)\b/g,'').replace(/\s+/g,' ').trim();
}
function estLadoPeca(p){
  var lado=estLadoDoNome(p&&p.nome);if(!lado)return null;
  var base=estNomeSemLado(p.nome),outro=lado==='L'?'R':'L';
  var compat=(p.compat||[]).map(function(m){return estoqueNorm(String(m).replace(/\?\s*$/,''));});
  var par=estoqueDados().pecas.find(function(x){
    if(x.id===p.id||estLadoDoNome(x.nome)!==outro||estNomeSemLado(x.nome)!==base)return false;
    var xc=(x.compat||[]).map(function(m){return estoqueNorm(String(m).replace(/\?\s*$/,''));});
    if(!compat.length&&!xc.length)return true;
    return compat.some(function(c){return xc.indexOf(c)!==-1;});
  })||null;
  return {lado:lado,par:par};
}
function estAvisoOutroLado(p){
  var l=estLadoPeca(p);if(!l)return '';
  return l.par?' · do outro lado ('+l.par.nome+') tem '+estoqueQtd(l.par.id):' · lado '+l.lado+' (o outro lado não está cadastrado)';
}
