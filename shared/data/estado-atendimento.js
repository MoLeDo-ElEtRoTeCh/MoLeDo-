window.renderAll=renderAll;

// ── PIX ──
// PIX payload fixo — InfinitePay (plaquinha estática)
var _PIX_PAYLOAD='00020101021126480014BR.GOV.BCB.PIX0126moledoeletrotech@gmail.com5204000053039865802BR5916luizguilherme54o6008SAOPAULO61080132305062070503***63048A9B';

var _pixSel={};

// ── FIM PIX ──

var _ecTipo='cf';

// Busca na aba Fila (modules/fila/fila.js)
var _filaBusca='';

var snFluxo={roboId:null,tipo:null,original:null,resultado:null};

var _etqSecao='robo'; // 'robo' ou 'envio'

// ── ZEBRA BITMAP 480×320 / FILA SEQUENCIAL ──
var ZEBRA_BITMAP_W=480;
var ZEBRA_BITMAP_H=320;
var ZEBRA_BITMAP_BPR=60;
var ZEBRA_BITMAP_BYTES=19200;
