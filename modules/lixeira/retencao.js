function purgarLixeira(){
  var antes=DB.lixeira.length;
  DB.lixeira=DB.lixeira.filter(function(i){return i.dataApagado>addDays(todayISO(),-365);});
  // Só grava (local e nuvem) se algum item realmente saiu da lixeira
  if(DB.lixeira.length!==antes)saveDB();
}
