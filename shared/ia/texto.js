function botaoIATexto(campoId){
  return '<button type="button" onclick="reformularCampoIADireto(\''+campoId+'\',this)" style="margin-top:6px;background:rgba(199,125,255,.10);border:1px solid rgba(199,125,255,.35);color:#d9a7ff;border-radius:7px;padding:6px 10px;font-family:\'Rajdhani\',sans-serif;font-size:11px;font-weight:800;cursor:pointer;">✨ Corrigir / reformular com IA</button>';
}

function reformularCampoIADireto(campoId,btn){
  var el=document.getElementById(campoId);if(!el){showToast('⚠️ Campo não encontrado.');return;}
  var texto=String(el.value||'').trim();if(!texto){showToast('⚠️ Escreva ou dite o texto primeiro.');return;}
  var antigo=btn?btn.textContent:'';if(btn){btn.disabled=true;btn.textContent='⏳ Reformulando...';}
  var system='Você é o assistente de escrita técnica da MoLeDo ElEtRoTeCh, assistência de robôs aspiradores. Reformule a fala informal do técnico em português do Brasil, com ortografia, pontuação e concordância corretas, linguagem profissional e técnica, mas natural. Preserve TODOS os fatos informados. Corrija palavras claramente interpretadas de forma errada pelo ditado quando o contexto for inequívoco, por exemplo robo/roubou -> robô quando se refere ao equipamento. Remova repetições e vícios de fala. NÃO invente defeitos, causas, testes, peças, valores, quantidades ou procedimentos. NÃO acrescente saudação, título, conclusão ou explicação. Retorne SOMENTE o texto final reformulado, sem aspas e sem markdown.';
  fetch('https://moledo-ia.moledoeletrotech.workers.dev/',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({system:system,input:texto})})
  .then(async function(r){var raw=await r.text();if(!r.ok)throw new Error(raw.substring(0,200));try{var d=JSON.parse(raw);return d.text||d.result||raw;}catch(e){return raw;}})
  .then(function(txt){txt=String(txt||'').replace(/^```(?:text)?/i,'').replace(/```$/,'').trim();if(!txt)throw new Error('Resposta vazia');el.value=txt;showToast('✨ Texto corrigido e reformulado. Confira antes de salvar.');})
  .catch(function(e){showToast('⚠️ Erro na IA: '+(e.message||'tente novamente'));})
  .finally(function(){if(btn){btn.disabled=false;btn.textContent=antigo||'✨ Corrigir / reformular com IA';}});
}

