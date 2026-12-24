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

// ── Cópia sem valores (v4.0: uma por funcionário, só com os robôs que o Luiz passou) ──
var EQ_ROBO_COPIA=['id','clienteId','numVisual','sn','snDecisaoDiagnostico','snConfirmadoBancada','snOrigem','tipoEquipamento','nomeTipoEquipamento',
  'modelo','voltagem','defeitos','obs','obsInterna','notaRapida','dataEntrada','status','dataEntrega','garantiaAte','nomeClienteFinal','bancada','entradaBancada','_etapaAtual'];
function eqClone(o){return JSON.parse(JSON.stringify(o==null?null:o));}
// Diagnóstico como o técnico vê: só descrição e nome das peças/serviços (todo valor = 0)
function eqDiagSemValor(descricao,nomes,data){
  return {data:data||'',abertura:0,itens:(nomes||[]).map(function(n){return {catalogoId:null,nome:eqTxt(n,80),preco:0};}),desconto:0,frete:0,avulso:0,avulsoDesc:'',total:0,avista:0,descricao:eqTxt(descricao,3000)};
}
function equipeRobosDoTecnico(conta){
  var ids=Array.isArray(conta&&conta.robos)?conta.robos:[];
  return (window.DB.robos||[]).filter(function(r){return r&&ids.indexOf(r.id)>-1&&!r._cancelado&&(r.status==='reparo'||r.status==='garantia');});
}
function equipeFotografia(conta){
  var D=window.DB||{},uid=conta&&conta.uid;
  var robos=equipeRobosDoTecnico(conta).map(function(r){
    var x={};EQ_ROBO_COPIA.forEach(function(k){if(r[k]!==undefined)x[k]=eqClone(r[k]);});
    x.mensagens=[];
    var dt=r.diagnosticoTecnico;
    if(dt&&(!r.diagnostico||dt.uid===uid))x.diagnostico=eqDiagSemValor(dt.descricao,dt.itens,String(dt.em||'').slice(0,10));
    else if(r.diagnostico)x.diagnostico=eqDiagSemValor(r.diagnostico.descricao,(r.diagnostico.itens||[]).map(function(it){return it&&it.nome;}),r.diagnostico.data);
    else x.diagnostico=null;
    return x;
  });
  var cids={};robos.forEach(function(r){cids[r.clienteId]=1;});
  // cliente vai SEM telefone: o técnico não entra em contato
  var clientes=(D.clientes||[]).filter(function(c){return c&&cids[c.id];}).map(function(c){
    return {id:c.id,nome:eqTxt(c.nome,80),whatsapp:'',tipo:c.tipo||'cf',nomeClienteFinal:eqTxt(c.nomeClienteFinal,80)};
  });
  var catalogo=(D.catalogo||[]).filter(function(x){return x&&x.ativo!==false&&x.nome;}).slice(0,300).map(function(x){return {id:x.id,nome:eqTxt(x.nome,80),cat:eqTxt(x.cat,40),valor:0,ativo:true};});
  var defeitosCI=(D.defeitosCI||[]).filter(function(d){return d&&d.ativo!==false;}).map(function(d){return {id:d.id,cat:eqTxt(d.cat,40),nome:eqTxt(d.nome,80),ativo:true};});
  var estoque=null;
  try{
    if(D.estoque&&typeof estoqueQtd==='function'){
      var e=D.estoque,pecas=[],movs=[];
      (e.pecas||[]).forEach(function(p){
        if(!p||!p.id)return;
        pecas.push({id:p.id,nome:eqTxt(p.nome,80),codigo:eqTxt(p.codigo,60),cat:p.cat||'',local:eqTxt(p.local,60),lado:eqTxt(p.lado,4),compat:eqLista(p.compat,60,40),minimo:Number(p.minimo)||0});
        var q=Number(estoqueQtd(p.id))||0;if(q)movs.push({id:'s'+p.id,pecaId:p.id,q:q,tipo:'saldo',em:''});
      });
      estoque={categorias:eqClone(e.categorias||[]),pecas:pecas,movs:movs};
    }
  }catch(err){console.log('equipe estoque',err);}
  return {versao:2,clientes:clientes,robos:robos,catalogo:catalogo,defeitosCI:defeitosCI,estoque:estoque,taxas:null};
}

var _eqPubTexto={},_eqPubTimer=null,_eqPublicando=false;
function equipePublicarAgendar(){
  if(!eqSoLuiz())return;
  clearTimeout(_eqPubTimer);
  _eqPubTimer=setTimeout(equipePublicar,4000);
}
function equipeContasTecnicos(){
  var l=(typeof _admContas!=='undefined'&&Array.isArray(_admContas))?_admContas:[];
  return l.filter(function(c){return c&&c.uid&&c.tipo==='tecnico'&&!c.bloqueado;});
}
async function equipePublicar(){
  if(!eqSoLuiz()||_eqPublicando)return;
  _eqPublicando=true;
  try{
    var F=eqF(),contas=equipeContasTecnicos();
    for(var i=0;i<contas.length;i++){
      var uid=contas[i].uid,t=JSON.stringify(equipeFotografia(contas[i]));
      if(t===_eqPubTexto[uid])continue;
      var ref=F.doc(F.db,'oficina',uid);
      if(_eqPubTexto[uid]===undefined){
        try{var s=await F.getDoc(ref);if(s.exists()&&s.data().dados===t){_eqPubTexto[uid]=t;continue;}}catch(e){}
      }
      await F.setDoc(ref,{dados:t,em:Date.now()});
      _eqPubTexto[uid]=t;
    }
  }catch(e){console.log('oficina',e);}
  finally{_eqPublicando=false;}
}

// ── Fila de lançamentos do técnico ──
var _eqOuvindo=null,_eqAplicando={},_eqNomes={},_eqUso={};
function equipeIniciarPonte(){
  if(_eqOuvindo||!eqSoLuiz())return;
  var F=eqF();
  // v4.0: a cópia antiga (de todos os robôs, de antes da v4.0) não é mais usada: apaga uma vez
  try{if(!localStorage.getItem('moledo_oficina_antiga_apagada')){F.deleteDoc(F.doc(F.db,'oficina','dados')).then(function(){localStorage.setItem('moledo_oficina_antiga_apagada','1');}).catch(function(){});}}catch(e){}
  _eqOuvindo=F.onSnapshot(F.collection(F.db,'lancamentos'),function(qs){
    qs.docChanges().forEach(function(ch){if(ch.type==='added')equipeAplicar(ch.doc.id);});
  },function(e){console.log('lancamentos',e);_eqOuvindo=null;setTimeout(equipeIniciarPonte,60000);});
  equipePublicarAgendar();
  // v4.0: avisos do funcionário. Primeira vez neste aparelho: os antigos contam como vistos.
  try{if(localStorage.getItem('moledo_eq_avisos_vistos')===null)eqMarcarVistos(((window.DB||{}).equipeAvisos||[]).map(function(a){return a.id;}));}catch(e){}
  equipeAvisosConferir();
  if(!window._eqAvisosTimer)window._eqAvisosTimer=setInterval(equipeAvisosConferir,15000);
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
  if(l.tipo==='lote')return equipeAplicarLote(uid,tec,d);
  if(l.tipo==='pegar')return equipePegarRobo(uid,tec,d);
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
    '<div class="section-title">🔧 Diagnóstico do técnico — '+esc(d.por||'')+(dt?' · '+fmtData(dt):'')+' '+(d.conferido?'✅':'❌')+'</div>'+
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


// ── v4.0: entrega do 🔄 Sincronizar do funcionário (tudo de uma vez) ──
var EQ_LOTE_TOPO=['v','clientes','robos','alteracoes','notas'];
var EQ_LOTE_CLIENTE=['id','nome','whatsapp','tipo','nomeClienteFinal'];
var EQ_LOTE_ROBO=['id','clienteId','sn','tipoEquipamento','nomeTipoEquipamento','modelo','voltagem','defeitos','obs','obsInterna','dataEntrada','nomeClienteFinal','notaRapida','bancada','entradaBancada','diag'];
var EQ_LOTE_EDITA=['sn','snDecisaoDiagnostico','snConfirmadoBancada','tipoEquipamento','nomeTipoEquipamento','modelo','voltagem','defeitos','obs','obsInterna','notaRapida','bancada','entradaBancada','diag'];
var EQ_LOTE_NOTA=['id','texto','em'];
function eqSoCampos(o,campos){return o&&typeof o==='object'&&!Array.isArray(o)?Object.keys(o).find(function(k){return campos.indexOf(k)===-1;}):'?';}
function eqBancadaSegura(b){
  // a bancada é só checklist do técnico; corta tamanho e qualquer coisa que pareça valor
  try{var t=JSON.stringify(b);if(t.length>20000)return null;if(/"(preco|valor|total|custo|desconto|frete)"/i.test(t))return null;return JSON.parse(t);}catch(e){return null;}
}
function eqDiagDoLote(d,nome,uid,agora){
  if(!d||typeof d!=='object')return null;
  var desc=eqTxt(d.descricao,3000),itens=eqLista(d.itens,80,30);
  if(!desc&&!itens.length)return null;
  return {por:nome,uid:uid,em:agora,descricao:desc,itens:itens};
}
async function equipeAplicarLote(uid,tec,d){
  var nome=tec.nome;
  // confere o formato: qualquer campo estranho = página mexida → bloqueia
  var estranho=eqSoCampos(d,EQ_LOTE_TOPO);
  ['clientes','robos','alteracoes','notas'].forEach(function(k){if(!estranho&&d[k]!==undefined&&!Array.isArray(d[k]))estranho=k;});
  (d.clientes||[]).forEach(function(c){if(!estranho)estranho=eqSoCampos(c,EQ_LOTE_CLIENTE);});
  (d.robos||[]).forEach(function(r){if(!estranho)estranho=eqSoCampos(r,EQ_LOTE_ROBO);});
  (d.alteracoes||[]).forEach(function(a){if(!estranho)estranho=eqSoCampos(a,['id','campos'])||eqSoCampos(a.campos,EQ_LOTE_EDITA);});
  (d.notas||[]).forEach(function(n){if(!estranho)estranho=eqSoCampos(n,EQ_LOTE_NOTA);});
  if(estranho){await equipeBloquear(uid,'mandou um dado que o app não manda ('+eqTxt(estranho,30)+')');return;}
  var D=window.DB,agora=new Date().toISOString(),hoje=agora.slice(0,10),marca={nome:nome,uid:uid,em:agora};
  var dm=hoje.slice(8,10)+'/'+hoje.slice(5,7);
  var conta=(typeof _admContas!=='undefined'?_admContas:[]).find(function(c){return c.uid===uid;})||tec.dados||{};
  var meus=Array.isArray(conta.robos)?conta.robos.slice():[];
  var linhas=[],novosIds=[];
  // clientes novos
  (d.clientes||[]).forEach(function(c){
    var cid=eqTxt(c.id,30),cn=eqTxt(c.nome,80),cw=eqTxt(c.whatsapp,30);if(!cid||!cn)return;
    var dig=cw.replace(/\D/g,'');
    var ja=D.clientes.find(function(x){return x.id===cid||(dig&&String(x.whatsapp||'').replace(/\D/g,'')===dig);});
    if(ja){if(ja.id!==cid)(D.equipeApelidos=D.equipeApelidos||{})[cid]=ja.id;return;}
    D.clientes.push({id:cid,nome:cn,whatsapp:cw,tipo:EQ_TIPOS_CLIENTE.indexOf(c.tipo)>-1?c.tipo:'cf',nomeClienteFinal:eqTxt(c.nomeClienteFinal,80),lancadoPor:marca});
    linhas.push('👤 Cliente novo: <b>'+esc(cn)+'</b>');
  });
  // robôs novos
  (d.robos||[]).forEach(function(r){
    var rid=eqTxt(r.id,30),clienteId=eqTxt(r.clienteId,30);
    if(!rid||D.robos.some(function(x){return x.id===rid;}))return;
    if(D.equipeApelidos&&D.equipeApelidos[clienteId])clienteId=D.equipeApelidos[clienteId];
    var cli=D.clientes.find(function(c){return c.id===clienteId;});if(!cli)return;
    var ativos=D.robos.filter(function(x){return x.clienteId===cli.id&&(x.status==='reparo'||x.status==='garantia');});
    var num=ativos.length?Math.max.apply(null,ativos.map(function(x){return Number(x.numVisual)||0;}))+1:1;
    var tipoEq=r.tipoEquipamento==='outro'?'outro':'robo';
    var novo={id:rid,clienteId:cli.id,numVisual:num,sn:eqTxt(r.sn,60)||'SEM CÓDIGO',
      tipoEquipamento:tipoEq,nomeTipoEquipamento:tipoEq==='outro'?eqTxt(r.nomeTipoEquipamento,60):'',
      modelo:eqTxt(r.modelo,80)||'—',voltagem:eqTxt(r.voltagem,12)||'—',defeitos:eqLista(r.defeitos,80,40),
      obs:eqTxt(r.obs,3000),obsInterna:eqTxt(r.obsInterna,3000),notaRapida:eqTxt(r.notaRapida,3000),
      dataEntrada:/^\d{4}-\d{2}-\d{2}$/.test(String(r.dataEntrada||''))?r.dataEntrada:hoje,status:'reparo',dataEntrega:null,garantiaAte:null,
      mensagens:[],diagnostico:null,nomeClienteFinal:eqTxt(r.nomeClienteFinal,80)||cli.nomeClienteFinal||'',lancadoPor:marca};
    var bq=r.bancada?eqBancadaSegura(r.bancada):null;if(bq){novo.bancada=bq;novo.entradaBancada=true;}
    var dg=eqDiagDoLote(r.diag,nome,uid,agora);if(dg)novo.diagnosticoTecnico=dg;
    D.robos.push(novo);novosIds.push(rid);
    linhas.push('🤖 Robô novo: <b>#'+String(num).padStart(3,'0')+' '+esc(descricaoEquipamento(novo))+'</b> de '+esc(cli.nome)+(dg?' · com diagnóstico (falta valor)':''));
  });
  // robôs mexidos (só os que o Luiz passou para ele ou que ele mesmo cadastrou)
  (d.alteracoes||[]).forEach(function(a){
    var r=D.robos.find(function(x){return x.id===eqTxt(a.id,30);});
    if(!r||(meus.indexOf(r.id)===-1&&novosIds.indexOf(r.id)===-1&&!(r.lancadoPor&&r.lancadoPor.uid===uid)))return;
    var c=a.campos||{},feito=[];
    ['sn','modelo','voltagem','nomeTipoEquipamento','snDecisaoDiagnostico'].forEach(function(k){if(c[k]!==undefined){r[k]=eqTxt(c[k],80);feito.push(k==='sn'?'SN':k);}});
    if(c.tipoEquipamento!==undefined)r.tipoEquipamento=c.tipoEquipamento==='outro'?'outro':'robo';
    if(c.snConfirmadoBancada!==undefined)r.snConfirmadoBancada=!!c.snConfirmadoBancada;
    if(c.defeitos!==undefined){r.defeitos=eqLista(c.defeitos,80,40);feito.push('defeitos');}
    if(c.obs!==undefined){r.obs=eqTxt(c.obs,3000);feito.push('observação');}
    if(c.obsInterna!==undefined){r.obsInterna=eqTxt(c.obsInterna,3000);feito.push('obs. interna');}
    if(c.notaRapida!==undefined){r.notaRapida=eqTxt(c.notaRapida,3000);feito.push('anotação');}
    if(c.bancada!==undefined){var b2=eqBancadaSegura(c.bancada);if(b2){r.bancada=b2;r.entradaBancada=true;feito.push('bancada');}}
    if(c.diag!==undefined){var d2=eqDiagDoLote(c.diag,nome,uid,agora);if(d2){r.diagnosticoTecnico=d2;feito.push('diagnóstico (falta você pôr o valor)');}}
    if(feito.length)linhas.push('🔧 <b>#'+String(r.numVisual).padStart(3,'0')+' '+esc(descricaoEquipamento(r))+'</b>: '+esc(feito.join(', ')));
  });
  // anotações gerais
  (d.notas||[]).forEach(function(n){
    var t=eqTxt(n.texto,3000),id=eqTxt(n.id,40);if(!t||!id)return;
    D.notasAvulsas=D.notasAvulsas||[];if(D.notasAvulsas.some(function(x){return x.id===id;}))return;
    D.notasAvulsas=D.notasAvulsas.concat([{id:id,texto:t,em:agora,por:nome}]).slice(-40);
    linhas.push('🗒️ Anotação: '+esc(t.slice(0,80))+(t.length>80?'…':''));
  });
  var hora=Math.floor(Date.now()/3600000),chave=uid+':'+hora;
  _eqUso[chave]=(_eqUso[chave]||0)+1;
  if(_eqUso[chave]>EQ_LIM_HORA){await equipeBloquear(uid,'mais de '+EQ_LIM_HORA+' envios em uma hora');return;}
  if(!linhas.length)return;
  // robôs que ele cadastrou ficam na lista de serviço dele
  if(novosIds.length){
    try{var F=eqF();await F.updateDoc(F.doc(F.db,'acessos',uid),{robos:meus.concat(novosIds).slice(-200)});}catch(e){console.log('robos tecnico',e);}
  }
  D.equipeAvisos=(D.equipeAvisos||[]).concat([{id:genId(),uid:uid,nome:nome,em:agora,linhas:linhas.slice(0,60)}]).slice(-60);
  saveDB();
  try{renderAll();}catch(e){}
  equipePublicarAgendar();
  equipeAvisosConferir();
}

// ── v4.1: técnico leu o QR de um robô que não estava com ele e pegou o serviço ──
async function equipePegarRobo(uid,tec,d){
  if(eqSoCampos(d,['roboId'])){await equipeBloquear(uid,'mandou um dado que o app não manda');return;}
  var rid=eqTxt(d.roboId,40);if(!/^[A-Za-z0-9_-]{4,40}$/.test(rid))return;
  var hora=Math.floor(Date.now()/3600000),chave=uid+':'+hora;
  _eqUso[chave]=(_eqUso[chave]||0)+1;
  if(_eqUso[chave]>EQ_LIM_HORA){await equipeBloquear(uid,'mais de '+EQ_LIM_HORA+' envios em uma hora');return;}
  var D=window.DB,r=D.robos.find(function(x){return x.id===rid;});
  if(!r||r._cancelado||(r.status!=='reparo'&&r.status!=='garantia'))return; // entregue/cancelado: não passa
  var meus=Array.isArray(tec.dados.robos)?tec.dados.robos:[];
  var c=D.clientes.find(function(x){return x.id===r.clienteId;});
  var desc='#'+String(r.numVisual).padStart(3,'0')+' '+descricaoEquipamento(r)+' de '+(c?c.nome:'?');
  if(meus.indexOf(rid)===-1){
    try{var F=eqF();await F.updateDoc(F.doc(F.db,'acessos',uid),{robos:meus.concat([rid]).slice(-200)});}catch(e){console.log('pegar robo',e);return;}
  }
  D.equipeAvisos=(D.equipeAvisos||[]).concat([{id:genId(),uid:uid,nome:tec.nome,em:new Date().toISOString(),linhas:['🤚 Pegou o robô <b>'+esc(desc)+'</b> pelo QR']}]).slice(-60);
  saveDB();
  equipePublicarAgendar();
  equipeAvisosConferir();
}

// ── v4.0: aviso na frente + notificação (tela do Luiz) ──
function eqAvisosVistos(){try{return JSON.parse(localStorage.getItem('moledo_eq_avisos_vistos')||'[]');}catch(e){return [];}}
function eqMarcarVistos(ids){try{var v=eqAvisosVistos().concat(ids);localStorage.setItem('moledo_eq_avisos_vistos',JSON.stringify(v.slice(-200)));}catch(e){}}
function equipeAvisosConferir(){
  if(window.MOLEDO_PERFIL!=='luiz')return;
  var D=window.DB||{},vistos=eqAvisosVistos();
  var novos=(D.equipeAvisos||[]).filter(function(a){return a&&a.id&&vistos.indexOf(a.id)===-1;});
  if(typeof admBadge==='function')admBadge();
  if(!novos.length||document.getElementById('eq-aviso-frente'))return;
  var quem={};novos.forEach(function(a){quem[a.nome]=1;});
  var titulo='👷 '+Object.keys(quem).join(', ')+' mandou serviço';
  var el=document.createElement('div');el.id='eq-aviso-frente';
  el.innerHTML='<div class="eq-af-caixa"><div class="eq-af-tit">'+esc(titulo)+'</div><div class="eq-af-lista">'+
    novos.map(function(a){return '<div style="font-size:12px;color:#8aa0b8;margin-top:6px;">'+esc(a.nome)+' · '+esc(new Date(a.em).toLocaleString('pt-BR'))+'</div>'+a.linhas.map(function(l){return '<div>'+l+'</div>';}).join('');}).join('')+
    '</div><button type="button" id="eq-af-ok">OK, VI</button></div>';
  document.body.appendChild(el);
  document.getElementById('eq-af-ok').onclick=function(){eqMarcarVistos(novos.map(function(a){return a.id;}));el.remove();if(typeof admBadge==='function')admBadge();};
  // notificação do celular (quando o app está aberto ou em segundo plano)
  try{
    if('Notification' in window&&Notification.permission==='granted'&&navigator.serviceWorker){
      var corpo=novos.map(function(a){return a.linhas.map(function(l){return l.replace(/<[^>]+>/g,'');}).join('\n');}).join('\n').slice(0,300);
      navigator.serviceWorker.ready.then(function(reg){reg.showNotification(titulo,{body:corpo,tag:'moledo-equipe',renotify:true,vibrate:[300,120,300]});}).catch(function(){});
    }
  }catch(e){}
}
