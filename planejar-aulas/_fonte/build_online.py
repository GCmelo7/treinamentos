"""Gera planejar-aulas/index.html (versão online) a partir das fontes do guia offline.

Uso: python3 build_online.py <pasta src do guia> <pasta de saída>
     ex.: python3 build_online.py /mnt/project-files/guia-oficina/src ..

Não muda conteúdo nem layout do guia. Só:
  1. carrega config.js, supabase.min.js e sync.js antes do guia;
  2. espera o login e a sincronização antes de iniciar (boot);
  3. troca o indicador "Salvo neste aparelho" pelo status da conta;
  4. ajusta as 4 frases que diziam "não há login / fica só neste aparelho", que deixariam de ser verdade.
"""
import base64, os, sys

src, out = sys.argv[1], sys.argv[2]
rd = lambda n, m='r': open(os.path.join(src, n), m).read()

css = rd('style.css').replace('{{FONT}}', base64.b64encode(rd('jak.woff2', 'rb')).decode()) \
                     .replace('{{HERO}}', base64.b64encode(rd('hero.webp', 'rb')).decode())
js = rd('app.js')
shell = rd('shell.html')

def rep(s, a, b, label):
    n = s.count(a)
    if n != 1:
        sys.exit(f'ERRO: trecho "{label}" encontrado {n} vezes (esperado 1). O guia mudou; revise build_online.py.')
    return s.replace(a, b)

# 2. boot espera a sincronização
js = rep(js, "boot();\n})();", "(window.GuiaSync?window.GuiaSync.onReady(boot):boot());\n})();", 'boot')
# expõe sheet/toast para o botão "Minha conta"
js = rep(js, "window.__guia={get S(){return S},render,P,", "window.__guia={get S(){return S},render,P,sheet,closeSheet,toast,", '__guia')
# crédito "Plataforma desenvolvida por Gabriel Melo" no fim do índice lateral
js = rep(js, "'</nav>';$('#dnav').innerHTML=navHTML();", "'</nav>'+(window.GuiaSync&&window.GuiaSync.credit?window.GuiaSync.credit():'');$('#dnav').innerHTML=navHTML();", 'updNav')
# 3. indicador de salvamento
js = rep(js, "function showSave(){const el=$('#save');", "function showSave(){if(window.GuiaSync&&window.GuiaSync.on){window.GuiaSync.paint();return}const el=$('#save');", 'showSave')
# 4. frases sobre privacidade e armazenamento
js = rep(js,
  'Seus dados ficam com você</h3><p style="margin:0">Tudo o que você escreve fica salvo só neste aparelho, neste navegador. Não há login e nada é enviado para ninguém. Para levar para outro aparelho, use <a href="#planos" style="color:var(--lime)">Meus planejamentos → Exportar</a>. Funciona sem internet.</p>',
  'Seus dados, sua conta</h3><p style="margin:0">Tudo o que você escreve é salvo automaticamente na sua conta e neste aparelho. Entre de outro celular ou computador e continue de onde parou. Sem internet, o guia segue salvando no aparelho e envia quando a conexão voltar. A sua instituição e o facilitador da oficina podem consultá-los sempre que quiserem. Não registre nomes ou dados de alunos.</p>',
  'card privacidade')
js = rep(js, 'Fica salvo só neste aparelho. Você pode criar', 'Fica salvo na sua conta. Você pode criar', 'hint inicio')
js = rep(js, 'Fica salvo neste aparelho e entra sozinho', 'Fica salvo na sua conta e entra sozinho', 'contexto')
js = rep(js, 'Tudo fica salvo neste aparelho.', 'Tudo fica salvo na sua conta.', 'planos')

# 1. scripts da versão online
shell = rep(shell, '<style>{{CSS}}</style>',
  '<meta name="robots" content="noindex">\n<style>{{CSS}}</style>\n'
  '<script src="config.js?v=2"></script>\n<script src="supabase.min.js?v=2"></script>\n<script src="sync.js?v=2"></script>', 'head')

html = shell.replace('{{CSS}}', css).replace('{{JS}}', js.replace('</script', '<\\/script'))
open(os.path.join(out, 'index.html'), 'w').write(html)
print('index.html', len(html), 'bytes')
