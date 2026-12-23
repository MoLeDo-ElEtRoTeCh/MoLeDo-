// ── EQUIPE (v4.0): o funcionário (técnico) usa o MESMO app do Luiz ──
// Diferenças: não vê valor nenhum, não fala com cliente, não finaliza/entrega e vê só os robôs que o Luiz passou.
// O celular dele NUNCA recebe os dados com valores: ele trabalha numa cópia sem preço (oficina/<uid do técnico>),
// que o aparelho do Luiz monta. Tudo que ele faz fica guardado no celular dele até ele tocar em 🔄 Sincronizar:
// aí vai tudo junto numa entrega só (fila "lancamentos"), o aparelho do Luiz confere, coloca nos dados e avisa.

var TEC_CLIENTE=['id','nome','whatsapp','tipo','nomeClienteFinal'];
// Campos de robô que o técnico pode criar/alterar (o resto ele nem recebe)
var TEC_ROBO_NOVO=['id','clienteId','sn','tipoEquipamento','nomeTipoEquipamento','modelo','voltagem','defeitos','obs','obsInterna','dataEntrada','nomeClienteFinal'];
var TEC_ROBO_EDITA=['sn','snDecisaoDiagnostico','snConfirmadoBancada','tipoEquipamento','nomeTipoEquipamento','modelo','voltagem','defeitos','obs','obsInterna','notaRapida','bancada','entradaBancada'];

function tecAtivo(){return window.MOLEDO_PERFIL==='tecnico';}
function tecUid(){return typeof window._getPrintCurrentUid==='function'?window._getPrintCurrentUid():null;}
function tecChave(){return 'moledo_tec_'+(tecUid()||'x');}
function tecClonar(o){return JSON.parse(JSON.stringify(o==null?null:o));}
function tecLer(){try{var t=localStorage.getItem(tecChave());return t?JSON.parse(t):null;}catch(e){return null;}}
function tecGravar(s){try{localStorage.setItem(tecChave(),JSON.stringify(s));}catch(e){}}

// O técnico não vê valor: qualquer valor que a tela tentar mostrar vira •••
(function(){
  var orig=window.fmtVal;
  window.fmtVal=function(v){return tecAtivo()?'•••':(orig?orig(v):'R$ '+Number(v).toFixed(2).replace('.',','));};
})();

// Diagnóstico do técnico: só descrição e nomes das peças/serviços
function tecDiagResumo(d){
  if(!d)return null;
  return {descricao:String(d.descricao||'').slice(0,3000),itens:(d.itens||[]).map(function(it){return String(it&&it.nome||'').slice(0,80);}).filter(Boolean).slice(0,30)};
}

// Prepara os dados (cópia sem valores) para as telas do app
function tecMontarDB(copia){
  var D=tecClonar(copia)||{};
  ['clientes','robos','lixeira','catalogo','defeitosCI','notasAvulsas'].forEach(function(k){if(!Array.isArray(D[k]))D[k]=[];});
  D.robos.forEach(function(r){if(!r.mensagens)r.mensagens=[];if(r.diagnostico===undefined)r.diagnostico=null;});
  D.versaoCatalogo=2;D.migracaoCF=true;D.migracaoFichasSemTelefone=true;
  return D;
}

var _tecOuvindo=null,_tecEstado=null;
async function tecCarregar(){
  var F=window._fb,uid=tecUid();
  if(!F||!uid)return;
  var copia=null;
  try{var s=await F.getDoc(F.doc(F.db,'oficina',uid));if(s.exists())copia=JSON.parse(s.data().dados);}
  catch(e){console.log('tec carregar',e);}
  var est=tecLer();
  if(!copia&&!est){
    copia={clientes:[],robos:[]};
  }
  if(copia&&(!est||!tecTemPendencia(est)))est={base:tecMontarDB(copia),db:tecMontarDB(copia),enviado:est&&est.enviado||null};
  _tecEstado=est;tecGravar(est);
  window.DB=est.db;
  try{localStorage.setItem('moledo_v5',JSON.stringify(window.DB));}catch(e){}
  try{window.renderAll();}catch(e){console.log(e);}
  showToast(tecTemPendencia(est)?'📌 Você tem coisas para sincronizar: toque em 🔄 Sincronizar.':'✅ Seus serviços: '+window.DB.robos.length+' robô(s).',5000);
  tecCriarBotao();tecAtualizarBotao();
  tecConferirEnviado();
  tecAbrirQR();
  // Quando o Luiz passar serviço novo, a lista atualiza sozinha (se não tiver nada esperando sincronizar)
  if(!_tecOuvindo){
    _tecOuvindo=F.onSnapshot(F.doc(F.db,'oficina',uid),function(s){
      if(!s.exists()||!_tecEstado)return;
      var c;try{c=JSON.parse(s.data().dados);}catch(e){return;}
      if(tecTemPendencia(_tecEstado)){tecJuntarNovos(c);return;}
      _tecEstado={base:tecMontarDB(c),db:tecMontarDB(c),enviado:_tecEstado.enviado};
      tecGravar(_tecEstado);window.DB=_tecEstado.db;
      try{window.renderAll();}catch(e){}
      tecAtualizarBotao();
      if(_tecPegando&&_tecEstado.db.robos.some(function(x){return x.id===_tecPegando;})){var pid=_tecPegando;_tecPegando=null;showToast('✅ O robô já está na sua lista.',5000);try{openFichaRobo(pid);}catch(e){}}
    },function(e){console.log('tec ouvir',e);_tecOuvindo=null;});
  }
}

// v4.1: com coisa esperando sincronizar, robô novo que o Luiz passou (ou que ele pegou pelo QR) entra sem apagar nada
function tecJuntarNovos(c){
  var novo=tecMontarDB(c),est=_tecEstado,mudou=false;
  (novo.robos||[]).forEach(function(r){
    if(est.base.robos.some(function(x){return x.id===r.id;})||est.db.robos.some(function(x){return x.id===r.id;}))return;
    var cli=(novo.clientes||[]).find(function(x){return x.id===r.clienteId;});
    if(cli&&!est.base.clientes.some(function(x){return x.id===cli.id;})){est.base.clientes.push(tecClonar(cli));}
    if(cli&&!est.db.clientes.some(function(x){return x.id===cli.id;})){est.db.clientes.push(tecClonar(cli));}
    est.base.robos.push(tecClonar(r));est.db.robos.push(tecClonar(r));mudou=true;
  });
  if(!mudou)return;
  tecGravar(est);window.DB=est.db;
  try{window.renderAll();}catch(e){}
  tecAtualizarBotao();
  if(_tecPegando&&est.db.robos.some(function(x){return x.id===_tecPegando;})){var id=_tecPegando;_tecPegando=null;showToast('✅ O robô já está na sua lista.',5000);try{openFichaRobo(id);}catch(e){}}
}

// ── v4.1: leu o QR de um robô ──
var _tecPegando=null;
function tecAbrirQR(){
  var rid=window._qrRoboId;if(!rid)return;
  window._qrRoboId=null;
  rid=String(rid).replace(/[^A-Za-z0-9_-]/g,'').slice(0,40);if(!rid)return;
  if(window.DB.robos.some(function(x){return x.id===rid;})){try{openFichaRobo(rid);}catch(e){}return;}
  window._tecQRId=rid;
  openModal('<div class="modal-title">🤖 Robô do QR</div>'+
    '<div style="font-size:15px;line-height:1.5;margin-bottom:14px;">Esse robô <b>não está na sua lista</b>.<br>Quer pegar ele para você?</div>'+
    '<div class="est-dica">O Luiz recebe um aviso de que você pegou.</div>'+
    '<div class="modal-actions"><button class="btn btn-close" onclick="closeModal()">Não</button>'+
    '<button class="btn btn-primary" id="tec-pegar-btn" onclick="tecPegarRobo()">🤚 Sim, pegar</button></div>');
}
async function tecPegarRobo(){
  var F=window._fb,uid=tecUid(),rid=window._tecQRId;if(!F||!uid||!rid)return;
  var b=document.getElementById('tec-pegar-btn');if(b){b.disabled=true;b.textContent='Enviando...';}
  try{
    await F.setDoc(F.doc(F.db,'lancamentos',genId()+genId()),{por:uid,tipo:'pegar',em:Date.now(),dados:JSON.stringify({roboId:rid})});
    _tecPegando=rid;closeModal();
    showToast('✅ Pedido enviado. O robô aparece na sua lista em instantes (o app do Luiz precisa estar aberto).',9000);
  }catch(e){
    console.log('pegar',e);showToast('⚠️ Não consegui enviar. Confira a internet e tente de novo.',7000);
    if(b){b.disabled=false;b.textContent='🤚 Sim, pegar';}
  }
}

// Chamado pelo saveDB: guarda o que o técnico fez no celular dele (nada vai para a nuvem sozinho)
function tecGuardarLocal(){
  if(!tecAtivo()||!_tecEstado)return;
  _tecEstado.db=window.DB;tecGravar(_tecEstado);tecAtualizarBotao();
}

function tecEscolher(o,campos){var x={};campos.forEach(function(k){if(o[k]!==undefined)x[k]=tecClonar(o[k]);});return x;}

// O que mudou desde a última cópia recebida
function tecDiferencas(est){
  var base=est.base||{},db=est.db||{};
  var bc={},br={};(base.clientes||[]).forEach(function(c){bc[c.id]=c;});(base.robos||[]).forEach(function(r){br[r.id]=r;});
  var out={v:2,clientes:[],robos:[],alteracoes:[],notas:[]};
  (db.clientes||[]).forEach(function(c){
    if(!c||!c.id)return;
    if(!bc[c.id]){out.clientes.push(tecEscolher(c,TEC_CLIENTE));return;}
  });
  (db.robos||[]).forEach(function(r){
    if(!r||!r.id)return;
    var b=br[r.id];
    if(!b){
      var novo=tecEscolher(r,TEC_ROBO_NOVO);
      if(r.notaRapida)novo.notaRapida=String(r.notaRapida).slice(0,3000);
      if(r.bancada){novo.bancada=tecClonar(r.bancada);novo.entradaBancada=true;}
      var dn=tecDiagResumo(r.diagnostico);if(dn&&(dn.descricao||dn.itens.length))novo.diag=dn;
      out.robos.push(novo);return;
    }
    var campos={};
    TEC_ROBO_EDITA.forEach(function(k){if(JSON.stringify(r[k])!==JSON.stringify(b[k])&&r[k]!==undefined)campos[k]=tecClonar(r[k]);});
    var d1=tecDiagResumo(r.diagnostico),d0=tecDiagResumo(b.diagnostico);
    if(JSON.stringify(d1)!==JSON.stringify(d0)&&d1&&(d1.descricao||d1.itens.length))campos.diag=d1;
    if(Object.keys(campos).length)out.alteracoes.push({id:r.id,campos:campos});
  });
  var bn={};(base.notasAvulsas||[]).forEach(function(n){bn[n.id]=1;});
  (db.notasAvulsas||[]).forEach(function(n){if(n&&n.id&&!bn[n.id])out.notas.push({id:n.id,texto:String(n.texto||'').slice(0,3000),em:n.em||''});});
  return out;
}
function tecContar(d){return d.clientes.length+d.robos.length+d.alteracoes.length+d.notas.length;}
function tecTemPendencia(est){try{return tecContar(tecDiferencas(est))>0;}catch(e){return false;}}

// ── Botão 🔄 Sincronizar (no alto da tela) ──
function tecCriarBotao(){
  if(document.getElementById('btn-tec-sync'))return;
  var b=document.createElement('button');
  b.id='btn-tec-sync';b.type='button';
  b.onclick=function(){tecSincronizar();};
  document.body.appendChild(b);
}
function tecAtualizarBotao(){
  var b=document.getElementById('btn-tec-sync');if(!b||!_tecEstado)return;
  var n=0;try{n=tecContar(tecDiferencas(_tecEstado));}catch(e){}
  if(n){b.className='tec-sync tem';b.textContent='🔄 Sincronizar ('+n+')';}
  else if(_tecEstado.enviado){b.className='tec-sync espera';b.textContent='⏳ Enviado ao Luiz';}
  else{b.className='tec-sync';b.textContent='🔄 Sincronizar';}
}

var _tecEnviando=false;
async function tecSincronizar(){
  if(!tecAtivo()||!_tecEstado||_tecEnviando)return;
  var F=window._fb,uid=tecUid();
  var d=tecDiferencas(_tecEstado),n=tecContar(d);
  if(!n){
    showToast(_tecEstado.enviado?'⏳ Já foi enviado. Esperando o Luiz receber.':'✅ Nada novo para mandar. Atualizando seus serviços...');
    if(!_tecEstado.enviado)tecCarregar();
    return;
  }
  var txt=JSON.stringify(d);
  if(txt.length>450000){showToast('⚠️ Muita coisa de uma vez. Fale com o Luiz.',8000);return;}
  _tecEnviando=true;
  var b=document.getElementById('btn-tec-sync');if(b)b.textContent='⏳ Enviando...';
  try{
    var id=genId()+genId();
    await F.setDoc(F.doc(F.db,'lancamentos',id),{por:uid,tipo:'lote',em:Date.now(),dados:txt});
    // A partir daqui o que foi mandado vira a nova base: só o que ele fizer depois conta como novo
    _tecEstado.base=tecClonar(_tecEstado.db);
    _tecEstado.enviado={id:id,em:Date.now(),n:n};
    tecGravar(_tecEstado);
    showToast('✅ Enviado ao Luiz: '+tecResumoTexto(d)+'.',7000);
    tecConferirEnviado();
  }catch(e){
    console.log('tec sync',e);
    showToast('⚠️ Não consegui enviar agora. Confira a internet e toque de novo. Nada se perdeu.',8000);
  }finally{_tecEnviando=false;tecAtualizarBotao();}
}
function tecResumoTexto(d){
  var p=[];
  if(d.clientes.length)p.push(d.clientes.length+' cliente(s) novo(s)');
  if(d.robos.length)p.push(d.robos.length+' robô(s) novo(s)');
  if(d.alteracoes.length)p.push(d.alteracoes.length+' robô(s) mexido(s)');
  if(d.notas.length)p.push(d.notas.length+' anotação(ões)');
  return p.join(', ');
}
// Quando o Luiz recebe, o lançamento some da fila: aí busca a cópia nova
var _tecConfTimer=null;
async function tecConferirEnviado(){
  clearTimeout(_tecConfTimer);
  if(!_tecEstado||!_tecEstado.enviado)return;
  var F=window._fb;
  try{
    var s=await F.getDoc(F.doc(F.db,'lancamentos',_tecEstado.enviado.id));
    if(!s.exists()){
      _tecEstado.enviado=null;tecGravar(_tecEstado);tecAtualizarBotao();
      showToast('✅ O Luiz recebeu o que você mandou.',6000);
      if(!tecTemPendencia(_tecEstado))tecCarregar();
      return;
    }
  }catch(e){}
  _tecConfTimer=setTimeout(tecConferirEnviado,20000);
}
