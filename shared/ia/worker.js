// Chamada ao Worker de IA levando o comprovante de login do Firebase.
// O Worker só responde a quem estiver logado como o dono do app.
var IA_WORKER_URL='https://moledo-ia.moledoeletrotech.workers.dev/';
function chamarWorkerIA(corpo){
  if(typeof window._getPrintAuthContext!=='function')return Promise.reject(new Error('Faça login para usar a IA.'));
  return window._getPrintAuthContext(false).then(function(ctx){
    return fetch(IA_WORKER_URL,{
      method:'POST',
      headers:{'Content-Type':'application/json','Authorization':'Bearer '+ctx.token},
      body:JSON.stringify(corpo)
    });
  });
}
