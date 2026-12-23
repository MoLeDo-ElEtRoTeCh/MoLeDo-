function abrirIADiag(){
  openModal('<div class="modal-title">✨ Assistente de Diagnóstico</div>'+
    '<div style="font-size:13px;color:var(--text2);margin-bottom:12px;">Fale o que encontrou, o que fez e o valor. A IA escreve curto e direto, com um valor só.</div>'+
    '<div class="form-group"><label class="form-label">🎙️ O que você encontrou e vai fazer?</label>'+
    '<textarea id="ia-diag-input" class="form-input" style="min-height:100px;" placeholder="Ex: o robô não ligava por causa de um CI de 5 pernas que estava com falha na linha de carga. Vou trocar o CI e fazer soldagem SMD. Vou cobrar 600 reais."></textarea></div>'+
    '<div id="ia-diag-result" style="display:none;margin-top:8px;"></div>'+
    '<div class="modal-actions">'+
    '<button class="btn btn-close" onclick="closeModal()">Cancelar</button>'+
    '<button class="btn btn-primary" onclick="processarIADiag()">✨ Gerar</button>'+
    '</div>');
}

function processarIADiag(){
  var input=document.getElementById('ia-diag-input').value.trim();
  if(!input){alert('Descreva o problema antes.');return;}
  var btn=document.querySelector('#modal-box .btn-primary');
  btn.textContent='⏳ Processando...';btn.disabled=true;
  var catalogoAtivo=DB.catalogo.filter(function(x){return x.ativo!==false;});
  var catalogoJson=JSON.stringify(catalogoAtivo.map(function(x){return{id:x.id,nome:x.nome,cat:x.cat,valor:x.valor||0};}));
  // v4.1: laudo curto e direto para o cliente, com um item só (o cliente vê um valor só)
  var sysPrompt='Você é o assistente de diagnóstico da MoLeDo ElEtRoTeCh, assistência técnica de robôs aspiradores. '
  +'Transforme a fala informal do técnico em um laudo CURTO, DIRETO e PROFISSIONAL para o cliente. '
  +'Retorne APENAS JSON válido, sem markdown e sem texto fora do JSON. '
  +'Formato EXATO: {"descricao":"...","acaoNecessaria":"...","observacao":"","itens":[{"catalogoId":null,"nome":"...","preco":0}]}. '
  +'COMO ESCREVER: '
  +'A) DESCRIÇÃO: 1 ou 2 frases curtas. Diga o defeito e o sistema afetado em linguagem simples (ex.: "sistema de tração", "placa de controle", "sistema de carga", "sistema de sucção", "navegação"). '
  +'Não explique componente por componente, não use siglas técnicas (CI, SMD, FB, flat, LDS) e não conte passo a passo. '
  +'B) AÇÃO NECESSÁRIA: 1 frase curta e firme, tratando como serviço completo: "manutenção", "reparo", "substituição", "revisão", "ajustes e testes de funcionamento". '
  +'Se o técnico disse que já fez, escreva no passado; se ainda vai fazer, no futuro. '
  +'Ex.: o técnico diz "troquei a roda" → "Foi realizada a manutenção do sistema de tração, com substituição da roda, ajustes e testes de funcionamento." '
  +'C) OBSERVAÇÃO: quase sempre string vazia. Só preencha se o técnico pedir um aviso ao cliente. '
  +'D) ITENS: SEMPRE no máximo UM item, com nome curto e forte de serviço (ex.: "Manutenção e reparo do sistema de tração", "Reparo da placa de controle", "Manutenção completa"). '
  +'O preço desse item é a SOMA dos valores de serviço/peça que o técnico falar (ex.: "300 da roda mais 150 da placa" → 450). '
  +'Valor de DIAGNÓSTICO ou ABERTURA NÃO entra no item, porque o app já soma a abertura sozinho (ex.: "diagnóstico 200 mais 300 do serviço" → item 300). Se não falar valor, use itens []. '
  +'REGRAS: '
  +'1. Nunca diga que uma peça foi trocada ou que um serviço foi feito se o técnico não falou disso. Pode valorizar o trabalho com palavras gerais (manutenção, reparo, revisão, ajustes, testes), mas sem citar peça ou reparo que não aconteceu. '
  +'2. Nunca coloque preço no texto da descrição, ação ou observação. '
  +'3. Nunca use preço do catálogo se o técnico não falou valor. catalogoId sempre null. '
  +'4. Escreva natural, sem repetir "foi constatado/foi identificado". '
  +'Catálogo só como referência de nomes: '+catalogoJson;
  chamarWorkerIA({
      system:sysPrompt,
      input:input
  })
  .then(async function(r){
    var raw=await r.text();
    if(!r.ok)throw new Error('Servidor da IA respondeu '+r.status+': '+raw.substring(0,250));
    try{return JSON.parse(raw);}catch(e){return {text:raw};}
  })
  .then(function(data){
    var text=data.text||'';
    try{
      if(!text){
        var detalhe=data.error||data.message||'Resposta vazia do servidor';
        throw new Error(detalhe);
      }
      // Remove markdown code blocks e extrai só o JSON
      var clean=text.replace(/```json/gi,'').replace(/```/g,'').trim();
      // Tenta encontrar o JSON mesmo que tenha texto antes/depois
      var jsonMatch=clean.match(/\{[\s\S]*\}/);
      if(!jsonMatch)throw new Error('JSON não encontrado');
      var res=JSON.parse(jsonMatch[0]);
      if(!res.descricao&&!res.itens)throw new Error('Formato inválido');
      var resDiv=document.getElementById('ia-diag-result');
      resDiv.style.display='block';
      var html='<div style="background:rgba(138,43,226,.1);border:1px solid rgba(138,43,226,.35);border-radius:10px;padding:12px;">';
      html+='<div style="font-size:11px;font-weight:700;color:#c77dff;margin-bottom:6px;">✨ RESULTADO DA IA</div>';
      html+='<div style="font-size:12px;font-weight:700;color:var(--cyan3);margin-bottom:2px;">DIAGNÓSTICO</div>';
      html+='<div style="font-size:13px;color:var(--text);margin-bottom:8px;">'+esc(res.descricao||'')+'</div>';
      if(res.acaoNecessaria)html+='<div style="font-size:12px;font-weight:700;color:var(--cyan3);margin-bottom:2px;">AÇÃO NECESSÁRIA</div><div style="font-size:13px;color:var(--text);margin-bottom:8px;">'+esc(res.acaoNecessaria)+'</div>';
      if(res.observacao)html+='<div style="font-size:12px;font-weight:700;color:var(--cyan3);margin-bottom:2px;">OBSERVAÇÃO</div><div style="font-size:13px;color:var(--text);margin-bottom:8px;">'+esc(res.observacao)+'</div>';
      if(res.itens&&res.itens.length){
        html+='<div style="font-size:11px;font-weight:700;color:var(--cyan3);margin-bottom:4px;">ITENS SUGERIDOS</div>';
        res.itens.forEach(function(it,i){
          html+='<div style="display:flex;justify-content:space-between;align-items:center;padding:5px 0;border-bottom:1px solid rgba(255,255,255,.06);">'+
            '<span style="font-size:13px;color:var(--text);">'+esc(it.nome)+'</span>'+
            '<span style="font-size:13px;font-weight:700;color:var(--cyan);">R$ '+Number(it.preco||0).toFixed(2).replace('.',',')+'</span>'+
          '</div>';
        });
      }
      window._iaResult=res;
      html+='<button type="button" onclick="aplicarIADiag()" style="width:100%;margin-top:10px;padding:10px;background:rgba(0,200,150,.2);border:1px solid rgba(0,200,150,.5);border-radius:8px;color:#00c896;font-family:\'Rajdhani\',sans-serif;font-size:14px;font-weight:700;cursor:pointer;">✅ Aplicar no Diagnóstico</button>';
      html+='</div>';
      resDiv.innerHTML=html;
      btn.textContent='✨ Gerar novamente';btn.disabled=false;
    }catch(e){
      // Mostra o texto bruto para debug
      var resDiv=document.getElementById('ia-diag-result');
      if(resDiv&&text){
        resDiv.style.display='block';
        resDiv.innerHTML='<div style="background:rgba(255,100,0,.1);border:1px solid rgba(255,100,0,.3);border-radius:8px;padding:10px;font-size:11px;color:#ff6b35;">⚠️ Erro ao processar. Resposta da IA:<br><pre style="white-space:pre-wrap;font-size:10px;margin-top:6px;">'+esc(text.substring(0,500))+'</pre></div>';
      }else{
        alert('Erro ao interpretar resposta da IA. Tente novamente.');
      }
      btn.textContent='✨ Gerar novamente';btn.disabled=false;
    }
  })
  .catch(function(){alert('Erro de conexão. Verifique a internet.');btn.textContent='✨ Gerar';btn.disabled=false;});
}

function aplicarIADiag(){
  try{
    var res=window._iaResult;
    if(!res){alert('Erro: resultado não encontrado.');return;}
    // Preenche direto sem fechar modal — os campos do diag-overlay estão no DOM mesmo com modal aberto
    var descEl=document.getElementById('diag-descricao');
    if(!descEl){
      // Tenta fechar e preencher
      closeModal();
      setTimeout(function(){aplicarIADiagDados(res);},300);
      return;
    }
    aplicarIADiagDados(res);
    closeModal();
    showToast('✅ IA preencheu o diagnóstico!');
  }catch(e){alert('Erro ao aplicar: '+e.message);}
}

function aplicarIADiagDados(res){
  // Preenche descrição
  var descEl=document.getElementById('diag-descricao');
  if(descEl){
    var fullDesc=res.descricao||'';
    if(res.acaoNecessaria)fullDesc+='\n\nAÇÃO NECESSÁRIA:\n'+res.acaoNecessaria;
    if(res.observacao)fullDesc+='\n\nOBSERVAÇÃO:\n'+res.observacao;
    descEl.value=fullDesc;
  }
  // Todos os itens da IA viram linhas na lista avulsa (nome + valor cada)
  if(!window._avulsoItens)window._avulsoItens=[];
  if(res.itens&&res.itens.length){
    res.itens.forEach(function(it){
      // Só adiciona se tiver valor (se não falou valor, não cria linha)
      var preco=Number(it.preco)||0;
      if(preco>0||(it.nome&&it.nome.trim())){
        window._avulsoItens.push({nome:it.nome||'Item',preco:preco});
      }
    });
    renderAvulsoList();
    atualizarTotalDiag();
  }
}
