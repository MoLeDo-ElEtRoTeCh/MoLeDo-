// ── PAINEL DO ADMINISTRADOR (v3.18) — só na conta do Luiz ──
// Botão 🛡️ na barra de cima. Abre com a SENHA DE ADMINISTRADOR (a mesma que desbloqueia contas).
// A senha nunca fica guardada: guarda só uma "impressão" dela (PBKDF2) em admin/config, que só o Luiz lê.
// Lá dentro: pedidos de acesso, criar conta, escolher o que cada um pode, bloquear e desbloquear.

var _admAte=0;            // painel liberado até (10 min)
var _admErros=0,_admTravadoAte=0;
var _admContas=[],_admPedidos=[];
var _admOuvindo=false;

function admF(){return window._fb||null;}
function admEhLuiz(){return window.MOLEDO_PERFIL==='luiz'&&!!admF();}

function admCriarBotao(){
  if(!admEhLuiz()||document.getElementById('btn-admin'))return;
  var sair=document.getElementById('btn-logout');if(!sair)return;
  var b=document.createElement('button');
  b.id='btn-admin';b.title='Painel do administrador';
  b.innerHTML='🛡️<span class="tab-badge" id="badge-admin" style="display:none;position:absolute;top:-6px;right:-6px;"></span>';
  b.style.cssText='background:rgba(255,170,0,.08);border:1px solid rgba(255,170,0,.3);color:#ffaa00;border-radius:6px;padding:3px 9px;font-size:13px;cursor:pointer;position:relative;';
  b.onclick=admAbrir;
  sair.parentNode.insertBefore(b,sair);
  admOuvir();
}

// Fica de olho em pedidos e contas bloqueadas para acender o aviso no 🛡️
function admOuvir(){
  if(_admOuvindo||!admEhLuiz())return;
  _admOuvindo=true;
  var F=admF();
  F.onSnapshot(F.collection(F.db,'acessos'),function(qs){
    _admContas=[];qs.forEach(function(s){var d=s.data();d.uid=s.id;_admContas.push(d);});
    admBadge();
    if(typeof equipePublicarAgendar==='function')equipePublicarAgendar(); // v4.0: lista de serviço mudou → cópia nova do técnico
  },function(e){console.log('acessos',e);});
  F.onSnapshot(F.collection(F.db,'pedidosAcesso'),function(qs){
    _admPedidos=[];qs.forEach(function(s){var d=s.data();d.uid=s.id;_admPedidos.push(d);});
    admBadge();
  },function(e){console.log('pedidos',e);});
}
var _admBloqVistos=null;
function admBadge(){
  var pend=_admPedidos.filter(function(p){return !_admContas.some(function(c){return c.uid===p.uid;});});
  var bloq=_admContas.filter(function(c){return c.bloqueado;});
  var avNovos=admAvisosNaoVistos().length;
  var n=pend.length+bloq.length+avNovos;
  var b=document.getElementById('badge-admin');
  if(b){b.textContent=n;b.style.display=n?'inline-block':'none';}
  var chaves=bloq.map(function(c){return c.uid+':'+(c.bloqueadoEm||0);}).join(',');
  if(_admBloqVistos!==null&&chaves&&chaves!==_admBloqVistos){
    var novo=bloq[bloq.length-1];
    showToast('🔒 Conta bloqueada: '+(novo.nome||novo.email||'')+' — '+(novo.motivo||''),9000);
  }
  _admBloqVistos=chaves;
  admAvisoPedidoNovo(pend);
  var ov=document.getElementById('modal-overlay');
  if(ov&&ov.classList.contains('open')&&document.getElementById('adm-painel')&&Date.now()<_admAte)admMostrar();
}

// ── Senha de administrador ──
function admHex(buf){return Array.prototype.map.call(new Uint8Array(buf),function(x){return ('0'+x.toString(16)).slice(-2);}).join('');}
async function admImpressao(senha,sal){
  var enc=new TextEncoder();
  var chave=await crypto.subtle.importKey('raw',enc.encode(senha),'PBKDF2',false,['deriveBits']);
  var bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:enc.encode(sal),iterations:150000,hash:'SHA-256'},chave,256);
  return admHex(bits);
}
async function admConfig(){
  var F=admF(),s=await F.getDoc(F.doc(F.db,'admin','config'));
  return s.exists()?s.data():{};
}

function admAbrir(){
  if(!admEhLuiz())return;
  if(Date.now()<_admAte){admMostrar();return;}
  admPedirSenha('Abrir o painel do administrador',function(){admMostrar();});
}

function admPedirSenha(titulo,depois){
  if(Date.now()<_admTravadoAte){showToast('⛔ Senha errada muitas vezes. Espere '+Math.ceil((_admTravadoAte-Date.now())/60000)+' min.');return;}
  admConfig().then(function(cfg){
    window._admDepois=depois;
    if(!cfg.senha){
      openModal('<div class="modal-title">🛡️ Criar senha de administrador</div>'+
        '<div class="est-dica" style="margin-bottom:10px;">Essa senha abre o painel e desbloqueia contas. Só você sabe. Mínimo 6 caracteres. <b>Não esqueça</b> (se esquecer, dá para apagar pelo Firebase e criar outra).</div>'+
        '<input id="adm-s1" type="password" class="form-input" placeholder="Senha nova" autocomplete="new-password" style="margin-bottom:8px;">'+
        '<input id="adm-s2" type="password" class="form-input" placeholder="Repita a senha" autocomplete="new-password">'+
        '<div class="modal-actions"><button class="btn btn-close" onclick="closeModal()">Cancelar</button>'+
        '<button class="btn btn-primary" onclick="admCriarSenha()">Salvar senha</button></div>');
      return;
    }
    openModal('<div class="modal-title">🛡️ '+esc(titulo)+'</div>'+
      '<input id="adm-s" type="password" class="form-input" placeholder="Senha de administrador" autocomplete="current-password" onkeydown="if(event.key===\'Enter\')admConferirSenha()">'+
      '<div class="modal-actions"><button class="btn btn-close" onclick="closeModal()">Cancelar</button>'+
      '<button class="btn btn-primary" onclick="admConferirSenha()">Entrar</button></div>');
    setTimeout(function(){var el=document.getElementById('adm-s');if(el)el.focus();},80);
  }).catch(function(e){showToast('⚠️ Sem conexão com o banco. Tente de novo.');console.log(e);});
}
async function admCriarSenha(){
  var a=document.getElementById('adm-s1').value,b=document.getElementById('adm-s2').value;
  if(a.length<6){showToast('A senha precisa de pelo menos 6 caracteres.');return;}
  if(a!==b){showToast('As duas senhas estão diferentes.');return;}
  try{
    var sal=admHex(crypto.getRandomValues(new Uint8Array(16)));
    var F=admF();await F.setDoc(F.doc(F.db,'admin','config'),{senha:await admImpressao(a,sal),sal:sal,em:Date.now()});
    _admAte=Date.now()+10*60000;closeModal();showToast('🛡️ Senha de administrador criada!');
    var f=window._admDepois;window._admDepois=null;if(f)f();
  }catch(e){showToast('⚠️ Não salvou. Tente de novo.');console.log(e);}
}
async function admConferirSenha(){
  var el=document.getElementById('adm-s');if(!el)return;
  try{
    var cfg=await admConfig();
    var ok=cfg.senha&&(await admImpressao(el.value,cfg.sal||''))===cfg.senha;
    if(!ok){
      _admErros++;el.value='';
      if(_admErros>=5){_admErros=0;_admTravadoAte=Date.now()+10*60000;closeModal();showToast('⛔ Senha errada 5 vezes. Painel travado por 10 minutos.');return;}
      showToast('❌ Senha errada ('+_admErros+' de 5).');return;
    }
    _admErros=0;_admAte=Date.now()+10*60000;closeModal();
    var f=window._admDepois;window._admDepois=null;if(f)f();
  }catch(e){showToast('⚠️ Sem conexão com o banco. Tente de novo.');console.log(e);}
}

// ── Tela do painel ──
function admTipoTexto(c){
  if(c.tipo==='tecnico')return '👷 Técnico — não vê valores, não fala com cliente';
  var p=c.perms||{},partes=[p.tudo?'app inteiro':'só Pedidos finalizados e Estoque'];
  partes.push(p.msg?'manda mensagem':'não manda mensagem');
  partes.push(p.fin?'vê resumo 💵':'sem resumo 💵');
  return '⭐ Completo (vê valores) — '+partes.join(' · ');
}
function admMostrar(){
  if(Date.now()>=_admAte){admAbrir();return;}
  var pend=_admPedidos.filter(function(p){return !_admContas.some(function(c){return c.uid===p.uid;});});
  var html='<div id="adm-painel"><div class="modal-title">🛡️ Painel do administrador</div>';
  html+='<button class="btn btn-primary" style="width:100%;justify-content:center;margin-bottom:8px;" onclick="admMostrarQR()">📲 QR Code para o funcionário criar a conta</button>';
  html+='<button class="btn" style="width:100%;justify-content:center;margin-bottom:12px;" onclick="admFormConta()">➕ Criar conta eu mesmo</button>';
  if(pend.length){
    html+='<div class="section-title">⏳ Pedindo acesso</div>';
    pend.forEach(function(p){
      html+='<div class="adm-card"><div><b>'+esc(p.nome||p.email||'(sem e-mail)')+'</b>'+(p.nome?' <span class="adm-sub">'+esc(p.email||'')+'</span>':'')+'<div class="adm-sub">criou a conta e está esperando você autorizar</div></div>'+
        '<div class="adm-botoes"><button class="btn btn-cyan" onclick="admFormConta(\''+p.uid+'\')">✅ Autorizar</button>'+
        '<button class="btn btn-close" onclick="admRecusar(\''+p.uid+'\')">Recusar</button></div></div>';
    });
  }
  html+='<div class="section-title">👥 Contas</div>';
  if(!_admContas.length)html+='<div class="est-dica">Nenhuma conta ainda (além da sua).</div>';
  _admContas.slice().sort(function(a,b){return String(a.nome||'').localeCompare(String(b.nome||''));}).forEach(function(c){
    var avisos=(c.avisos||[]).slice(-3).reverse();
    html+='<div class="adm-card'+(c.bloqueado?' adm-bloq':'')+'"><div><b>'+esc(c.nome||c.email||'')+'</b> <span class="adm-sub">'+esc(c.email||'')+'</span>'+
      '<div class="adm-sub">'+esc(admTipoTexto(c))+'</div>'+
      (c.bloqueado?'<div class="adm-motivo">🔒 BLOQUEADA'+(c.bloqueadoEm?' em '+new Date(c.bloqueadoEm).toLocaleString('pt-BR'):'')+': '+esc(c.motivo||'')+'</div>':'')+
      (avisos.length?'<div class="adm-sub">⚠️ '+avisos.map(function(a){return esc(a.m||'')+' ('+new Date(a.em||0).toLocaleString('pt-BR')+')';}).join('<br>⚠️ ')+'</div>':'')+
      '</div><div class="adm-botoes">'+
      (c.bloqueado?'<button class="btn btn-cyan" onclick="admDesbloquear(\''+c.uid+'\')">🔓 Desbloquear</button>':'<button class="btn btn-close" onclick="admBloquear(\''+c.uid+'\')">🔒 Bloquear</button>')+
      (c.tipo==='tecnico'?'<button class="btn btn-cyan" onclick="admServicos(\''+c.uid+'\')">🔧 Serviços ('+(Array.isArray(c.robos)?admRobosAtivos(c.robos).length:0)+')</button>':'')+
      '<button class="btn" onclick="admFormConta(\''+c.uid+'\')">✏️ Permissões</button>'+
      '<button class="btn btn-close" onclick="admRemover(\''+c.uid+'\')">🗑️ Tirar acesso</button></div></div>';
  });
  html+=admAvisosHTML();
  html+='<div class="est-dica" style="margin-top:10px;">O técnico usa o app igual ao seu, mas nunca recebe valores (nem escondidos), não fala com cliente e vê só os robôs que você passar em 🔧 Serviços. '+
    'Quem é "Completo" recebe os dados inteiros: o que você desmarcar some da tela dele.</div>';
  html+='<div class="modal-actions"><button class="btn btn-close" onclick="_admAte=0;closeModal()">🔒 Fechar painel</button></div></div>';
  openModal(html);
}

function admFormConta(uid){
  var c=uid?_admContas.find(function(x){return x.uid===uid;}):null;
  var ped=uid&&!c?_admPedidos.find(function(x){return x.uid===uid;}):null;
  var nova=!uid;
  var tipo=c?c.tipo:'tecnico',p=(c&&c.perms)||{};
  window._admFormUid=uid||'';
  openModal('<div class="modal-title">'+(nova?'➕ Criar conta':'✏️ '+esc((c&&(c.nome||c.email))||(ped&&ped.email)||''))+'</div>'+
    '<div class="form-group"><label class="form-label">Nome</label><input id="adm-nome" class="form-input" value="'+esc((c&&c.nome)||(ped&&ped.nome)||'')+'" placeholder="Ex.: Breno"></div>'+
    (nova?'<div class="form-group"><label class="form-label">E-mail (é o login dele)</label><input id="adm-email" type="email" class="form-input" autocomplete="off"></div>'+
      '<div class="form-group"><label class="form-label">Senha dele (mínimo 6)</label><input id="adm-senha" type="text" class="form-input" autocomplete="new-password"></div>':'')+
    '<div class="form-group"><label class="form-label">Tipo de conta</label>'+
      '<label class="adm-op"><input type="radio" name="adm-tipo" value="tecnico"'+(tipo==='tecnico'?' checked':'')+' onchange="admTipoMudou()"> 👷 <b>Técnico</b> — usa o app igual ao seu (IA, câmera do SN, check-in, diagnóstico, anotações), só nos robôs que você passar. Não vê valor nenhum, não fala com cliente e não finaliza.</label>'+
      '<label class="adm-op"><input type="radio" name="adm-tipo" value="completo"'+(tipo==='completo'?' checked':'')+' onchange="admTipoMudou()"> ⭐ <b>Completo</b> — vê os valores (para quem cuida do atendimento, como a Ana).</label></div>'+
    '<div id="adm-perms" style="'+(tipo==='completo'?'':'display:none;')+'">'+
      '<label class="adm-op"><input type="checkbox" id="adm-p-tudo"'+(p.tudo?' checked':'')+'> Usar o app inteiro (desmarcado: só Pedidos finalizados e Estoque)</label>'+
      '<label class="adm-op"><input type="checkbox" id="adm-p-msg"'+(p.msg!==false?' checked':'')+'> Mandar mensagem para cliente (WhatsApp)</label>'+
      '<label class="adm-op"><input type="checkbox" id="adm-p-fin"'+(p.fin?' checked':'')+'> Ver resumo financeiro 💵</label>'+
    '</div>'+
    '<div class="modal-actions"><button class="btn btn-close" onclick="admMostrar()">Voltar</button>'+
    '<button class="btn btn-primary" id="adm-salvar" onclick="admSalvarConta()">'+(nova?'Criar conta':'Salvar')+'</button></div>');
}
function admTipoMudou(){
  var t=document.querySelector('input[name="adm-tipo"]:checked');
  document.getElementById('adm-perms').style.display=t&&t.value==='completo'?'':'none';
}
async function admSalvarConta(){
  if(Date.now()>=_admAte){admAbrir();return;}
  var F=admF(),uid=window._admFormUid;
  var nome=String(document.getElementById('adm-nome').value||'').replace(/[<>]/g,'').trim().slice(0,60);
  var tipoEl=document.querySelector('input[name="adm-tipo"]:checked');
  var tipo=tipoEl&&tipoEl.value==='completo'?'completo':'tecnico';
  var perms=tipo==='completo'?{tudo:document.getElementById('adm-p-tudo').checked,msg:document.getElementById('adm-p-msg').checked,fin:document.getElementById('adm-p-fin').checked}:{};
  if(!nome){showToast('Coloque o nome.');return;}
  var btn=document.getElementById('adm-salvar');if(btn){btn.disabled=true;btn.textContent='Salvando...';}
  try{
    var email='';
    if(!uid){
      email=String(document.getElementById('adm-email').value||'').trim().toLowerCase();
      var senha=document.getElementById('adm-senha').value;
      if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)){showToast('E-mail inválido.');if(btn){btn.disabled=false;btn.textContent='Criar conta';}return;}
      if(String(senha).length<6){showToast('A senha precisa de pelo menos 6 caracteres.');if(btn){btn.disabled=false;btn.textContent='Criar conta';}return;}
      uid=await F.criarConta(email,senha);
    }else{
      var c=_admContas.find(function(x){return x.uid===uid;}),ped=_admPedidos.find(function(x){return x.uid===uid;});
      email=(c&&c.email)||(ped&&ped.email)||'';
    }
    var antes=_admContas.find(function(x){return x.uid===uid;})||{};
    await F.setDoc(F.doc(F.db,'acessos',uid),{nome:nome,email:email,tipo:tipo,perms:perms,
      bloqueado:!!antes.bloqueado,motivo:antes.motivo||'',bloqueadoEm:antes.bloqueadoEm||0,avisos:antes.avisos||[],robos:Array.isArray(antes.robos)?antes.robos:[],
      criado:antes.criado||Date.now(),mudado:Date.now()});
    try{await F.deleteDoc(F.doc(F.db,'pedidosAcesso',uid));}catch(e){}
    showToast('✅ Conta de '+nome+' salva.');
    if(tipo==='tecnico'&&!(antes.robos&&antes.robos.length)){setTimeout(function(){admServicos(uid);},400);return;} // v4.0: já escolhe os robôs dele
    setTimeout(admMostrar,300);
  }catch(e){
    console.log('conta',e);
    var m=e&&e.code==='auth/email-already-in-use'?'Esse e-mail já tem conta. Peça para a pessoa entrar no app uma vez: o pedido aparece aqui para liberar.':
      e&&e.code==='auth/operation-not-allowed'||e&&e.code==='auth/admin-restricted-operation'?'O Firebase está com a criação de conta desligada.':
      'Não salvou ('+((e&&e.code)||'erro')+').';
    showToast('⚠️ '+m,9000);
    if(btn){btn.disabled=false;btn.textContent=window._admFormUid?'Salvar':'Criar conta';}
  }
}
async function admBloquear(uid){
  var c=_admContas.find(function(x){return x.uid===uid;});if(!c)return;
  if(!confirm('Bloquear a conta de '+(c.nome||c.email)+'?\nEla para de funcionar na hora.'))return;
  try{var F=admF();await F.updateDoc(F.doc(F.db,'acessos',uid),{bloqueado:true,motivo:'bloqueada pelo Luiz',bloqueadoEm:Date.now()});showToast('🔒 Bloqueada.');}
  catch(e){showToast('⚠️ Não bloqueou. Tente de novo.');}
}
function admDesbloquear(uid){
  var c=_admContas.find(function(x){return x.uid===uid;});if(!c)return;
  // desbloquear sempre pede a senha de novo, mesmo com o painel aberto
  _admAte=0;
  admPedirSenha('Senha para desbloquear '+(c.nome||c.email),async function(){
    try{var F=admF();await F.updateDoc(F.doc(F.db,'acessos',uid),{bloqueado:false,motivo:'',bloqueadoEm:0,avisos:[]});showToast('🔓 '+(c.nome||'Conta')+' desbloqueada.');}
    catch(e){showToast('⚠️ Não desbloqueou. Tente de novo.');}
    setTimeout(admMostrar,300);
  });
}
async function admRemover(uid){
  var c=_admContas.find(function(x){return x.uid===uid;});if(!c)return;
  if(!confirm('Tirar o acesso de '+(c.nome||c.email)+'?\nA conta continua existindo, mas não abre mais nada. Dá para liberar de novo depois.'))return;
  try{var F=admF();await F.deleteDoc(F.doc(F.db,'acessos',uid));showToast('🗑️ Acesso tirado.');}
  catch(e){showToast('⚠️ Não tirou. Tente de novo.');}
}
async function admRecusar(uid){
  try{var F=admF();await F.deleteDoc(F.doc(F.db,'pedidosAcesso',uid));showToast('Pedido recusado.');}
  catch(e){showToast('⚠️ Não recusou.');}
}

// ── v4.0: QR Code para o funcionário criar a conta ──
var ADM_LINK_EQUIPE='https://moledo-eletrotech.github.io/MoLeDo-/?equipe=1';
function admMostrarQR(){
  openModal('<div class="modal-title">📲 Funcionário criar a conta</div>'+
    '<div class="est-dica">Peça para ele escanear com a câmera do celular dele. Abre o MoLeDo numa tela para ele criar e-mail e senha. Depois aparece para você aqui em <b>⏳ Pedindo acesso</b> (e um aviso na tela) para autorizar.</div>'+
    '<div class="adm-qr"><canvas id="adm-qr-canvas" width="220" height="220"></canvas><div style="color:#111;font-size:12px;word-break:break-all;text-align:center;">'+esc(ADM_LINK_EQUIPE)+'</div></div>'+
    '<div class="modal-actions" style="flex-wrap:wrap;"><button class="btn btn-close" onclick="admMostrar()">Voltar</button>'+
    '<button class="btn btn-cyan" onclick="admCompartilharLink()">📤 Mandar o link</button></div>');
  try{var cv=document.getElementById('adm-qr-canvas');zebraDesenharQr(cv.getContext('2d'),ADM_LINK_EQUIPE,0,0,220);}catch(e){console.log('qr',e);}
}
function admCompartilharLink(){
  var t='Crie sua conta no MoLeDo: '+ADM_LINK_EQUIPE;
  if(navigator.share){navigator.share({title:'MoLeDo',text:t}).catch(function(){});return;}
  try{navigator.clipboard.writeText(ADM_LINK_EQUIPE).then(function(){showToast('🔗 Link copiado.');});}catch(e){showToast(ADM_LINK_EQUIPE,9000);}
}

// ── v4.0: aviso na frente quando alguém cria a conta ──
function admPedidosVistos(){try{return JSON.parse(localStorage.getItem('moledo_adm_pedidos_vistos')||'null');}catch(e){return null;}}
function admAvisoPedidoNovo(pend){
  var vistos=admPedidosVistos();
  if(vistos===null){try{localStorage.setItem('moledo_adm_pedidos_vistos',JSON.stringify(pend.map(function(p){return p.uid;})));}catch(e){}return;}
  var novos=pend.filter(function(p){return vistos.indexOf(p.uid)===-1;});
  if(!novos.length||document.getElementById('eq-aviso-frente'))return;
  try{localStorage.setItem('moledo_adm_pedidos_vistos',JSON.stringify(vistos.concat(novos.map(function(p){return p.uid;})).slice(-100)));}catch(e){}
  var el=document.createElement('div');el.id='eq-aviso-frente';
  el.innerHTML='<div class="eq-af-caixa"><div class="eq-af-tit">👷 Funcionário pedindo acesso</div><div class="eq-af-lista">'+
    novos.map(function(p){return '<div><b>'+esc(p.nome||'(sem nome)')+'</b> · '+esc(p.email||'')+'</div>';}).join('')+
    '<div style="margin-top:8px;color:#8aa0b8;font-size:13px;">Ele criou a conta e está esperando você autorizar.</div></div>'+
    '<button type="button" id="eq-af-ok">AUTORIZAR AGORA</button>'+
    '<button type="button" id="eq-af-depois" style="margin-top:8px;background:transparent;color:#ffc04d;">Depois</button></div>';
  document.body.appendChild(el);
  document.getElementById('eq-af-ok').onclick=function(){el.remove();admAbrir();};
  document.getElementById('eq-af-depois').onclick=function(){el.remove();};
  try{
    if('Notification' in window&&Notification.permission==='granted'&&navigator.serviceWorker)
      navigator.serviceWorker.ready.then(function(reg){reg.showNotification('👷 Funcionário pedindo acesso',{body:novos.map(function(p){return p.nome||p.email;}).join(', '),tag:'moledo-pedido'});}).catch(function(){});
  }catch(e){}
}

// ── v4.0: lista de serviço do técnico (os robôs que ele pode mexer) ──
function admRobosAtivos(ids){
  return (window.DB.robos||[]).filter(function(r){return r&&ids.indexOf(r.id)>-1&&!r._cancelado&&(r.status==='reparo'||r.status==='garantia');});
}
function admServicos(uid){
  if(Date.now()>=_admAte){admAbrir();return;}
  var c=_admContas.find(function(x){return x.uid===uid;});
  var meus=(c&&Array.isArray(c.robos))?c.robos:[];
  var ativos=(window.DB.robos||[]).filter(function(r){return r&&!r._cancelado&&(r.status==='reparo'||r.status==='garantia');});
  var porCli={};
  ativos.forEach(function(r){(porCli[r.clienteId]=porCli[r.clienteId]||[]).push(r);});
  var nomeCli=function(id){var x=DB.clientes.find(function(k){return k.id===id;});return x?x.nome:'?';};
  var cliIds=Object.keys(porCli).sort(function(a,b){return String(nomeCli(a)).localeCompare(String(nomeCli(b)),'pt-BR');});
  window._admServUid=uid;
  var html='<div class="modal-title">🔧 Serviços de '+esc((c&&(c.nome||c.email))||'')+'</div>'+
    '<div class="est-dica">Marque os robôs que ele pode mexer. Ele vê só esses, como uma lista de serviço.</div>'+
    '<input class="form-input" placeholder="🔍 Procurar cliente ou robô" oninput="admFiltrarServ(this.value)" style="margin:8px 0;">'+
    '<div id="adm-serv-lista" style="max-height:52vh;overflow:auto;">';
  cliIds.forEach(function(cid){
    porCli[cid].sort(function(a,b){return (a.numVisual||0)-(b.numVisual||0);}).forEach(function(r){
      var txt=nomeCli(cid)+' · #'+String(r.numVisual).padStart(3,'0')+' '+descricaoEquipamento(r)+(r.status==='garantia'?' (garantia)':'');
      html+='<label class="adm-robo-op" data-busca="'+esc(txt.toLowerCase())+'"><input type="checkbox" class="adm-serv-cb" value="'+esc(r.id)+'"'+(meus.indexOf(r.id)>-1?' checked':'')+'> '+esc(txt)+'</label>';
    });
  });
  if(!cliIds.length)html+='<div class="est-dica">Nenhum robô em reparo agora.</div>';
  html+='</div><div class="modal-actions"><button class="btn btn-close" onclick="admMostrar()">Voltar</button>'+
    '<button class="btn btn-primary" id="adm-serv-salvar" onclick="admSalvarServicos()">Salvar</button></div>';
  openModal(html);
}
function admFiltrarServ(t){
  t=String(t||'').toLowerCase().trim();
  document.querySelectorAll('#adm-serv-lista .adm-robo-op').forEach(function(el){el.style.display=!t||el.getAttribute('data-busca').indexOf(t)>-1?'':'none';});
}
async function admSalvarServicos(){
  if(Date.now()>=_admAte){admAbrir();return;}
  var uid=window._admServUid,ids=[];
  document.querySelectorAll('.adm-serv-cb').forEach(function(cb){if(cb.checked)ids.push(cb.value);});
  var btn=document.getElementById('adm-serv-salvar');if(btn){btn.disabled=true;btn.textContent='Salvando...';}
  try{
    var F=admF();await F.updateDoc(F.doc(F.db,'acessos',uid),{robos:ids.slice(0,200)});
    showToast('✅ Lista de serviço salva ('+ids.length+' robô(s)). Já aparece para ele.');
    setTimeout(admMostrar,300);
  }catch(e){console.log('servicos',e);showToast('⚠️ Não salvou. Tente de novo.');if(btn){btn.disabled=false;btn.textContent='Salvar';}}
}

// ── v4.0: avisos do funcionário guardados aqui ──
function admAvisosNaoVistos(){
  var v=[];try{v=JSON.parse(localStorage.getItem('moledo_eq_avisos_vistos')||'[]');}catch(e){}
  return ((window.DB||{}).equipeAvisos||[]).filter(function(a){return a&&v.indexOf(a.id)===-1;});
}
function admAvisosHTML(){
  var l=((window.DB||{}).equipeAvisos||[]).slice(-20).reverse();
  if(!l.length)return '';
  var nv=admAvisosNaoVistos().map(function(a){return a.id;});
  return '<div class="section-title">📋 Avisos dos funcionários</div>'+
    l.map(function(a){return '<div class="eq-av-item'+(nv.indexOf(a.id)>-1?' novo':'')+'"><b>'+esc(a.nome)+'</b> · '+esc(new Date(a.em).toLocaleString('pt-BR'))+'<br>'+a.linhas.join('<br>')+'</div>';}).join('')+
    (nv.length?'<button class="btn" style="width:100%;justify-content:center;margin-top:6px;" onclick="admMarcarAvisosVistos()">✔️ Marcar todos como vistos</button>':'');
}
function admMarcarAvisosVistos(){
  try{var v=JSON.parse(localStorage.getItem('moledo_eq_avisos_vistos')||'[]').concat(admAvisosNaoVistos().map(function(a){return a.id;}));localStorage.setItem('moledo_eq_avisos_vistos',JSON.stringify(v.slice(-200)));}catch(e){}
  admBadge();admMostrar();
}

// ── v4.1: enviar o robô para o técnico direto do ☰ do robô (sem entrar no 🛡️) ──
function abrirEnviarTecnico(roboId){
  var r=(window.DB.robos||[]).find(function(x){return x.id===roboId;});if(!r)return;
  var tecs=(_admContas||[]).filter(function(c){return c&&c.tipo==='tecnico'&&!c.bloqueado;});
  var c=DB.clientes.find(function(x){return x.id===r.clienteId;});
  var html='<div class="modal-title">👷 Enviar para técnico</div>'+
    '<div class="est-dica">'+esc((c?c.nome:'?')+' · #'+String(r.numVisual).padStart(3,'0')+' '+descricaoEquipamento(r))+'</div>';
  if(!tecs.length)html+='<div class="est-dica" style="margin-top:10px;">Nenhum técnico liberado ainda. Crie a conta pelo 🛡️ → 📲 QR Code.</div>';
  tecs.forEach(function(t){
    var tem=Array.isArray(t.robos)&&t.robos.indexOf(roboId)>-1;
    html+='<button class="btn '+(tem?'btn-close':'btn-cyan')+'" style="width:100%;justify-content:flex-start;margin-top:8px;padding:12px 14px;" '+
      (tem?'disabled':'onclick="enviarParaTecnico(\''+roboId+'\',\''+t.uid+'\')"')+'>👷 '+esc(t.nome||t.email||'Técnico')+(tem?' <span style="margin-left:auto;opacity:.8;">✔ já está com ele</span>':'')+'</button>';
  });
  html+='<div class="modal-actions"><button class="btn btn-close" onclick="closeModal()">Fechar</button></div>';
  openModal(html);
}
async function enviarParaTecnico(roboId,uid){
  var t=(_admContas||[]).find(function(x){return x.uid===uid;});if(!t)return;
  var lista=Array.isArray(t.robos)?t.robos.slice():[];
  if(lista.indexOf(roboId)===-1)lista.push(roboId);
  try{
    var F=admF();await F.updateDoc(F.doc(F.db,'acessos',uid),{robos:lista.slice(-200)});
    closeModal();showToast('✅ Enviado para '+(t.nome||'o técnico')+'. Já aparece no app dele.',5000);
  }catch(e){console.log('enviar tecnico',e);showToast('⚠️ Não enviou. Confira a internet e tente de novo.');}
}
