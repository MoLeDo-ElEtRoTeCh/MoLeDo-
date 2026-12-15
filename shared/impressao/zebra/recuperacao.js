function zebraFinalizarUsbSent(){
  zebraLiberarEnviosConcluidos();closeModal();renderEtiqueta();
}

function zebraEncerrarFalha(){
  var p=zebraLerPendente();if(!p||p.state!=='failed')return;
  zebraCheckUid(p.uid);
  if(p.batch)zebraAvancarResolvido(p,'failed_acknowledged');else zebraLimparPendente();
  renderEtiqueta();
}

function zebraAbrirResolucaoUncertain(resultado){
  var p=zebraLerPendente();if(!p||p.state!=='uncertain')return;
  var saiu=resultado==='printed';
  openModal('<div class="modal-title" style="color:var(--orange);">⚠️ Resolver resultado incerto</div>'+ 
    '<div style="font-size:13px;color:var(--text2);line-height:1.6;">'+(saiu?'Você conferiu fisicamente e a etiqueta saiu <b>completa e correta</b>.':'Você conferiu fisicamente e a etiqueta <b>não saiu corretamente</b> (não saiu ou ficou parcial).')+'<br><br>A resolução libera o job antigo, mas <b>não o reenvia</b>.</div>'+ 
    '<div class="modal-actions"><button class="btn btn-close" onclick="closeModal()">Voltar</button><button class="btn '+(saiu?'btn-green':'btn-del')+'" onclick="zebraResolverUncertain(\''+resultado+'\')">Confirmar resolução</button></div>');
}

async function zebraResolverUncertain(resultado){
  var p=zebraLerPendente();if(!p||p.state!=='uncertain')return;
  zebraCheckUid(p.uid);
  var data=await zebraPrintApi('/jobs/'+ZEBRA_PRINTER_ID+'/'+encodeURIComponent(p.jobId)+'/resolve','POST',{acknowledge_uncertain:true});
  if(!data||data.job_id!==p.jobId)throw new Error('UUID_DIVERGENTE');
  if(resultado==='printed'&&zebraKindRobo(p.kind))zebraMarcarImpressa(p.roboId);
  if(p.batch)zebraAvancarResolvido(p,'uncertain_resolved_'+resultado);else zebraLimparPendente();
  zebraCooldownUntil=Date.now()+7000;closeModal();renderEtiqueta();
  showToast('Resolução registrada. Nenhum reenvio; restantes pausados.',8000);
}

function zebraAvancarResolvido(p,state){
  var b=zebraLerLote();if(!b)return;
  var item=b.items[Number(p.batchIndex)];
  if(!item||(item.jobId&&item.jobId!==p.jobId))throw new Error('UUID divergente.');
  item.state=state;b.index=Math.max(b.index,Number(p.batchIndex)+1);
  b.state=b.index>=b.items.length?'completed':'paused_after_failed';
  zebraSalvarLote(b);zebraLimparPendente();
  if(b.index>=b.items.length)zebraConcluirLoteAutomatico();
}
