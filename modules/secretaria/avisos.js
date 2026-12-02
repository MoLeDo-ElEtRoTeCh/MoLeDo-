// ══════════════════════════════════════
// 📲 AVISOS DA SECRETÁRIA (WhatsApp)
// Quando a secretária passa um atendimento para o técnico, o aviso aparece
// aqui no app (botão 📲 com o número de novos) e toca no celular.
// Só o dono logado consegue ler: o Worker confere o login do Firebase.
// ══════════════════════════════════════
var SECRETARIA_URL='https://moledo-secretaria.moledoeletrotech.workers.dev/app';
var _secAvisos=[];
var _secIdsVistos=null;      // ids já conhecidos nesta abertura do app (para o aviso na tela)
var _secTimer=null;
var _secCelulares=0;

function secretariaChamar(corpo){
  if(typeof window._getPrintAuthContext!=='function')return Promise.reject(new Error('Faça login.'));
  return window._getPrintAuthContext(false).then(function(ctx){
    return fetch(SECRETARIA_URL,{
      method:'POST',
      headers:{'Content-Type':'application/json','Authorization':'Bearer '+ctx.token},
      body:JSON.stringify(corpo)
    });
  }).then(function(r){
    return r.json().catch(function(){return{};}).then(function(j){
      if(!r.ok)throw new Error(j.erro||('erro '+r.status));
      return j;
    });
  });
}

function secretariaNaoLidos(){return _secAvisos.filter(function(a){return !a.lido;}).length;}

function secretariaBadge(){
  var b=document.getElementById('badge-secretaria');
  if(!b)return;
  var n=secretariaNaoLidos();
  if(n){b.textContent=n;b.style.display='inline-block';}
  else b.style.display='none';
}

function secretariaAtualizar(){
  return secretariaChamar({acao:'listar'}).then(function(j){
    _secAvisos=Array.isArray(j.avisos)?j.avisos:[];
    _secCelulares=j.celulares||0;
    var novos=[];
    if(_secIdsVistos){
      novos=_secAvisos.filter(function(a){return !a.lido&&!_secIdsVistos[a.id];});
    }else _secIdsVistos={};
    _secAvisos.forEach(function(a){_secIdsVistos[a.id]=true;});
    secretariaBadge();
    if(novos.length)showToast('📲 Secretária: '+(novos[0].titulo||'novo atendimento'),5000);
    var aberto=document.getElementById('sec-lista');
    if(aberto)abrirAvisosSecretaria();
  }).catch(function(e){console.log('secretaria avisos',e&&e.message);});
}

function iniciarAvisosSecretaria(){
  if(_secTimer)return;
  secretariaAtualizar();
  _secTimer=setInterval(function(){if(document.visibilityState==='visible')secretariaAtualizar();},60000);
  document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible')secretariaAtualizar();});
  if('serviceWorker' in navigator){
    navigator.serviceWorker.addEventListener('message',function(e){if(e.data==='secretaria-aviso')secretariaAtualizar();});
    // Se este celular já tinha ativado as notificações, renova a inscrição em silêncio.
    if(window.Notification&&Notification.permission==='granted')ativarNotificacoesSecretaria(true);
  }
  if(window.location.hash.indexOf('secretaria')!==-1)setTimeout(abrirAvisosSecretaria,800);
}

function secretariaQuando(ms){
  var d=new Date(ms);
  return d.toLocaleString('pt-BR',{weekday:'short',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
}

function secretariaTelefone(t){
  t=String(t||'').replace(/\D/g,'');
  var m=t.match(/^55(\d{2})(\d{4,5})(\d{4})$/);
  return m?'('+m[1]+') '+m[2]+'-'+m[3]:t;
}

function abrirAvisosSecretaria(){
  var html='<div class="modal-title">📲 Secretária — atendimentos</div><div id="sec-lista">';
  var suporta=('serviceWorker' in navigator)&&('PushManager' in window)&&window.Notification;
  var ligado=suporta&&Notification.permission==='granted';
  html+='<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;">'+
    (ligado?
      '<span style="flex:1;font-size:11px;color:#00e676;align-self:center;">🔔 Notificação ligada neste celular</span>':
      '<button onclick="ativarNotificacoesSecretaria(false)" class="btn btn-cyan" style="flex:1;justify-content:center;font-size:12px;padding:8px;">🔔 Ativar notificação neste celular</button>')+
    '<button onclick="testarAvisoSecretaria()" class="btn btn-close" style="font-size:12px;padding:8px;">🧪 Testar</button>'+
  '</div>';
  if(!_secAvisos.length){
    html+='<div style="text-align:center;color:var(--text3);font-size:13px;padding:18px 0;">Nenhum atendimento passado pela secretária ainda.</div>';
  }else{
    if(secretariaNaoLidos())html+='<div style="text-align:right;margin-bottom:6px;"><button onclick="secretariaMarcarTodos()" style="background:none;border:none;color:var(--cyan);font-size:11px;cursor:pointer;">✓ marcar todos como vistos</button></div>';
    html+=_secAvisos.map(function(a){
      var tel=String(a.telefone||'').replace(/\D/g,'');
      var cor=a.lido?'var(--border)':'rgba(0,229,255,.5)';
      return '<div style="background:rgba(255,255,255,.04);border:1px solid '+cor+';border-radius:8px;padding:9px 10px;margin-bottom:7px;opacity:'+(a.lido?'0.6':'1')+';">'+
        '<div style="font-size:13px;font-weight:700;color:#fff;">'+(a.lido?'':'🆕 ')+esc(a.titulo||'Atendimento')+'</div>'+
        (a.resumo?'<div style="font-size:12px;color:#ccc;margin-top:2px;">'+esc(a.resumo)+'</div>':'')+
        (a.motivo?'<div style="font-size:11px;color:#aaa;margin-top:3px;">'+esc(a.motivo)+'</div>':'')+
        '<div style="font-size:10px;color:var(--text3);margin-top:3px;">⏰ '+secretariaQuando(a.em)+(tel?' · 📱 '+esc(secretariaTelefone(tel)):'')+(a.nomeWhatsApp?' · '+esc(a.nomeWhatsApp):'')+'</div>'+
        '<div style="display:flex;gap:5px;margin-top:7px;">'+
          (tel?'<button onclick="secretariaAbrirWhats(\''+esc(a.id)+'\',\''+tel+'\')" style="flex:1;background:rgba(0,230,118,.15);border:1px solid rgba(0,230,118,.4);color:#00e676;border-radius:6px;padding:6px;font-size:11px;font-weight:700;cursor:pointer;">💬 Abrir conversa</button>':'')+
          (!a.lido?'<button onclick="secretariaMarcar(\''+esc(a.id)+'\')" style="background:rgba(0,229,255,.1);border:1px solid rgba(0,229,255,.3);color:var(--cyan);border-radius:6px;padding:6px 9px;font-size:11px;font-weight:700;cursor:pointer;">✓ Visto</button>':'')+
          '<button onclick="secretariaApagar(\''+esc(a.id)+'\')" style="background:rgba(255,23,68,.1);border:1px solid rgba(255,23,68,.3);color:#ff1744;border-radius:6px;padding:6px 9px;font-size:11px;cursor:pointer;">🗑️</button>'+
        '</div>'+
      '</div>';
    }).join('');
  }
  html+='</div><div class="modal-footer" style="margin-top:8px;"><button class="btn btn-close" onclick="closeModal()" style="width:100%;justify-content:center;">Fechar</button></div>';
  openModal(html);
}

function secretariaMarcar(id){
  _secAvisos.forEach(function(a){if(a.id===id)a.lido=true;});
  secretariaBadge();abrirAvisosSecretaria();
  secretariaChamar({acao:'lido',id:id}).catch(function(){showToast('⚠️ Não consegui marcar agora.');});
}

function secretariaMarcarTodos(){
  _secAvisos.forEach(function(a){a.lido=true;});
  secretariaBadge();abrirAvisosSecretaria();
  secretariaChamar({acao:'lido',todos:true}).catch(function(){showToast('⚠️ Não consegui marcar agora.');});
}

function secretariaApagar(id){
  if(!confirm('Apagar este aviso da lista?'))return;
  _secAvisos=_secAvisos.filter(function(a){return a.id!==id;});
  secretariaBadge();abrirAvisosSecretaria();
  secretariaChamar({acao:'apagar',id:id}).catch(function(){showToast('⚠️ Não consegui apagar agora.');});
}

function secretariaAbrirWhats(id,tel){
  window.open('https://wa.me/'+String(tel).replace(/\D/g,''),'_blank');
  var a=_secAvisos.find(function(x){return x.id===id;});
  if(a&&!a.lido)secretariaMarcar(id);
}

function testarAvisoSecretaria(){
  showToast('🧪 Mandando um aviso de teste…');
  secretariaChamar({acao:'avisoTeste'}).then(function(j){
    showToast(j.celulares?'✅ Aviso de teste criado. O celular deve tocar.':'✅ Aviso de teste criado (nenhum celular com notificação ligada).',5000);
    return secretariaAtualizar();
  }).catch(function(e){showToast('⚠️ Teste falhou: '+(e&&e.message||'sem conexão'));});
}

function secretariaChaveBytes(b64){
  var s=b64.replace(/-/g,'+').replace(/_/g,'/');while(s.length%4)s+='=';
  var bin=atob(s),out=new Uint8Array(bin.length);
  for(var i=0;i<bin.length;i++)out[i]=bin.charCodeAt(i);
  return out;
}

function ativarNotificacoesSecretaria(silencioso){
  if(!('serviceWorker' in navigator)||!('PushManager' in window)||!window.Notification){
    if(!silencioso)showToast('⚠️ Este navegador não aceita notificação. No iPhone, adicione o app à Tela de Início.',6000);
    return Promise.resolve(false);
  }
  var reg;
  return navigator.serviceWorker.register('sw.js').then(function(r){
    reg=r;
    return silencioso?Notification.permission:Notification.requestPermission();
  }).then(function(perm){
    if(perm!=='granted'){if(!silencioso)showToast('⚠️ Notificação não permitida neste celular.',5000);return false;}
    return navigator.serviceWorker.ready.then(function(){
      return secretariaChamar({acao:'chavePush'});
    }).then(function(j){
      return reg.pushManager.getSubscription().then(function(sub){
        return sub||reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:secretariaChaveBytes(j.chave)});
      });
    }).then(function(sub){
      return secretariaChamar({acao:'inscrever',inscricao:{endpoint:sub.endpoint}});
    }).then(function(){
      if(!silencioso){showToast('🔔 Notificação ligada neste celular!',4000);abrirAvisosSecretaria();}
      return true;
    });
  }).catch(function(e){
    console.log('secretaria push',e&&e.message);
    if(!silencioso)showToast('⚠️ Não consegui ligar a notificação: '+(e&&e.message||'erro'),6000);
    return false;
  });
}
