// ── MoLeDo · PÁGINA DO TÉCNICO (v3.18) ──
// O técnico lê SÓ a cópia sem valores (oficina/dados) e manda lançamentos para a fila (lancamentos).
// Ele não tem acesso aos dados de verdade: as regras do Firebase recusam, mesmo que mexam nesta página.
// Nada de valor, preço, total, financeiro ou mensagem para cliente existe nesta página.
import{initializeApp}from'https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js';
import{getFirestore,doc,getDoc,setDoc,updateDoc,onSnapshot}from'https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js';
import{initializeAuth,browserSessionPersistence,signInWithEmailAndPassword,signOut,onAuthStateChanged}from'https://www.gstatic.com/firebasejs/12.0.0/firebase-auth.js';
import{initializeAppCheck,ReCaptchaEnterpriseProvider}from'https://www.gstatic.com/firebasejs/12.0.0/firebase-app-check.js';

const firebaseConfig={
  apiKey:"AIzaSyBft8GBl62cjjloFXPD6YGWQ1ZGAj3-974",
  authDomain:"moledo-eletrotech.firebaseapp.com",
  projectId:"moledo-eletrotech",
  storageBucket:"moledo-eletrotech.firebasestorage.app",
  messagingSenderId:"774943605099",
  appId:"1:774943605099:web:cf48798e8aadfd90734c2e"
};
const app=initializeApp(firebaseConfig);
try{initializeAppCheck(app,{provider:new ReCaptchaEnterpriseProvider('6LcA5DcuAAAAAMfa5o-lB00uyRyDt_4cnX_gFkRz'),isTokenAutoRefreshEnabled:true});}catch(e){}
const db=getFirestore(app);
const auth=initializeAuth(app,{persistence:browserSessionPersistence});
const DONO_UID='RAlnAWSxQOYIOU1cIYO1w7tQsve2';

const $app=document.getElementById('app');
let usuario=null,acesso=null,dados=null,pararOficina=null,pararAcesso=null;
let aba='robos',tela=null; // tela = detalhe/formulário aberto por cima da aba
let busca={robos:'',clientes:'',estoque:''};
let entrada=null; // formulário de entrada em andamento

// ── utilidades ──
function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
function genId(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7);}
function hojeISO(){var d=new Date();d.setMinutes(d.getMinutes()-d.getTimezoneOffset());return d.toISOString().slice(0,10);}
function fmtData(iso){iso=String(iso||'');return /^\d{4}-\d{2}-\d{2}/.test(iso)?iso.slice(8,10)+'/'+iso.slice(5,7)+'/'+iso.slice(0,4):'';}
function num3(n){return '#'+String(n||0).padStart(3,'0');}
function norm(s){return String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');}
function limpo(v,n){return String(v==null?'':v).replace(/[<>]/g,'').trim().slice(0,n);}
let _toastT=null;
function toast(m,ms){var t=document.querySelector('.toast');if(!t){t=document.createElement('div');t.className='toast';document.body.appendChild(t);}t.textContent=m;t.style.display='block';clearTimeout(_toastT);_toastT=setTimeout(function(){t.style.display='none';},ms||3500);}
function val(id){var el=document.getElementById(id);return el?el.value:'';}

// ── lançamentos esperando o celular do Luiz confirmar ──
function chavePend(){return 'tec_pend_'+(usuario?usuario.uid:'');}
function lerPend(){try{return JSON.parse(localStorage.getItem(chavePend())||'[]');}catch(e){return [];}}
function gravarPend(l){try{localStorage.setItem(chavePend(),JSON.stringify(l.slice(-100)));}catch(e){}}
async function lancar(tipo,d){
  var id=genId()+genId();
  await setDoc(doc(db,'lancamentos',id),{por:usuario.uid,tipo:tipo,em:Date.now(),dados:JSON.stringify(d)});
  var p=lerPend();p.push({id:id,tipo:tipo,d:d,em:Date.now()});gravarPend(p);
  conferirPend();
}
let _conferindo=false;
async function conferirPend(){
  if(_conferindo||!usuario)return;_conferindo=true;
  try{
    var p=lerPend(),fica=[];
    for(var i=0;i<p.length;i++){
      try{var s=await getDoc(doc(db,'lancamentos',p[i].id));if(s.exists())fica.push(p[i]);}
      catch(e){fica.push(p[i]);}
    }
    var mudou=fica.length!==p.length;gravarPend(fica);
    if(mudou)desenhar();
  }finally{_conferindo=false;}
}
setInterval(function(){if(lerPend().length)conferirPend();},15000);

// dados da cópia + o que foi lançado e ainda não voltou
function clientesTodos(){
  var l=((dados&&dados.clientes)||[]).slice();
  lerPend().forEach(function(p){if(p.tipo==='cliente'&&!l.some(function(c){return c.id===p.d.id;}))l.push(Object.assign({pend:true},p.d));});
  return l;
}
function robosTodos(){
  var l=((dados&&dados.robos)||[]).slice();
  lerPend().forEach(function(p){if(p.tipo==='robo'&&!l.some(function(r){return r.id===p.d.id;}))l.push(Object.assign({pend:true,status:'reparo',numVisual:0},p.d));});
  return l;
}
function cliente(id){return clientesTodos().find(function(c){return c.id===id;})||null;}

// ── bloqueio: mexeu onde não devia → conta bloqueada, só o Luiz desbloqueia ──
let bloqueando=false;
async function bloquear(motivo){
  if(bloqueando||!usuario||!acesso)return;bloqueando=true;
  try{await updateDoc(doc(db,'acessos',usuario.uid),{bloqueado:true,motivo:limpo(motivo,200),bloqueadoEm:Date.now()});}catch(e){}
  window._foiBloqueado=true;
  try{await signOut(auth);}catch(e){}
  aviso('🔒 Conta bloqueada','Fale com o Luiz para desbloquear.');
}
document.addEventListener('keydown',function(e){
  var k=String(e.key||'').toUpperCase();
  var dev=k==='F12'||((e.ctrlKey||e.metaKey)&&e.shiftKey&&['I','J','C','K'].indexOf(k)>-1)||((e.ctrlKey||e.metaKey)&&k==='U');
  if(dev&&usuario){e.preventDefault();bloquear('apertou a tecla de abrir o código da página ('+(k==='F12'?'F12':'Ctrl+'+(e.shiftKey?'Shift+':'')+k)+')');}
},true);

// ── telas ──
function aviso(titulo,texto,botao){
  $app.innerHTML='<div class="aviso"><div class="aviso-titulo">'+titulo+'</div><div class="aviso-texto">'+texto+'</div>'+
    (botao===false?'':'<button class="bt bt-sec" data-acao="sair">Sair</button>')+'</div>';
}
function telaLogin(msg){
  $app.innerHTML='<form class="cx" id="f-login" autocomplete="on"><h1>MoLeDo · Técnico</h1><div class="sub">Entre com o e-mail e a senha que o Luiz te passou</div>'+
    '<input class="campo" id="l-email" type="email" autocomplete="username" placeholder="E-mail">'+
    '<input class="campo" id="l-senha" type="password" autocomplete="current-password" placeholder="Senha">'+
    '<div class="erro" id="l-erro">'+esc(msg||'')+'</div>'+
    '<button class="bt bt-pri bt-larga" type="submit">ENTRAR</button></form>';
  document.getElementById('f-login').addEventListener('submit',async function(e){
    e.preventDefault();
    var er=document.getElementById('l-erro');er.textContent='Entrando...';
    try{await signInWithEmailAndPassword(auth,val('l-email').trim(),val('l-senha'));}
    catch(x){er.textContent=x&&x.code==='auth/network-request-failed'?'Sem internet.':(x&&x.code==='auth/too-many-requests'?'Muitas tentativas. Espere um pouco.':'E-mail ou senha incorretos.');}
  });
}

onAuthStateChanged(auth,async function(u){
  if(pararOficina){pararOficina();pararOficina=null;}
  if(pararAcesso){pararAcesso();pararAcesso=null;}
  usuario=u;acesso=null;dados=null;bloqueando=false;
  if(!u){telaLogin(window._foiBloqueado?'🔒 Conta bloqueada. Fale com o Luiz.':'');return;}
  if(u.uid===DONO_UID){aviso('Conta do Luiz','Esta página é só para técnico. Use o app normal.');return;}
  aviso('MoLeDo · Técnico','Conferindo sua conta...',false);
  var ref=doc(db,'acessos',u.uid),s;
  try{s=await getDoc(ref);}catch(e){aviso('Sem conexão','Não deu para conferir sua conta. Confira a internet.');return;}
  if(!s.exists()){
    try{await setDoc(doc(db,'pedidosAcesso',u.uid),{email:limpo(u.email,120),em:Date.now()});}catch(e){}
    aviso('⏳ Conta sem acesso ainda','Peça ao Luiz para liberar a sua conta.<br><small>'+esc(u.email)+'</small>');return;
  }
  acesso=s.data();
  if(acesso.bloqueado){aviso('🔒 Conta bloqueada','Fale com o Luiz para desbloquear.');return;}
  if(acesso.tipo!=='tecnico'){aviso('Conta '+esc(acesso.nome||''),'Sua conta usa o app normal.<br><br><a href="./" style="color:#00e5ff;">Abrir o app</a>');return;}
  // se o Luiz bloquear ou tirar o acesso, a página fecha na hora
  pararAcesso=onSnapshot(ref,function(x){
    if(!x.exists()){aviso('Acesso retirado','Fale com o Luiz.');return;}
    var a=x.data();if(a.bloqueado){aviso('🔒 Conta bloqueada','Fale com o Luiz para desbloquear.');return;}
    acesso=a;
  },function(){});
  pararOficina=onSnapshot(doc(db,'oficina','dados'),function(x){
    try{dados=x.exists()?JSON.parse(x.data().dados):{clientes:[],robos:[],pecas:[],defeitos:[],servicos:[]};}catch(e){dados={clientes:[],robos:[],pecas:[],defeitos:[],servicos:[]};}
    conferirPend();desenhar();
  },function(e){aviso('Sem acesso','Não deu para abrir os dados agora. Se continuar, fale com o Luiz.');});
});

function desenhar(){
  if(!usuario||!acesso||!dados)return;
  var foco=document.activeElement&&document.activeElement.id,pos=null;
  try{if(foco&&document.activeElement.selectionStart!=null)pos=document.activeElement.selectionStart;}catch(e){}
  var n=lerPend().length;
  var h='<header><div class="topo"><div class="nome">👷 '+esc(acesso.nome||'Técnico')+'</div><button class="bt bt-ver" data-acao="sair">Sair</button></div>'+
    '<nav class="abas">'+[['robos','🤖 Robôs'],['entrada','➕ Entrada'],['clientes','👥 Clientes'],['estoque','📦 Estoque']].map(function(a){
      return '<button class="aba'+(aba===a[0]&&!tela?' sel':'')+'" data-acao="aba" data-id="'+a[0]+'">'+a[1]+'</button>';}).join('')+'</nav></header><main>';
  if(n)h+='<div class="pendentes">⏳ '+n+' lançamento(s) esperando o celular do Luiz confirmar. Pode continuar usando.</div>';
  if(tela)h+=desenharTela();
  else if(aba==='robos')h+=desenharRobos();
  else if(aba==='entrada')h+=desenharEntrada();
  else if(aba==='clientes')h+=desenharClientes();
  else h+=desenharEstoque();
  $app.innerHTML=h+'</main>';
  if(foco){var el=document.getElementById(foco);if(el){el.focus();try{if(pos!=null)el.setSelectionRange(pos,pos);}catch(e){}}}
}

// ── Robôs ──
function cardRobo(r){
  var c=cliente(r.clienteId);
  var tags='';
  if(r.pend)tags+='<span class="tag pend">⏳ enviando</span>';
  if(r.status==='garantia')tags+='<span class="tag vd">entregue</span>';
  else if(r.bancada)tags+='<span class="tag am">na bancada</span>';
  if(r.diagTecnico)tags+='<span class="tag az">seu diagnóstico ✓</span>';
  if(r.diagLuiz)tags+='<span class="tag vd">diagnóstico do Luiz ✓</span>';
  return '<div class="card" data-acao="robo" data-id="'+esc(r.id)+'"><div class="l1"><span class="num">'+(r.pend?'#novo':num3(r.numVisual))+'</span><b>'+esc(r.tipoEquipamento==='outro'?(r.nomeTipoEquipamento||'Equipamento'):(r.modelo||'Robô'))+'</b></div>'+
    '<div class="mut">'+esc(c?c.nome:'')+(r.dataEntrada?' · entrada '+fmtData(r.dataEntrada):'')+'</div>'+tags+'</div>';
}
function desenharRobos(){
  var q=norm(busca.robos);
  var l=robosTodos().filter(function(r){
    if(!q)return true;var c=cliente(r.clienteId);
    return norm([r.modelo,r.sn,r.nomeTipoEquipamento,c&&c.nome,c&&c.whatsapp,num3(r.numVisual)].join(' ')).indexOf(q)>-1;
  });
  l.sort(function(a,b){if(a.status!==b.status)return a.status==='reparo'?-1:1;return String(b.dataEntrada||'').localeCompare(String(a.dataEntrada||''));});
  return '<input class="campo" id="b-robos" placeholder="🔍 Procurar (cliente, modelo, SN, número)" value="'+esc(busca.robos)+'" data-busca="robos">'+
    (l.length?l.map(cardRobo).join(''):'<div class="mut">Nenhum robô.</div>');
}
function telaRobo(r){
  var c=cliente(r.clienteId),h='<button class="voltar" data-acao="voltar">‹ Voltar</button>';
  h+='<div class="card" style="cursor:default"><div class="l1"><span class="num">'+(r.pend?'#novo':num3(r.numVisual))+'</span><b>'+esc(r.tipoEquipamento==='outro'?(r.nomeTipoEquipamento||'Equipamento'):(r.modelo||'Robô'))+'</b></div>'+
    '<div class="mut">'+esc(c?c.nome:'')+(c&&c.whatsapp?' · '+esc(c.whatsapp):'')+'</div>'+
    '<div class="mut">SN: '+esc(r.semSn?'SEM CÓDIGO':(r.sn||'—'))+' · '+esc(r.voltagem||'—')+(r.dataEntrada?' · entrada '+fmtData(r.dataEntrada):'')+'</div></div>';
  if(r.defeitos&&r.defeitos.length)h+='<div class="secao">Defeitos da entrada</div><div class="txt">'+r.defeitos.map(esc).join(', ')+'</div>';
  if(r.obs)h+='<div class="secao">Observações</div><div class="txt">'+esc(r.obs)+'</div>';
  if(r.notaRapida)h+='<div class="secao">Nota do Luiz</div><div class="txt">'+esc(r.notaRapida)+'</div>';
  if(r.diagLuiz&&r.diagLuiz.itens&&r.diagLuiz.itens.length)h+='<div class="secao">Diagnóstico do Luiz</div><div class="txt">'+r.diagLuiz.itens.map(function(x){return '• '+esc(x);}).join('\n')+'</div>';
  if(r.diagTecnico)h+='<div class="secao">Seu diagnóstico ('+esc(r.diagTecnico.por||'')+')</div><div class="txt">'+esc(r.diagTecnico.descricao||'')+(r.diagTecnico.itens&&r.diagTecnico.itens.length?'\n'+r.diagTecnico.itens.map(function(x){return '• '+x;}).map(esc).join('\n'):'')+'</div>';
  if(r.pend)h+='<div class="pendentes" style="margin-top:12px;">Este robô ainda está chegando no celular do Luiz. Espere ele aparecer com número para pôr observação ou diagnóstico.</div>';
  else h+='<div class="linha-bts"><button class="bt bt-sec" data-acao="f-obs" data-id="'+esc(r.id)+'">📝 Observação</button><button class="bt bt-pri" data-acao="f-diag" data-id="'+esc(r.id)+'">🔧 Diagnóstico</button></div>';
  return h;
}
function telaObs(r){
  return '<button class="voltar" data-acao="robo" data-id="'+esc(r.id)+'">‹ Voltar</button><div class="secao">📝 Observação — '+num3(r.numVisual)+' '+esc(r.modelo||'')+'</div>'+
    '<textarea class="campo" id="o-txt" maxlength="1000" placeholder="O que você viu ou fez neste robô"></textarea>'+
    '<button class="bt bt-pri bt-larga" data-acao="env-obs" data-id="'+esc(r.id)+'">Salvar observação</button>';
}
let diagItens=[];
function telaDiag(r){
  var serv=(dados.servicos||[]);
  return '<button class="voltar" data-acao="robo" data-id="'+esc(r.id)+'">‹ Voltar</button><div class="secao">🔧 Diagnóstico — '+num3(r.numVisual)+' '+esc(r.modelo||'')+'</div>'+
    '<div class="mut" style="margin-bottom:8px;">Escreva o que encontrou e o que precisa trocar ou fazer. <b>Sem valores</b>: o Luiz coloca depois.</div>'+
    '<div class="rot">O QUE ENCONTROU</div><textarea class="campo" id="d-desc" maxlength="3000" placeholder="Ex.: placa com curto na linha de carga, turbina travada...">'+esc(window._dDesc!=null?window._dDesc:((r.diagTecnico&&r.diagTecnico.descricao)||''))+'</textarea>'+
    '<div class="rot">PEÇAS / SERVIÇOS</div><div class="itens">'+diagItens.map(function(x,i){return '<div class="it"><span>'+esc(x)+'</span><button data-acao="tira-item" data-id="'+i+'">✕</button></div>';}).join('')+'</div>'+
    '<input class="campo" id="d-item" list="d-serv" maxlength="80" placeholder="Ex.: troca da turbina"><datalist id="d-serv">'+serv.map(function(s){return '<option value="'+esc(s)+'">';}).join('')+'</datalist>'+
    '<button class="bt bt-sec bt-larga" data-acao="add-item" style="margin-bottom:12px;">+ Adicionar peça/serviço</button>'+
    '<button class="bt bt-pri bt-larga" data-acao="env-diag" data-id="'+esc(r.id)+'">Mandar diagnóstico para o Luiz</button>';
}

// ── Entrada (check-in) ──
function novaEntrada(){return {clienteId:'',novo:false,nome:'',whatsapp:'',tipo:'cf',nomeCF:'',tipoEq:'robo',nomeTipo:'',modelo:'',sn:'',semSn:false,volt:'—',defeitos:[],obs:'',data:hojeISO(),buscaC:''};}
function desenharEntrada(){
  if(!entrada)entrada=novaEntrada();
  var e=entrada,h='<div class="secao">1. Cliente</div>';
  var c=e.clienteId?cliente(e.clienteId):null;
  if(c)h+='<div class="card" style="cursor:default"><b>'+esc(c.nome)+'</b><div class="mut">'+esc(c.whatsapp||'')+'</div><button class="bt bt-sec" style="margin-top:8px;" data-acao="troca-cli">Trocar cliente</button></div>';
  else if(e.novo){
    h+='<input class="campo" id="e-nome" maxlength="80" placeholder="Nome do cliente" value="'+esc(e.nome)+'" data-ent="nome">'+
      '<input class="campo" id="e-wa" maxlength="30" inputmode="tel" placeholder="WhatsApp (com DDD)" value="'+esc(e.whatsapp)+'" data-ent="whatsapp">'+
      '<select class="campo" id="e-tipo" data-ent="tipo">'+[['cf','👤 Cliente final'],['vd','🏪 Vendedor'],['vc','🤝 Vendedor + cliente']].map(function(o){return '<option value="'+o[0]+'"'+(e.tipo===o[0]?' selected':'')+'>'+o[1]+'</option>';}).join('')+'</select>'+
      (e.tipo==='vc'?'<input class="campo" id="e-cf" maxlength="80" placeholder="Nome do cliente final" value="'+esc(e.nomeCF)+'" data-ent="nomeCF">':'')+
      '<button class="bt bt-sec" data-acao="troca-cli">Procurar cliente que já existe</button>';
  }else{
    var q=norm(e.buscaC),achados=q.length<2?[]:clientesTodos().filter(function(x){return norm(x.nome+' '+x.whatsapp).indexOf(q)>-1;}).slice(0,8);
    h+='<input class="campo" id="e-buscac" placeholder="🔍 Nome ou telefone do cliente" value="'+esc(e.buscaC)+'" data-ent="buscaC">'+
      '<div class="sugest">'+achados.map(function(x){return '<div class="card" data-acao="pega-cli" data-id="'+esc(x.id)+'"><b>'+esc(x.nome)+'</b> <span class="mut">'+esc(x.whatsapp||'')+'</span></div>';}).join('')+'</div>'+
      '<button class="bt bt-sec bt-larga" data-acao="cli-novo">➕ Cliente novo</button>';
  }
  h+='<div class="secao">2. Equipamento</div>'+
    '<select class="campo" id="e-tipoeq" data-ent="tipoEq"><option value="robo"'+(e.tipoEq==='robo'?' selected':'')+'>🤖 Robô aspirador</option><option value="outro"'+(e.tipoEq==='outro'?' selected':'')+'>🔌 Outro equipamento</option></select>'+
    (e.tipoEq==='outro'?'<input class="campo" id="e-nometipo" maxlength="60" placeholder="Que equipamento? (ex.: aspirador vertical)" value="'+esc(e.nomeTipo)+'" data-ent="nomeTipo">':'')+
    '<input class="campo" id="e-modelo" maxlength="80" placeholder="Modelo (ex.: Xiaomi S10)" value="'+esc(e.modelo)+'" data-ent="modelo">'+
    (e.semSn?'':'<input class="campo" id="e-sn" maxlength="60" placeholder="Código / SN" value="'+esc(e.sn)+'" data-ent="sn">')+
    '<label class="check"><input type="checkbox" id="e-semsn" data-ent="semSn"'+(e.semSn?' checked':'')+'> Sem código / SN</label>'+
    '<select class="campo" id="e-volt" data-ent="volt">'+['—','110V','220V','Bivolt'].map(function(v){return '<option'+(e.volt===v?' selected':'')+'>'+v+'</option>';}).join('')+'</select>';
  var cats={};(dados.defeitos||[]).forEach(function(d){(cats[d.cat||'Outros']=cats[d.cat||'Outros']||[]).push(d.nome);});
  h+='<div class="secao">3. Defeitos</div>';
  Object.keys(cats).forEach(function(cat){
    h+='<div class="def-cat">'+esc(cat)+'</div><div class="chips">'+cats[cat].map(function(n){return '<button class="chip'+(e.defeitos.indexOf(n)>-1?' sel':'')+'" data-acao="def" data-id="'+esc(n)+'">'+esc(n)+'</button>';}).join('')+'</div>';
  });
  h+='<div class="secao">4. Observação</div><textarea class="campo" id="e-obs" maxlength="2000" placeholder="Estado do robô, acessórios que vieram..." data-ent="obs">'+esc(e.obs)+'</textarea>'+
    '<div class="rot">DATA DE ENTRADA</div><input class="campo" id="e-data" type="date" value="'+esc(e.data)+'" data-ent="data">'+
    '<button class="bt bt-pri bt-larga" data-acao="env-entrada">✅ Salvar entrada</button>';
  return h;
}

// ── Clientes ──
function desenharClientes(){
  var q=norm(busca.clientes);
  var l=clientesTodos().filter(function(c){return !q||norm(c.nome+' '+c.whatsapp).indexOf(q)>-1;}).sort(function(a,b){return String(a.nome).localeCompare(String(b.nome),'pt-BR');});
  return '<button class="bt bt-pri bt-larga" data-acao="f-cli" style="margin-bottom:10px;">➕ Cliente novo</button>'+
    '<input class="campo" id="b-clientes" placeholder="🔍 Procurar cliente" value="'+esc(busca.clientes)+'" data-busca="clientes">'+
    l.slice(0,150).map(function(c){
      var n=robosTodos().filter(function(r){return r.clienteId===c.id;}).length;
      return '<div class="card" data-acao="cli" data-id="'+esc(c.id)+'"><b>'+esc(c.nome)+'</b>'+(c.pend?' <span class="tag pend">⏳ enviando</span>':'')+'<div class="mut">'+esc(c.whatsapp||'')+(n?' · '+n+' equipamento(s) na loja':'')+'</div></div>';
    }).join('')+(l.length>150?'<div class="mut">Mostrando 150. Procure pelo nome.</div>':'');
}
function telaCliente(c){
  var rs=robosTodos().filter(function(r){return r.clienteId===c.id;});
  return '<button class="voltar" data-acao="voltar">‹ Voltar</button><div class="card" style="cursor:default"><b>'+esc(c.nome)+'</b><div class="mut">'+esc(c.whatsapp||'')+'</div></div>'+
    '<button class="bt bt-pri bt-larga" data-acao="entrada-cli" data-id="'+esc(c.id)+'" style="margin-bottom:10px;">➕ Dar entrada num equipamento deste cliente</button>'+
    (rs.length?rs.map(cardRobo).join(''):'<div class="mut">Nenhum equipamento na loja.</div>');
}
function telaNovoCliente(){
  return '<button class="voltar" data-acao="voltar">‹ Voltar</button><div class="secao">➕ Cliente novo</div>'+
    '<input class="campo" id="c-nome" maxlength="80" placeholder="Nome">'+
    '<input class="campo" id="c-wa" maxlength="30" inputmode="tel" placeholder="WhatsApp (com DDD)">'+
    '<select class="campo" id="c-tipo"><option value="cf">👤 Cliente final</option><option value="vd">🏪 Vendedor</option><option value="vc">🤝 Vendedor + cliente</option></select>'+
    '<button class="bt bt-pri bt-larga" data-acao="env-cli">Salvar cliente</button>';
}

// ── Estoque (sem preço) ──
function desenharEstoque(){
  var q=norm(busca.estoque);
  var l=(dados.pecas||[]).filter(function(p){return !q||norm([p.nome,p.codigo,p.cat,p.local].concat(p.compat||[]).join(' ')).indexOf(q)>-1;})
    .sort(function(a,b){return String(a.nome).localeCompare(String(b.nome),'pt-BR');});
  return '<input class="campo" id="b-estoque" placeholder="🔍 Peça, código ou modelo do robô" value="'+esc(busca.estoque)+'" data-busca="estoque">'+
    l.slice(0,200).map(function(p){
      return '<div class="card" style="cursor:default"><div class="l1"><b>'+esc(p.nome)+(p.lado?' ('+esc(p.lado)+')':'')+'</b><span class="mut">'+esc(p.codigo||'')+'</span></div>'+
        '<div class="mut">'+(p.qtd>0?'<span style="color:#69f0ae;font-weight:700;">'+p.qtd+' em estoque</span>':'<span style="color:#ff5c7a;font-weight:700;">sem estoque</span>')+(p.local?' · 📍 '+esc(p.local):'')+(p.cat?' · '+esc(p.cat):'')+'</div>'+
        (p.compat&&p.compat.length?'<div class="mut">Serve: '+p.compat.slice(0,8).map(esc).join(', ')+'</div>':'')+'</div>';
    }).join('')+(l.length?'':'<div class="mut">Nenhuma peça.</div>');
}

function desenharTela(){
  var r;
  if(tela.t==='robo'&&(r=robosTodos().find(function(x){return x.id===tela.id;})))return telaRobo(r);
  if(tela.t==='obs'&&(r=robosTodos().find(function(x){return x.id===tela.id;})))return telaObs(r);
  if(tela.t==='diag'&&(r=robosTodos().find(function(x){return x.id===tela.id;})))return telaDiag(r);
  if(tela.t==='cli'){var c=cliente(tela.id);if(c)return telaCliente(c);}
  if(tela.t==='novo-cli')return telaNovoCliente();
  tela=null;return aba==='robos'?desenharRobos():'';
}

// ── cliques e digitação ──
document.addEventListener('input',function(e){
  var t=e.target;
  if(t.dataset.busca){busca[t.dataset.busca]=t.value;desenhar();return;}
  if(t.dataset.ent&&entrada){
    var k=t.dataset.ent;
    entrada[k]=t.type==='checkbox'?t.checked:t.value;
    if(k==='buscaC'||k==='tipo'||k==='tipoEq'||k==='semSn')desenhar();
  }
  if(t.id==='d-desc')window._dDesc=t.value;
});
document.addEventListener('change',function(e){var t=e.target;if(t.dataset.ent&&entrada&&(t.tagName==='SELECT'||t.type==='checkbox')){entrada[t.dataset.ent]=t.type==='checkbox'?t.checked:t.value;desenhar();}});
document.addEventListener('click',async function(e){
  var b=e.target.closest('[data-acao]');if(!b)return;
  var a=b.dataset.acao,id=b.dataset.id;
  if(a==='sair'){try{await signOut(auth);}catch(x){}return;}
  if(!usuario||!dados)return;
  if(a==='aba'){aba=id;tela=null;window.scrollTo(0,0);desenhar();return;}
  if(a==='voltar'){tela=null;desenhar();return;}
  if(a==='robo'){tela={t:'robo',id:id};window.scrollTo(0,0);desenhar();return;}
  if(a==='cli'){tela={t:'cli',id:id};window.scrollTo(0,0);desenhar();return;}
  if(a==='f-cli'){tela={t:'novo-cli'};desenhar();return;}
  if(a==='f-obs'){tela={t:'obs',id:id};desenhar();return;}
  if(a==='f-diag'){var r=robosTodos().find(function(x){return x.id===id;});diagItens=(r&&r.diagTecnico&&r.diagTecnico.itens||[]).slice();window._dDesc=null;tela={t:'diag',id:id};desenhar();return;}
  if(a==='add-item'){var it=limpo(val('d-item'),80);if(it&&diagItens.length<30){diagItens.push(it);desenhar();var el=document.getElementById('d-item');if(el){el.value='';el.focus();}}return;}
  if(a==='tira-item'){diagItens.splice(Number(id),1);desenhar();return;}
  if(a==='entrada-cli'){entrada=novaEntrada();entrada.clienteId=id;aba='entrada';tela=null;desenhar();return;}
  if(a==='pega-cli'){entrada.clienteId=id;entrada.novo=false;desenhar();return;}
  if(a==='cli-novo'){entrada.novo=true;entrada.clienteId='';var q=entrada.buscaC||'';if(/\d{6,}/.test(q.replace(/\D/g,'')))entrada.whatsapp=q;else entrada.nome=q;desenhar();return;}
  if(a==='troca-cli'){entrada.clienteId='';entrada.novo=false;entrada.buscaC='';desenhar();return;}
  if(a==='def'){var i=entrada.defeitos.indexOf(id);if(i>-1)entrada.defeitos.splice(i,1);else entrada.defeitos.push(id);desenhar();return;}
  if(b.disabled)return;
  b.disabled=true;
  try{
    if(a==='env-obs'){
      var t=limpo(val('o-txt'),1000);if(!t){toast('Escreva a observação.');return;}
      await lancar('obs',{roboId:id,texto:t});tela={t:'robo',id:id};toast('📝 Observação enviada.');desenhar();
    }else if(a==='env-diag'){
      var pend=limpo(val('d-item'),80);if(pend&&diagItens.length<30)diagItens.push(pend);
      var desc=limpo(val('d-desc'),3000);if(!desc&&!diagItens.length){toast('Escreva o que encontrou.');return;}
      await lancar('diag',{roboId:id,descricao:desc,itens:diagItens.slice(0,30)});
      diagItens=[];window._dDesc=null;tela={t:'robo',id:id};toast('🔧 Diagnóstico enviado para o Luiz.');desenhar();
    }else if(a==='env-cli'){
      var n=limpo(val('c-nome'),80),w=limpo(val('c-wa'),30);
      if(!n||w.replace(/\D/g,'').length<8){toast('Coloque o nome e o WhatsApp com DDD.');return;}
      var dig=w.replace(/\D/g,'');
      var ja=clientesTodos().find(function(c){return String(c.whatsapp||'').replace(/\D/g,'')===dig;});
      if(ja){toast('Esse telefone já é do cliente '+ja.nome+'.');tela={t:'cli',id:ja.id};desenhar();return;}
      var cid=genId();
      await lancar('cliente',{id:cid,nome:n,whatsapp:w,tipo:['cf','vd','vc'].indexOf(val('c-tipo'))>-1?val('c-tipo'):'cf',nomeClienteFinal:''});
      tela={t:'cli',id:cid};toast('👥 Cliente enviado.');desenhar();
    }else if(a==='env-entrada'){
      var e2=entrada,cid2=e2.clienteId;
      if(!cid2){
        if(!e2.novo){toast('Escolha o cliente ou toque em "Cliente novo".');return;}
        var nn=limpo(e2.nome,80),ww=limpo(e2.whatsapp,30);
        if(!nn||ww.replace(/\D/g,'').length<8){toast('Coloque o nome e o WhatsApp do cliente.');return;}
        var dg=ww.replace(/\D/g,''),ex=clientesTodos().find(function(c){return String(c.whatsapp||'').replace(/\D/g,'')===dg;});
        if(ex)cid2=ex.id;
        else{cid2=genId();await lancar('cliente',{id:cid2,nome:nn,whatsapp:ww,tipo:['cf','vd','vc'].indexOf(e2.tipo)>-1?e2.tipo:'cf',nomeClienteFinal:e2.tipo==='vc'?limpo(e2.nomeCF,80):''});}
      }
      if(!e2.semSn&&!limpo(e2.sn,60)){toast('Coloque o código/SN ou marque "Sem código".');return;}
      if(e2.tipoEq==='outro'&&!limpo(e2.nomeTipo,60)){toast('Diga que equipamento é.');return;}
      var rid=genId();
      await lancar('robo',{id:rid,clienteId:cid2,sn:e2.semSn?'':limpo(e2.sn,60),semSn:!!e2.semSn,tipoEquipamento:e2.tipoEq==='outro'?'outro':'robo',
        nomeTipoEquipamento:e2.tipoEq==='outro'?limpo(e2.nomeTipo,60):'',modelo:limpo(e2.modelo,80),voltagem:['110V','220V','Bivolt'].indexOf(e2.volt)>-1?e2.volt:'—',
        defeitos:e2.defeitos.slice(0,40),obs:limpo(e2.obs,2000),dataEntrada:/^\d{4}-\d{2}-\d{2}$/.test(e2.data)?e2.data:hojeISO()});
      entrada=null;aba='robos';tela=null;toast('✅ Entrada enviada. O número aparece quando o celular do Luiz confirmar.',5000);desenhar();
    }
  }catch(x){
    console.log(x);
    toast(x&&x.code==='permission-denied'?'Sem permissão. Fale com o Luiz.':'Não enviou. Confira a internet e tente de novo.',5000);
  }finally{b.disabled=false;}
});
