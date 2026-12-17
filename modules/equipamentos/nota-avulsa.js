// ── ANOTAÇÃO AVULSA (v3.19) ──
// Bloco de notas solto (sem robô, sem pedido). Botão 🗒️ na barra de cima.
// Escreve (ou cola) e imprime direto na Zebra. Notas longas continuam em outras etiquetas.
// O rascunho fica guardado neste aparelho; as últimas 20 impressas ficam salvas para imprimir de novo.

var notaAvulsaPrevia=null;
var NOTA_AVULSA_RASCUNHO='moledo_nota_avulsa';

function notaAvulsaCriarBotao(){
  if(document.getElementById('btn-nota-avulsa'))return;
  var ref=document.getElementById('btn-busca');if(!ref)return;
  var b=document.createElement('button');
  b.id='btn-nota-avulsa';b.title='Anotação avulsa (imprime na etiqueta)';b.textContent='🗒️';
  b.style.cssText='background:rgba(255,214,0,.08);border:1px solid rgba(255,214,0,.25);color:#ffd600;border-radius:6px;padding:3px 9px;font-size:13px;cursor:pointer;';
  b.onclick=function(){abrirNotaAvulsa();};
  ref.parentNode.insertBefore(b,ref);
}

function notaAvulsaLerRascunho(){try{return localStorage.getItem(NOTA_AVULSA_RASCUNHO)||'';}catch(e){return '';}}
function notaAvulsaGuardarRascunho(t){try{if(t)localStorage.setItem(NOTA_AVULSA_RASCUNHO,t);else localStorage.removeItem(NOTA_AVULSA_RASCUNHO);}catch(e){}}

function abrirNotaAvulsa(texto){
  notaAvulsaPrevia=null;
  if(texto===undefined)texto=notaAvulsaLerRascunho();
  var ult=(DB.notasAvulsas||[]).slice(-5).reverse();
  openModal('<div class="modal-title">🗒️ Anotação</div>'+
    '<div style="font-size:13px;color:var(--text2);margin-bottom:8px;">Escreva ou cole a anotação. Ela sai na etiqueta da Zebra.</div>'+
    '<textarea id="nota-avulsa-txt" class="form-input" style="min-height:200px;font-size:16px;line-height:1.5;" placeholder="Escreva ou cole aqui..." oninput="notaAvulsaGuardarRascunho(this.value)">'+esc(texto)+'</textarea>'+
    (typeof botaoIATexto==='function'?botaoIATexto('nota-avulsa-txt'):'')+
    '<div class="modal-actions" style="flex-wrap:wrap;">'+
      '<button class="btn btn-close" onclick="closeModal()">Fechar</button>'+
      '<button class="btn btn-close" onclick="notaAvulsaLimpar()">🧹 Limpar</button>'+
      '<button class="btn btn-cyan" onclick="abrirPreviaNotaAvulsa()">🏷️ Imprimir</button></div>'+
    (ult.length?'<div class="section-title" style="margin-top:14px;">Últimas impressas</div>'+ult.map(function(n){
      return '<div style="display:flex;gap:8px;align-items:center;padding:8px;border:1px solid var(--border);border-radius:8px;margin-bottom:6px;">'+
        '<div style="flex:1;font-size:13px;color:var(--text2);white-space:pre-wrap;max-height:60px;overflow:hidden;">'+esc(String(n.texto).slice(0,160))+'</div>'+
        '<button class="btn btn-close" style="padding:6px 10px;" data-id="'+esc(n.id)+'" onclick="notaAvulsaReusar(this.dataset.id)">Usar</button></div>';
    }).join(''):''));
  setTimeout(function(){var el=document.getElementById('nota-avulsa-txt');if(el){el.focus();el.setSelectionRange(el.value.length,el.value.length);}},80);
}

function notaAvulsaLimpar(){
  var el=document.getElementById('nota-avulsa-txt');if(!el)return;
  el.value='';notaAvulsaGuardarRascunho('');el.focus();
}
function notaAvulsaReusar(id){
  var n=(DB.notasAvulsas||[]).find(function(x){return x.id===id;});if(!n)return;
  notaAvulsaGuardarRascunho(n.texto);abrirNotaAvulsa(n.texto);
}

function notaAvulsaCabecalho(){
  var d=new Date();
  return 'ANOTAÇÃO · '+d.toLocaleDateString('pt-BR')+' '+d.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
}

async function abrirPreviaNotaAvulsa(){
  var campo=document.getElementById('nota-avulsa-txt');if(!campo)return;
  var texto=campo.value.trim();
  var previa={texto:texto,uid:window._getPrintCurrentUid(),index:0,id:genId()};
  notaAvulsaPrevia=previa;
  try{
    if(zebraLerPendente()||zebraLerLote()||zebraActionLocked)throw new Error('Há uma impressão em andamento. Conclua ou resolva em Etiquetas antes de imprimir a anotação.');
    previa.paginas=await notaRenderizarEtiquetas(null,null,texto,{numero:'NOTA',identificacao:notaAvulsaCabecalho()});
    if(notaAvulsaPrevia!==previa)return;
    var total=previa.paginas.length;
    openModal('<div class="modal-title">🏷️ Prévia da anotação</div>'+
      '<p style="font-size:13px;color:var(--text2);">'+(total===1?'Uma etiqueta de 60 × 40 mm.':'Esta anotação ocupa <b>'+total+' etiquetas</b>, com a mesma letra.')+'</p>'+
      '<div style="background:white;"><img id="nota-av-imagem" alt="Prévia da etiqueta" src="'+previa.paginas[0].png+'" style="display:block;width:100%;height:auto;image-rendering:pixelated;"></div>'+
      '<div style="display:flex;align-items:center;justify-content:center;gap:12px;margin:12px 0;"><button id="nota-av-ant" class="btn btn-close" onclick="notaAvulsaPagina(-1)" disabled>Anterior</button><span id="nota-av-cont">1/'+total+'</span><button id="nota-av-prox" class="btn btn-close" onclick="notaAvulsaPagina(1)" '+(total===1?'disabled':'')+'>Próxima</button></div>'+
      '<div class="modal-actions" style="flex-wrap:wrap;"><button class="btn btn-close" onclick="abrirNotaAvulsa(notaAvulsaPrevia?notaAvulsaPrevia.texto:undefined)">Voltar e editar</button><button class="btn btn-green" onclick="zebraImprimirNotaAvulsa().catch(function(e){showToast(\'⚠️ \'+(e.message||e),8000);})">Imprimir '+total+' etiqueta(s)</button></div>');
  }catch(e){if(notaAvulsaPrevia===previa)notaAvulsaPrevia=null;showToast('⚠️ '+(e.message||e),8000);}
}

function notaAvulsaPagina(delta){
  var p=notaAvulsaPrevia;if(!p||!p.paginas)return;
  p.index=Math.max(0,Math.min(p.paginas.length-1,p.index+delta));
  document.getElementById('nota-av-imagem').src=p.paginas[p.index].png;
  document.getElementById('nota-av-cont').textContent=(p.index+1)+'/'+p.paginas.length;
  document.getElementById('nota-av-ant').disabled=p.index===0;
  document.getElementById('nota-av-prox').disabled=p.index===p.paginas.length-1;
}

// Usa a mesma fila de impressão da nota do robô (lote "nota"), com uma chave própria no lugar do robô.
async function zebraImprimirNotaAvulsa(){
  var p=notaAvulsaPrevia;if(!p||!p.paginas)return;
  if(zebraActionLocked||zebraLerPendente()||zebraLerLote()||Date.now()<zebraCooldownUntil)throw new Error('Aguarde ou resolva a impressão atual em Etiquetas.');
  zebraActionLocked=true;
  try{
    var ctx=await window._getPrintAuthContext(false);zebraCheckUid(ctx.uid);
    if(ctx.uid!==p.uid)throw new Error('Conta alterada. Abra a anotação de novo.');
    if(p.paginas.length<1||p.paginas.length>100)throw new Error('Quantidade de páginas inválida.');
    var chave='nota-avulsa-'+p.id;
    var items=p.paginas.map(function(_,index){return {roboId:chave,numVisual:0,pageIndex:index,jobId:crypto.randomUUID().toLowerCase(),state:'not_sent'};});
    var snapshots=Object.create(null);snapshots[chave]={paginas:p.paginas.map(function(pg){return pg.bitmap;})};
    DB.notasAvulsas=(DB.notasAvulsas||[]).concat([{id:p.id,texto:p.texto,em:new Date().toISOString()}]).slice(-20);
    saveDB();
    notaAvulsaGuardarRascunho('');
    zebraSalvarLote({v:2,kind:'nota',uid:ctx.uid,items:items,snapshots:snapshots,index:0,completed:[],state:'running',createdAt:Date.now()});
    notaAvulsaPrevia=null;closeModal();_etqSecao='robo';switchTab('etiqueta');
    zebraAgendarProximoLote(50);showToast('🗒️ Anotação enviada para a Zebra. Acompanhe em Etiquetas.');
  }finally{zebraActionLocked=false;}
}
