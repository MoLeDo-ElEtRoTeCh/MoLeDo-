// ── ESTOQUE: ficha pública da peça (v3.15) ──
// O QR da etiqueta da peça (#peca=id) é o mesmo para todos:
//  - técnico logado → abre a ficha completa no sistema;
//  - quem não está logado → pergunta "Sou Cliente / Sou Técnico".
//    Cliente vê só: peça adquirida na MoLeDo, valor de venda, o que ela faz, onde serve,
//    recomendação de técnico especialista e contato. NUNCA quantidade, custo ou gaveta.
// A ficha pública fica em publico/peca-<id> (qualquer um abre UMA pelo código; só o dono grava).

var EST_PUB_WA='5544999724074';

function estPubId(pecaId){return 'peca-'+pecaId;}
function estPodePublicar(){return window.MOLEDO_PERFIL==='luiz'&&!!window._fbReady;}

// O que vai para a ficha pública (só o que o cliente pode ver).
function estDadosPublicos(p){
  var serve=[],talvez=[];
  (p.compat||[]).forEach(function(m){if(estModeloDuvida(m))talvez.push(estModeloLimpo(m));else serve.push(m);});
  var preco=(p.preco!==''&&p.preco!=null&&!isNaN(Number(p.preco)))?Number(p.preco):null;
  return {
    tipo:'peca',
    nome:String(p.nome||'Peça'),
    codigo:String(p.codigo||''),
    espec:String(p.obs||'').slice(0,200),
    descricao:String(p.descCliente||'').slice(0,700),
    serveEm:serve.slice(0,30),
    podeServir:talvez.slice(0,20),
    preco:preco,
    updatedAt:Date.now()
  };
}

// Publica (com espera curta, para juntar várias mudanças seguidas numa gravação só).
var _estPubTimers={};
function estAgendarPublicacao(pecaId){
  if(!estPodePublicar())return;
  clearTimeout(_estPubTimers[pecaId]);
  _estPubTimers[pecaId]=setTimeout(function(){delete _estPubTimers[pecaId];estPublicarPeca(pecaId);},1500);
}
function estPublicarPeca(pecaId){
  var p=estoquePeca(pecaId);if(!p||!estPodePublicar())return Promise.resolve(false);
  var antes=p.descCliente?Promise.resolve():estGerarDescricaoCliente(p.id);
  return antes.then(function(){
    var p2=estoquePeca(pecaId);if(!p2)return false;
    var dados=estDadosPublicos(p2);
    var chave='est_pub_'+pecaId,assinatura=JSON.stringify(Object.assign({},dados,{updatedAt:0}));
    try{if(localStorage.getItem(chave)===assinatura)return true;}catch(e){}
    return import('https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js').then(function(fs){
      return import('https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js').then(function(fa){
        var apps=fa.getApps?fa.getApps():[];if(!apps.length)return false;
        var db2=fs.getFirestore(apps[0]);
        return fs.setDoc(fs.doc(db2,'publico',estPubId(pecaId)),dados).then(function(){try{localStorage.setItem(chave,assinatura);}catch(e){}return true;});
      });
    });
  }).catch(function(e){console.log('publicar peça',e);return false;});
}
// Peça apagada: tira a ficha pública também.
function estDespublicarPeca(pecaId){
  if(!estPodePublicar())return;
  import('https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js').then(function(fs){
    return import('https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js').then(function(fa){
      var apps=fa.getApps?fa.getApps():[];if(!apps.length)return;
      try{localStorage.removeItem('est_pub_'+pecaId);}catch(e){}
      return fs.deleteDoc(fs.doc(fs.getFirestore(apps[0]),'publico',estPubId(pecaId)));
    });
  }).catch(function(e){console.log('despublicar peça',e);});
}

// Explicação para o cliente, feita pela IA do app (a gratuita). Não salva a ficha pública sozinha.
function estGerarDescricaoCliente(pecaId){
  var p=estoquePeca(pecaId);
  if(!p||!p.nome||typeof chamarWorkerIA!=='function')return Promise.resolve();
  var system='Você escreve para o CLIENTE FINAL de uma assistência técnica de robôs aspiradores (MoLeDo ElEtRoTeCh). '+
    'Explique em português do Brasil, em 2 ou 3 frases curtas e simples, o que esta peça faz no aparelho e quando ela costuma precisar de troca. '+
    'Não fale preço, não prometa resultado, não invente modelos, não use markdown. Responda só o texto.';
  var entrada='Peça: '+p.nome+(p.codigo?' · código '+p.codigo:'')+(p.obs?' · '+p.obs:'')+
    ((p.compat||[]).length?' · serve em: '+(p.compat||[]).map(estModeloLimpo).join(', '):'')+' · categoria: '+estoqueNomeCategoria(p.cat);
  return chamarWorkerIA({system:system,input:entrada}).then(function(r){
    return r.text().then(function(raw){
      if(!r.ok)throw new Error(raw.slice(0,120));
      var t=raw;try{var d=JSON.parse(raw);t=d.text||raw;}catch(x){}
      t=String(t||'').replace(/[*#`_]/g,'').replace(/\s+/g,' ').trim().slice(0,700);
      var p2=estoquePeca(pecaId);
      if(t&&p2&&!p2.descCliente){p2.descCliente=t;p2.atualizado=new Date().toISOString();saveDB();}
    });
  }).catch(function(e){console.log('descrição IA',e);});
}

// ── Tela de quem leu o QR sem estar logado ──
function estLogoSrc(){var l=document.querySelectorAll('img[alt="MoLeDo ElEtRoTeCh"]');return l.length?l[0].src:'';}

function estMostrarEscolhaQRPeca(pecaId){
  window._qrPecaIdPub=pecaId;
  if(document.getElementById('qr-escolha-overlay'))return;
  var logo=estLogoSrc();
  var el=document.createElement('div');
  el.id='qr-escolha-overlay';
  el.style.cssText='position:fixed;inset:0;background:#0a0c10;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;';
  el.innerHTML=
    (logo?'<img src="'+logo+'" style="width:100%;max-width:400px;display:block;margin:0 auto 16px;">':'<div style="font-size:26px;font-weight:900;color:#00e5ff;margin-bottom:12px;">MoLeDo ElEtRoTeCh</div>')+
    '<div style="font-size:15px;color:#00b8d9;letter-spacing:2px;text-align:center;margin-bottom:32px;">REPARO É NOSSA LINGUAGEM · TECNOLOGIA É NOSSA PAIXÃO</div>'+
    '<div style="display:flex;flex-direction:column;gap:14px;width:100%;max-width:360px;">'+
      '<button onclick="estAbrirFichaPecaCliente(window._qrPecaIdPub)" style="background:linear-gradient(135deg,#00b8d9,#007ea8);border:none;color:#fff;border-radius:14px;padding:20px;font-size:20px;font-weight:700;cursor:pointer;letter-spacing:1px;">👤 Sou Cliente</button>'+
      '<button onclick="window.abrirLoginTecnico&&window.abrirLoginTecnico()" style="background:#111520;border:2px solid #00e5ff;color:#00e5ff;border-radius:14px;padding:20px;font-size:20px;font-weight:700;cursor:pointer;letter-spacing:1px;">🔧 Sou Técnico</button>'+
    '</div>';
  document.body.appendChild(el);
}

function estAbrirFichaPecaCliente(pecaId){
  var esc0=document.getElementById('qr-escolha-overlay');if(esc0)esc0.remove();
  var logo=estLogoSrc();
  var carregando=document.createElement('div');
  carregando.id='pub-ficha';
  carregando.style.cssText='position:fixed;inset:0;background:#0a0c10;z-index:9999;display:flex;align-items:center;justify-content:center;color:#00b8d9;font-family:Arial,sans-serif;font-size:16px;';
  carregando.textContent='Carregando a peça...';
  document.body.appendChild(carregando);
  import('https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js').then(function(fs){
    return import('https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js').then(function(fa){
      var apps=fa.getApps?fa.getApps():[];if(!apps.length)throw new Error('sem app');
      return fs.getDoc(fs.doc(fs.getFirestore(apps[0]),'publico',estPubId(pecaId)));
    });
  }).then(function(snap){
    carregando.remove();
    estMostrarFichaPecaCliente(snap&&snap.exists()?snap.data():null,logo);
  }).catch(function(){carregando.remove();estMostrarFichaPecaCliente(null,logo);});
}

function estMostrarFichaPecaCliente(d,logo){
  function e(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
  function lista(arr){return (arr||[]).map(function(m){return '<span style="display:inline-block;background:rgba(0,229,255,.1);border:1px solid rgba(0,229,255,.35);color:#00e5ff;border-radius:12px;padding:3px 10px;margin:3px 4px 0 0;font-size:13px;font-weight:700;">'+e(m)+'</span>';}).join('');}
  var nome=d?d.nome:'Peça MoLeDo';
  var msgWa=encodeURIComponent('Olá! Comprei a peça '+nome+(d&&d.codigo?' ('+d.codigo+')':'')+' e tenho uma dúvida.');
  var bloco='background:#111520;border:1px solid #1e2d45;border-radius:12px;padding:16px;margin-bottom:14px;';
  var titulo='font-size:11px;font-weight:700;color:#00b8d9;letter-spacing:2px;text-transform:uppercase;margin-bottom:8px;';
  var el=document.createElement('div');
  el.id='pub-ficha';
  el.style.cssText='position:fixed;inset:0;background:#0a0c10;z-index:9999;overflow-y:auto;font-family:Arial,sans-serif;color:#e0f0ff;';
  el.innerHTML='<div style="padding:20px;max-width:500px;margin:0 auto;">'+
    (logo?'<img src="'+logo+'" style="width:100%;max-width:400px;display:block;margin:16px auto 20px;">':'')+
    (d?
      '<div style="background:rgba(0,230,118,.08);border:1px solid rgba(0,230,118,.4);border-radius:12px;padding:14px;margin-bottom:14px;text-align:center;">'+
        '<div style="font-size:14px;color:#00e676;font-weight:700;">✅ Peça adquirida na MoLeDo ElEtRoTeCh</div>'+
      '</div>'+
      '<div style="'+bloco+'">'+
        '<div style="font-size:22px;font-weight:900;color:#fff;">'+e(d.nome)+'</div>'+
        (d.codigo?'<div style="font-size:13px;color:#8899bb;margin-top:4px;">Código: '+e(d.codigo)+'</div>':'')+
        (d.espec?'<div style="font-size:14px;color:#ffd600;margin-top:4px;">⚡ '+e(d.espec)+'</div>':'')+
        '<div style="margin-top:12px;font-size:13px;color:#8899bb;">Valor da peça</div>'+
        '<div style="font-size:28px;font-weight:900;color:#00e676;">'+(d.preco!=null?'R$ '+Number(d.preco).toFixed(2).replace('.',','):'Consulte')+'</div>'+
      '</div>'+
      (d.descricao?'<div style="'+bloco+'"><div style="'+titulo+'">🔧 O que esta peça faz</div><div style="font-size:15px;line-height:1.6;color:#e0f0ff;">'+e(d.descricao)+'</div></div>':'')+
      ((d.serveEm&&d.serveEm.length)||(d.podeServir&&d.podeServir.length)?'<div style="'+bloco+'">'+
        (d.serveEm&&d.serveEm.length?'<div style="'+titulo+'">🤖 Serve nos aparelhos</div><div>'+lista(d.serveEm)+'</div>':'')+
        (d.podeServir&&d.podeServir.length?'<div style="'+titulo+'margin-top:12px;">❔ Também pode servir (confirme com o técnico)</div><div>'+lista(d.podeServir)+'</div>':'')+
      '</div>':'')
    :
      '<div style="'+bloco+'text-align:center;"><div style="font-size:40px;">🔍</div><div style="font-size:16px;font-weight:700;color:#fff;margin:8px 0;">Informações da peça indisponíveis</div><div style="font-size:14px;color:#aaa;">Fale com a gente que verificamos para você! 😊</div></div>')+
    '<div style="background:#1a1400;border:1px solid rgba(255,214,0,.4);border-radius:10px;padding:14px;margin-bottom:14px;font-size:14px;color:#ffe680;line-height:1.6;text-align:center;">'+
      '🛠️ Recomendamos que a substituição seja feita por um <b>técnico especialista</b>.<br>Qualquer dúvida, entre em contato com a gente!'+
    '</div>'+
    '<button onclick="window.open(\'https://wa.me/'+EST_PUB_WA+'?text='+msgWa+'\',\'_blank\')" style="background:#25d366;color:#fff;border:none;border-radius:10px;padding:14px;width:100%;font-size:16px;font-weight:900;cursor:pointer;margin-bottom:10px;">💬 Falar no WhatsApp</button>'+
    '<a href="tel:+'+EST_PUB_WA+'" style="display:block;background:#1e2d45;color:#00e5ff;border:1px solid rgba(0,229,255,.3);border-radius:10px;padding:14px;width:100%;font-size:15px;font-weight:700;margin-bottom:10px;text-align:center;text-decoration:none;box-sizing:border-box;">📞 (44) 9 9972-4074 · MoLeDo ElEtRoTeCh</a>'+
    '<button onclick="var f=document.getElementById(\'pub-ficha\');if(f)f.remove();window.abrirLoginTecnico&&window.abrirLoginTecnico()" style="background:#111520;color:#ffd600;border:1px solid rgba(255,214,0,.3);border-radius:10px;padding:12px;width:100%;font-size:14px;font-weight:700;cursor:pointer;margin-bottom:14px;">🔧 Sou Técnico — Fazer Login</button>'+
    '<div style="text-align:center;padding:16px;font-size:12px;color:#556688;line-height:1.8;">MoLeDo ElEtRoTeCh<br>Reparo é nossa linguagem · Tecnologia é nossa paixão</div>'+
  '</div>';
  document.body.appendChild(el);
}

// Pré-visualizar no sistema (o técnico vê como o cliente vai ver).
function estVerFichaCliente(pecaId){
  var p=estoquePeca(pecaId);if(!p)return;
  closeModal();
  var d=estDadosPublicos(p);
  estMostrarFichaPecaCliente(d,estLogoSrc());
  var f=document.getElementById('pub-ficha');
  if(f){
    var bar=document.createElement('button');
    bar.textContent='✖ Fechar prévia (é assim que o cliente vê)';
    bar.style.cssText='position:sticky;top:0;display:block;width:100%;background:#ff6d00;color:#000;border:none;padding:12px;font-weight:900;font-size:14px;cursor:pointer;z-index:2;';
    bar.onclick=function(){f.remove();abrirFichaPeca(pecaId);};
    f.insertBefore(bar,f.firstChild);
  }
  estAgendarPublicacao(pecaId);
}

// Ao abrir o app (Luiz), deixa publicadas as fichas de todas as peças, uma por vez,
// para as etiquetas já impressas funcionarem sem reimprimir. Só grava o que mudou.
(function(){
  var feito=false;
  function rodar(){
    if(feito)return;
    if(!estPodePublicar()||!window.DB||!window.DB.estoque){setTimeout(rodar,5000);return;}
    feito=true;
    var ids=(window.DB.estoque.pecas||[]).map(function(p){return p.id;});
    ids.reduce(function(prom,id){
      return prom.then(function(){return estPublicarPeca(id);}).then(function(){return new Promise(function(r){setTimeout(r,1500);});});
    },Promise.resolve());
  }
  setTimeout(rodar,8000);
})();
