// APP VERSION: TSIMP v3.14
// BUILD: TSIMP v4.2 - botão Enviar etiqueta na ficha do robô e depois de salvar o diagnóstico, tipo de entrada (base/estação) no Editar Robô, IA do cadastro entende base/estação e a data de entrada, diagnóstico do funcionário com ❌/✅; v4.1 - diagnóstico curto e direto pela IA (um item só), cliente vê um valor só (mensagem e PDF), botão Enviar para técnico no ☰ do robô, técnico pega robô pelo QR (aviso ao Luiz); v4.0 - funcionário usa o app normal (sem valores, sem contato, só os robôs passados pelo Luiz, IA e câmera do SN), botão Sincronizar, cadastro por QR com autorização do Luiz, avisos na frente; página separada do técnico removida; v3.20 - cópia do app no celular apagada a cada versão (sem misturar arquivo velho com novo); v3.19 - anotação avulsa 🗒️ que imprime na Zebra; v3.18 - contas da equipe: painel do administrador (🛡️, senha), página do técnico sem valores (tecnico.html), bloqueio/desbloqueio; estoque grava uma vez só ao abrir; v3.17 - estoque: botão Refazer na explicação para o cliente (Editar peça); v3.16 - estoque: explicação da peça para o cliente com texto fixo e certo por tipo (turbina = sucção), explicações automáticas antigas refeitas 1 vez; v3.15 - estoque: gaveta própria (moledo/estoque, cópia de segurança), roda em par L/R, banco de códigos (112, com ?), leitura do QR da peça, tela do cliente pelo QR, botão Fornecedores, conta do preço no Brasil; v3.14 - Zebra: etiqueta da peça do estoque (QR abre a ficha), aviso da Zebra mais claro, restos do Pico limpos, etiquetas em lote da desmontagem; estoque: microfone rápido; app guardado no celular (abre rápido) e fim do "Sem conexão" falso; v3.13: login a cada abertura (Chrome guarda e-mail e senha; painel da loja fica logado), área da Ana (Pedidos finalizados + estoque só leitura), preço lá fora no estoque; v3.12: estoque de peças: aba Estoque, cadastro com etiquetas ×, categorias, busca e cadastro por voz com IA; v3.11: secretária: mensagem pronta ao abrir o WhatsApp e botão Cadastrar (check-in preenchido); v3.10: painel da loja toca campainha (3 vezes) em aviso novo; v3.9: secretária: conversas, ensinar e recomeçar no app; v3.8: login tenta validar de novo se ficar parado; v3.7: secretária: Fase 2 (clientes), contador do mês, urgentes, arquivos do cliente, painel da loja
var APP_VERSION='TSIMP v4.2';
var DB={clientes:[],robos:[],lixeira:[],catalogo:[],defeitosCI:[],osSeq:0};

var currentTab='clientes',fichaClienteId=null,ciQty=1,ciDefects={},ciTipo='cf';

var waTipoAtual='entrada',waMensagens={},waRoboId=null,waParcela=0;
var etqSel=[],etqAba='nao',etqCopias={},etqBusca='';
var ZEBRA_PRINTER_STATE_KEY='moledo_zebra_printer_state_v1';

// ── ZEBRA CLOUD PRINT (HTTPS -> computador da oficina, MoLeDo Zebra Bridge -> USB -> ZD220) ──
// Uma intenção humana = um UUID = uma etiqueta. Sem retry automático.
var ZEBRA_PRINT_BASE='https://southamerica-east1-moledo-eletrotech.cloudfunctions.net/moledoPrint';
var ZEBRA_PRINTER_ID='zebra01';
var ZEBRA_PENDING_KEY='moledo_zebra_pending_v1';
var zebraPollTimer=null;
var zebraActionLocked=false;
var zebraCooldownUntil=0;

var diagRoboId=null,parcelaSel=2,configEditId=null;
var splitCartoesQtd=1;
var splitCartoes=[
  {base:0,tipo:'c2'},
  {base:0,tipo:'c2'},
  {base:0,tipo:'c2'},
  {base:0,tipo:'c2'}
];
var splitUltimoTotal=0;
var CD={roboId:'',num:'',modelo:'',cliente:'',val:200,wa:'',motivo:''};

