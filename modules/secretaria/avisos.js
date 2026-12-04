// ══════════════════════════════════════
// 📲 AVISOS DA SECRETÁRIA (WhatsApp)
// Quando a secretária passa um atendimento para o técnico, o aviso aparece
// aqui no app (botão 📲 com o número de novos) e toca no celular.
// Só o dono logado consegue ler: o Worker confere o login do Firebase.
// v3.7:
//  - Contador de respostas do mês (amarelo a partir de 900, vermelho no limite de 1.000).
//  - Aviso URGENTE em vermelho. Vídeo, foto e áudio do cliente abrem aqui no app.
//  - "Abrir conversa" avisa a secretária que você assumiu: ela fica quieta com esse
//    cliente e o que ele escrever no número dela vira aviso aqui.
//  - O app manda para a secretária a lista pequena dos clientes com equipamento (Fase 2):
//    nome, telefone, nº da OS, modelo, situação e datas. Sem valores e sem número de série.
//  - A notificação do celular já mostra o aviso (vem cifrado) e o URGENTE.
//  - Painel em tela cheia para o celular da loja (abrir uma vez com ?painel=1).
// v3.9:
//  - 💬 Conversas: tudo o que os clientes conversaram com a secretária, conversa por conversa.
//  - 🧠 Ensinar a secretária: o que você escrever ali (ex.: "Não consertamos ventilador") ela segue.
//  - 🔄 Recomeçar: começa a conversa de um número do zero (bom para testar).
// v3.10: o painel da loja toca uma campainha (ding-dong, 3 vezes) quando chega aviso novo.
// ══════════════════════════════════════
var SECRETARIA_URL='https://moledo-secretaria.moledoeletrotech.workers.dev/app';
var _secAvisos=[];
var _secIdsVistos=null;      // ids já conhecidos nesta abertura do app (para o aviso na tela)
var _secTimer=null;
var _secCelulares=0;
var _secUso=null;            // contador do mês: {mes,n,limite,aviso}
var _secClientesInfo=null;   // lista de clientes que está na secretária: {total,em}
var _secProvisorios={};      // avisos que chegaram pela notificação e a lista ainda não trouxe
var _secMarcadosAqui={};     // vistos/apagados aqui enquanto a nuvem confirma: id -> {lido|apagado, em}
var _secAtualizando=null;
var _secCarregou=false;
var _secErro='';
var _secMsg='',_secMsgTimer=null;

// ── Modo painel (celular da loja): decide antes do app aparecer ──
var SEC_PAINEL_CHAVE='moledo_painel';
var _secPainel=false;
(function(){
  try{
    var p=new URLSearchParams(location.search).get('painel');
    if(p==='1')localStorage.setItem(SEC_PAINEL_CHAVE,'1');
    else if(p==='0')localStorage.removeItem(SEC_PAINEL_CHAVE);
    if(p!==null&&history.replaceState)history.replaceState(null,'',location.pathname+location.hash);
    _secPainel=localStorage.getItem(SEC_PAINEL_CHAVE)==='1';
  }catch(e){_secPainel=false;}
  if(!_secPainel)return;
  document.documentElement.classList.add('modo-painel');
  var st=document.createElement('style');
  st.id='painel-sec-estilo';
  st.textContent=[
    'html.modo-painel body>:not(#painel-sec):not(#modal-overlay):not(#login-overlay):not(#qr-escolha-overlay){display:none!important;}',
    'html.modo-painel,html.modo-painel body{background:#04060a!important;overflow:hidden!important;}',
    '#painel-sec{position:fixed;inset:0;z-index:900;background:#04060a;color:#e8f4ff;display:flex;flex-direction:column;font-family:"Rajdhani",sans-serif;-webkit-user-select:none;user-select:none;}',
    '#painel-sec .ps-topo{padding:12px 14px 10px;border-bottom:1px solid #1a2638;background:#070b12;}',
    '#painel-sec .ps-linha{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:4px;font-size:15px;color:#9fb3c8;}',
    '#painel-sec .ps-titulo{font-family:"Orbitron",monospace;font-size:18px;font-weight:700;color:#00e5ff;-webkit-touch-callout:none;touch-action:none;}',
    '#painel-sec .ps-relogio{font-family:"Share Tech Mono",monospace;font-size:24px;color:#fff;}',
    '#painel-sec .ps-msg{margin-top:6px;font-size:15px;color:#ff9100;}',
    '#painel-sec .ps-dica{margin-top:6px;font-size:15px;color:#ffd600;text-align:center;}',
    '#painel-sec .ps-lista{flex:1;overflow-y:auto;padding:12px;-webkit-overflow-scrolling:touch;}',
    '#painel-sec .ps-card{background:#0c121c;border:2px solid #1e5060;border-radius:14px;padding:14px;margin-bottom:12px;}',
    '#painel-sec .ps-card.urgente{border-color:#ff1744;background:#1c0a0e;box-shadow:0 0 18px rgba(255,23,68,.35);}',
    '#painel-sec .ps-card.lido{opacity:.45;border-color:#1a2638;box-shadow:none;}',
    '#painel-sec .ps-tit{font-size:22px;font-weight:700;color:#fff;line-height:1.2;}',
    '#painel-sec .ps-card.urgente .ps-tit{color:#ff6b86;}',
    '#painel-sec .ps-res{font-size:18px;color:#d6e4f0;margin-top:6px;}',
    '#painel-sec .ps-mot{font-size:16px;color:#aab8c6;margin-top:6px;}',
    '#painel-sec .ps-info{font-size:15px;color:#8396ab;margin-top:8px;}',
    '#painel-sec .ps-bts{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px;}',
    '#painel-sec .ps-bt{flex:1;min-width:120px;background:rgba(0,229,255,.12);border:1px solid rgba(0,229,255,.45);color:#00e5ff;border-radius:10px;padding:12px;font-size:17px;font-weight:700;font-family:inherit;cursor:pointer;}',
    '#painel-sec .ps-bt.arq{background:rgba(255,214,0,.1);border-color:rgba(255,214,0,.45);color:#ffd600;}',
    '#painel-sec .ps-vazio{text-align:center;color:#8396ab;font-size:20px;padding:40px 10px;}'
  ].join('');
  document.head.appendChild(st);
})();
function secretariaModoPainel(){return _secPainel;}

function secretariaToken(){
  if(typeof window._getPrintAuthContext!=='function')return Promise.reject(new Error('Faça login.'));
  return window._getPrintAuthContext(false).then(function(ctx){return ctx.token;});
}

function secretariaChamar(corpo){
  return secretariaToken().then(function(token){
    return fetch(SECRETARIA_URL,{
      method:'POST',
      headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},
      body:JSON.stringify(corpo)
    });
  }).then(function(r){
    return r.json().catch(function(){return{};}).then(function(j){
      if(!r.ok)throw new Error(j.erro||('erro '+r.status));
      return j;
    });
  });
}

// Recado curto: no app normal vira toast; no painel aparece no topo (lá não tem toast).
function secretariaDizer(msg,ms){
  if(!_secPainel){showToast(msg,ms||5000);return;}
  _secMsg=msg;clearTimeout(_secMsgTimer);
  _secMsgTimer=setTimeout(function(){_secMsg='';secretariaPainelDesenhar();},ms||6000);
  secretariaPainelDesenhar();
}

function secretariaNaoLidos(){return _secAvisos.filter(function(a){return !a.lido;}).length;}

function secretariaBadge(){
  var b=document.getElementById('badge-secretaria');
  if(!b)return;
  var n=secretariaNaoLidos();
  if(n){b.textContent=n;b.style.display='inline-block';}
  else b.style.display='none';
}

// O que foi marcado aqui vale na hora, mesmo se a nuvem demorar um pouco para mostrar.
function secretariaAplicarMarcas(lista){
  var agora=Date.now();
  Object.keys(_secMarcadosAqui).forEach(function(id){if(agora-_secMarcadosAqui[id].em>180000)delete _secMarcadosAqui[id];});
  return lista.filter(function(a){var m=_secMarcadosAqui[a.id];return !(m&&m.apagado);}).map(function(a){
    var m=_secMarcadosAqui[a.id];
    if(m&&m.lido)a.lido=true;
    return a;
  });
}

function secretariaAtualizar(){
  if(_secAtualizando)return _secAtualizando;
  _secAtualizando=secretariaChamar({acao:'listar'}).then(function(j){
    _secCarregou=true;_secErro='';
    _secCelulares=j.celulares||0;
    _secUso=j.uso||null;
    _secClientesInfo=j.clientes||null;
    var lista=Array.isArray(j.avisos)?j.avisos:[];
    var agora=Date.now();
    Object.keys(_secProvisorios).forEach(function(id){
      if(agora-_secProvisorios[id]._chegou>180000||lista.some(function(a){return a.id===id;}))delete _secProvisorios[id];
    });
    var prov=Object.keys(_secProvisorios).map(function(id){return _secProvisorios[id];});
    _secAvisos=secretariaAplicarMarcas(prov.concat(lista));
    var novos=[];
    if(_secIdsVistos){
      novos=_secAvisos.filter(function(a){return !a.lido&&!_secIdsVistos[a.id];});
    }else _secIdsVistos={};
    _secAvisos.forEach(function(a){_secIdsVistos[a.id]=true;});
    secretariaBadge();
    if(novos.length&&!_secPainel)showToast('📲 Secretária: '+(novos[0].titulo||'novo atendimento'),5000);
    // v3.10: painel da loja toca a campainha (3 vezes) quando chega aviso que também tocaria no celular.
    if(_secPainel&&novos.some(function(a){return a.tocou!==false;}))secretariaCampainha();
    // A lista de clientes ainda não está na secretária (ou sumiu de lá): o app manda de novo.
    if(!j.clientes)secretariaEsquecerDiretorio();
    secretariaRedesenhar();
  }).catch(function(e){
    _secErro=(e&&e.message)||'sem conexão';
    console.log('secretaria avisos',_secErro);
    if(_secPainel)secretariaPainelDesenhar();
  }).then(function(){_secAtualizando=null;});
  return _secAtualizando;
}

function iniciarAvisosSecretaria(){
  if(_secTimer)return;
  if(_secPainel)secretariaPainelCriar();
  var primeira=secretariaAtualizar();
  _secTimer=setInterval(function(){if(document.visibilityState==='visible')secretariaAtualizar();},_secPainel?30000:60000);
  document.addEventListener('visibilitychange',function(){
    if(document.visibilityState!=='visible')return;
    secretariaAtualizar();
    if(_secPainel)secretariaManterTelaLigada();
  });
  if('serviceWorker' in navigator){
    navigator.serviceWorker.addEventListener('message',secretariaMensagemDoSW);
    // Se este celular já tinha ativado as notificações, renova a inscrição em silêncio.
    primeira.then(function(){
      if(window.Notification&&Notification.permission==='granted')ativarNotificacoesSecretaria(true);
    });
  }
  if(!_secPainel){
    if(window.location.hash.indexOf('secretaria')!==-1)setTimeout(abrirAvisosSecretaria,800);
    secretariaIniciarDiretorio();
  }
}

// Recado do service worker: chegou notificação (com o aviso dentro) ou tocaram nela.
function secretariaMensagemDoSW(e){
  var d=e&&e.data;
  if(d==='secretaria-aviso'){secretariaAtualizar();return;}
  if(!d||typeof d!=='object'||d.tipo!=='secretaria-aviso')return;
  if(d.aviso&&typeof d.aviso==='object')secretariaProvisorio(d.aviso);
  secretariaAtualizar();
  if(d.abrir&&!_secPainel)abrirAvisosSecretaria();
}

// O aviso aparece na hora (veio na notificação); quando a lista da nuvem trouxer, fica o de lá.
function secretariaProvisorio(av){
  var id=typeof av.id==='string'?av.id.slice(0,120):'';
  if(!id||_secAvisos.some(function(a){return a.id===id;}))return;
  var agora=Date.now();
  var p={id:id,titulo:String(av.t||'Novo atendimento').slice(0,120),resumo:String(av.b||'').slice(0,200),urgente:!!av.u,em:agora,lido:false,_prov:true,_chegou:agora};
  _secProvisorios[id]=p;
  _secAvisos=[p].concat(_secAvisos);
  if(_secIdsVistos)_secIdsVistos[id]=true;
  secretariaBadge();
  if(!_secPainel)showToast('📲 Secretária: '+p.titulo,5000);
  else secretariaCampainha();
  secretariaRedesenhar();
}

function secretariaRedesenhar(){
  if(_secPainel){secretariaPainelDesenhar();return;}
  var ov=document.getElementById('modal-overlay');
  if(document.getElementById('sec-lista')&&ov&&ov.classList.contains('open'))abrirAvisosSecretaria();
}

function secretariaQuando(ms){
  var d=new Date(ms);
  return d.toLocaleString('pt-BR',{weekday:'short',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
}

// Número do WhatsApp com o 9 (a Meta entrega o celular do Brasil sem o 9 da frente).
function secretariaNumeroWhats(t){
  t=String(t||'').replace(/\D/g,'');
  var m=t.match(/^55(\d{2})([6-9]\d{7})$/);
  return m?'55'+m[1]+'9'+m[2]:t;
}

function secretariaTelefone(t){
  t=secretariaNumeroWhats(t);
  var m=t.match(/^55(\d{2})(\d{4,5})(\d{4})$/);
  return m?'('+m[1]+') '+m[2]+'-'+m[3]:t;
}

function secretariaMesNome(mes){
  var d=new Date(String(mes||'')+'-15T12:00:00');
  return isNaN(d.getTime())?'este mês':d.toLocaleDateString('pt-BR',{month:'long'});
}

function secretariaCorUso(u){
  if(!u)return '#8396ab';
  var n=Number(u.n)||0;
  return n>=(Number(u.limite)||1000)?'#ff1744':n>=(Number(u.aviso)||900)?'#ffd600':'#00e676';
}

function secretariaTextoUso(u,curto){
  if(!u)return '';
  var n=Number(u.n)||0,lim=Number(u.limite)||1000,av=Number(u.aviso)||900;
  var conta=n.toLocaleString('pt-BR')+' de '+lim.toLocaleString('pt-BR');
  if(curto)return '💬 '+n.toLocaleString('pt-BR')+'/'+lim.toLocaleString('pt-BR')+' no mês';
  if(n>=lim)return '🔴 Respostas em '+secretariaMesNome(u.mes)+': '+conta+'. Chegou no limite grátis: a secretária parou de responder até o dia 1º.';
  if(n>=av)return '🟡 Respostas em '+secretariaMesNome(u.mes)+': '+conta+' (perto do limite grátis).';
  return '💬 Respostas da secretária em '+secretariaMesNome(u.mes)+': '+conta+' grátis.';
}

function secretariaTextoClientes(){
  var c=_secClientesInfo;
  if(!c)return '👥 A lista de clientes ainda não chegou na secretária (o app manda sozinho em alguns minutos).';
  return '👥 Clientes que a secretária reconhece: '+(Number(c.total)||0).toLocaleString('pt-BR')+(c.em?' · atualizada '+secretariaQuando(c.em):'');
}

function secretariaRotuloArquivo(tipo){
  return tipo==='vídeo'?'🎥 Vídeo':tipo==='foto'?'📷 Foto':tipo==='áudio'?'🎤 Áudio':'📄 Arquivo';
}

// Botões para abrir o vídeo/foto/áudio que o cliente mandou (o mais novo por último).
function secretariaBotoesArquivos(a,atributos){
  var arqs=(Array.isArray(a.arquivos)?a.arquivos:[]).filter(function(x){return x&&/^\d{5,40}$/.test(String(x.id||''));});
  var total={},n={};
  arqs.forEach(function(x){total[x.tipo]=(total[x.tipo]||0)+1;});
  return arqs.map(function(x){
    n[x.tipo]=(n[x.tipo]||0)+1;
    var rotulo=secretariaRotuloArquivo(x.tipo)+(total[x.tipo]>1?' '+n[x.tipo]:'');
    return '<button data-sec="arquivo" data-arq="'+esc(String(x.id))+'" '+atributos+'>'+rotulo+'</button>';
  }).join('');
}

var SEC_BT='border-radius:6px;padding:6px 9px;font-size:11px;font-weight:700;cursor:pointer;';

function secretariaCartaoModal(a){
  var tel=String(a.telefone||'').replace(/\D/g,'');
  var urg=a.urgente&&!a.lido;
  var borda=urg?'rgba(255,23,68,.75)':a.lido?'var(--border)':'rgba(0,229,255,.5)';
  var fundo=urg?'rgba(255,23,68,.10)':'rgba(255,255,255,.04)';
  var arquivos=secretariaBotoesArquivos(a,'style="background:rgba(255,214,0,.1);border:1px solid rgba(255,214,0,.4);color:#ffd600;'+SEC_BT+'"');
  return '<div style="background:'+fundo+';border:1px solid '+borda+';border-radius:8px;padding:9px 10px;margin-bottom:7px;opacity:'+(a.lido?'0.6':'1')+';">'+
    '<div style="font-size:13px;font-weight:700;color:'+(a.urgente?'#ff6b86':'#fff')+';">'+(a.lido?'':'🆕 ')+esc(a.titulo||'Atendimento')+'</div>'+
    (a.resumo?'<div style="font-size:12px;color:#ccc;margin-top:2px;">'+esc(a.resumo)+'</div>':'')+
    (a.motivo?'<div style="font-size:11px;color:#aaa;margin-top:3px;">'+esc(a.motivo)+'</div>':'')+
    '<div style="font-size:10px;color:var(--text3);margin-top:3px;">⏰ '+secretariaQuando(a.em)+(tel?' · 📱 '+esc(secretariaTelefone(tel)):'')+(a.nomeWhatsApp?' · '+esc(a.nomeWhatsApp):'')+'</div>'+
    (arquivos?'<div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:7px;">'+arquivos+'</div>':'')+
    '<div style="display:flex;gap:5px;margin-top:7px;">'+
      (tel?'<button data-sec="whats" data-id="'+esc(a.id)+'" data-tel="'+tel+'" style="flex:1;background:rgba(0,230,118,.15);border:1px solid rgba(0,230,118,.4);color:#00e676;'+SEC_BT+'">💬 Abrir conversa</button>':'')+
      (tel?'<button data-sec="cadastrar" data-id="'+esc(a.id)+'" data-tel="'+tel+'" title="Cadastrar cliente no app" style="background:rgba(255,214,0,.1);border:1px solid rgba(255,214,0,.4);color:#ffd600;'+SEC_BT+'">📋</button>':'')+
      (tel?'<button data-sec="ensinar" title="Ensinar a secretária" style="background:rgba(170,120,255,.12);border:1px solid rgba(170,120,255,.4);color:#c9a7ff;'+SEC_BT+'">🧠</button>':'')+
      (!a.lido?'<button data-sec="visto" data-id="'+esc(a.id)+'" style="background:rgba(0,229,255,.1);border:1px solid rgba(0,229,255,.3);color:var(--cyan);'+SEC_BT+'">✓ Visto</button>':'')+
      '<button data-sec="apagar" data-id="'+esc(a.id)+'" style="background:rgba(255,23,68,.1);border:1px solid rgba(255,23,68,.3);color:#ff1744;'+SEC_BT+'">🗑️</button>'+
    '</div>'+
  '</div>';
}

function abrirAvisosSecretaria(){
  if(_secPainel){secretariaPainelDesenhar();return;}
  _secConvTel='';
  var caixa=document.getElementById('modal-box');
  var rolagem=caixa&&document.getElementById('sec-lista')?caixa.scrollTop:0;
  var html='<div class="modal-title">📲 Secretária — atendimentos</div><div id="sec-lista">';
  if(_secUso)html+='<div style="font-size:12px;font-weight:700;color:'+secretariaCorUso(_secUso)+';margin-bottom:4px;">'+esc(secretariaTextoUso(_secUso))+'</div>';
  html+='<div style="font-size:11px;color:var(--text3);margin-bottom:10px;">'+esc(secretariaTextoClientes())+'</div>';
  var suporta=('serviceWorker' in navigator)&&('PushManager' in window)&&window.Notification;
  var ligado=suporta&&Notification.permission==='granted';
  html+='<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">'+
    (ligado?
      '<span style="flex:1;font-size:11px;color:#00e676;align-self:center;">🔔 Notificação ligada neste celular</span>':
      '<button data-sec="notif" class="btn btn-cyan" style="flex:1;justify-content:center;font-size:12px;padding:8px;">🔔 Ativar notificação neste celular</button>')+
    '<button data-sec="teste" class="btn btn-close" style="font-size:12px;padding:8px;">🧪 Testar</button>'+
  '</div><div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">'+
    '<button data-sec="conversas" class="btn btn-cyan" style="flex:1;justify-content:center;font-size:12px;padding:8px;">💬 Conversas</button>'+
    '<button data-sec="ensinar" class="btn btn-close" style="flex:1;justify-content:center;font-size:12px;padding:8px;">🧠 Ensinar a secretária</button>'+
    '<button data-sec="painel" class="btn btn-close" style="font-size:12px;padding:8px;" title="Painel em tela cheia para o celular da loja">🖥️ Painel</button>'+
  '</div>';
  if(!_secAvisos.length){
    html+='<div style="text-align:center;color:var(--text3);font-size:13px;padding:18px 0;">Nenhum atendimento passado pela secretária ainda.</div>';
  }else{
    if(secretariaNaoLidos())html+='<div style="text-align:right;margin-bottom:6px;"><button data-sec="todos" style="background:none;border:none;color:var(--cyan);font-size:11px;cursor:pointer;">✓ marcar todos como vistos</button></div>';
    html+=_secAvisos.map(secretariaCartaoModal).join('');
  }
  html+='</div><div class="modal-footer" style="margin-top:8px;"><button class="btn btn-close" onclick="closeModal()" style="width:100%;justify-content:center;">Fechar</button></div>';
  openModal(html);
  if(rolagem&&caixa)caixa.scrollTop=rolagem;
}

function secretariaMarcar(id){
  _secMarcadosAqui[id]={lido:true,em:Date.now()};
  _secAvisos.forEach(function(a){if(a.id===id)a.lido=true;});
  secretariaBadge();secretariaRedesenhar();
  secretariaChamar({acao:'lido',id:id}).catch(function(){secretariaDizer('⚠️ Não consegui marcar agora.');});
}

function secretariaMarcarTodos(){
  var agora=Date.now(),recentes=[];
  _secAvisos.forEach(function(a){
    if(a.lido)return;
    a.lido=true;_secMarcadosAqui[a.id]={lido:true,em:agora};
    if(a._prov)recentes.push(a.id);
  });
  secretariaBadge();secretariaRedesenhar();
  secretariaChamar({acao:'lido',todos:true}).catch(function(){secretariaDizer('⚠️ Não consegui marcar agora.');});
  // Aviso que acabou de chegar pode ainda não estar na lista da nuvem: marca um por um.
  recentes.forEach(function(id){secretariaChamar({acao:'lido',id:id}).catch(function(){});});
}

function secretariaApagar(id){
  if(!confirm('Apagar este aviso da lista?'))return;
  _secMarcadosAqui[id]={apagado:true,em:Date.now()};
  delete _secProvisorios[id];
  _secAvisos=_secAvisos.filter(function(a){return a.id!==id;});
  secretariaBadge();secretariaRedesenhar();
  secretariaChamar({acao:'apagar',id:id}).catch(function(){secretariaDizer('⚠️ Não consegui apagar agora.');});
}

// Abre a conversa no seu WhatsApp e avisa a secretária que você assumiu esse cliente.
function secretariaAbrirWhats(id,tel){
  tel=String(tel||'').replace(/\D/g,'');
  if(!tel)return;
  var msg=secretariaMensagemPronta(secretariaDadosCliente(id,tel));
  window.open('https://wa.me/'+secretariaNumeroWhats(tel)+'?text='+encodeURIComponent(msg),'_blank');
  var a=_secAvisos.find(function(x){return x.id===id;});
  if(a&&!a.lido)secretariaMarcar(id);
  secretariaChamar({acao:'tecnicoAssumiu',telefone:tel}).catch(function(e){
    console.log('secretaria assumiu',e&&e.message);
    secretariaDizer('⚠️ Não consegui avisar a secretária que você assumiu. Toque em "Abrir conversa" de novo.',7000);
  });
}

// v3.11: o que a secretária anotou desse cliente (conversa aberta ou o aviso mais novo dele).
function secretariaDadosCliente(id,tel){
  tel=String(tel||'').replace(/\D/g,'');
  var d={};
  // Só um aviso: o que você tocou, ou o mais novo desse telefone (não mistura atendimento antigo).
  var aviso=id?_secAvisos.find(function(x){return x&&x.id===id;}):null;
  if(!aviso)_secAvisos.forEach(function(x){
    if(x&&String(x.telefone||'').replace(/\D/g,'')===tel&&(!aviso||(Number(x.em)||0)>(Number(aviso.em)||0)))aviso=x;
  });
  if(aviso)['nome','equipamento','defeito'].forEach(function(k){if(aviso[k])d[k]=aviso[k];});
  // Com a conversa aberta, vale o que está nela (é o atendimento atual).
  if(!id&&_secConvDados&&_secConvTel===tel){d={};['nome','equipamento','defeito'].forEach(function(k){if(_secConvDados[k])d[k]=_secConvDados[k];});}
  return d;
}

function secretariaPrimeiroNome(n){
  n=String(n||'').trim().split(/\s+/)[0]||'';
  return n?n.charAt(0).toUpperCase()+n.slice(1):'';
}

// Mensagem que já vai escrita quando você abre o cliente no seu WhatsApp.
function secretariaMensagemPronta(d,agora){
  d=d||{};
  var h=(agora||new Date()).getHours();
  var oi=h<12?'Bom dia':h<18?'Boa tarde':'Boa noite';
  var nome=secretariaPrimeiroNome(d.nome);
  var linhas=[oi+(nome?', '+nome:'')+'! Aqui é o técnico da MoLeDo ElEtRoTeCh. 😊'];
  if(d.equipamento||d.defeito){
    linhas.push('Recebi a prévia do seu atendimento:');
    if(d.equipamento)linhas.push('🤖 Equipamento: '+d.equipamento);
    if(d.defeito)linhas.push('🔧 Defeito: '+d.defeito);
    linhas.push('Pode confirmar pra mim se está certinho?');
  }else linhas.push('Recebi seu contato pela nossa secretária virtual. Como posso te ajudar?');
  return linhas.join('\n');
}

// Abre o check-in do app já preenchido com o que a secretária anotou. Não salva sozinho.
function secretariaCadastrar(id,tel){
  tel=String(tel||'').replace(/\D/g,'');
  var d=secretariaDadosCliente(id,tel);
  var wa=secretariaNumeroWhats(tel).replace(/^55(?=\d{10,11}$)/,'');
  secretariaPararMidia();
  closeModal();
  switchTab('checkin');
  aplicarIACadastro({
    nomeCliente:d.nome||'',
    whatsapp:wa,
    robos:[{modelo:d.equipamento||'',observacao:d.defeito?'Defeito relatado pelo cliente: '+d.defeito:''}]
  });
  showToast('📋 Cadastro preenchido com o que a secretária anotou. Confira e salve.');
  try{window.scrollTo(0,0);}catch(e){}
}

function testarAvisoSecretaria(){
  showToast('🧪 Mandando um aviso de teste…');
  secretariaChamar({acao:'avisoTeste'}).then(function(j){
    showToast(j.celulares?'✅ Aviso de teste criado. O celular deve tocar.':'✅ Aviso de teste criado (nenhum celular com notificação ligada).',5000);
    return secretariaAtualizar();
  }).catch(function(e){showToast('⚠️ Teste falhou: '+(e&&e.message||'sem conexão'));});
}

function secretariaIrParaPainel(){
  if(!confirm('Transformar ESTE aparelho no painel da secretária (tela cheia, só os avisos)?\n\nPara voltar ao app normal depois: segure o título do painel por 5 segundos.'))return;
  location.href=location.pathname+'?painel=1';
}

// ── Vídeo/foto/áudio do cliente (o Worker busca na Meta só para você) ──
var _secUrlArquivo=null,_secPedidoArquivo=0;

function secretariaPararMidia(){
  var caixa=document.getElementById('modal-box');
  if(caixa)caixa.querySelectorAll('video,audio').forEach(function(m){try{m.pause();}catch(e){}});
  if(_secUrlArquivo){try{URL.revokeObjectURL(_secUrlArquivo);}catch(e){}_secUrlArquivo=null;}
}

function secretariaAbrirArquivo(arq){
  arq=String(arq||'');
  if(!/^\d{5,40}$/.test(arq))return;
  secretariaPararMidia();
  var rodape='<div class="modal-footer" style="margin-top:10px;display:flex;gap:6px;">'+
    (_secPainel?'':'<button class="btn btn-close" data-sec="voltar" style="flex:1;justify-content:center;">← Avisos</button>')+
    '<button class="btn btn-close" data-sec="fechar" style="flex:1;justify-content:center;">Fechar</button></div>';
  var titulo='<div class="modal-title">📎 Arquivo do cliente</div>';
  openModal(titulo+'<div id="sec-arq-carregando" style="text-align:center;color:var(--text3);padding:24px 0;font-size:14px;">⏳ Buscando o arquivo…</div>'+rodape);
  var pedido=++_secPedidoArquivo;
  function aindaEsperando(){
    var ov=document.getElementById('modal-overlay');
    return pedido===_secPedidoArquivo&&ov&&ov.classList.contains('open')&&document.getElementById('sec-arq-carregando');
  }
  secretariaToken().then(function(token){
    return fetch(SECRETARIA_URL,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify({acao:'arquivo',id:arq})});
  }).then(function(r){
    var tipo=(r.headers.get('Content-Type')||'').split(';')[0].trim().toLowerCase();
    if(!r.ok||tipo==='application/json')return r.json().catch(function(){return{};}).then(function(j){throw new Error(j.erro||('erro '+r.status));});
    return r.blob().then(function(b){return{blob:b,tipo:tipo};});
  }).then(function(x){
    if(!aindaEsperando())return;
    _secUrlArquivo=URL.createObjectURL(x.blob);
    var u=_secUrlArquivo,corpo;
    if(/^video\//.test(x.tipo))corpo='<video src="'+u+'" controls autoplay playsinline style="width:100%;max-height:70vh;border-radius:10px;background:#000;"></video>';
    else if(/^image\//.test(x.tipo))corpo='<img src="'+u+'" alt="Foto do cliente" style="width:100%;max-height:72vh;object-fit:contain;border-radius:10px;background:#000;">';
    else if(/^audio\//.test(x.tipo))corpo='<audio src="'+u+'" controls autoplay style="width:100%;margin:16px 0;"></audio>';
    else corpo='<div style="text-align:center;padding:16px 0;"><a href="'+u+'" download="arquivo-do-cliente" style="color:var(--cyan);font-size:15px;font-weight:700;">⬇️ Baixar o arquivo</a></div>';
    openModal(titulo+corpo+rodape);
  }).catch(function(e){
    if(!aindaEsperando())return;
    openModal(titulo+'<div style="color:#ff9100;font-size:14px;padding:16px 0;">⚠️ '+esc((e&&e.message)||'Não consegui abrir o arquivo.')+'</div>'+rodape);
  });
}

// Fechou a janela (botão, toque fora ou outra tela): o vídeo/áudio para de tocar.
(function(){
  function ligar(){
    var ov=document.getElementById('modal-overlay');
    if(!ov||!window.MutationObserver)return;
    new MutationObserver(function(){if(!ov.classList.contains('open'))secretariaPararMidia();}).observe(ov,{attributes:true,attributeFilter:['class']});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ligar);else ligar();
})();

// ── v3.9: Conversas da secretária, Ensinar a secretária e Recomeçar conversa ──
var SEC_ETAPAS={coleta:'Conversando',conversa:'Conversando',midia:'Conversando',info:'Tirando dúvidas',entrega:'Escolhendo a entrega',luiz:'Com você (técnico)',finalizado:'Encerrado',confirmanome:'Confirmando o nome',garantia:'Garantia',cancelar:'Quer desistir'};
var _secConvTel='';
var _secConvDados=null; // v3.11: dados que a secretária anotou na conversa aberta

function secretariaRodape(voltar){
  return '<div class="modal-footer" style="margin-top:10px;display:flex;gap:6px;">'+
    '<button class="btn btn-close" data-sec="'+voltar+'" style="flex:1;justify-content:center;">← Voltar</button>'+
    '<button class="btn btn-close" data-sec="fechar" style="flex:1;justify-content:center;">Fechar</button></div>';
}

function secretariaAbrirConversas(){
  _secConvTel='';
  var titulo='<div class="modal-title">💬 Conversas da secretária</div>';
  openModal(titulo+'<div id="sec-conv-carregando" style="text-align:center;color:var(--text3);padding:24px 0;font-size:14px;">⏳ Buscando as conversas…</div>'+secretariaRodape('voltar'));
  secretariaChamar({acao:'conversas'}).then(function(j){
    if(!document.getElementById('sec-conv-carregando'))return;
    var lista=Array.isArray(j.conversas)?j.conversas:[];
    var html='<div style="font-size:11px;color:var(--text3);margin-bottom:8px;">Tudo o que os clientes conversaram com a secretária (as 40 mais recentes). Toque para ver a conversa inteira.</div>';
    if(!lista.length)html+='<div style="text-align:center;color:var(--text3);font-size:13px;padding:18px 0;">Nenhuma conversa ainda.</div>';
    html+=lista.map(function(c){
      var nome=c.nome||'Sem nome ainda';
      var ult=c.ultima?((c.ultima.de==='loja'?'🤖 ':'👤 ')+c.ultima.texto):'';
      return '<div data-sec="conversa" data-tel="'+esc(c.telefone)+'" style="cursor:pointer;background:rgba(255,255,255,.04);border:1px solid var(--border);border-radius:8px;padding:9px 10px;margin-bottom:7px;">'+
        '<div style="display:flex;justify-content:space-between;gap:6px;"><span style="font-size:13px;font-weight:700;color:#fff;">'+esc(nome)+'</span>'+
        '<span style="font-size:10px;color:var(--cyan);white-space:nowrap;">'+esc(SEC_ETAPAS[c.etapa]||c.etapa||'')+'</span></div>'+
        '<div style="font-size:11px;color:#aaa;margin-top:2px;">📱 '+esc(secretariaTelefone(c.telefone))+(c.equipamento?' · '+esc(c.equipamento):'')+' · '+(Number(c.mensagens)||0)+' msg</div>'+
        (ult?'<div style="font-size:11px;color:#ccc;margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">'+esc(ult)+'</div>':'')+
        (c.em?'<div style="font-size:10px;color:var(--text3);margin-top:3px;">⏰ '+secretariaQuando(c.em)+'</div>':'')+
      '</div>';
    }).join('');
    var est=Array.isArray(j.estrangeiros)?j.estrangeiros:[];
    if(est.length)html+='<div style="font-size:11px;color:var(--text3);margin-top:10px;">🌎 Números de fora do Brasil que escreveram e a secretária não atendeu: '+
      est.map(function(x){return esc('+'+x.tel)+(x.nome?' ('+esc(x.nome)+')':'');}).join(', ')+'</div>';
    openModal(titulo+html+secretariaRodape('voltar'));
  }).catch(function(e){
    if(!document.getElementById('sec-conv-carregando'))return;
    openModal(titulo+'<div style="color:#ff9100;font-size:14px;padding:16px 0;">⚠️ '+esc((e&&e.message)||'Não consegui buscar as conversas.')+'</div>'+secretariaRodape('voltar'));
  });
}

function secretariaAbrirConversa(tel){
  tel=String(tel||'').replace(/\D/g,'');
  if(!tel)return;
  _secConvTel=tel;
  var titulo='<div class="modal-title">💬 '+esc(secretariaTelefone(tel))+'</div>';
  openModal(titulo+'<div id="sec-conv-carregando" style="text-align:center;color:var(--text3);padding:24px 0;font-size:14px;">⏳ Buscando a conversa…</div>'+secretariaRodape('conversas'));
  secretariaChamar({acao:'conversa',telefone:tel}).then(function(j){
    if(!document.getElementById('sec-conv-carregando')||_secConvTel!==tel)return;
    var c=j.conversa;
    if(!c){openModal(titulo+'<div style="color:var(--text3);font-size:13px;padding:16px 0;">Essa conversa não existe mais.</div>'+secretariaRodape('conversas'));return;}
    var d=c.dados||{};
    _secConvDados=d;
    var html='<div style="font-size:12px;color:#ccc;margin-bottom:8px;">'+
      (d.nome?'👤 '+esc(d.nome)+'<br>':'')+(d.equipamento?'🤖 '+esc(d.equipamento)+'<br>':'')+(d.defeito?'🔧 '+esc(d.defeito)+'<br>':'')+
      '<span style="color:var(--cyan);">'+esc(SEC_ETAPAS[c.etapa]||c.etapa||'')+'</span>'+(c.criadoEm?' · começou '+secretariaQuando(c.criadoEm):'')+'</div>';
    html+='<div style="display:flex;flex-direction:column;gap:5px;margin-bottom:8px;">'+(c.historico||[]).map(function(h){
      var t=String(h.texto||'');
      var nota=/^\[.*\]$/.test(t);
      var loja=h.de==='loja';
      if(nota)return '<div style="align-self:center;font-size:10px;color:var(--text3);font-style:italic;text-align:center;max-width:90%;">'+esc(t.slice(1,-1))+'</div>';
      return '<div style="align-self:'+(loja?'flex-end':'flex-start')+';max-width:85%;background:'+(loja?'rgba(0,229,255,.12)':'rgba(255,255,255,.07)')+';border:1px solid '+(loja?'rgba(0,229,255,.3)':'var(--border)')+';border-radius:10px;padding:6px 9px;font-size:12px;color:#eee;white-space:pre-wrap;word-break:break-word;">'+
        '<div style="font-size:9px;color:'+(loja?'var(--cyan)':'#aaa')+';margin-bottom:2px;">'+(loja?'🤖 Secretária':'👤 Cliente')+'</div>'+esc(t)+'</div>';
    }).join('')+'</div>';
    var arquivos=secretariaBotoesArquivos({arquivos:c.arquivos},'style="background:rgba(255,214,0,.1);border:1px solid rgba(255,214,0,.4);color:#ffd600;'+SEC_BT+'"');
    if(arquivos)html+='<div style="display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px;">'+arquivos+'</div>';
    html+='<div style="display:flex;flex-wrap:wrap;gap:5px;">'+
      '<button data-sec="whats" data-id="" data-tel="'+esc(tel)+'" style="flex:1;background:rgba(0,230,118,.15);border:1px solid rgba(0,230,118,.4);color:#00e676;'+SEC_BT+'">💬 Assumir no meu WhatsApp</button>'+
      '<button data-sec="cadastrar" data-id="" data-tel="'+esc(tel)+'" style="background:rgba(255,214,0,.1);border:1px solid rgba(255,214,0,.4);color:#ffd600;'+SEC_BT+'">📋 Cadastrar</button>'+
      '<button data-sec="ensinar" style="background:rgba(170,120,255,.12);border:1px solid rgba(170,120,255,.4);color:#c9a7ff;'+SEC_BT+'">🧠 Ensinar</button>'+
      '<button data-sec="recomecar" data-tel="'+esc(tel)+'" style="background:rgba(255,145,0,.1);border:1px solid rgba(255,145,0,.4);color:#ff9100;'+SEC_BT+'">🔄 Recomeçar</button>'+
    '</div>';
    openModal(titulo+html+secretariaRodape('conversas'));
  }).catch(function(e){
    if(!document.getElementById('sec-conv-carregando'))return;
    openModal(titulo+'<div style="color:#ff9100;font-size:14px;padding:16px 0;">⚠️ '+esc((e&&e.message)||'Não consegui buscar a conversa.')+'</div>'+secretariaRodape('conversas'));
  });
}

function secretariaRecomecar(tel){
  tel=String(tel||'').replace(/\D/g,'');
  if(!tel)return;
  if(!confirm('Recomeçar a conversa de '+secretariaTelefone(tel)+' do zero?\n\nA secretária esquece o que foi falado nesta conversa, e a próxima mensagem desse número recebe o oi de novo. (Bom para testar.)'))return;
  secretariaChamar({acao:'recomecar',telefone:tel}).then(function(){
    secretariaDizer('✅ Conversa recomeçada. A próxima mensagem desse número recebe o oi.',6000);
    secretariaAbrirConversas();
  }).catch(function(e){secretariaDizer('⚠️ Não consegui recomeçar: '+((e&&e.message)||'sem conexão'),7000);});
}

var _secRegras=[];
function secretariaAbrirEnsinar(){
  var titulo='<div class="modal-title">🧠 Ensinar a secretária</div>';
  openModal(titulo+'<div id="sec-ens-carregando" style="text-align:center;color:var(--text3);padding:24px 0;font-size:14px;">⏳ Buscando o que você já ensinou…</div>'+secretariaRodape(_secConvTel?'conversa-volta':'voltar'));
  secretariaChamar({acao:'regras'}).then(function(j){
    if(!document.getElementById('sec-ens-carregando'))return;
    _secRegras=Array.isArray(j.regras)?j.regras:[];
    secretariaDesenharEnsinar();
  }).catch(function(e){
    if(!document.getElementById('sec-ens-carregando'))return;
    openModal(titulo+'<div style="color:#ff9100;font-size:14px;padding:16px 0;">⚠️ '+esc((e&&e.message)||'Não consegui buscar.')+'</div>'+secretariaRodape(_secConvTel?'conversa-volta':'voltar'));
  });
}

function secretariaDesenharEnsinar(){
  var titulo='<div class="modal-title">🧠 Ensinar a secretária</div>';
  var html='<div style="font-size:11px;color:var(--text3);margin-bottom:8px;">Escreva do jeito que você falaria. Ela segue isso em todas as conversas. Ex.: <i>Não consertamos ventilador</i> · <i>Não atendemos aos sábados</i> · <i>Robô da marca X a gente não pega</i>.</div>';
  html+=_secRegras.length?_secRegras.map(function(r,i){
    return '<div style="display:flex;gap:6px;align-items:center;background:rgba(255,255,255,.04);border:1px solid var(--border);border-radius:8px;padding:7px 9px;margin-bottom:6px;">'+
      '<span style="flex:1;font-size:12px;color:#eee;">'+esc(r)+'</span>'+
      '<button data-sec="regra-apagar" data-id="'+i+'" style="background:rgba(255,23,68,.1);border:1px solid rgba(255,23,68,.3);color:#ff1744;'+SEC_BT+'">🗑️</button></div>';
  }).join(''):'<div style="color:var(--text3);font-size:12px;padding:6px 0 10px;">Nada ensinado ainda.</div>';
  html+='<textarea id="sec-regra-nova" maxlength="300" rows="2" placeholder="Ex.: Não consertamos ventilador" style="width:100%;box-sizing:border-box;background:#0e1118;border:1px solid #1e2d45;border-radius:8px;padding:9px;color:#e0f0ff;font-size:13px;margin-top:4px;"></textarea>'+
    '<button data-sec="regra-add" class="btn btn-cyan" style="width:100%;justify-content:center;margin-top:6px;font-size:13px;padding:9px;">➕ Ensinar isso</button>';
  openModal(titulo+html+secretariaRodape(_secConvTel?'conversa-volta':'voltar'));
}

function secretariaSalvarRegras(novas,msgOk){
  secretariaChamar({acao:'salvarRegras',regras:novas}).then(function(j){
    _secRegras=Array.isArray(j.regras)?j.regras:novas;
    secretariaDizer(msgOk,4000);
    secretariaDesenharEnsinar();
  }).catch(function(e){secretariaDizer('⚠️ Não consegui salvar: '+((e&&e.message)||'sem conexão'),7000);});
}

function secretariaRegraAdicionar(){
  var el=document.getElementById('sec-regra-nova');
  var t=el?String(el.value||'').replace(/\s+/g,' ').trim():'';
  if(!t){secretariaDizer('Escreva o que ela deve saber.');return;}
  if(_secRegras.length>=50){secretariaDizer('⚠️ Já tem 50 coisas ensinadas. Apague alguma antes.');return;}
  secretariaSalvarRegras(_secRegras.concat(t),'✅ Ensinado. Ela já usa isso nas próximas conversas.');
}

function secretariaRegraApagar(i){
  i=Number(i);
  if(!(i>=0&&i<_secRegras.length))return;
  if(!confirm('Apagar: "'+_secRegras[i]+'"?'))return;
  secretariaSalvarRegras(_secRegras.filter(function(x,k){return k!==i;}),'🗑️ Apagado.');
}

// Um só ouvinte para os botões dos avisos (janela e painel).
document.addEventListener('click',function(e){
  var b=e.target&&e.target.closest?e.target.closest('[data-sec]'):null;
  if(!b)return;
  var acao=b.getAttribute('data-sec'),id=b.getAttribute('data-id')||'';
  if(acao==='whats')secretariaAbrirWhats(id,b.getAttribute('data-tel'));
  else if(acao==='cadastrar')secretariaCadastrar(id,b.getAttribute('data-tel'));
  else if(acao==='visto')secretariaMarcar(id);
  else if(acao==='todos')secretariaMarcarTodos();
  else if(acao==='apagar')secretariaApagar(id);
  else if(acao==='arquivo')secretariaAbrirArquivo(b.getAttribute('data-arq'));
  else if(acao==='notif')ativarNotificacoesSecretaria(false);
  else if(acao==='teste')testarAvisoSecretaria();
  else if(acao==='painel')secretariaIrParaPainel();
  else if(acao==='voltar'){secretariaPararMidia();abrirAvisosSecretaria();}
  else if(acao==='fechar'){secretariaPararMidia();closeModal();}
  else if(acao==='conversas'){secretariaPararMidia();secretariaAbrirConversas();}
  else if(acao==='conversa')secretariaAbrirConversa(b.getAttribute('data-tel'));
  else if(acao==='conversa-volta'){if(_secConvTel)secretariaAbrirConversa(_secConvTel);else abrirAvisosSecretaria();}
  else if(acao==='recomecar')secretariaRecomecar(b.getAttribute('data-tel'));
  else if(acao==='ensinar')secretariaAbrirEnsinar();
  else if(acao==='regra-add')secretariaRegraAdicionar();
  else if(acao==='regra-apagar')secretariaRegraApagar(id);
  else return;
  e.preventDefault();
});

// ── Notificação no celular ──
var SEC_PUSH_CHAVE='moledo_sec_push2';

function secretariaChaveBytes(b64){
  var s=b64.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';
  var bin=atob(s),out=new Uint8Array(bin.length);
  for(var i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);
  return out;
}

function ativarNotificacoesSecretaria(silencioso){
  if(!('serviceWorker' in navigator)||!('PushManager' in window)||!window.Notification){
    if(!silencioso)secretariaDizer('⚠️ Este navegador não aceita notificação. No iPhone, adicione o app à Tela de Início.',6000);
    return Promise.resolve(false);
  }
  var reg;
  return navigator.serviceWorker.register('sw.js').then(function(r){
    reg=r;
    return silencioso?Notification.permission:Notification.requestPermission();
  }).then(function(perm){
    if(perm!=='granted'){if(!silencioso)secretariaDizer('⚠️ Notificação não permitida neste celular.');return false;}
    return navigator.serviceWorker.ready.then(function(){
      return reg.pushManager.getSubscription();
    }).then(function(sub){
      if(sub)return sub;
      return secretariaChamar({acao:'chavePush'}).then(function(j){
        return reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:secretariaChaveBytes(j.chave)});
      });
    }).then(function(sub){
      var dados=sub.toJSON?sub.toJSON():{};
      var marca=sub.endpoint+'|'+todayISO();
      // Em silêncio renova no máximo 1 vez por dia (cada renovação é uma gravação na secretária).
      if(silencioso&&_secCelulares>0&&localStorage.getItem(SEC_PUSH_CHAVE)===marca)return true;
      // As chaves do celular vão junto: assim a notificação já chega com o aviso escrito.
      return secretariaChamar({acao:'inscrever',inscricao:{endpoint:sub.endpoint,keys:dados.keys||null}}).then(function(j){
        try{localStorage.setItem(SEC_PUSH_CHAVE,marca);}catch(e){}
        if(j&&j.celulares)_secCelulares=j.celulares;
        if(!silencioso){secretariaDizer('🔔 Notificação ligada neste celular!',4000);secretariaRedesenhar();}
        return true;
      });
    });
  }).catch(function(e){
    console.log('secretaria push',e&&e.message);
    if(!silencioso)secretariaDizer('⚠️ Não consegui ligar a notificação: '+(e&&e.message||'erro'),6000);
    return false;
  });
}

// ── Lista de clientes para a secretária (Fase 2) ──
// Só quem já teve equipamento com a gente. Vai: nome, telefone, tipo (cliente/vendedor),
// nº da OS, modelo, situação (bancada, pronto, garantia), datas e se espera peça.
// Não vai: valores, número de série, endereço nem observações.
var SEC_DIR_CHAVE='moledo_sec_dir';
var _secDirTimer=null,_secDirEnviando=false,_secDirIniciado=false;

function secretariaDataISO(v){var s=String(v||'').slice(0,10);return /^\d{4}-\d{2}-\d{2}$/.test(s)?s:'';}

function secretariaDiretorio(){
  var base=window.DB||{};
  var porId={},saida={},ordem=[],hoje=todayISO();
  (base.clientes||[]).forEach(function(c){if(c&&c.id)porId[c.id]=c;});
  function registro(c){
    if(!saida[c.id]){
      saida[c.id]={tel:String(c.whatsapp||'').replace(/\D/g,''),nome:String(c.nome||'').trim(),tipo:['cf','vd','vc'].indexOf(c.tipo)>=0?c.tipo:'cf',antigo:false,eq:[]};
      ordem.push(c.id);
    }
    return saida[c.id];
  }
  function item(r){
    var num=r.numVisual!=null&&r.numVisual!==''?'#'+String(r.numVisual).padStart(3,'0'):'';
    return {os:num,modelo:String(descricaoEquipamento(r)||'equipamento').trim(),cf:String(r.nomeClienteFinal||'').trim()};
  }
  function somar(r,daLixeira){
    if(!r||!r.clienteId||!porId[r.clienteId])return;
    var reg=registro(porId[r.clienteId]);
    if(daLixeira||r._cancelado||r.status==='cancelado'){reg.antigo=true;return;}
    if(equipamentoFisicamenteComigo(r)){
      // Voltou na garantia: conta os dias a partir da volta, não da primeira entrada.
      var volta='';
      (r.mensagens||[]).forEach(function(m){var d=m&&m.tipo==='voltouReparo'?secretariaDataISO(m.data):'';if(d>volta)volta=d;});
      var x=item(r);
      x.st=r.servicoPronto?'pronto':'bancada';
      x.entrada=volta||secretariaDataISO(r.dataEntrada);
      x.peca=!!r.aguardandoPeca;
      x.pecaPrev=r.aguardandoPeca?secretariaDataISO(r.aguardandoPeca.dataPrevista):'';
      reg.eq.push(x);
      return;
    }
    reg.antigo=true;
    var ate=secretariaDataISO(r.garantiaAte);
    if((r.entregue===true||r.dataEntrega)&&ate&&ate>=hoje){
      var g=item(r);
      g.st='garantia';g.garantiaAte=ate;
      reg.eq.push(g);
    }
  }
  (base.robos||[]).forEach(function(r){somar(r,false);});
  (base.lixeira||[]).forEach(function(x){if(x&&x.robo)somar(x.robo,true);});
  return {v:1,clientes:ordem.map(function(id){
    var c=saida[id];
    // Os que estão aqui na loja primeiro, depois os da garantia.
    c.eq.sort(function(a,b){return (a.st==='garantia'?1:0)-(b.st==='garantia'?1:0);});
    return c;
  })};
}

function secretariaHash(s){
  var h=5381;
  for(var i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;
  return (h>>>0).toString(36)+'.'+s.length;
}

function secretariaEsquecerDiretorio(){try{localStorage.removeItem(SEC_DIR_CHAVE);}catch(e){}}

// Manda só quando mudou alguma coisa (cada envio é uma gravação na secretária).
function secretariaEnviarDiretorio(){
  if(_secPainel||_secDirEnviando)return;
  if(window._fbReady!==true||document.documentElement.getAttribute('data-access-validado')!=='sim')return;
  if(!window.DB||!Array.isArray(window.DB.robos))return;
  var dir,texto;
  try{dir=secretariaDiretorio();texto=JSON.stringify(dir);}catch(e){console.log('secretaria clientes',e&&e.message);return;}
  if(texto.length>850000){console.log('secretaria clientes: lista grande demais',texto.length);return;}
  var h=secretariaHash(texto),antes=null;
  try{antes=JSON.parse(localStorage.getItem(SEC_DIR_CHAVE)||'null');}catch(e){}
  if(antes&&antes.h===h)return;
  _secDirEnviando=true;
  secretariaChamar({acao:'clientes',diretorio:dir}).then(function(j){
    try{localStorage.setItem(SEC_DIR_CHAVE,JSON.stringify({h:h,em:Date.now(),n:j.clientes||0}));}catch(e){}
    _secClientesInfo={total:j.clientes||0,em:Date.now()};
  }).catch(function(e){console.log('secretaria clientes',e&&e.message);}).then(function(){_secDirEnviando=false;});
}

function secretariaIniciarDiretorio(){
  if(_secDirIniciado||_secPainel)return;
  _secDirIniciado=true;
  setTimeout(secretariaEnviarDiretorio,20000);
  setTimeout(secretariaEnviarDiretorio,90000);
  setInterval(secretariaEnviarDiretorio,600000);
  // Mexeu e já fechou/trocou de app antes dos 45 s: manda na hora (se mudou).
  document.addEventListener('visibilitychange',function(){
    if(document.visibilityState!=='hidden'||!_secDirTimer)return;
    clearTimeout(_secDirTimer);_secDirTimer=null;
    secretariaEnviarDiretorio();
  });
}

// Chamado pelo saveDB: espera 45 s sem mudanças e manda (se mudou o que a secretária usa).
function secretariaAgendarDiretorio(){
  if(_secPainel||!_secDirIniciado)return;
  clearTimeout(_secDirTimer);
  _secDirTimer=setTimeout(function(){_secDirTimer=null;secretariaEnviarDiretorio();},45000);
}

// ── Painel em tela cheia (celular da loja) ──
var _secTelaLigada=null;

// ── v3.10: campainha do painel da loja ──
// "Ding-dong" 3 vezes (não é sirene). O navegador só deixa tocar som depois de um toque na
// tela: o primeiro toque no painel já libera o som (e fica liberado enquanto o painel estiver aberto).
var _secSom=null;
function secretariaSomContexto(){
  if(_secSom)return _secSom;
  var C=window.AudioContext||window.webkitAudioContext;
  if(!C)return null;
  try{_secSom=new C();}catch(e){_secSom=null;}
  return _secSom;
}
function secretariaSomLiberado(){var c=secretariaSomContexto();return !!c&&c.state==='running';}
function secretariaLiberarSom(){
  var c=secretariaSomContexto();
  if(!c)return;
  var p=c.state!=='running'&&c.resume?c.resume():null;
  if(p&&p.then)p.then(secretariaPainelDica,function(){});else secretariaPainelDica();
}
function secretariaNota(c,freq,inicio,dur,vol){
  var o=c.createOscillator(),g=c.createGain();
  o.type='sine';o.frequency.setValueAtTime(freq,inicio);
  g.gain.setValueAtTime(0.0001,inicio);
  g.gain.exponentialRampToValueAtTime(vol,inicio+0.02);
  g.gain.exponentialRampToValueAtTime(0.0001,inicio+dur);
  o.connect(g);g.connect(c.destination);
  o.start(inicio);o.stop(inicio+dur+0.05);
}
var _secTocandoAte=0;
function secretariaCampainha(){
  var c=secretariaSomContexto();
  if(!c||c.state!=='running')return false;
  var agora=c.currentTime;
  if(agora<_secTocandoAte)return true; // já está tocando: não embola
  for(var i=0;i<3;i++){
    var t=agora+0.05+i*1.8;
    secretariaNota(c,659.25,t,1.1,0.9);      // ding (Mi)
    secretariaNota(c,1318.5,t,0.5,0.15);     // brilho do ding
    secretariaNota(c,523.25,t+0.55,1.3,0.9); // dong (Dó)
    secretariaNota(c,1046.5,t+0.55,0.5,0.12);
  }
  _secTocandoAte=agora+0.05+3*1.8;
  return true;
}

function secretariaPainelCriar(){
  if(document.getElementById('painel-sec'))return;
  var el=document.createElement('div');
  el.id='painel-sec';
  el.innerHTML=
    '<div class="ps-topo">'+
      '<div class="ps-linha" style="margin-top:0;"><span class="ps-titulo" id="ps-titulo">📲 Secretária MoLeDo</span><span class="ps-relogio" id="ps-relogio"></span></div>'+
      '<div class="ps-linha"><span id="ps-data"></span><span id="ps-uso"></span></div>'+
      '<div class="ps-msg" id="ps-msg" style="display:none;"></div>'+
      '<div class="ps-dica" id="ps-dica">👆 Toque na tela para ficar em tela cheia</div>'+
      '<div id="ps-notif"></div>'+
    '</div>'+
    '<div class="ps-lista" id="ps-lista"><div class="ps-vazio">⏳ Carregando os avisos…</div></div>';
  document.body.appendChild(el);
  // Tela cheia só pode ser pedida num toque: o primeiro toque em qualquer lugar do painel já pede.
  el.addEventListener('click',function(){secretariaTelaCheia();secretariaManterTelaLigada();secretariaLiberarSom();},true);
  el.addEventListener('touchstart',secretariaLiberarSom,{capture:true,passive:true});
  secretariaSomContexto();
  secretariaSaidaSecreta(document.getElementById('ps-titulo'));
  document.addEventListener('fullscreenchange',secretariaPainelDica);
  secretariaPainelRelogio();
  setInterval(secretariaPainelRelogio,15000);
  secretariaManterTelaLigada();
  secretariaPainelDica();
  secretariaPainelDesenhar();
}

function secretariaPainelRelogio(){
  var r=document.getElementById('ps-relogio'),d=document.getElementById('ps-data');
  var agora=new Date();
  if(r)r.textContent=agora.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
  if(d){var s=agora.toLocaleDateString('pt-BR',{weekday:'long',day:'2-digit',month:'2-digit'});d.textContent=s.charAt(0).toUpperCase()+s.slice(1);}
}

function secretariaPainelDica(){
  var d=document.getElementById('ps-dica');
  if(!d)return;
  var precisaTela=!(document.fullscreenElement||!document.documentElement.requestFullscreen);
  var precisaSom=!!secretariaSomContexto()&&!secretariaSomLiberado();
  d.textContent=precisaSom&&precisaTela?'👆 Toque na tela para ligar o som e ficar em tela cheia':precisaSom?'🔇 Toque na tela para ligar o som da campainha':'👆 Toque na tela para ficar em tela cheia';
  d.style.display=precisaTela||precisaSom?'block':'none';
}

function secretariaTelaCheia(){
  var raiz=document.documentElement;
  if(document.fullscreenElement||!raiz.requestFullscreen)return;
  try{var p=raiz.requestFullscreen({navigationUI:'hide'});if(p&&p.catch)p.catch(function(){});}catch(e){}
}

// A tela do celular não apaga enquanto o painel está aberto.
function secretariaManterTelaLigada(){
  if(!('wakeLock' in navigator)||document.visibilityState!=='visible'||_secTelaLigada)return;
  navigator.wakeLock.request('screen').then(function(w){
    _secTelaLigada=w;
    w.addEventListener('release',function(){_secTelaLigada=null;});
  }).catch(function(){});
}

// Sair do painel: segurar o título por 5 segundos (não aparece escrito na tela).
function secretariaSaidaSecreta(el){
  if(!el)return;
  var t=null;
  function parar(){if(t){clearTimeout(t);t=null;}}
  el.addEventListener('pointerdown',function(){
    parar();
    t=setTimeout(function(){
      t=null;
      if(confirm('Sair do painel da secretária e voltar para o app normal neste aparelho?'))secretariaSairDoPainel();
    },5000);
  });
  ['pointerup','pointercancel','pointerleave'].forEach(function(n){el.addEventListener(n,parar);});
  el.addEventListener('contextmenu',function(e){e.preventDefault();});
}

function secretariaSairDoPainel(){
  try{localStorage.removeItem(SEC_PAINEL_CHAVE);}catch(e){}
  try{if(document.fullscreenElement&&document.exitFullscreen)document.exitFullscreen();}catch(e){}
  location.replace(location.pathname);
}

function secretariaCartaoPainel(a){
  var tel=String(a.telefone||'').replace(/\D/g,'');
  var botoes=secretariaBotoesArquivos(a,'class="ps-bt arq"')+(!a.lido?'<button data-sec="visto" data-id="'+esc(a.id)+'" class="ps-bt">✓ Visto</button>':'');
  return '<div class="ps-card'+(a.urgente&&!a.lido?' urgente':'')+(a.lido?' lido':'')+'">'+
    '<div class="ps-tit">'+(a.lido?'':'🆕 ')+esc(a.titulo||'Atendimento')+'</div>'+
    (a.resumo?'<div class="ps-res">'+esc(a.resumo)+'</div>':'')+
    (a.motivo?'<div class="ps-mot">'+esc(a.motivo)+'</div>':'')+
    '<div class="ps-info">⏰ '+secretariaQuando(a.em)+(tel?' · 📱 '+esc(secretariaTelefone(tel)):'')+(a.nomeWhatsApp?' · '+esc(a.nomeWhatsApp):'')+'</div>'+
    (botoes?'<div class="ps-bts">'+botoes+'</div>':'')+
  '</div>';
}

function secretariaPainelDesenhar(){
  var lista=document.getElementById('ps-lista');
  if(!lista)return;
  var uso=document.getElementById('ps-uso');
  if(uso){uso.textContent=secretariaTextoUso(_secUso,true);uso.style.color=secretariaCorUso(_secUso);}
  var msg=document.getElementById('ps-msg');
  if(msg){
    var texto=_secMsg||(_secErro?'⚠️ Sem conexão com a secretária agora. Tentando de novo…':'');
    msg.textContent=texto;msg.style.display=texto?'block':'none';
  }
  var notif=document.getElementById('ps-notif');
  if(notif){
    var suporta=('serviceWorker' in navigator)&&('PushManager' in window)&&window.Notification;
    notif.innerHTML=suporta&&Notification.permission!=='granted'?'<button data-sec="notif" class="ps-bt" style="width:100%;margin-top:8px;">🔔 Ativar notificação neste celular</button>':'';
  }
  if(!_secCarregou){lista.innerHTML='<div class="ps-vazio">⏳ Carregando os avisos…</div>';return;}
  var naoLidos=_secAvisos.filter(function(a){return !a.lido;});
  var lidos=_secAvisos.filter(function(a){return a.lido;});
  // Urgentes primeiro, depois os novos; os já vistos ficam apagadinhos embaixo.
  naoLidos.sort(function(a,b){return ((b.urgente?1:0)-(a.urgente?1:0))||((b.em||0)-(a.em||0));});
  lidos.sort(function(a,b){return (b.em||0)-(a.em||0);});
  var html='';
  if(naoLidos.length>1)html+='<button data-sec="todos" class="ps-bt" style="width:100%;margin-bottom:12px;">✓ Marcar todos como vistos ('+naoLidos.length+')</button>';
  if(!naoLidos.length)html+='<div class="ps-vazio">'+(_secAvisos.length?'✅ Tudo visto. Nenhum atendimento novo.':'Nenhum aviso da secretária ainda.')+'</div>';
  html+=naoLidos.concat(lidos.slice(0,15)).map(secretariaCartaoPainel).join('');
  var topo=lista.scrollTop;
  lista.innerHTML=html;
  lista.scrollTop=topo;
}
