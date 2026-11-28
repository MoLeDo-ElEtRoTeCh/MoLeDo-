// Junta as mudanças de dois aparelhos sem apagar o trabalho de nenhum deles.
// base   = como os dados estavam na nuvem da última vez que este aparelho viu
// local  = como estão neste aparelho agora
// remoto = como estão na nuvem agora (outro aparelho salvou no meio do caminho)
// Regra: o que só um lado mudou, vale a mudança. Se os dois mudaram o mesmo campo,
// vale a deste aparelho (a ação mais recente de quem está usando). Contadores numéricos
// ficam com o maior valor, para não repetir número de OS.
function mesclaIgual(a,b){return JSON.stringify(a)===JSON.stringify(b);}
function mesclaEhObjeto(x){return x!==null&&typeof x==='object'&&!Array.isArray(x);}
function mesclaListaComIds(lista){
  if(!Array.isArray(lista))return false;
  var vistos={};
  for(var i=0;i<lista.length;i++){
    var x=lista[i];
    if(!mesclaEhObjeto(x)||x.id==null)return false;
    var k=String(x.id);
    if(vistos[k])return false;
    vistos[k]=true;
  }
  return true;
}
function mesclaMapa(lista){
  var m={};
  (lista||[]).forEach(function(x){m[String(x.id)]=x;});
  return m;
}
function mesclaLista(base,local,remoto){
  var mb=mesclaMapa(mesclaListaComIds(base)?base:[]);
  var mr=mesclaMapa(remoto);
  var ml=mesclaMapa(local);
  var saida=[];
  local.forEach(function(l){
    var k=String(l.id);
    if(Object.prototype.hasOwnProperty.call(mr,k)){
      saida.push(mesclarDados(mb[k],l,mr[k]));
    }else if(Object.prototype.hasOwnProperty.call(mb,k)&&mesclaIgual(mb[k],l)){
      // o outro aparelho apagou e este não mexeu: fica apagado
    }else{
      saida.push(l);
    }
  });
  remoto.forEach(function(r){
    var k=String(r.id);
    if(Object.prototype.hasOwnProperty.call(ml,k))return;
    if(Object.prototype.hasOwnProperty.call(mb,k)&&mesclaIgual(mb[k],r))return; // este aparelho apagou
    saida.push(r);
  });
  return saida;
}
function mesclarDados(base,local,remoto){
  if(mesclaIgual(local,remoto))return local;
  if(base!==undefined&&mesclaIgual(base,local))return remoto;
  if(base!==undefined&&mesclaIgual(base,remoto))return local;
  if(mesclaListaComIds(local)&&mesclaListaComIds(remoto))return mesclaLista(base,local,remoto);
  if(mesclaEhObjeto(local)&&mesclaEhObjeto(remoto)){
    var b=mesclaEhObjeto(base)?base:{};
    var saida={};
    var chaves={};
    [b,local,remoto].forEach(function(o){Object.keys(o).forEach(function(k){chaves[k]=true;});});
    Object.keys(chaves).forEach(function(k){
      var temL=Object.prototype.hasOwnProperty.call(local,k);
      var temR=Object.prototype.hasOwnProperty.call(remoto,k);
      var temB=Object.prototype.hasOwnProperty.call(b,k);
      if(!temL&&!temR)return;
      if(!temL){
        if(temB&&mesclaIgual(b[k],remoto[k]))return; // apagado neste aparelho
        saida[k]=remoto[k];return;
      }
      if(!temR){
        if(temB&&mesclaIgual(b[k],local[k]))return; // apagado no outro aparelho
        saida[k]=local[k];return;
      }
      saida[k]=mesclarDados(temB?b[k]:undefined,local[k],remoto[k]);
    });
    return saida;
  }
  if(typeof local==='number'&&typeof remoto==='number')return Math.max(local,remoto);
  return local;
}

// Avisa se dois robôs ativos do mesmo cliente (um de cada aparelho) ficaram com o mesmo número.
// O número do robô é por cliente (modules/checkin/checkin.js).
function mesclaNumerosRepetidos(dados){
  var vistos={},repetidos=[];
  ((dados&&dados.robos)||[]).forEach(function(r){
    if(r.numVisual==null||(r.status!=='reparo'&&r.status!=='garantia'))return;
    var k=String(r.clienteId)+'|'+r.numVisual;
    var n=String(r.numVisual);
    if(vistos[k]&&repetidos.indexOf(n)===-1)repetidos.push(n);
    vistos[k]=true;
  });
  return repetidos;
}
