// ── ESTOQUE: banco de códigos, QR da peça, código impresso, pesquisa na internet (v3.15) ──
// Banco: DB.estoque.codigos = [{id, codigo, nome, cat, espec, modelos:["S40C","X20 Max?"], qrs:[], preco:{min,max,sugerido}, resumo, fontes:[], atualizado}]
// Modelo terminando em "?" = veio de vendedor/pesquisa e ainda não foi testado. Sem "?" = confirmado.
// O banco guarda o que já se sabe de cada código, mesmo quando a peça acaba no estoque.

function estCodNorm(s){return String(s||'').toUpperCase().replace(/[^A-Z0-9]/g,'');}
function estModeloDuvida(m){return /\?\s*$/.test(String(m||''));}
function estModeloLimpo(m){return String(m||'').replace(/\?\s*$/,'').trim();}

function estoqueCodigos(){
  var e=estoqueDados();if(!Array.isArray(e.codigos))e.codigos=[];
  if(!e.codigosSementes2&&!estSoLeitura()){ // pistas das pesquisas de 15 e 16/12/2026 (ids fixos: dois aparelhos não duplicam)
    e.codigosSementes1=true;e.codigosSementes2=true;
    EST_SEMENTES.forEach(function(s){
      if(e.codigos.some(function(c){return c.id===s.id||estCodNorm(c.codigo)===estCodNorm(s.codigo);}))return;
      e.codigos.push(JSON.parse(JSON.stringify(s)));
    });
  }
  if(!e.codigosCatalogo1&&!estSoLeitura()&&typeof EST_CATALOGO_1!=='undefined'){ // catálogo de 16/12/2026 (104 peças)
    e.codigosCatalogo1=true;
    EST_CATALOGO_1.forEach(function(s){
      var ja=e.codigos.find(function(c){return c.id===s.id||estCodNorm(c.codigo)===estCodNorm(s.codigo);});
      if(!ja){e.codigos.push(JSON.parse(JSON.stringify(s)));return;}
      ja.modelos=estJuntarModelos(ja.modelos,s.modelos);
      if(!ja.preco||!(ja.preco.min||ja.preco.max))ja.preco=JSON.parse(JSON.stringify(s.preco));
      if(!ja.espec&&s.espec)ja.espec=s.espec;
      (s.fontes||[]).forEach(function(f){ja.fontes=ja.fontes||[];if(ja.fontes.indexOf(f)===-1)ja.fontes.push(f);});
    });
  }
  return e.codigos;
}
var EST_SEMENTES=[
  {id:'sem-bl24131613',codigo:'BL24131613',nome:'Turbina',cat:'cat-rod',espec:'DC 14,4V',modelos:['S40C','X20 Max','X20','Roborock Q7?'],qrs:[],
   resumo:'Turbina da família BL2413 (mesma família das turbinas Roborock). S40C, X20 Max e X20 informados pelo Luiz; Roborock Q7 é suposição.',fontes:['https://filterix.ru/product/motor-bl24131607-roborock-q-revo-q-revo-pro-q-revo-maxv-q-revo-s-turbina/']},
  {id:'sem-390sh-22125c',codigo:'390SH-22125C',nome:'Motor da escova principal',cat:'cat-rod',espec:'DC 12V · Ji Lai Sheng · fio 9, 10 ou 14 cm',modelos:['S40C?','Roborock Q7 M5?','Eufy G50?','DJI Romo S?','Roomba Combo 105?'],qrs:[],
   resumo:'Vendedores listam para Xiaomi S40C (E101), Roborock Q7 M5, Eufy G50, DJI Romo S e Roomba Combo. Existe em 3 tamanhos de fio: confira.',fontes:['https://www.ep-mediastore-ab.de/buerstenmotor-390sh-22125c-mit-platine-p-99894.html','https://www.ebay.com/p/16086087671']},
  {id:'sem-bl24131607',codigo:'BL24131607',nome:'Turbina',cat:'cat-rod',espec:'',modelos:['Roborock Q Revo?','Roborock Q Revo Pro?','Roborock Q Revo MaxV?','Roborock Q Revo S?'],qrs:[],
   resumo:'Turbina original Roborock (peça 9.01.2481).',fontes:['https://filterix.ru/product/motor-bl24131607-roborock-q-revo-q-revo-pro-q-revo-maxv-q-revo-s-turbina/']},
  {id:'sem-20n704s310',codigo:'20N704S310',nome:'Turbina',cat:'cat-rod',espec:'',modelos:['Dreame D9?','Dreame F9?','Dreame D10 Plus?','Dreame D9 Max?','Dreame L10 Pro?','Dreame Z10 Pro?','Dreame S10 Plus?','Dreame L10 Prime?'],qrs:[],
   resumo:'Turbina usada em vários Dreame e Xiaomi Mijia (lista de vendedor).',fontes:['https://filterix.ru/product/motor-ventilyatora-turbina-20n704s310-dlya-dreame-d9-f9-d10-plus-xiaomi-roidmi/']},
  // guia de fornecedores de 16/12/2026
  {id:'sem-msd-c-2',codigo:'MSD-C-2',nome:'Turbina de sucção (robô)',cat:'cat-rod',espec:'',modelos:['X20+?','Dreame L10s Pro?','Dreame D10s Pro?'],qrs:[],resumo:'Turbina do ROBÔ (não confundir com a V1J-DA, que é da estação). SuperRobot (Polônia).',fontes:['https://superrobot.com.pl/eng_m_DOMESTIC-ROBOT-ACCESSORIES-AND-PARTS_Xiaomi-280.html']},
  {id:'sem-v1j-da',codigo:'V1J-DA',nome:'Turbina de esvaziamento (estação)',cat:'cat-car',espec:'',modelos:['X20+?'],qrs:[],resumo:'Turbina da ESTAÇÃO de esvaziamento. SuperRobot (Polônia).',fontes:['https://superrobot.com.pl/eng_m_DOMESTIC-ROBOT-ACCESSORIES-AND-PARTS_Xiaomi-280.html']},
  {id:'sem-b108eu-mb',codigo:'B108EU_MB',nome:'Placa principal',cat:'cat-pla',espec:'',modelos:['X20 Pro?','X20 Max?'],qrs:[],resumo:'Mesmo nome nas placas do X20 Pro (art. 40091) e X20 Max (art. 17820) na PC:MediaStore: confira a versão.',fontes:['https://www.ep-mediastore-ab.de/index.php?cPath=967_1054_1055&sort=2d&view=tiles']},
  {id:'sem-ov31-robot-mb',codigo:'OV31_Robot_MB',nome:'Placa principal',cat:'cat-pla',espec:'',modelos:['Vacuum 5?'],qrs:[],resumo:'Placa do Xiaomi Vacuum 5 (PC:MediaStore).',fontes:['https://www.ep-mediastore-ab.de/haushaltsroboter-xiaomi-roborock-zubehoerersatzteile-c-967_1054_1055.html']},
  {id:'sem-lds11rr',codigo:'LDS11RR',nome:'Sensor laser (LiDAR)',cat:'cat-sen',espec:'',modelos:['Roborock Qrevo Curv?','Roborock Qrevo Master?','Roborock Qrevo Pro?','Roborock Qrevo S?','Roborock QV35A?','Roborock Qrevo Edge C?'],qrs:[],resumo:'Sensor laser de distância Roborock (Eparts Channel).',fontes:['https://epartschannel.com/collections/roborock-parts']},
  {id:'sem-20020100010609',codigo:'20020100010609',nome:'Placa da bomba (estação)',cat:'cat-pla',espec:'',modelos:['Dreame L10s Ultra Gen 2?','MOVA E30 Ultra?'],qrs:[],resumo:'Placa da bomba da estação (86PP, China).',fontes:['https://www.86pp.com/category/robot-vacuum-parts.html?model=board']},
  {id:'sem-bhr6458gl',codigo:'BHR6458GL',nome:'Tampa da escova principal',cat:'cat-esc',espec:'B101GL-ZSZ',modelos:['X20 Pro?','X20+?','X20?','X10+?','S20+?','S10+?'],qrs:[],resumo:'Tampa B101GL-ZSZ (Xiaomi Zone, Paraguai).',fontes:['https://www.xiaomizone.com.py/products/cubierta-del-cepillo-x20-pro-x20-x20-x10-s20-s10-modelo-b101gl-zsz-bhr6458gl']},
  {id:'sem-bhr9632go',codigo:'BHR9632GO',nome:'Tampa da escova principal',cat:'cat-esc',espec:'D109GL-ZSZ',modelos:['X20 Max?'],qrs:[],resumo:'Tampa D109GL-ZSZ (Xiaomi Zone, Paraguai).',fontes:['https://www.xiaomizone.com.py/collections/casa-1']},
  {id:'sem-bhr8819gl',codigo:'BHR8819GL',nome:'Pano mop',cat:'cat-esc',espec:'D106-TB',modelos:['S20?'],qrs:[],resumo:'Pano D106-TB (Xiaomi Zone, Paraguai).',fontes:['https://www.xiaomizone.com.py/collections/casa-1']},
  {id:'sem-bhr6473gl',codigo:'BHR6473GL',nome:'Escova lateral',cat:'cat-esc',espec:'B106GL',modelos:['S10?','X20?'],qrs:[],resumo:'Escova lateral B106GL (Xiaomi Zone, Paraguai).',fontes:['https://www.xiaomizone.com.py/products/mi-robot-vacuum-s10-x20-side-brush-b106gl-bhr6473gl']}
];
// Fornecedores do guia de 16/12/2026 (busca no Google só nesses sites, pelo código da peça)
var EST_FORNECEDORES=['ep-mediastore-ab.de','superrobot.com.pl','86pp.com','fixshop.eu','goodsscene.net','epartschannel.com','recambiosrobot.es','rockdreame.com','wventech.com.br','xiaomizone.com.py','kosber.com.br','fbaparts.com.br'];
function estBancoAchar(codigo){
  var k=estCodNorm(codigo);if(!k)return null;
  return estoqueCodigos().find(function(c){return estCodNorm(c.codigo)===k;})||null;
}

// Junta listas de modelos: confirmado ganha de "?"; não repete.
function estJuntarModelos(lista,novos){
  lista=(lista||[]).slice();
  (novos||[]).forEach(function(m){
    m=String(m||'').trim();if(!m)return;
    var limpo=estoqueNorm(estModeloLimpo(m)),i=lista.findIndex(function(x){return estoqueNorm(estModeloLimpo(x))===limpo;});
    if(i===-1)lista.push(m);
    else if(estModeloDuvida(lista[i])&&!estModeloDuvida(m))lista[i]=m; // confirmou
  });
  return lista;
}

// O banco aprende com a peça (código, modelos, QR). Não salva sozinho.
function estBancoAprender(p){
  if(!p||!p.codigo)return null;
  var c=estBancoAchar(p.codigo),agora=new Date().toISOString();
  if(!c){c={id:genId(),codigo:p.codigo,nome:p.nome||'',cat:p.cat||'',espec:'',modelos:[],qrs:[],atualizado:agora};estoqueCodigos().push(c);}
  if(!c.nome&&p.nome)c.nome=p.nome;
  if(!c.cat&&p.cat)c.cat=p.cat;
  c.modelos=estJuntarModelos(c.modelos,p.compat);
  (p.qrs||[]).forEach(function(q){c.qrs=c.qrs||[];if(c.qrs.indexOf(q)===-1)c.qrs.push(q);});
  c.atualizado=agora;
  return c;
}

// Ao cadastrar uma peça com código conhecido: completa "serve em", nome e especificação. Não salva sozinho.
function estBancoCompletar(p){
  var c=p&&p.codigo?estBancoAchar(p.codigo):null;if(!c)return false;
  p.compat=estJuntarModelos(p.compat,c.modelos);
  if(c.espec&&estoqueNorm(p.obs||'').indexOf(estoqueNorm(c.espec))===-1)p.obs=(p.obs?p.obs+' · ':'')+c.espec;
  if(c.preco&&c.preco.sugerido&&(p.precoSugerido==null||p.precoSugerido===''))p.precoSugerido=c.preco.sugerido;
  if(!p.pesquisa&&(c.resumo||(c.preco&&(c.preco.min||c.preco.max)))){
    var pr=c.preco||{};
    p.pesquisa={em:String(c.atualizado||new Date().toISOString()),resumo:String(c.resumo||'').slice(0,600),foraBR:/^(cat1-|sem-)/.test(String(c.id||'')),
      precoMin:pr.min||null,precoMax:pr.max||null,precoSugerido:pr.sugerido||null,fontes:(c.fontes||[]).slice(0,8)};
  }
  return true;
}

// Toque num modelo com "?" na ficha: confirma que serviu (some o "?").
function estConfirmarModelo(pecaId,i){
  if(estSoLeitura())return;
  var p=estoquePeca(pecaId);if(!p||!p.compat||p.compat[i]==null)return;
  var m=p.compat[i];
  if(!estModeloDuvida(m))return;
  if(!confirm('Confirmar que esta peça serve no '+estModeloLimpo(m)+'? (já testou e deu certo)'))return;
  p.compat[i]=estModeloLimpo(m);p.atualizado=new Date().toISOString();
  estBancoAprender(p);
  saveDB();abrirFichaPeca(p.id);showToast('✅ Confirmado: serve no '+estModeloLimpo(m));
}
// Para o orçamento (quando a peça sair do estoque para um robô): confirma o modelo daquele robô.
function estConfirmarModeloPorNome(pecaId,modelo){
  var p=estoquePeca(pecaId);if(!p)return false;
  var alvo=estoqueNorm(modelo),mudou=false;
  p.compat=(p.compat||[]).map(function(m){if(estModeloDuvida(m)&&estoqueNorm(estModeloLimpo(m))===alvo){mudou=true;return estModeloLimpo(m);}return m;});
  if(mudou){estBancoAprender(p);p.atualizado=new Date().toISOString();}
  return mudou;
}

// ── Links de busca nos mercados (grátis, abre a busca pronta) ──
function estBuscaTermo(p){return (p.codigo||[p.nome].concat((p.compat||[]).slice(0,1).map(estModeloLimpo)).join(' ')).trim();}
function estLinksMercadosHTML(p){
  var t=encodeURIComponent(estBuscaTermo(p));if(!t)return '';
  var sites=[
    ['Mercado Livre','https://lista.mercadolivre.com.br/'+t],
    ['Shopee','https://shopee.com.br/search?keyword='+t],
    ['AliExpress','https://pt.aliexpress.com/w/wholesale-'+t+'.html'],
    ['eBay','https://www.ebay.com/sch/i.html?_nkw='+t],
    ['Alibaba','https://www.alibaba.com/trade/search?SearchText='+t],
    ['Fornecedores','https://www.google.com/search?q='+t+'+'+encodeURIComponent(EST_FORNECEDORES.map(function(d){return 'site:'+d;}).join(' OR '))]
  ];
  return '<div class="est-mercados">'+sites.map(function(s){return '<a class="est-mercado" href="'+s[1]+'" target="_blank" rel="noopener noreferrer">🔎 '+s[0]+'</a>';}).join('')+'</div>';
}

// ── Pesquisa na internet pela IA (crédito da IA da secretária) ──
var _estPesquisando={};
function estPesquisarPeca(pecaId,silencioso){
  if(estSoLeitura())return Promise.resolve(null);
  var p=estoquePeca(pecaId);if(!p)return Promise.resolve(null);
  if(!p.codigo&&!p.nome){if(!silencioso)showToast('⚠️ A peça precisa de código ou nome.');return Promise.resolve(null);}
  if(typeof secretariaChamar!=='function'){if(!silencioso)showToast('⚠️ Pesquisa indisponível.');return Promise.resolve(null);}
  if(_estPesquisando[pecaId])return _estPesquisando[pecaId];
  if(!silencioso)showToast('🌐 Pesquisando '+(p.codigo||p.nome)+' na internet...',6000);
  var pedido={acao:'pesquisarPeca',codigo:p.codigo||'',nome:p.nome||'',espec:p.obs||'',modelos:(p.compat||[]).map(estModeloLimpo),categoria:estoqueNomeCategoria(p.cat)};
  _estPesquisando[pecaId]=secretariaChamar(pedido).then(function(r){
    delete _estPesquisando[pecaId];
    if(!r||r.indisponivel)throw new Error((r&&r.motivo)||'pesquisa ainda não ligada');
    var p2=estoquePeca(pecaId);if(!p2)return null;
    var modelos=(Array.isArray(r.modelos)?r.modelos:[]).map(function(x){
      var nome=String((x&&x.modelo)||x||'').trim();if(!nome)return '';
      return nome+'?'; // tudo que vem da internet entra com "?" até você testar
    }).filter(Boolean).slice(0,30);
    p2.compat=estJuntarModelos(p2.compat,modelos);
    var preco=r.preco||{};
    function num(v){v=Number(v);return isFinite(v)&&v>0?Math.round(v*100)/100:null;}
    p2.pesquisa={em:new Date().toISOString(),foraBR:false,resumo:String(r.resumo||'').slice(0,600),
      precoMin:num(preco.min),precoMax:num(preco.max),precoSugerido:num(preco.sugerido),
      fontes:(Array.isArray(r.fontes)?r.fontes:[]).map(estLinkSeguro).filter(Boolean).slice(0,8)};
    if(!p2.nome&&r.nome)p2.nome=String(r.nome).slice(0,60);
    p2.atualizado=new Date().toISOString();
    var c=estBancoAprender(p2);
    if(c){c.resumo=p2.pesquisa.resumo;c.preco={min:p2.pesquisa.precoMin,max:p2.pesquisa.precoMax,sugerido:p2.pesquisa.precoSugerido};c.fontes=p2.pesquisa.fontes;if(r.espec&&!c.espec)c.espec=String(r.espec).slice(0,80);}
    saveDB();estAgendarPublicacao(pecaId);
    if(typeof renderEstoqueLista==='function')renderEstoqueLista();
    var ov=document.getElementById('modal-overlay');
    if(!silencioso&&ov&&ov.classList.contains('open')&&document.getElementById('est-ficha-'+pecaId))abrirFichaPeca(pecaId);
    showToast('🌐 '+(p2.codigo||p2.nome)+': '+modelos.length+' modelo(s) achado(s)'+(p2.pesquisa.precoSugerido?' · sugestão '+fmtVal(p2.pesquisa.precoSugerido):''),6000);
    return r;
  }).catch(function(e){
    delete _estPesquisando[pecaId];
    if(!silencioso)showToast('⚠️ Pesquisa: '+(e.message||e),6000);
    return null;
  });
  return _estPesquisando[pecaId];
}

// ── Conta do preço no Brasil (peça comprada lá fora) ──
// custo para trazer = (preço lá fora + frete) × (1 + impostos%) ; venda sugerida = custo × (1 + margem%), arredondada de 10 em 10.
// Padrão: frete R$ 110 (PC:MediaStore até 500 g ≈ € 17), impostos 100% (60% de importação + ICMS), margem 30%.
var EST_CONTA_PAD={frete:110,imposto:100,margem:30};
function estContaPreco(){var c=estoqueDados().contaPreco||{};return {frete:c.frete!=null?Number(c.frete):EST_CONTA_PAD.frete,imposto:c.imposto!=null?Number(c.imposto):EST_CONTA_PAD.imposto,margem:c.margem!=null?Number(c.margem):EST_CONTA_PAD.margem};}
function estCalcPrecoBR(valorFora){
  var v=Number(valorFora);if(!isFinite(v)||v<=0)return null;
  var k=estContaPreco(),custo=(v+k.frete)*(1+k.imposto/100);
  return {custo:Math.round(custo),venda:Math.ceil(custo*(1+k.margem/100)/10)*10};
}
function estAjustarContaPreco(pecaId){
  if(estSoLeitura())return;
  var k=estContaPreco();
  var f=prompt('Frete por peça (R$):',k.frete);if(f===null)return;
  var i=prompt('Impostos sobre peça + frete (%):\n(importação 60% + ICMS ≈ 100%)',k.imposto);if(i===null)return;
  var m=prompt('Sua margem sobre o custo (%):',k.margem);if(m===null)return;
  function n(x,pad){x=Number(String(x).replace(',','.'));return isFinite(x)&&x>=0?x:pad;}
  estoqueDados().contaPreco={frete:n(f,k.frete),imposto:n(i,k.imposto),margem:n(m,k.margem)};
  saveDB();if(pecaId)abrirFichaPeca(pecaId);showToast('💾 Conta do preço atualizada.');
}

function estPesquisaHTML(p){
  var q=p.pesquisa;if(!q)return '';
  var precos=[];
  if(q.precoMin||q.precoMax)precos.push((q.foraBR?'Lá fora (sem frete)':'Na internet')+': '+(q.precoMin?fmtVal(q.precoMin):'?')+' a '+(q.precoMax?fmtVal(q.precoMax):'?'));
  if(q.precoSugerido)precos.push('Sugestão de venda: <b>'+fmtVal(q.precoSugerido)+'</b>');
  else if(q.foraBR){
    var br=estCalcPrecoBR(q.precoMax||q.precoMin),k=estContaPreco();
    if(br)precos.push('Para trazer ao Brasil ≈ '+fmtVal(br.custo)+' (frete '+fmtVal(k.frete)+' + impostos '+k.imposto+'%)','Sugestão de venda ≈ <b>'+fmtVal(br.venda)+'</b> (margem '+k.margem+'%)'+(estSoLeitura()?'':' · <a href="#" onclick="estAjustarContaPreco(\''+p.id+'\');return false;">ajustar conta</a>'));
  }
  return '<div class="est-pesquisa">'+
    '<div class="form-label">🌐 Pesquisa ('+fmtData(String(q.em||'').slice(0,10))+')</div>'+
    (precos.length?'<div class="est-pesquisa-preco">'+precos.join(' · ')+'</div>':'')+
    (q.resumo?'<div class="est-dica">'+esc(q.resumo)+'</div>':'')+
    (q.fontes&&q.fontes.length?'<div class="est-dica">'+q.fontes.map(function(u,i){return '<a href="'+esc(u)+'" target="_blank" rel="noopener noreferrer">fonte '+(i+1)+'</a>';}).join(' · ')+'</div>':'')+
  '</div>';
}

// ── Leitura de QR / código de barras da peça (grátis: leitor do próprio Chrome) ──
function estLerCodigosFoto(file){
  if(!file||!('BarcodeDetector' in window)||typeof createImageBitmap!=='function')return Promise.resolve([]);
  var det;try{det=new BarcodeDetector({formats:['qr_code','data_matrix','code_128','code_39','ean_13']});}catch(e){return Promise.resolve([]);}
  return createImageBitmap(file).then(function(bmp){
    return det.detect(bmp).then(function(cs){try{bmp.close&&bmp.close();}catch(_){ }return (cs||[]).map(function(c){return String(c.rawValue||'').trim();}).filter(Boolean);});
  }).catch(function(){return [];});
}
function estAbrirCamera(aoEscolher){
  var inp=document.createElement('input');
  inp.type='file';inp.accept='image/*';inp.setAttribute('capture','environment');inp.style.display='none';
  inp.onchange=function(){var f=inp.files&&inp.files[0];try{document.body.removeChild(inp);}catch(e){}if(f)aoEscolher(f);};
  document.body.appendChild(inp);inp.click();
}

// Na ficha: lê o QR que vem na peça e guarda nela (e no banco de códigos).
function estLerQRDaPeca(pecaId){
  if(estSoLeitura())return;
  estAbrirCamera(function(file){
    showToast('📷 Lendo o QR...');
    estLerCodigosFoto(file).then(function(lista){
      if(!lista.length){showToast('⚠️ Não achei QR nessa foto. Chegue mais perto, com luz, e tente de novo.',6000);return;}
      var p=estoquePeca(pecaId);if(!p)return;
      p.qrs=p.qrs||[];
      var novos=lista.filter(function(q){return p.qrs.indexOf(q)===-1;});
      novos.forEach(function(q){p.qrs.push(q);});
      p.atualizado=new Date().toISOString();
      estBancoAprender(p);
      saveDB();abrirFichaPeca(p.id);
      showToast(novos.length?'✅ QR guardado na peça: '+novos[0].slice(0,40):'Esse QR já estava nesta peça.',6000);
    });
  });
}

// Parecença entre dois códigos: maior trecho igual (sem espaços/símbolos), de 0 a 1.
function estParecenca(a,b){
  a=estCodNorm(a);b=estCodNorm(b);if(!a||!b)return 0;
  if(a===b)return 1;
  if(a.length>=5&&b.indexOf(a)!==-1)return 0.95;
  if(b.length>=5&&a.indexOf(b)!==-1)return 0.95;
  var maior=0,i,j,k;
  for(i=0;i<a.length;i++)for(j=0;j<b.length;j++){k=0;while(i+k<a.length&&j+k<b.length&&a[i+k]===b[j+k])k++;if(k>maior)maior=k;}
  return maior/Math.max(a.length,b.length);
}
function estAcharPorCodigoLido(raw){
  var res=[];
  estoqueDados().pecas.forEach(function(p){
    var melhor=0;
    (p.qrs||[]).concat(p.codigo?[p.codigo]:[]).forEach(function(c){var s=estParecenca(raw,c);if(s>melhor)melhor=s;});
    if(melhor>0)res.push({p:p,s:melhor});
  });
  res.sort(function(x,y){return y.s-x.s;});
  return res;
}

// Na busca do estoque: lê o QR de uma peça e mostra a igual ou as mais parecidas.
function estBuscarPorQR(){
  estAbrirCamera(function(file){
    showToast('📷 Lendo o QR...');
    estLerCodigosFoto(file).then(function(lista){
      if(!lista.length){showToast('⚠️ Não achei QR nessa foto. Tente de novo mais perto.',6000);return;}
      var raw=lista[0],res=estAcharPorCodigoLido(raw);
      if(res.length&&res[0].s===1){abrirFichaPeca(res[0].p.id);showToast('✅ Achei a peça pelo QR.');return;}
      var parecidas=res.filter(function(x){return x.s>=0.35;}).slice(0,6);
      openModal('<div class="modal-title">📷 QR lido</div>'+
        '<div class="est-dica" style="word-break:break-all;margin-bottom:8px;">'+esc(raw)+'</div>'+
        (parecidas.length?'<div class="form-label">Nenhuma igual. As mais parecidas:</div>'+parecidas.map(function(x){
          return '<div class="card est-card" onclick="abrirFichaPeca(\''+x.p.id+'\')"><b>'+esc(x.p.nome)+'</b> '+((x.p.compat||[]).length?'· '+esc(x.p.compat.slice(0,3).join(', ')):'')+
            '<div class="est-dica">'+esc((x.p.codigo||'')+((x.p.qrs||[])[0]?' · QR '+x.p.qrs[0].slice(0,30):''))+' · '+Math.round(x.s*100)+'% parecido · tem '+estoqueQtd(x.p.id)+'</div></div>';
        }).join(''):'<div class="est-dica">Nenhuma peça do estoque tem esse QR nem algo parecido.</div>')+
        '<div class="est-dica" style="margin-top:6px;">Para guardar esse QR numa peça: abra a peça e toque em 📷 QR da peça.</div>'+
        '<div class="modal-actions"><button class="btn btn-close" onclick="closeModal()">Fechar</button></div>');
    });
  });
}

// No cadastro: foto do código impresso (ex.: BL24131613 DC14.4V). Tenta QR/barras primeiro (grátis);
// se não tiver, a IA lê o texto da etiqueta (crédito da IA da secretária).
function estLerCodigoImpresso(){
  estAbrirCamera(function(file){
    showToast('📷 Lendo o código...');
    var campo=document.getElementById('est-f-codigo');
    estLerCodigosFoto(file).then(function(lista){
      var cod=lista.find(function(x){return /^[A-Z0-9][A-Z0-9 .\-\/]{3,30}$/i.test(x);});
      if(cod){if(campo)campo.value=estCodNormVisivel(cod);estCadastroAposCodigo();showToast('✅ Código lido: '+cod);return;}
      if(typeof secretariaChamar!=='function'||typeof reduzirImagemSN!=='function'){showToast('⚠️ Leitura por foto indisponível. Fale ou digite o código.');return;}
      showToast('📷 Sem código de barras. A IA está lendo o texto...',6000);
      reduzirImagemSN(file,1600,0.85).then(function(dataUrl){
        return secretariaChamar({acao:'lerEtiquetaPeca',imagem:dataUrl});
      }).then(function(r){
        if(!r||r.indisponivel||!r.codigo)throw new Error((r&&r.motivo)||'não consegui ler o código');
        var c=document.getElementById('est-f-codigo');if(c)c.value=estCodNormVisivel(r.codigo);
        if(r.espec){var o=document.getElementById('est-f-obs');if(o&&estoqueNorm(o.value).indexOf(estoqueNorm(r.espec))===-1)o.value=(o.value?o.value+' · ':'')+r.espec;}
        estCadastroAposCodigo();
        showToast('✅ Código lido: '+r.codigo+(r.espec?' · '+r.espec:''),6000);
      }).catch(function(e){showToast('⚠️ '+(e.message||e)+'. Fale ou digite o código.',6000);});
    });
  });
}
function estCodNormVisivel(s){s=String(s||'').trim();return /\d/.test(s)&&/^[A-Za-z0-9 .\-\/]+$/.test(s)?s.replace(/\s+/g,'').toUpperCase():s;}

// Depois de ter o código no cadastro: se o banco conhece, completa "serve em" na hora.
function estCadastroAposCodigo(){
  var campo=document.getElementById('est-f-codigo');if(!campo)return;
  var c=estBancoAchar(campo.value);if(!c)return;
  (c.modelos||[]).forEach(function(m){if(typeof estTagsAdd==='function')estTagsAdd('est-f-compat',m);});
  var n=document.getElementById('est-f-nome');if(n&&!n.value.trim()&&c.nome)n.value=c.nome;
  showToast('📚 Código conhecido: preenchi "serve em" ('+(c.modelos||[]).length+')');
}
