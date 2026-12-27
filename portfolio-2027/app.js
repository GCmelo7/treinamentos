{
const $=s=>document.querySelector(s), esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const ic=n=>`<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;
if(navigator.userAgentData&&CSS.supports('backdrop-filter','blur(1px)'))document.documentElement.classList.add('liq');
const AREAS={ia:['Inteligência artificial','#FF6B00'],gestao:['Gestão e projetos','#1B1030'],inovacao:['Inovação','#2230E8'],marketing:['Marketing','#E5326B'],vendas:['Vendas','#0E9C8A'],educacao:['Educação','#F2B200']};
const TUDO=[...TREINOS.map(t=>({...t,tipo:'Treinamento'})),...SOLUCOES], por=s=>TUDO.find(x=>x.slug===s);

/* Lista escolhida */
let sel=[];try{sel=(JSON.parse(localStorage.getItem('pf27'))||[]).filter(por)}catch{}
const guarda=()=>{try{localStorage.setItem('pf27',JSON.stringify(sel))}catch{}};
const troca=s=>{sel=sel.includes(s)?sel.filter(x=>x!==s):[...sel,s];guarda();pintaSel()};
function pintaSel(){
  $('#cont').hidden=!sel.length;$('#cont').textContent=sel.length;
  $('#sel').innerHTML=sel.length?sel.map(s=>`<li>${esc(por(s).titulo)}<button type="button" data-tira="${s}" aria-label="Tirar ${esc(por(s).titulo)}">${ic('x')}</button></li>`).join(''):'<li class="v">Ainda vazia. Use o + nos cartões para guardar o que interessa.</li>';
  document.querySelectorAll('[data-add]').forEach(b=>{const on=sel.includes(b.dataset.add);b.setAttribute('aria-pressed',on);
    if(b.classList.contains('add'))b.innerHTML=ic(on?'ok':'mais');else b.textContent=on?'Na sua lista':'Guardar na lista'});
}

/* Recomendação */
const PERG=[
 ['quem','Quem vai participar?',[['equipe','Equipes'],['lider','Lideranças'],['vendas','Vendas e atendimento'],['mkt','Marketing'],['escola','Educadores'],['dono','Sou dono do negócio']]],
 ['dor','O que mais incomoda hoje?',[['solto','Cada um usa IA do seu jeito'],['tempo','Tempo perdido em tarefa manual'],['decisao','Decisão sem dado'],['venda','Venda abaixo do esperado'],['ideia','Ideia que não sai do papel']]],
 ['ritmo','Qual o tamanho do passo?',[['curto','Só abrir o assunto'],['treino','Treinar a turma'],['fundo','Mudar o jeito de trabalhar']]]];
const W={
 'palestra-ia-com-criterio':{equipe:2,lider:1,solto:3,curto:9},'ia-na-pratica':{equipe:5,solto:4,tempo:5,treino:5,curto:2},'ia-responsavel':{equipe:3,lider:2,solto:6,treino:3,curto:2},
 'ia-para-gestores':{lider:6,decisao:5,treino:4,solto:1},'ia-processos':{equipe:3,lider:2,tempo:6,treino:4,fundo:2},'agentes-e-automacao':{lider:2,tempo:4,treino:3,fundo:2},
 'design-thinking-ia':{equipe:2,ideia:5,treino:3},'inovacao-mvp-experimentos':{lider:2,ideia:6,treino:4},'gestao-de-projetos':{equipe:5,ideia:5,tempo:2,treino:4},'business-design-ia':{dono:3,ideia:5,treino:2},
 'indicadores-dashboards':{equipe:3,lider:3,decisao:7,treino:4},'cenarios-estrategicos':{lider:4,decisao:3,treino:2},
 'marketing-estrategico-ia':{mkt:7,venda:2,decisao:1,treino:4},'conteudo-copy-campanhas':{mkt:7,solto:3,tempo:3,treino:3},'growth-funis-conversao':{mkt:5,venda:5,treino:3},'seo-aeo-presenca-digital':{mkt:5,venda:2,treino:2},
 'alta-performance-comercial':{vendas:7,venda:6,treino:4,fundo:2},'vendas-consultivas-ia':{vendas:5,venda:5,treino:3},'prospeccao-inteligente':{vendas:5,venda:4,tempo:3,treino:2},'funil-comercial-data-driven':{vendas:4,decisao:5,venda:3,treino:3},'atendimento-follow-up-experiencia':{vendas:5,tempo:3,solto:2,treino:3},
 'planejar-aulas-como-designer':{escola:16,treino:2},'missao-2030':{lider:7,ideia:3,fundo:7},'empresa-ia-em-acao':{equipe:4,lider:3,solto:5,fundo:7},
 'raio-x-de-ia':{dono:4,lider:3,tempo:3,solto:2,decisao:2,curto:5,fundo:1},'transformacao-com-ia':{lider:3,tempo:5,decisao:2,fundo:8},
 'agente-no-negocio':{dono:9,tempo:4,solto:2,treino:5},'plano-de-crescimento':{dono:7,venda:6,decisao:3,fundo:5},'projeto-rota':{dono:4,ideia:5,fundo:2}};
const faltam=Object.keys(W).filter(s=>!por(s));if(faltam.length)console.error('Endereço sem conteúdo',faltam);
const SO_DONO=['agente-no-negocio','plano-de-crescimento','projeto-rota'];
const R={quem:'equipe',dor:'solto',ritmo:'treino'};
function quiz(){
  $('#quiz').innerHTML=PERG.map(([k,t,o])=>`<fieldset><legend>${t}</legend><div class="op">${o.map(([v,l])=>`<button type="button" class="chip" data-k="${k}" data-v="${v}" aria-pressed="${R[k]===v}">${l}</button>`).join('')}</div></fieldset>`).join('');
  const r=Object.entries(W).filter(([s])=>por(s)&&(R.quem==='dono'||!SO_DONO.includes(s))&&(R.quem==='escola'||s!=='planejar-aulas-como-designer'))
    .map(([s,w])=>[s,(w[R.quem]||0)*1.3+(w[R.dor]||0)+(w[R.ritmo]||0)]).sort((a,b)=>b[1]-a[1]).slice(0,3);
  $('#sug').innerHTML=r.map(([s])=>{const p=por(s);return`<button type="button" data-abre="${s}"><small>${p.tipo} · ${p.carga}</small><h3>${esc(p.titulo)}</h3><p>${esc(p.resumo)}</p>${ic('seta')}</button>`}).join('');
}

/* Catálogo */
let area='',q='';const sem=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function catalogo(){
  $('#areas').innerHTML=[['','Todas'],...Object.entries(AREAS).map(([k,v])=>[k,v[0]])].map(([k,l])=>`<button type="button" class="chip" data-area="${k}" aria-pressed="${area===k}">${l}</button>`).join('');
  const L=TREINOS.filter(t=>(!area||t.cat===area)&&sem([t.titulo,t.subtitulo,t.resumo,t.problema,t.publico,t.tags,t.conteudo].join(' ')).includes(sem(q)));
  $('#qtd').textContent=L.length===1?'1 treinamento':`${L.length} treinamentos`;
  $('#cartoes').innerHTML=L.map(t=>`<article class="cartao" style="--c:${AREAS[t.cat][1]}"><span class="area">${AREAS[t.cat][0]}${t.novo?'<span class="novo">Novo no portfólio</span>':''}</span><h3><button type="button" data-abre="${t.slug}">${esc(t.titulo)}</button></h3><p>${esc(t.resumo)}</p><div class="pe"><span>${t.carga}</span><button type="button" class="add" data-add="${t.slug}" aria-label="Guardar ${esc(t.titulo)} na lista"></button></div></article>`).join('')||'<p class="vazio">Nada com essa busca. Tente outra palavra ou volte para todas as áreas.</p>';
  pintaSel();
}

/* Soluções */
$('#progs').innerHTML=['missao-2030','empresa-ia-em-acao'].map(s=>{const p=por(s);return`<article class="vidro prog"><p class="meta">${p.tipo} · ${p.carga}</p><h3>${p.titulo}</h3><p>${p.resumo}</p><ul>${p.conteudo.slice(0,5).map(c=>`<li>${c}</li>`).join('')}</ul><div class="acoes"><button type="button" class="bt bt-ink" data-abre="${s}">Ver o programa</button><button type="button" class="bt bt-linha" data-add="${s}"></button></div></article>`}).join('');
const mini=(s,tag,cls)=>{const p=por(s);return`<${tag} class="${cls}"><b>${p.carga}</b><h3>${p.titulo}</h3><p>${p.resumo}</p><button type="button" class="lk" data-abre="${s}">Ver como funciona</button></${tag}>`};
$('#cons').innerHTML=['raio-x-de-ia','transformacao-com-ia','conselho-de-ia'].map(s=>mini(s,'li','')).join('');
$('#neg').innerHTML=SO_DONO.map(s=>mini(s,'article','mini')).join('');

/* Método */
const M=[['A','Analisar','O que precisa melhorar e por que isso importa?','Entender o problema, o público, o processo e os dados antes de escolher qualquer ferramenta.'],['P','Priorizar','Onde a IA gera mais valor com risco controlado?','Escolher por impacto, frequência, esforço, risco e necessidade de julgamento humano.'],['L','Levar contexto','O que a IA precisa saber para ser útil?','Dar informação, exemplos, restrições e padrão de qualidade. É a diferença entre resposta genérica e resposta que serve.'],['I','Interagir e iterar','Como melhorar essa resposta?','Testar, comparar e refinar, em vez de aceitar a primeira versão.'],['C','Checar','Dá para confiar e usar?','Conferir precisão, fontes, vieses e segurança antes do uso real.'],['A','Adotar','Como isso continua funcionando?','Transformar o teste em rotina, com responsável, padrão e indicador.']];
let m=0;
function metodo(foco){$('#letras').innerHTML=M.map((x,i)=>`<button type="button" role="tab" data-m="${i}" aria-selected="${i===m}" tabindex="${i===m?0:-1}" aria-label="${x[1]}">${x[0]}</button>`).join('');
  $('#etapa').innerHTML=`<h3>${M[m][1]}</h3><div><p class="perg">${M[m][2]}</p><p style="margin-top:10px">${M[m][3]}</p></div>`;if(foco)$('#letras').children[m].focus()}
$('#letras').addEventListener('keydown',e=>{const d={ArrowRight:1,ArrowLeft:-1}[e.key];if(d){e.preventDefault();m=(m+d+6)%6;metodo(1)}});

$('#faq').innerHTML=[
['Precisa já saber usar IA?','Não. Os treinamentos partem do zero e a turma constrói a base junto. Só o de Agentes de IA pede alguma experiência anterior.'],
['Quais ferramentas são usadas?','As que a empresa já libera, como Copilot, Gemini ou ChatGPT. Nenhuma licença paga está incluída. O método continua valendo quando a ferramenta muda.'],
['É presencial ou online?','Os dois, e também híbrido. O presencial rende mais em atividade de grupo. O online funciona bem para times distribuídos e módulos curtos.'],
['O conteúdo muda para a minha empresa?','Sim. Exemplos, exercícios, vocabulário e casos são ajustados ao setor e à maturidade da equipe.'],
['Dá para juntar vários treinamentos?','Dá. Uma trilha comum começa pela base de IA, passa pela aplicação em cada área e termina em projeto. Monte a sua lista aqui e envie como ponto de partida.'],
['Instituições podem levar o portfólio para seus associados?','Sim. A estrutura modular atende federações, associações, universidades corporativas e consultorias parceiras, em turmas abertas ou dentro da empresa.']
].map(([a,b])=>`<details><summary>${a}</summary><p>${b}</p></details>`).join('');

/* Detalhe */
const det=$('#det');
function abre(s,h=1){const p=por(s);if(!p)return;const li=a=>`<ul>${a.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;
  $('#d-in').innerHTML=`<div class="d-top"><div><b>${p.cat?AREAS[p.cat][0]:p.tipo}</b><h2 id="d-t">${esc(p.titulo)}</h2></div><button type="button" class="fx" data-fecha aria-label="Fechar">${ic('x')}</button></div>
  <p style="font-size:19px">${esc(p.subtitulo||p.resumo)}</p>
  <div class="d-meta"><div><b>Duração</b>${esc(p.carga)}</div><div><b>Para quem</b>${esc(p.publico)}</div>${p.melhorUso?`<div><b>Quando faz mais sentido</b>${esc(p.melhorUso)}</div><div><b>Problema que ataca</b>${esc(p.problema)}</div>`:`<div style="grid-column:1/-1"><b>O que fica com a empresa</b>${esc(p.fica)}</div>`}</div>
  <div class="d-col"><div><h3>${p.cat?'Conteúdo':'Como funciona'}</h3>${li(p.conteudo)}</div>${p.atividades?`<div><h3>O que a turma faz</h3>${li(p.atividades)}${p.customizacao.length?`<h3 style="margin-top:24px">O que dá para adaptar</h3>${li(p.customizacao)}`:''}</div>`:''}</div>
  ${p.link?`<p><a href="${p.link}">Ver a metodologia completa da JoInT</a></p>`:''}
  <div class="d-pe"><button type="button" class="bt bt-ink" data-add="${s}"></button><button type="button" class="bt" style="background:var(--lar)" data-conv="${s}">Conversar sobre isso</button></div>`;
  pintaSel();if(!det.open)det.showModal();det.scrollTop=0;if(h)history.replaceState(null,'','#'+s)}
det.addEventListener('close',()=>history.replaceState(null,'',location.pathname+location.search));
det.addEventListener('click',e=>{if(e.target===det)det.close()});

/* Contato: a pessoa revisa e cola a mensagem no Direct */
const texto=()=>{const v=i=>$(i).value.trim(),l=['Oi, Gabriel! Vi o seu Portfólio 2027.'];if(v('#f-nome'))l.push('Nome: '+v('#f-nome'));if(v('#f-emp'))l.push('Empresa: '+v('#f-emp'));if(sel.length)l.push('Tenho interesse em:',...sel.map(s=>'• '+por(s).titulo));if(v('#f-des'))l.push('O que precisa mudar: '+v('#f-des'));return l.join('\n')};
const copia=async()=>{let ok=1;try{await navigator.clipboard.writeText(texto())}catch{ok=0}$('#aviso').textContent=ok?'Mensagem copiada. É só colar no Direct.':'Não deu para copiar sozinho. Escreva direto no Direct.'};
$('#direct').onclick=async()=>{await copia();window.open('https://ig.me/m/gabrielcmelo','_blank','noopener')};
$('#copiar').onclick=copia;
$('#ficha').onsubmit=e=>e.preventDefault();

document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.k){R[d.k]=d.v;quiz();$(`#quiz [data-k="${d.k}"][data-v="${d.v}"]`).focus()}
  else if('area'in d){area=d.area;catalogo();$(`#areas [data-area="${area}"]`).focus({preventScroll:true})}
  else if(d.abre)abre(d.abre);else if(d.add)troca(d.add);else if(d.tira)troca(d.tira);else if(d.m){m=+d.m;metodo(1)}
  else if('fecha'in d)det.close();else if(d.conv){if(!sel.includes(d.conv))troca(d.conv);det.close();$('#contato').scrollIntoView()}});
$('#q').oninput=e=>{q=e.target.value.trim();catalogo()};
const io=new IntersectionObserver(es=>es.forEach(x=>{if(x.isIntersecting)document.querySelectorAll('.doca a').forEach(a=>a.classList.toggle('on',a.hash==='#'+x.target.id))}),{rootMargin:'-45% 0px -50%'});
document.querySelectorAll('main section[id]').forEach(s=>io.observe(s));
quiz();metodo();catalogo();if(por(location.hash.slice(1)))abre(location.hash.slice(1),0);
}
