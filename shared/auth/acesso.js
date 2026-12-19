// Bloqueio visual local independente do SDK. Nao apaga nem altera a sessao.
(function(){
function mostrarLoginSeguro(){
  if(document.getElementById('login-overlay'))return;
  var el=document.createElement('div');
  el.id='login-overlay';
  el.style.cssText='position:fixed;inset:0;background:#0a0c10;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;';
  el.innerHTML=`
    <div style="text-align:center;margin-bottom:32px;">
      <img src="https://moledo-eletrotech.github.io/MoLeDo-/logo.png" style="width:100%;max-width:380px;display:block;margin:0 auto;" alt="MoLeDo ElEtRoTeCh">
      <div style="font-family:\'Rajdhani\',sans-serif;font-size:19px;font-weight:600;color:#00b8d9;letter-spacing:1.5px;margin-bottom:4px;text-align:center;">⚡ Reparo é nossa linguagem</div>
      <div style="font-family:\'Rajdhani\',sans-serif;font-size:19px;font-weight:600;color:#00b8d9;letter-spacing:1.5px;margin-bottom:6px;text-align:center;">Tecnologia é nossa paixão ⚡</div>
      <div style="font-size:11px;color:#334466;letter-spacing:2px;text-transform:uppercase;text-align:center;">Assistência Técnica · Robôs Aspiradores</div>
    </div>
    <form id="login-form" method="post" action="#" autocomplete="on" onsubmit="event.preventDefault();window._fazerLogin();" style="background:#111520;border:1px solid #1e2d45;border-radius:16px;padding:24px;width:100%;max-width:340px;">
      <div style="font-family:'Orbitron',monospace;font-size:14px;font-weight:700;color:#00e5ff;margin-bottom:20px;">🔐 Acesso Restrito</div>
      <div style="margin-bottom:12px;"><input id="login-email" name="email" type="email" autocomplete="username" placeholder="E-mail" style="width:100%;background:#0e1118;border:1px solid #1e2d45;border-radius:8px;padding:12px;color:#e0f0ff;font-family:\'Rajdhani\',sans-serif;font-size:14px;outline:none;"></div>
      <div style="margin-bottom:16px;"><input id="login-senha" name="password" type="password" autocomplete="current-password" placeholder="Senha" style="width:100%;background:#0e1118;border:1px solid #1e2d45;border-radius:8px;padding:12px;color:#e0f0ff;font-family:\'Rajdhani\',sans-serif;font-size:14px;outline:none;"></div>
      <div id="login-erro" style="color:#ff1744;font-size:12px;margin-bottom:10px;display:none;"></div>
      <button type="submit" style="width:100%;background:linear-gradient(135deg,#007ea8,#005f7f);border:1px solid #007ea8;color:#fff;padding:13px;border-radius:10px;font-family:\'Rajdhani\',sans-serif;font-size:15px;font-weight:700;cursor:pointer;letter-spacing:1px;">ENTRAR</button>
    </form>`;
  document.body.appendChild(el);
  // v4.0: quem abriu pelo QR/link do Luiz (?equipe=1) cria a própria conta aqui
  if(/[?&]equipe=1/.test(location.search))montarCadastroEquipe(el);
}
var CAMPO='width:100%;background:#0e1118;border:1px solid #1e2d45;border-radius:8px;padding:12px;color:#e0f0ff;font-family:Rajdhani,sans-serif;font-size:14px;outline:none;';
function montarCadastroEquipe(el){
  var f=el.querySelector('#login-form');if(!f)return;
  var c=document.createElement('form');
  c.id='cadastro-equipe';c.setAttribute('autocomplete','on');
  c.style.cssText='background:#111520;border:1px solid #1e2d45;border-radius:16px;padding:24px;width:100%;max-width:340px;';
  c.onsubmit=function(ev){ev.preventDefault();if(window._criarContaEquipe)window._criarContaEquipe();else{var e=document.getElementById('cad-erro');e.textContent='Carregando... toque de novo em alguns segundos.';e.style.display='block';}};
  c.innerHTML='<div style="font-family:Orbitron,monospace;font-size:14px;font-weight:700;color:#00e5ff;margin-bottom:8px;">👷 Criar minha conta</div>'+
    '<div style="font-size:13px;color:#8aa0b8;margin-bottom:14px;line-height:1.4;">Crie seu e-mail e senha. Depois o Luiz autoriza a sua entrada.</div>'+
    '<div style="margin-bottom:10px;"><input id="cad-nome" type="text" autocomplete="name" placeholder="Seu nome" maxlength="40" style="'+CAMPO+'"></div>'+
    '<div style="margin-bottom:10px;"><input id="cad-email" type="email" autocomplete="username" placeholder="Seu e-mail" style="'+CAMPO+'"></div>'+
    '<div style="margin-bottom:10px;"><input id="cad-senha" type="password" autocomplete="new-password" placeholder="Crie uma senha (mínimo 6)" style="'+CAMPO+'"></div>'+
    '<div style="margin-bottom:14px;"><input id="cad-senha2" type="password" autocomplete="new-password" placeholder="Repita a senha" style="'+CAMPO+'"></div>'+
    '<div id="cad-erro" style="color:#ff1744;font-size:12px;margin-bottom:10px;display:none;"></div>'+
    '<button type="submit" style="width:100%;background:linear-gradient(135deg,#00a86b,#007f50);border:1px solid #00a86b;color:#fff;padding:13px;border-radius:10px;font-family:Rajdhani,sans-serif;font-size:15px;font-weight:700;cursor:pointer;letter-spacing:1px;">CRIAR MINHA CONTA</button>'+
    '<div style="text-align:center;margin-top:14px;"><a href="#" id="cad-ja" style="color:#00b8d9;font-size:13px;">Já tenho conta → Entrar</a></div>';
  f.style.display='none';
  f.parentNode.insertBefore(c,f);
  c.querySelector('#cad-ja').onclick=function(ev){ev.preventDefault();c.style.display='none';f.style.display='';};
}
  window._mostrarLoginSeguro=mostrarLoginSeguro;
  window._bloquearAcesso=function(mensagem){
    document.documentElement.removeAttribute('data-access-validado');
    window._fbReady=false;
    mostrarLoginSeguro();
    var erro=document.getElementById('login-erro');
    if(erro){erro.textContent=mensagem||'Validando acesso...';erro.style.display='block';}
  };
  // v3.14: ENTRAR tocado antes do app terminar de carregar não dá mais "Sem conexão":
  // fica guardado e o login real (index.html) entra sozinho assim que estiver pronto.
  window._fazerLogin=function(){
    if(!navigator.onLine){window._bloquearAcesso('Sem conexão. Não foi possível validar o acesso.');return;}
    window._loginPendente=true;
    window._bloquearAcesso('Carregando... vai entrar sozinho assim que ficar pronto.');
  };
  window._bloquearAcesso(navigator.onLine?'Carregando...':'Sem conexão. Não foi possível validar o acesso.');
  // v3.7/v3.14: se o login do Firebase ainda não respondeu em 15 s, a internet está lenta
  // (não é falta de conexão). Só diz "Sem conexão" quando o celular está mesmo sem internet.
  setTimeout(function(){
    if(document.documentElement.getAttribute('data-access-validado')!=='sim'&&!window._authRespondeu)
      window._bloquearAcesso(navigator.onLine?'Internet lenta, ainda carregando... aguarde.':'Sem conexão. Não foi possível validar o acesso.');
  },15000);
  // v3.14: guarda o app no celular (sw.js). Da próxima vez abre na hora, mesmo com internet ruim.
  if('serviceWorker' in navigator){
    addEventListener('load',function(){
      navigator.serviceWorker.register('sw.js').then(function(){return navigator.serviceWorker.ready;}).then(function(reg){
        if(navigator.serviceWorker.controller||!reg.active)return; // já controlado: o sw.js guarda sozinho
        var urls=[location.href];
        performance.getEntriesByType('resource').forEach(function(r){urls.push(r.name);});
        reg.active.postMessage({tipo:'guardar-app',urls:urls});
      }).catch(function(){});
    });
  }
  // v3.8: já está logado mas a validação ficou parada (ex.: celular com a tela apagada ao abrir):
  // tenta de novo a cada 15 s, em vez de ficar em "Validando acesso..." para sempre.
  setInterval(function(){
    if(document.documentElement.getAttribute('data-access-validado')==='sim'||!navigator.onLine||document.visibilityState!=='visible')return;
    if(window._authRespondeu&&window._getPrintCurrentUid&&window._getPrintCurrentUid()&&window._validarAcessoAtual)window._validarAcessoAtual();
  },15000);
  addEventListener('offline',function(){window._bloquearAcesso('Sem conexão. Não foi possível validar o acesso.');});
  addEventListener('online',function(){if(window._validarAcessoAtual)window._validarAcessoAtual();});
})();
