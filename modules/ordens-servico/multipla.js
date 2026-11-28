function gerarOSSelecionados(cId){
  var c=DB.clientes.find(function(x){return x.id===cId;});if(!c)return;
  var robos=DB.robos.filter(function(r){return r.clienteId===cId;});
  var lixeira=(DB.lixeira||[]).filter(function(x){return x.robo&&x.robo.clienteId===cId;});
  var todos=robos.concat(lixeira.map(function(x){return Object.assign({},x.robo,{_lixId:x.id,_cancelado:true});}));
  var selecionados=todos.filter(function(r){
    var chk=document.getElementById('os-chk-'+r.id);
    return chk&&chk.checked;
  });
  if(!selecionados.length){showToast('Selecione pelo menos um robô.');return;}
  closeModal();
  // Gera OS de todos numa aba só
  var osHtmls=selecionados.map(function(r){return gerarOSHtml(r,c);});
  var totalGeral=selecionados.reduce(function(a,r){return a+(r.diagnostico&&r.diagnostico.total||0);},0);
  // Resumo final com logo e PIX
  var totalDescontos=selecionados.reduce(function(a,r){return a+(r.diagnostico&&r.diagnostico.desconto||0);},0);
  var resumoLinhas=selecionados.map(function(r){
    var num2='#'+String(r.numVisual).padStart(3,'0');
    var nc=c.nome;if(c.tipo==='vc'&&r.nomeClienteFinal)nc=r.nomeClienteFinal;
    return '<tr><td style="padding:6px;">OS '+num2+' — '+esc(descricaoEquipamento(r)||'—')+'</td><td style="padding:6px;">'+esc(nc)+'</td><td style="padding:6px;text-align:right;font-weight:700;">'+fmtVal(r.diagnostico&&r.diagnostico.total||0)+'</td></tr>';
  }).join('');
  var totalHtml='<div style="page-break-before:always;max-width:800px;margin:0 auto;padding:40px 20px;">';
  totalHtml+='<div style="text-align:center;margin-bottom:16px;"><img src=\"https://moledo-eletrotech.github.io/MoLeDo-/logogarantia.png\" style=\"max-width:280px;height:auto;display:block;margin:0 auto 8px;\" alt=\"MoLeDo ElEtRoTeCh\"></div>';
  totalHtml+='<div style="font-size:15px;font-weight:900;color:#007ea8;border-bottom:2px solid #007ea8;padding-bottom:8px;margin-bottom:12px;">📋 RESUMO GERAL</div>';
  totalHtml+='<table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:16px;">';
  totalHtml+='<thead><tr style="background:#007ea8;color:white;"><th style="padding:8px;text-align:left;">OS</th><th style="padding:8px;text-align:left;">Cliente</th><th style="padding:8px;text-align:right;">Total</th></tr></thead><tbody>'+resumoLinhas;
  if(totalDescontos>0)totalHtml+='<tr style="color:#cc0000;"><td colspan="2" style="padding:6px;"><b>Total de descontos</b></td><td style="padding:6px;text-align:right;"><b>-'+fmtVal(totalDescontos)+'</b></td></tr>';
  totalHtml+='<tr style="background:#007ea8;color:white;font-size:15px;font-weight:900;"><td colspan="2" style="padding:10px;">TOTAL GERAL</td><td style="padding:10px;text-align:right;">'+fmtVal(totalGeral)+'</td></tr></tbody></table>';
  totalHtml+='<div style="background:#e8f4fd;border:2px solid #007ea8;border-radius:10px;padding:16px;text-align:center;margin-top:16px;">';
  totalHtml+='<div style="font-size:14px;font-weight:900;color:#007ea8;margin-bottom:10px;">💠 PAGAMENTO VIA PIX</div>';
  totalHtml+='<div style="display:flex;align-items:center;justify-content:center;gap:20px;flex-wrap:wrap;">';
  totalHtml+='<img src="https://moledo-eletrotech.github.io/MoLeDo-/pixqr.jpg" style="width:120px;height:120px;border:2px solid #007ea8;border-radius:8px;" alt="QR Code PIX">';
  totalHtml+='<div style="text-align:left;">';
  totalHtml+='<div style="font-size:13px;color:#555;margin-bottom:4px;">Chave PIX:</div>';
  totalHtml+='<div style="font-size:15px;font-weight:700;color:#007ea8;margin-bottom:8px;">moledoeletrotech@gmail.com</div>';
  totalHtml+='<div style="font-size:11px;color:#666;">Escaneie o QR Code ou copie a chave</div>';
  totalHtml+='<div style="font-size:11px;color:#666;">Após pagar, envie o comprovante pelo WhatsApp</div>';
  totalHtml+='</div></div></div>';
  totalHtml+='<div style="text-align:center;margin-top:16px;font-size:11px;color:#888;">MoLeDo ElEtRoTeCh · R. Tietê, 3905 · (44) 9 9972-4074 · moledoeletrotech@gmail.com</div>';
  totalHtml+='</div>';
  var html='<!DOCTYPE html><html><head><meta charset="UTF-8"><title>OS — '+esc(c.nome)+'</title>'+
    '<style>body{font-family:Arial,sans-serif;margin:0;}@media print{.os-separator{page-break-after:always;}button{display:none!important;}}</style>'+
    '</head><body>'+
    osHtmls.map(function(h,i){return h+(i<osHtmls.length-1?'<div class="os-separator" style="border-top:2px dashed #ccc;margin:30px 0;"></div>':'');}).join('')+
    totalHtml+
    '<div class="no-img" style="text-align:center;margin-top:30px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">'+
    '<button onclick="window.print()" style="padding:12px 30px;background:#007ea8;color:white;border:none;border-radius:8px;font-size:15px;font-weight:700;cursor:pointer;">🖨️ Imprimir / PDF</button>'+
    '<button onclick="salvarImgOS()" style="padding:12px 30px;background:#00a86b;color:white;border:none;border-radius:8px;font-size:15px;font-weight:700;cursor:pointer;">📷 Salvar Imagem</button>'+
    '</div>'+'<script src="https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js" integrity="sha512-BNaRQnYJYiPSqHHDb58B0yaPfCu+Wgds8Gp/gU33kqBtgNS4tSPHuGibyoeqMV/TJlSKda6FXzoEyYGjTe+vXA==" crossorigin="anonymous"><\/script>'+'<script>function salvarImgOS(){var nome=(document.title||"OS").replace(/[^A-Za-z0-9]+/g,"_");var bs=document.querySelectorAll(".no-img");var i;for(i=0;i<bs.length;i++)bs[i].style.display="none";function volta(){for(var j=0;j<bs.length;j++)bs[j].style.display="";}if(typeof html2canvas!=="function"){alert("Aguarde a pagina carregar e tente de novo.");volta();return;}html2canvas(document.body,{backgroundColor:"#ffffff",scale:2,useCORS:true}).then(function(cv){cv.toBlob(function(b){var a=document.createElement("a");a.href=URL.createObjectURL(b);a.download=nome+".png";document.body.appendChild(a);a.click();document.body.removeChild(a);setTimeout(function(){URL.revokeObjectURL(a.href);},8000);volta();});}).catch(function(e){alert("Erro ao gerar imagem: "+e);volta();});}<\/script>'+
    '</body></html>';
  var blob=new Blob([html],{type:'text/html;charset=utf-8'});
  var url=URL.createObjectURL(blob);
  var w=window.open(url,'_blank');
  if(!w){window.location.href=url;return;}
  setTimeout(function(){URL.revokeObjectURL(url);},20000);
}
