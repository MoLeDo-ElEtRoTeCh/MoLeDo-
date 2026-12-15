document.getElementById('modal-overlay').addEventListener('click',function(e){if(e.target===this)closeModal();});

// ── BUSCA GERAL ──
var buscaAberta=false;

var _buscaTimer=null;

// ══════════════════════════════════════
// 🔔 SISTEMA DE LEMBRETES
// ══════════════════════════════════════
var LEMBRETE_TIPOS=[
  {id:'ligar',label:'📞 Ligar pro cliente'},
  {id:'pronto',label:'💬 Avisar que está pronto'},
  {id:'diagnostico',label:'💊 Fazer diagnóstico'},
  {id:'orcamento',label:'📋 Retornar orçamento'},
  {id:'semresposta',label:'📱 Cliente não respondeu'},
  {id:'outro',label:'✏️ Outro'}
];

// ══════════════════════════════════════

// ── RELATÓRIO ──
var _relMes=null,_relValVisible=null,_relFiltro=null;

// ── CHECKLIST SÓ A PLACA (Bancada) ──
var CHECKLIST_PLACA=[
  {id:'placa_bateria',nome:'Bateria'},
  {id:'placa_fonte',nome:'Fonte/Carregador'},
  {id:'placa_display',nome:'Display/Tela'},
  {id:'placa_motor',nome:'Motor principal'},
  {id:'placa_sensor',nome:'Sensores'},
  {id:'placa_cabo',nome:'Cabos/Flat'},
  {id:'placa_bms',nome:'BMS'},
  {id:'placa_modulo_wifi',nome:'Módulo Wi-Fi'},
  {id:'placa_dock',nome:'Dock/Base'},
  {id:'placa_outro',nome:'Outro componente'}
];
var _bancadaModo='normal'; // 'normal' ou 'placa'

var CHECKLIST_ITENS=[
  {id:'vassoura_central',nome:'Vassoura Central'},
  {id:'vassoura_lat_esq',nome:'Vassoura Lateral Esquerda'},
  {id:'vassoura_lat_dir',nome:'Vassoura Lateral Direita'},
  {id:'reservatorio_poco',nome:'Reservatório de Poeira/Filtro'},
  {id:'reservatorio_agua',nome:'Reservatório de Água'},
  {id:'carregador_dock',nome:'Carregador/Dock'},
  {id:'cabo_carregador',nome:'Cabo do Carregador'},
  {id:'tampa_superior',nome:'Tampa Superior'},
  {id:'mop_esq',nome:'Mop Lateral Esquerdo'},
  {id:'mop_dir',nome:'Mop Lateral Direito'},
  {id:'mop_unico',nome:'Mop Único'},
  {id:'controle_remoto',nome:'Controle Remoto'},
  {id:'est_res_poeira',nome:'Estação · Reservatório de Poeira'},
  {id:'est_agua_limpa',nome:'Estação · Reservatório de Água Limpa'},
  {id:'est_agua_suja',nome:'Estação · Reservatório de Água Suja'},
  {id:'est_rampa',nome:'Estação · Rampa'},
  {id:'est_area_limpeza',nome:'Estação · Área/Bandeja de Limpeza'},
  {id:'est_cabo',nome:'Estação · Cabo de Energia'}
];

// ── FILTRO CLIENTES ──
var filtroCliente='todos';

loadDB();
document.getElementById('ci-data').value=todayISO();
generateRobotBlocks();
renderAll();
verificarLembretes();
verificarAgendamentos();
setInterval(function(){verificarLembretes();verificarAgendamentos();},60000);
window._qrRoboId=null;
window._qrPecaId=null;
(function(){
  var hash=window.location.hash;
  if(hash&&hash.indexOf('robo=')!==-1){
    window._qrRoboId=hash.split('robo=')[1];
  }
  // v3.14: QR da etiqueta da peça do estoque (abre a ficha depois do login).
  var mp=hash&&/[#&]peca=([a-zA-Z0-9_-]{1,64})/.exec(hash);
  if(mp)window._qrPecaId=mp[1];
})();
