// ── ESTOQUE: categorias (criar, renomear, apagar) ──
function abrirCategoriasEstoque(){
  if(estSoLeitura())return;
  var e=estoqueDados();
  var lista=e.categorias.map(function(c){
    var n=e.pecas.filter(function(p){return p.cat===c.id;}).length;
    return '<div class="est-cat-linha">'+
      '<input class="form-input" id="est-cat-'+c.id+'" value="'+esc(c.nome)+'">'+
      '<span class="est-cat-n">'+n+'</span>'+
      '<button class="btn btn-del" onclick="apagarCategoriaEstoque(\''+c.id+'\')" title="Apagar">🗑️</button>'+
    '</div>';
  }).join('');
  openModal('<div class="modal-title">🗂️ Categorias do estoque</div>'+
    '<div class="est-dica" style="margin-bottom:8px;">Mude o nome direto no campo. O número é quantas peças tem na categoria.</div>'+
    lista+
    '<div class="est-cat-linha"><input class="form-input" id="est-cat-nova" placeholder="➕ Nova categoria (ex.: 💧 Bombas d’água)"></div>'+
    '<div class="modal-actions"><button class="btn btn-close" onclick="closeModal()">Cancelar</button><button class="btn btn-primary" onclick="salvarCategoriasEstoque()">💾 Salvar</button></div>');
}

function salvarCategoriasEstoque(){
  var e=estoqueDados();
  e.categorias.forEach(function(c){
    var el=document.getElementById('est-cat-'+c.id);
    var nome=el?el.value.trim():'';
    if(nome&&nome!==c.nome)c.nome=nome;
  });
  var nova=document.getElementById('est-cat-nova');
  if(nova&&nova.value.trim())e.categorias.push({id:'cat-'+genId(),nome:nova.value.trim()});
  saveDB();closeModal();renderEstoque();showToast('🗂️ Categorias salvas.');
}

function apagarCategoriaEstoque(id){
  var e=estoqueDados(),c=estoqueCategoria(id);if(!c)return;
  var n=e.pecas.filter(function(p){return p.cat===id;}).length;
  if(n){showToast('⚠️ Essa categoria tem '+n+' peça(s). Mude as peças de categoria antes.');return;}
  if(!confirm('Apagar a categoria "'+c.nome+'"?'))return;
  e.categorias=e.categorias.filter(function(x){return x.id!==id;});
  if(_estCatFiltro===id)_estCatFiltro='todas';
  saveDB();abrirCategoriasEstoque();renderEstoque();
}
