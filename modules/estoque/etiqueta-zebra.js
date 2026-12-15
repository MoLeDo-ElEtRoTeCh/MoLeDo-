// ── ESTOQUE: etiqueta Zebra 60×40 da peça (v3.14) ──
// Mesmo caminho da etiqueta dos robôs: o app desenha a imagem 480×320, manda para o serviço
// e o computador da oficina leva até a Zebra. Uma cópia = um UUID; nada é reenviado sozinho.
// O QR abre a ficha da peça no app (só com login).
var _estEtqPrevia=null;

// Tira emoji e símbolos que a Zebra não imprime bem (ficam borrões no preto e branco).
function estEtqTexto(s){
  return String(s==null?'':s)
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}\u{200D}\u{20E3}]/gu,'')
    .replace(/[\u0000-\u001F\u007F]/g,' ')
    .replace(/\s+/g,' ').trim();
}

function estEtqUrl(p){
  return 'https://moledo-eletrotech.github.io/MoLeDo-/#peca='+encodeURIComponent(p.id);
}

async function estEtqRenderizar(p){
  if(!p)throw new Error('Peça não encontrada.');
  await zebraAguardarFontes();
  var template=await zebraCarregarTemplate();
  var canvas=document.createElement('canvas');canvas.width=ZEBRA_BITMAP_W;canvas.height=ZEBRA_BITMAP_H;
  var ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.imageSmoothingEnabled=false;ctx.fillStyle='#fff';ctx.fillRect(0,0,480,320);
  // Aproveita do modelo só o topo (logo MoLeDo Eletrotech) e o slogan de baixo.
  ctx.drawImage(template,0,0,480,320);
  ctx.fillStyle='#fff';
  ctx.fillRect(352,0,128,62);   // tira o "#" da ficha
  ctx.fillRect(0,70,480,186);   // limpa o meio (campos do robô e "FICHA / GARANTIA")
  // No lugar do "#": PEÇA
  zebraSetFont(ctx,26,800);ctx.textAlign='right';ctx.fillText('PEÇA',468,50);ctx.textAlign='left';

  var nome=estEtqTexto(p.nome).toUpperCase()||'PEÇA';
  var codigo=estEtqTexto(p.codigo).toUpperCase();
  var local=estEtqTexto(p.local).toUpperCase();
  var cat=estEtqTexto(estoqueNomeCategoria(p.cat)).toUpperCase();
  var compat=(p.compat||[]).map(estEtqTexto).filter(Boolean).join(', ').toUpperCase();

  var LARG=310,x=14,y=92;
  if(cat){zebraDrawFit(ctx,cat,x,y,LARG,15,12,800);y+=8;}
  // Nome em destaque: até 2 linhas, letra diminui se for comprido.
  var tam=30,linhas=[];
  for(;tam>=18;tam-=2){
    linhas=zebraWrapCanvas(ctx,nome,LARG,2,tam,800);
    if(!/…$/.test(linhas[linhas.length-1]||''))break;
  }
  if(tam<18)tam=18;
  linhas.forEach(function(l){y+=tam+2;zebraSetFont(ctx,tam,800);ctx.fillText(l,x,y);});
  y+=6;
  if(codigo){y+=22;zebraDrawFit(ctx,'CÓD.:',x,y,60,17,17,800);zebraDrawFit(ctx,codigo,x+62,y,LARG-62,21,13,800);}
  // O que sobra até o fim da área (y 250) decide quantas linhas de "SERVE" cabem.
  var reservaLocal=local?24:0;
  var cabem=Math.floor((250-reservaLocal-y)/19);
  if(compat&&cabem>0){
    var cl=zebraWrapCanvas(ctx,'SERVE: '+compat,LARG,Math.min(2,cabem),16,800);
    cl.forEach(function(l){y+=19;zebraSetFont(ctx,16,800);ctx.fillText(l,x,y);});
  }
  if(local)zebraDrawFit(ctx,'LOCAL: '+local,x,Math.min(y+24,250),LARG,18,12,800);

  zebraDesenharQr(ctx,estEtqUrl(p),334,90,136);
  zebraSetFont(ctx,11,700);ctx.textAlign='center';ctx.fillText('ABRE A FICHA DA PEÇA',402,240);ctx.textAlign='left';
  return zebraThresholdCanvas(canvas);
}

function estEtqImpressaoOcupada(){
  try{return !!(zebraActionLocked||zebraLerPendente()||zebraLerLote());}catch(e){return true;}
}

async function abrirEtiquetaPeca(id){
  var p=estoquePeca(id);if(!p){showToast('⚠️ Peça não encontrada.');return;}
  var previa={pecaId:p.id,copias:1};_estEtqPrevia=previa;
  try{
    showToast('🖼️ Montando a etiqueta...');
    var canvas=await estEtqRenderizar(p);
    if(_estEtqPrevia!==previa)return;
    previa.bitmap=zebraBytesBase64(zebraCanvasParaBytes(canvas));
    previa.png=canvas.toDataURL('image/png');
    estEtqMostrarPrevia();
  }catch(e){if(_estEtqPrevia===previa)_estEtqPrevia=null;showToast('⚠️ Não consegui montar a etiqueta: '+(e.message||e),8000);}
}

function estEtqMostrarPrevia(){
  var pv=_estEtqPrevia;if(!pv)return;
  var p=estoquePeca(pv.pecaId);if(!p)return;
  var ocupada=estEtqImpressaoOcupada();
  openModal('<div class="modal-title">🏷️ Etiqueta da peça</div>'+
    '<div style="font-size:13px;color:var(--text2);margin-bottom:8px;">'+esc(p.nome)+' · etiqueta Zebra 60 × 40 mm</div>'+
    '<div style="background:#fff;border-radius:8px;padding:6px;"><img src="'+pv.png+'" alt="Prévia da etiqueta da peça" style="display:block;width:100%;height:auto;image-rendering:pixelated;"></div>'+
    '<div style="display:flex;align-items:center;justify-content:center;gap:14px;margin:14px 0 4px;">'+
      '<button class="btn btn-close" onclick="estEtqCopias(-1)" style="min-width:48px;">−</button>'+
      '<div style="text-align:center;"><div id="est-etq-copias" style="font-size:26px;font-weight:900;color:var(--cyan);">'+pv.copias+'</div><div style="font-size:11px;color:var(--text3);">cópia(s)</div></div>'+
      '<button class="btn btn-close" onclick="estEtqCopias(1)" style="min-width:48px;">+</button>'+
    '</div>'+
    (ocupada?'<div style="font-size:12px;color:var(--orange);margin-top:8px;">⚠️ Já tem uma impressão em andamento. Espere terminar'+(window.MOLEDO_PERFIL==='ana'?'':' (veja em Etiquetas)')+' e tente de novo.</div>':'')+
    '<div class="modal-actions"><button class="btn btn-close" onclick="_estEtqPrevia=null;closeModal()">Fechar</button>'+
      '<button id="est-etq-imprimir" class="btn btn-primary" onclick="estEtqImprimir()"'+(ocupada?' disabled':'')+'>🖨️ Imprimir '+pv.copias+'</button></div>');
}

function estEtqCopias(d){
  var pv=_estEtqPrevia;if(!pv)return;
  pv.copias=Math.max(1,Math.min(20,pv.copias+d));
  var n=document.getElementById('est-etq-copias');if(n)n.textContent=pv.copias;
  var b=document.getElementById('est-etq-imprimir');if(b)b.textContent='🖨️ Imprimir '+pv.copias;
}

function zebraPayloadPeca(snapshot,item){
  var data=snapshot&&snapshot.bitmap;
  if(typeof data!=='string'||data.length!==25600||!/^[A-Za-z0-9+/]{25600}$/.test(data))throw new Error('Imagem da etiqueta da peça inválida.');
  return {job_id:item.jobId,printer_id:ZEBRA_PRINTER_ID,bitmap:{width:480,height:320,bytes_per_row:60,encoding:'base64',data:data}};
}

// Abre a ficha da peça que veio pelo QR da etiqueta (depois que os dados carregam).
function estAbrirPecaDoQR(id){
  if(!id)return;
  if(!estoquePeca(id)){showToast('⚠️ Essa peça não está mais no estoque.',6000);return;}
  switchTab('estoque');
  abrirFichaPeca(id);
}

async function estEtqImprimir(){
  var pv=_estEtqPrevia;if(!pv||!pv.bitmap)return;
  if(estEtqImpressaoOcupada()||Date.now()<zebraCooldownUntil)throw new Error('Já tem uma impressão em andamento. Espere terminar.');
  var p=estoquePeca(pv.pecaId);if(!p)throw new Error('Peça não encontrada.');
  zebraActionLocked=true;
  try{
    var ctx=await window._getPrintAuthContext(false);zebraCheckUid(ctx.uid);
    var q=Math.max(1,Math.min(20,Math.floor(pv.copias)||1)),items=[];
    for(var k=0;k<q;k++)items.push({roboId:p.id,numVisual:null,copy:k+1,copies:q,jobId:crypto.randomUUID().toLowerCase(),state:'not_sent'});
    var snapshots=Object.create(null);snapshots[p.id]={bitmap:pv.bitmap,nome:String(p.nome||'').slice(0,80)};
    zebraSalvarLote({v:2,kind:'peca',uid:ctx.uid,items:items,snapshots:snapshots,index:0,completed:[],state:'running',createdAt:Date.now()});
    _estEtqPrevia=null;closeModal();
    zebraAgendarProximoLote(50);
    showToast('🖨️ '+q+' etiqueta(s) a caminho da Zebra.'+(window.MOLEDO_PERFIL==='ana'?'':' Acompanhe em Etiquetas.'),6000);
  }finally{zebraActionLocked=false;}
}

// ── Lote: várias peças de uma vez (fim da desmontagem, botão "Imprimir marcadas" do estoque) ──
// lista = [{pecaId, copias}]. Mostra a conta e pede confirmação; depois vai uma por uma pelo lote da Zebra.
var _estEtqLote=null;

function estEtqLoteNormalizar(lista){
  var vistos=Object.create(null),saida=[];
  (Array.isArray(lista)?lista:[]).forEach(function(x){
    var p=x&&estoquePeca(x.pecaId);if(!p)return;
    var q=Math.max(1,Math.min(20,Math.floor(Number(x.copias))||1));
    if(vistos[p.id]){vistos[p.id].copias=Math.min(20,vistos[p.id].copias+q);return;}
    vistos[p.id]={pecaId:p.id,copias:q};saida.push(vistos[p.id]);
  });
  return saida;
}

function estEtqImprimirLote(lista){
  var itens=estEtqLoteNormalizar(lista);
  if(!itens.length){showToast('⚠️ Nenhuma peça válida para imprimir.');return;}
  var total=itens.reduce(function(s,x){return s+x.copias;},0);
  if(total>100){showToast('⚠️ São '+total+' etiquetas. O máximo é 100 por vez: desmarque algumas.',8000);return;}
  _estEtqLote=itens;
  var ocupada=estEtqImpressaoOcupada();
  openModal('<div class="modal-title">🏷️ Imprimir etiquetas das peças</div>'+
    '<div style="font-size:14px;color:var(--text2);line-height:1.6;">Vão sair <b style="color:var(--cyan);font-size:18px;">'+total+' etiqueta'+(total===1?'':'s')+'</b>:</div>'+
    '<div style="max-height:240px;overflow:auto;margin:8px 0;font-size:13px;">'+itens.map(function(x){
      return '<div style="padding:5px 0;border-bottom:1px solid var(--border);">'+esc(estoquePeca(x.pecaId).nome)+' <b style="color:var(--cyan);">× '+x.copias+'</b></div>';
    }).join('')+'</div>'+
    (ocupada?'<div style="font-size:12px;color:var(--orange);">⚠️ Já tem uma impressão em andamento. Espere terminar e tente de novo.</div>':'')+
    '<div class="modal-actions"><button class="btn btn-close" onclick="_estEtqLote=null;closeModal()">Voltar</button>'+
      '<button class="btn btn-primary" onclick="estEtqConfirmarLote()"'+(ocupada?' disabled':'')+'>🖨️ Sim, imprimir '+total+'</button></div>');
}

async function estEtqConfirmarLote(){
  var itens=_estEtqLote;if(!itens||!itens.length)return;
  if(estEtqImpressaoOcupada()||Date.now()<zebraCooldownUntil)throw new Error('Já tem uma impressão em andamento. Espere terminar.');
  zebraActionLocked=true;
  try{
    showToast('🖼️ Montando '+itens.length+' etiqueta(s)...');
    var ctx=await window._getPrintAuthContext(false);zebraCheckUid(ctx.uid);
    var items=[],snapshots=Object.create(null);
    for(var i=0;i<itens.length;i++){
      var p=estoquePeca(itens[i].pecaId);if(!p)throw new Error('Uma peça marcada não existe mais. Nada foi impresso.');
      var canvas=await estEtqRenderizar(p);
      snapshots[p.id]={bitmap:zebraBytesBase64(zebraCanvasParaBytes(canvas)),nome:String(p.nome||'').slice(0,80)};
      for(var k=0;k<itens[i].copias;k++)items.push({roboId:p.id,numVisual:null,copy:k+1,copies:itens[i].copias,jobId:crypto.randomUUID().toLowerCase(),state:'not_sent'});
    }
    if(!items.length||items.length>100)throw new Error('Quantidade de etiquetas inválida.');
    if(_estEtqLote!==itens)return;
    zebraCheckUid(ctx.uid);
    zebraSalvarLote({v:2,kind:'peca',uid:ctx.uid,items:items,snapshots:snapshots,index:0,completed:[],state:'running',createdAt:Date.now()});
    _estEtqLote=null;closeModal();
    zebraAgendarProximoLote(50);
    showToast('🖨️ '+items.length+' etiqueta(s) a caminho da Zebra.'+(window.MOLEDO_PERFIL==='ana'?'':' Acompanhe em Etiquetas.'),7000);
  }finally{zebraActionLocked=false;}
}

// Nome da peça para os históricos da Zebra (o lote guarda o id no campo roboId).
function estEtqNomeHistorico(pecaId){
  var p=typeof estoquePeca==='function'?estoquePeca(pecaId):null;
  return p?p.nome:'Peça do estoque';
}
