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
  var n=pend.length+bloq.length;
  var b=document.getElementById('badge-admin');
  if(b){b.textContent=n;b.style.display=n?'inline-block':'none';}
  var chaves=bloq.map(function(c){return c.uid+':'+(c.bloqueadoEm||0);}).join(',');
  if(_admBloqVistos!==null&&chaves&&chaves!==_admBloqVistos){
    var novo=bloq[bloq.length-1];
    showToast('🔒 Conta bloqueada: '+(novo.nome||novo.email||'')+' — '+(novo.motivo||''),9000);
  }
  _admBloqVistos=chaves;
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
  html+='<button class="btn btn-primary" style="width:100%;justify-content:center;margin-bottom:12px;" onclick="admFormConta()">➕ Criar conta nova</button>';
  if(pend.length){
    html+='<div class="section-title">⏳ Pedindo acesso</div>';
    pend.forEach(function(p){
      html+='<div class="adm-card"><div><b>'+esc(p.email||'(sem e-mail)')+'</b><div class="adm-sub">entrou no app e está esperando você liberar</div></div>'+
        '<div class="adm-botoes"><button class="btn btn-cyan" onclick="admFormConta(\''+p.uid+'\')">Liberar</button>'+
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
      '<button class="btn" onclick="admFormConta(\''+c.uid+'\')">✏️ Permissões</button>'+
      '<button class="btn btn-close" onclick="admRemover(\''+c.uid+'\')">🗑️ Tirar acesso</button></div></div>';
  });
  html+='<div class="est-dica" style="margin-top:10px;">Técnico entra pelo link: <b>moledo-eletrotech.github.io/MoLeDo-/tecnico.html</b><br>'+
    'O técnico nunca recebe valores (nem escondidos). Quem é "Completo" recebe os dados inteiros: o que você desmarcar some da tela dele.</div>';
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
    '<div class="form-group"><label class="form-label">Nome</label><input id="adm-nome" class="form-input" value="'+esc((c&&c.nome)||'')+'" placeholder="Ex.: João"></div>'+
    (nova?'<div class="form-group"><label class="form-label">E-mail (é o login dele)</label><input id="adm-email" type="email" class="form-input" autocomplete="off"></div>'+
      '<div class="form-group"><label class="form-label">Senha dele (mínimo 6)</label><input id="adm-senha" type="text" class="form-input" autocomplete="new-password"></div>':'')+
    '<div class="form-group"><label class="form-label">Tipo de conta</label>'+
      '<label class="adm-op"><input type="radio" name="adm-tipo" value="tecnico"'+(tipo==='tecnico'?' checked':'')+' onchange="admTipoMudou()"> 👷 <b>Técnico</b> — cadastra cliente e robô, põe observação, monta diagnóstico sem valor, vê estoque sem preço. Não vê valor nenhum e não fala com cliente.</label>'+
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
      bloqueado:!!antes.bloqueado,motivo:antes.motivo||'',bloqueadoEm:antes.bloqueadoEm||0,avisos:antes.avisos||[],
      criado:antes.criado||Date.now(),mudado:Date.now()});
    try{await F.deleteDoc(F.doc(F.db,'pedidosAcesso',uid));}catch(e){}
    showToast('✅ Conta de '+nome+' salva.');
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
