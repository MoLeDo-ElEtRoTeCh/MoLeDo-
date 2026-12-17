// ── EQUIPE (v3.18): ponte entre o app do Luiz e a página do técnico ──
// O técnico NUNCA lê os dados de verdade (moledo/dados). Ele lê só uma cópia SEM VALORES
// (oficina/dados), que o celular do Luiz (ou o painel da loja) monta e publica aqui.
// O que o técnico lança (cliente, robô, observação, diagnóstico sem valor) vai para a fila
// "lancamentos". O aparelho do Luiz pega cada lançamento, confere, coloca nos dados e apaga da fila.
// Só copia campos conhecidos: valor, preço ou qualquer campo estranho é ignorado (e bloqueia a conta).

var EQ_TIPOS_CLIENTE=['cf','vd','vc'];
var EQ_VOLTS=['110V','220V','Bivolt','—'];
var EQ_LIM_HORA=60; // mais que isso numa hora = alguém mexendo por fora → bloqueia

function eqF(){return window._fb||null;}
function eqTxt(v,n){return String(v==null?'':v).replace(/[<>]/g,'').replace(/\s+$/,'').trim().slice(0,n||200);}
function eqLista(v,n,max){return (Array.isArray(v)?v:[]).map(function(x){return eqTxt(x,n);}).filter(Boolean).slice(0,max||30);}
function eqSoLuiz(){return window.MOLEDO_PERFIL==='luiz'&&!!window._fbReady&&!!eqF();}

// ── Cópia sem valores ──
function equipeFotografia(){
  var D=window.DB||{};
  var limiteGarantia=new Date();limiteGarantia.setDate(limiteGarantia.getDate()-60);
  var lim=limiteGarantia.toISOString().slice(0,10);
  var clientes=(D.clientes||[]).filter(function(c){return c&&c.id;}).map(function(c){
    return {id:c.id,nome:eqTxt(c.nome,80),whatsapp:eqTxt(c.whatsapp,30),tipo:c.tipo||'cf',nomeClienteFinal:eqTxt(c.nomeClienteFinal,80)};
  });
  var robos=(D.robos||[]).filter(function(r){
    if(!r||!r.id)return false;
    if(r.status==='reparo')return true;
    return r.status==='garantia'&&String(r.dataEntrega||r.dataEntrada||'')>=lim;
  }).map(function(r){
    var dt=r.diagnosticoTecnico||null;
    return {id:r.id,clienteId:r.clienteId,numVisual:r.numVisual,sn:eqTxt(r.sn,60),
      tipoEquipamento:r.tipoEquipamento||'robo',nomeTipoEquipamento:eqTxt(r.nomeTipoEquipamento,60),
      modelo:eqTxt(r.modelo,80),voltagem:eqTxt(r.voltagem,10),defeitos:eqLista(r.defeitos,80,40),
      obs:eqTxt(r.obs,3000),notaRapida:eqTxt(r.notaRapida,3000),dataEntrada:r.dataEntrada||'',dataEntrega:r.dataEntrega||'',
      status:r.status,bancada:!!(r.bancada||r.entradaBancada),
      // do diagnóstico do Luiz vai só o NOME dos serviços (nunca valor, desconto, frete ou total)
      diagLuiz:r.diagnostico?{data:r.diagnostico.data||'',itens:(r.diagnostico.itens||[]).map(function(it){return eqTxt(it&&it.nome,80);}).filter(Boolean)}:null,
      diagTecnico:dt?{por:eqTxt(dt.por,60),em:dt.em||'',descricao:eqTxt(dt.descricao,3000),itens:eqLista(dt.itens,80,30)}:null};
  });
  var pecas=[];
  try{
    if(D.estoque&&typeof estoqueQtd==='function'){
      (D.estoque.pecas||[]).forEach(function(p){
        if(!p||!p.id)return;
        pecas.push({id:p.id,nome:eqTxt(p.nome,80),codigo:eqTxt(p.codigo,60),
          cat:typeof estoqueNomeCategoria==='function'?eqTxt(estoqueNomeCategoria(p.cat),40):'',
          local:eqTxt(p.local,60),qtd:Number(estoqueQtd(p.id))||0,lado:eqTxt(p.lado,4),compat:eqLista(p.compat,60,40)});
      });
    }
  }catch(e){console.log('equipe estoque',e);}
  var defeitos=(D.defeitosCI||[]).filter(function(d){return d&&d.ativo!==false;}).map(function(d){return {cat:eqTxt(d.cat,40),nome:eqTxt(d.nome,80)};});
  var servicos=[];
  (D.catalogo||[]).forEach(function(x){if(x&&x.ativo!==false&&x.nome&&servicos.indexOf(eqTxt(x.nome,80))===-1)servicos.push(eqTxt(x.nome,80));});
  return {versao:1,clientes:clientes,robos:robos,pecas:pecas,defeitos:defeitos,servicos:servicos.slice(0,300)};
}

var _eqPubTexto=null,_eqPubTimer=null,_eqPublicando=false;
function equipePublicarAgendar(){
  if(!eqSoLuiz())return;
  clearTimeout(_eqPubTimer);
  _eqPubTimer=setTimeout(equipePublicar,4000);
}
async function equipePublicar(){
  if(!eqSoLuiz()||_eqPublicando)return;
  _eqPublicando=true;
  try{
    var F=eqF(),t=JSON.stringify(equipeFotografia());
    if(t===_eqPubTexto)return;
    var ref=F.doc(F.db,'oficina','dados');
    if(_eqPubTexto===null){
      var s=await F.getDoc(ref);
      if(s.exists()&&s.data().dados===t){_eqPubTexto=t;return;}
    }
    await F.setDoc(ref,{dados:t,em:Date.now()});
    _eqPubTexto=t;
  }catch(e){console.log('oficina',e);}
  finally{_eqPublicando=false;}
}

// ── Fila de lançamentos do técnico ──
var _eqOuvindo=null,_eqAplicando={},_eqNomes={},_eqUso={};
function equipeIniciarPonte(){
  if(_eqOuvindo||!eqSoLuiz())return;
  var F=eqF();
  _eqOuvindo=F.onSnapshot(F.collection(F.db,'lancamentos'),function(qs){
    qs.docChanges().forEach(function(ch){if(ch.type==='added')equipeAplicar(ch.doc.id);});
  },function(e){console.log('lancamentos',e);_eqOuvindo=null;setTimeout(equipeIniciarPonte,60000);});
  equipePublicarAgendar();
}

async function eqNomeTecnico(uid){
  if(_eqNomes[uid])return _eqNomes[uid];
  try{var F=eqF(),s=await F.getDoc(F.doc(F.db,'acessos',uid));_eqNomes[uid]=s.exists()?{nome:eqTxt(s.data().nome||s.data().email,60)||'Técnico',dados:s.data()}:null;}
  catch(e){return null;}
  return _eqNomes[uid];
}

async function equipeBloquear(uid,motivo){
  try{var F=eqF();await F.updateDoc(F.doc(F.db,'acessos',uid),{bloqueado:true,motivo:eqTxt(motivo,200),bloqueadoEm:Date.now()});}catch(e){console.log('bloquear',e);}
  delete _eqNomes[uid];
  showToast('🔒 Conta do técnico BLOQUEADA: '+motivo,9000);
}

async function equipeAplicar(id){
  if(_eqAplicando[id])return;
  _eqAplicando[id]=true;
  if(!eqSoLuiz()){setTimeout(function(){delete _eqAplicando[id];equipeAplicar(id);},5000);return;}
  var F=eqF(),ref=F.doc(F.db,'lancamentos',id),dado=null;
  try{
    // pega e apaga da fila numa transação: se o celular e o painel tentarem juntos, só um aplica
    dado=await F.runTransaction(F.db,async function(tx){
      var s=await tx.get(ref);if(!s.exists())return null;
      tx.delete(ref);return s.data();
    });
  }catch(e){console.log('lancamento',e);delete _eqAplicando[id];return;}
  if(!dado)return;
  equipeExecutarComEspera(dado,0);
}
// O robô de um cliente novo pode chegar antes do cliente: espera um pouco e tenta de novo.
async function equipeExecutarComEspera(dado,vez){
  try{await equipeExecutar(dado);}
  catch(e){
    if(e&&e.message==='cliente não existe'&&vez<6){setTimeout(function(){equipeExecutarComEspera(dado,vez+1);},4000);return;}
    console.log('lancamento falhou',e);
    window.DB.equipeFalhas=(window.DB.equipeFalhas||[]).concat([{em:new Date().toISOString(),tipo:eqTxt(dado.tipo,20),dados:String(dado.dados||'').slice(0,3000)}]).slice(-30);
    saveDB();
  }
}

var EQ_CAMPOS={
  cliente:['id','nome','whatsapp','tipo','nomeClienteFinal'],
  robo:['id','clienteId','sn','semSn','tipoEquipamento','nomeTipoEquipamento','modelo','voltagem','defeitos','obs','dataEntrada'],
  obs:['roboId','texto'],
  diag:['roboId','descricao','itens']
};

async function equipeExecutar(l){
  var uid=eqTxt(l.por,64);if(!uid)return;
  var tec=await eqNomeTecnico(uid);
  if(!tec||tec.dados.tipo!=='tecnico'||tec.dados.bloqueado)return; // conta removida/bloqueada: ignora
  var nome=tec.nome;
  var d;try{d=JSON.parse(l.dados);}catch(e){return;}
  if(!d||typeof d!=='object'||Array.isArray(d))return;
  var campos=EQ_CAMPOS[l.tipo];
  // campo que a página do técnico não manda (ex.: preço, valor) = página mexida → bloqueia
  var estranho=!campos?l.tipo:Object.keys(d).find(function(k){return campos.indexOf(k)===-1;});
  if(estranho){await equipeBloquear(uid,'mandou um dado que a página não manda ('+eqTxt(estranho,30)+')');return;}
  var hora=Math.floor(Date.now()/3600000),chave=uid+':'+hora;
  _eqUso[chave]=(_eqUso[chave]||0)+1;
  if(_eqUso[chave]>EQ_LIM_HORA){await equipeBloquear(uid,'mais de '+EQ_LIM_HORA+' lançamentos em uma hora');return;}
  var D=window.DB,agora=new Date().toISOString(),hoje=agora.slice(0,10);
  var marca={nome:nome,uid:uid,em:agora};
  var msg='';
  if(l.tipo==='cliente'){
    var cid=eqTxt(d.id,30),cn=eqTxt(d.nome,80),cw=eqTxt(d.whatsapp,30);
    if(!cid||!cn||!cw)return;
    var dig=cw.replace(/\D/g,'');
    var ja=D.clientes.find(function(c){return c.id===cid||(dig&&String(c.whatsapp||'').replace(/\D/g,'')===dig);});
    if(ja){if(ja.id!==cid)(D.equipeApelidos=D.equipeApelidos||{})[cid]=ja.id;return;}
    D.clientes.push({id:cid,nome:cn,whatsapp:cw,tipo:EQ_TIPOS_CLIENTE.indexOf(d.tipo)>-1?d.tipo:'cf',nomeClienteFinal:eqTxt(d.nomeClienteFinal,80),lancadoPor:marca});
    msg='cadastrou o cliente '+cn;
  }else if(l.tipo==='robo'){
    var rid=eqTxt(d.id,30),clienteId=eqTxt(d.clienteId,30);
    if(!rid||D.robos.some(function(r){return r.id===rid;}))return;
    if(D.equipeApelidos&&D.equipeApelidos[clienteId])clienteId=D.equipeApelidos[clienteId];
    var cli=D.clientes.find(function(c){return c.id===clienteId;});if(!cli)throw new Error('cliente não existe');
    var ativos=D.robos.filter(function(r){return r.clienteId===cli.id&&(r.status==='reparo'||r.status==='garantia');});
    var num=ativos.length?Math.max.apply(null,ativos.map(function(r){return Number(r.numVisual)||0;}))+1:1;
    var tipoEq=d.tipoEquipamento==='outro'?'outro':'robo';
    var data=/^\d{4}-\d{2}-\d{2}$/.test(String(d.dataEntrada||''))?d.dataEntrada:hoje;
    D.robos.push({id:rid,clienteId:cli.id,numVisual:num,
      sn:d.semSn?'SEM CÓDIGO':(eqTxt(d.sn,60)||'SEM CÓDIGO'),
      tipoEquipamento:tipoEq,nomeTipoEquipamento:tipoEq==='outro'?eqTxt(d.nomeTipoEquipamento,60):'',
      modelo:eqTxt(d.modelo,80)||'—',voltagem:EQ_VOLTS.indexOf(d.voltagem)>-1?d.voltagem:'—',
      defeitos:eqLista(d.defeitos,80,40),obs:eqTxt(d.obs,2000),obsInterna:'',
      dataEntrada:data,status:'reparo',dataEntrega:null,garantiaAte:null,mensagens:[],diagnostico:null,
      nomeClienteFinal:cli.nomeClienteFinal||'',lancadoPor:marca});
    msg='deu entrada no robô #'+String(num).padStart(3,'0')+' de '+cli.nome;
  }else if(l.tipo==='obs'){
    var r=D.robos.find(function(x){return x.id===eqTxt(d.roboId,30);});
    var t=eqTxt(d.texto,1000);if(!r||!t)return;
    var dm=hoje.slice(8,10)+'/'+hoje.slice(5,7);
    r.obs=(r.obs?r.obs+'\n':'')+'['+nome+' '+dm+'] '+t;
    msg='pôs observação no robô #'+String(r.numVisual).padStart(3,'0');
  }else if(l.tipo==='diag'){
    var r2=D.robos.find(function(x){return x.id===eqTxt(d.roboId,30);});
    var desc=eqTxt(d.descricao,3000),itens=eqLista(d.itens,80,30);
    if(!r2||(!desc&&!itens.length))return;
    r2.diagnosticoTecnico={por:nome,uid:uid,em:agora,descricao:desc,itens:itens};
    msg='fez o diagnóstico do robô #'+String(r2.numVisual).padStart(3,'0')+' (falta você pôr os valores)';
  }else return;
  saveDB();
  try{renderAll();}catch(e){}
  if(msg)showToast('👷 '+nome+' '+msg,8000);
}

// ── Diagnóstico do técnico dentro do diagnóstico do Luiz ──
function equipeDiagTecnicoHTML(r){
  var d=r&&r.diagnosticoTecnico;if(!d)return '';
  var dt=String(d.em||'').slice(0,10);
  return '<div class="eq-diag-tec">'+
    '<div class="section-title">🔧 Diagnóstico do técnico — '+esc(d.por||'')+(dt?' · '+fmtData(dt):'')+'</div>'+
    (d.descricao?'<div class="eq-diag-txt">'+esc(d.descricao)+'</div>':'')+
    (d.itens&&d.itens.length?'<div class="eq-diag-itens">'+d.itens.map(function(x){return '• '+esc(x);}).join('<br>')+'</div>':'')+
    '<button type="button" class="eq-diag-btn" onclick="equipeUsarDiagNaIA(\''+r.id+'\')">✨ Mandar para a IA (você fala os valores)</button>'+
  '</div>';
}
function equipeTextoDiag(r){
  var d=r&&r.diagnosticoTecnico;if(!d)return '';
  return (d.descricao||'')+(d.itens&&d.itens.length?'\nServiços/peças: '+d.itens.join(', '):'');
}
function equipeUsarDiagNaIA(roboId){
  var r=DB.robos.find(function(x){return x.id===roboId;});if(!r)return;
  var t=equipeTextoDiag(r);
  abrirIADiag();
  setTimeout(function(){var el=document.getElementById('ia-diag-input');if(el){el.value=t+'\nValores: ';el.focus();}},80);
}
