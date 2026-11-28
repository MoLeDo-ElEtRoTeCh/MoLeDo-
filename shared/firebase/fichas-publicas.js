function publicarFichaCancelada(r,c){
  try{
    var dadosPub={
      numOS:r.numOS||('#'+String(r.numVisual).padStart(3,'0')),
      modelo:descricaoEquipamento(r)||'',
          tipoEquipamento:r.tipoEquipamento||'robo',nomeTipoEquipamento:r.nomeTipoEquipamento||'',
      voltagem:r.voltagem||'',
      dataEntrada:r.dataEntrada||'',
      diagnostico:r.diagnostico||null,
      whatsapp:'5544999724074',
      status:'cancelado',
      canceladoEm:todayISO(),
      updatedAt:Date.now()
    };
    import('https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js').then(function(fs){
      import('https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js').then(function(fa){
        var apps=fa.getApps?fa.getApps():[];
        if(!apps.length)return;
        var db2=fs.getFirestore(apps[0]);
        fs.setDoc(fs.doc(db2,'publico',r.id),dadosPub)
          .then(function(){showToast('🔴 Ficha de cancelamento publicada!');})
          .catch(function(e){console.log('pub cancel err',e);});
      });
    });
  }catch(e){console.log('publicarFichaCancelada err',e);}
}

// Uma vez só: apaga o campo "whatsapp" (telefone do cliente) das fichas públicas já publicadas
function limparTelefoneFichasPublicas(){
  var ids=DB.robos.map(function(r){return r.id;}).concat((DB.lixeira||[]).filter(function(x){return x.robo&&x.robo.id;}).map(function(x){return x.robo.id;}));
  if(!ids.length){DB.migracaoFichasSemTelefone=true;saveDB();return;}
  import('https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js').then(function(fs){
    import('https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js').then(function(fa){
      var apps=fa.getApps?fa.getApps():[];if(!apps.length)return;
      var db2=fs.getFirestore(apps[0]);
      Promise.allSettled(ids.map(function(id){return fs.updateDoc(fs.doc(db2,'publico',id),{whatsapp:fs.deleteField()});}))
        .then(function(res){
          // "not-found" = esse robô nunca teve ficha pública; qualquer outro erro tenta de novo na próxima abertura
          var falhas=res.filter(function(x){return x.status==='rejected'&&!(x.reason&&x.reason.code==='not-found');});
          if(falhas.length){console.log('limpeza fichas: '+falhas.length+' falhas',falhas[0].reason);return;}
          DB.migracaoFichasSemTelefone=true;saveDB();
        });
    });
  }).catch(function(e){console.log('limpeza fichas err',e);});
}

function republicarFichaPublica(roboId){
  var r=DB.robos.find(function(x){return x.id===roboId;});if(!r)return;
  var c=DB.clientes.find(function(x){return x.id===r.clienteId;});
  showToast('🔄 Publicando ficha...');
  try{
    import('https://www.gstatic.com/firebasejs/12.0.0/firebase-firestore.js').then(function(fs){
      import('https://www.gstatic.com/firebasejs/12.0.0/firebase-app.js').then(function(fa){
        var apps=fa.getApps?fa.getApps():[];
        if(!apps.length){showToast('⚠️ Firebase não conectado.');return;}
        var db2=fs.getFirestore(apps[0]);
        var dadosPub={
          numOS:r.numOS||('#'+String(r.numVisual).padStart(3,'0')),
          modelo:descricaoEquipamento(r)||'',
          tipoEquipamento:r.tipoEquipamento||'robo',nomeTipoEquipamento:r.nomeTipoEquipamento||'',
          voltagem:r.voltagem||'',
          dataEntrada:r.dataEntrada||'',
          dataEntrega:r.dataEntrega||'',
          garantiaAte:r.garantiaAte||'',
          itens:r.bancada&&r.bancada.itens?r.bancada.itens:{},
          updatedAt:Date.now()
        };
        fs.setDoc(fs.doc(db2,'publico',roboId),dadosPub)
          .then(function(){showToast('✅ Ficha publicada! QR já funciona.');})
          .catch(function(e){showToast('⚠️ Erro ao publicar: '+e.message);});
      });
    });
  }catch(e){showToast('⚠️ Erro: '+e.message);}
}
