// ── ESTOQUE: campo de etiquetas com × ──
// Digita o modelo/código e aperta Enter (ou toca numa sugestão): vira uma etiqueta.
// Cada etiqueta tem um × para tirar. Usado em "compatível com" e "códigos".
var _estTags={};      // campoId -> lista de textos
var _estTagsSug={};   // campoId -> função que devolve as sugestões

function estTagsHTML(campoId,lista,placeholder,fnSugestoes){
  _estTags[campoId]=(lista||[]).slice();
  _estTagsSug[campoId]=fnSugestoes||null;
  return '<div class="est-tags" id="'+campoId+'-box" onclick="document.getElementById(\''+campoId+'-in\').focus()">'+
    '<span id="'+campoId+'-chips">'+estTagsChips(campoId)+'</span>'+
    '<input id="'+campoId+'-in" class="est-tags-in" type="text" autocomplete="off" placeholder="'+esc(placeholder||'Digite e aperte Enter')+'"'+
    ' onkeydown="estTagsTecla(event,\''+campoId+'\')" oninput="estTagsSugerir(\''+campoId+'\')" onblur="setTimeout(function(){estTagsAddDoCampo(\''+campoId+'\');},180)">'+
    '</div><div class="est-tags-sug" id="'+campoId+'-sug"></div>';
}

function estTagsChips(campoId){
  return (_estTags[campoId]||[]).map(function(t,i){
    return '<span class="est-chip">'+esc(t)+'<button type="button" class="est-chip-x" onclick="event.stopPropagation();estTagsTirar(\''+campoId+'\','+i+')" title="Tirar">×</button></span>';
  }).join('');
}

function estTagsAtualizar(campoId){var el=document.getElementById(campoId+'-chips');if(el)el.innerHTML=estTagsChips(campoId);}

function estTagsAdd(campoId,texto){
  texto=String(texto||'').replace(/\s+/g,' ').trim();if(!texto)return;
  var lista=_estTags[campoId]||(_estTags[campoId]=[]);
  var k=estoqueNorm(texto);
  if(!lista.some(function(t){return estoqueNorm(t)===k;}))lista.push(texto);
  estTagsAtualizar(campoId);
}

function estTagsAddDoCampo(campoId){
  var inp=document.getElementById(campoId+'-in');if(!inp)return;
  inp.value.split(/[,;]/).forEach(function(t){estTagsAdd(campoId,t);});
  inp.value='';
  var sug=document.getElementById(campoId+'-sug');if(sug)sug.innerHTML='';
}

function estTagsTirar(campoId,i){
  var lista=_estTags[campoId]||[];lista.splice(i,1);estTagsAtualizar(campoId);
}

function estTagsTecla(ev,campoId){
  if(ev.key==='Enter'||ev.key===','||ev.key===';'){ev.preventDefault();estTagsAddDoCampo(campoId);return;}
  if(ev.key==='Backspace'){
    var inp=document.getElementById(campoId+'-in');
    if(inp&&!inp.value&&(_estTags[campoId]||[]).length){_estTags[campoId].pop();estTagsAtualizar(campoId);}
  }
}

function estTagsSugerir(campoId){
  var inp=document.getElementById(campoId+'-in'),box=document.getElementById(campoId+'-sug');
  if(!inp||!box)return;
  var q=estoqueNorm(inp.value),fn=_estTagsSug[campoId];
  if(!q||!fn){box.innerHTML='';return;}
  var ja=(_estTags[campoId]||[]).map(estoqueNorm);
  var achados=fn().filter(function(m){var n=estoqueNorm(m);return n.indexOf(q)!==-1&&ja.indexOf(n)===-1;}).slice(0,8);
  box.innerHTML=achados.map(function(m,i){
    return '<div class="est-sug-item" data-i="'+i+'" onmousedown="event.preventDefault();estTagsEscolher(\''+campoId+'\',this)">'+esc(m)+'</div>';
  }).join('');
}

function estTagsEscolher(campoId,el){
  estTagsAdd(campoId,el.textContent);
  var inp=document.getElementById(campoId+'-in');if(inp){inp.value='';inp.focus();}
  var box=document.getElementById(campoId+'-sug');if(box)box.innerHTML='';
}

// Lê a lista final (inclui o que ficou digitado sem apertar Enter).
function estTagsValor(campoId){estTagsAddDoCampo(campoId);return (_estTags[campoId]||[]).slice();}
