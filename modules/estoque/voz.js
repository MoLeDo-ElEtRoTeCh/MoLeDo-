// ── ESTOQUE: microfone do próprio app ──
// Usa o reconhecimento de voz do Chrome (português, sem custo). Fica ouvindo até tocar em "Pronto";
// se o Chrome parar sozinho no silêncio, volta a ouvir. O texto vai aparecendo no campo.
var _estVoz=null;          // reconhecimento ativo
var _estVozLigada=false;   // usuário quer continuar ouvindo
var _estVozTextoFixo='';   // o que já foi entendido de vez
var _estVozProcessar=false; // ao terminar de ouvir, já manda cadastrar
var _estVozAuto=false;     // v3.14: modo rápido = parou de falar, cadastra sozinho
var _estVozSilencio=null;  // relógio do silêncio
var _estVozParcial='';     // o que está sendo falado agora (ainda não fechado)
var EST_VOZ_SILENCIO_MS=2500;

// A janela de falar peças está aberta? (fechou a janela = para de ouvir)
function estVozTelaAberta(){
  var ov=document.getElementById('modal-overlay');
  return !!document.getElementById('est-dit-in')&&!!ov&&ov.classList.contains('open');
}

function estVozDisponivel(){return !!(window.SpeechRecognition||window.webkitSpeechRecognition);}

function estVozIniciar(){
  var SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){showToast('⚠️ Este navegador não tem microfone de voz. Use o microfone do teclado.');return;}
  var campo=document.getElementById('est-dit-in');
  _estVozTextoFixo=campo&&campo.value.trim()?campo.value.trim()+' ':'';
  _estVozParcial='';
  _estVozLigada=true;
  estVozBotao();
  estVozAbrir(SR);
}

function estVozAbrir(SR){
  var rec=new SR();
  rec.lang='pt-BR';rec.continuous=true;rec.interimResults=true;
  rec.onresult=function(ev){
    var parcial='';
    for(var i=ev.resultIndex;i<ev.results.length;i++){
      var t=ev.results[i][0].transcript;
      if(ev.results[i].isFinal)_estVozTextoFixo+=t.trim()+'. ';
      else parcial+=t;
    }
    _estVozParcial=parcial;
    var campo=document.getElementById('est-dit-in');
    if(campo)campo.value=(_estVozTextoFixo+parcial).trim();
    estVozArmarSilencio();
  };
  rec.onerror=function(ev){
    if(ev.error==='not-allowed'||ev.error==='service-not-allowed'){
      _estVozLigada=false;estVozBotao();showToast('⚠️ Libere o microfone para o app no Chrome.');
    }
  };
  rec.onend=function(){
    if(_estVoz!==rec)return;
    // Modo rápido: o Chrome parou porque você parou de falar -> já cadastra.
    if(_estVozAuto&&_estVozLigada&&estVozTelaAberta()&&estVozTemTexto()){
      _estVoz=null;_estVozLigada=false;_estVozProcessar=true;estVozDesarmarSilencio();estVozBotao();estVozTalvezProcessar();return;
    }
    if(_estVozLigada&&estVozTelaAberta()){try{estVozAbrir(SR);}catch(e){_estVozLigada=false;estVozBotao();}}
    else{_estVoz=null;_estVozLigada=false;estVozBotao();estVozTalvezProcessar();}
  };
  _estVoz=rec;
  try{rec.start();}catch(e){_estVozLigada=false;estVozBotao();}
}

function estVozTemTexto(){
  var campo=document.getElementById('est-dit-in');
  return !!((campo&&campo.value.trim())||_estVozTextoFixo.trim()||_estVozParcial.trim());
}

// Modo rápido: a cada palavra nova o relógio recomeça; 2,5 s sem falar = cadastra.
function estVozArmarSilencio(){
  if(!_estVozAuto)return;
  estVozDesarmarSilencio();
  _estVozSilencio=setTimeout(function(){
    _estVozSilencio=null;
    if(_estVozLigada&&estVozTemTexto()){_estVozProcessar=true;estVozParar();}
  },EST_VOZ_SILENCIO_MS);
}
function estVozDesarmarSilencio(){if(_estVozSilencio){clearTimeout(_estVozSilencio);_estVozSilencio=null;}}

function estVozParar(){
  estVozDesarmarSilencio();
  _estVozLigada=false;
  var rec=_estVoz;
  if(rec){try{rec.stop();}catch(e){_estVoz=null;rec=null;}}
  // se o Chrome não avisar que parou, segue assim mesmo
  setTimeout(function(){if(_estVoz===rec){_estVoz=null;estVozBotao();estVozTalvezProcessar();}},2500);
  if(!rec)estVozTalvezProcessar();
  estVozBotao();
}

// Espera o Chrome entregar as últimas palavras antes de cadastrar.
function estVozTalvezProcessar(){
  if(!_estVozProcessar)return;
  _estVozProcessar=false;
  if(estVozTelaAberta())processarDitadoEstoque();
}

// Toque no microfone: começa a ouvir. Toque em "Pronto": para e já cadastra.
function estVozAlternar(){
  if(_estVozLigada){_estVozProcessar=true;estVozParar();}
  else estVozIniciar();
}

function estVozBotao(){
  var b=document.getElementById('est-voz-btn'),s=document.getElementById('est-voz-sinal');
  if(b){b.textContent=_estVozLigada?'✅ Pronto, cadastrar':'🎙️ Tocar e falar';b.classList.toggle('ouvindo',_estVozLigada);}
  if(s){s.style.display=_estVozLigada?'block':'none';s.textContent=_estVozAuto?'● Ouvindo… fale a peça. Parou de falar, ele cadastra sozinho.':'● Ouvindo… pode falar';}
}
