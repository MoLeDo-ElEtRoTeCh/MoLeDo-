// ── ÁREA DA ANA: Pedidos finalizados (v3.13) ──
// Mostra cada robô que o Luiz terminou o diagnóstico, com a mensagem pronta para o cliente.
// "Enviar mensagem pro cliente" abre a mesma janela de WhatsApp de sempre (com as parcelas).

function anaMsgDiagEnviada(r){
  var ultima=null;
  (r.mensagens||[]).forEach(function(m){if(m&&m.tipo==='diagnostico')ultima=m;});
  return ultima;
}

function anaPedidos(){
  var pend=[],env=[];
  (DB.robos||[]).forEach(function(r){
    if(!r||!r.diagnostico||r.status!=='reparo')return;
    (anaMsgDiagEnviada(r)?env:pend).push(r);
  });
  function data(r){return String((r.diagnostico&&r.diagnostico.data)||r.dataEntrada||'');}
  pend.sort(function(a,b){return data(a)<data(b)?-1:1;});
  env.sort(function(a,b){return data(a)<data(b)?1:-1;});
  return {pendentes:pend,enviados:env.slice(0,15)};
}

function anaAtualizarBadge(){
  var b=document.getElementById('badge-finalizados');if(!b||!window.DB)return;
  var n=anaPedidos().pendentes.length;
  b.textContent=n;b.style.display=n?'inline-block':'none';
}

function anaCardPedido(r,enviado){
  var c=(DB.clientes||[]).find(function(x){return x.id===r.clienteId;});
  var d=r.diagnostico||{};
  var num='#'+String(r.numVisual).padStart(3,'0');
  var nomeCliente=c?c.nome:'?';
  if(c&&c.tipo==='vc'&&r.nomeClienteFinal)nomeCliente=c.nome+' · cliente: '+r.nomeClienteFinal;
  var servicos=[];
  if(d.abertura>0)servicos.push('Abertura/diagnóstico');
  (d.itens||[]).forEach(function(it){if(it&&it.nome)servicos.push(it.nome);});
  if(d.avulso>0)servicos.push(d.avulsoDesc||'Cobrança avulsa');
  if(d.frete>0)servicos.push('Frete');
  var msg='';
  try{msg=gerarMsgDiag(r,c);}catch(e){msg='';}
  var env=enviado?anaMsgDiagEnviada(r):null;
  return '<div class="card ana-card'+(enviado?' enviado':'')+'">'+
    '<div class="ana-quem">'+(enviado?'📨 Mensagem enviada'+(env&&env.data?' em '+fmtData(env.data):''):'🔧 Luiz — pedido finalizado')+'</div>'+
    '<div class="ana-linha">'+
      '<div><div class="ana-cliente">'+esc(nomeCliente)+'</div>'+
      '<div class="ana-equip">'+num+' — '+esc(descricaoEquipamento(r)||'—')+'</div></div>'+
      '<div class="ana-total"><div class="ana-total-rot">Total</div><div class="ana-total-val">'+fmtVal(d.total||0)+'</div></div>'+
    '</div>'+
    (d.descricao?'<div class="ana-bloco"><div class="ana-bloco-rot">Defeito / o que foi encontrado</div><div class="ana-defeito">'+esc(d.descricao)+'</div></div>':'')+
    (servicos.length?'<div class="ana-bloco"><div class="ana-bloco-rot">Serviços</div><div class="ana-servicos">'+servicos.map(esc).join(' · ')+'</div></div>':'')+
    (msg?'<details class="ana-msg"><summary>👀 Ver a mensagem para o cliente</summary><pre>'+esc(msg)+'</pre></details>':'')+
    '<button class="btn btn-wa ana-enviar" onclick="abrirWhatsApp(\''+r.id+'\')">📲 '+(enviado?'Enviar de novo':'Enviar mensagem pro cliente')+'</button>'+
    (c&&c.whatsapp?'':'<div class="ana-info">⚠️ Cliente sem WhatsApp cadastrado.</div>')+
  '</div>';
}

function renderFinalizados(){
  var el=document.getElementById('finalizados-ui');if(!el||!window.DB)return;
  var p=anaPedidos();
  var h='<div class="ana-titulo">✅ Pedidos finalizados'+(p.pendentes.length?' · '+p.pendentes.length+' para enviar':'')+'</div>';
  if(p.pendentes.length)h+=p.pendentes.map(function(r){return anaCardPedido(r,false);}).join('');
  else h+='<div class="empty-state"><div class="empty-icon">✅</div><p>Nenhum pedido esperando mensagem.<br>Quando o Luiz terminar um diagnóstico, ele aparece aqui.</p></div>';
  if(p.enviados.length){
    h+='<div class="section-title" style="margin-top:18px;">📨 Já enviados</div>'+p.enviados.map(function(r){return anaCardPedido(r,true);}).join('');
  }
  el.innerHTML=h;
  anaAtualizarBadge();
}
