# Frontend — Interface OncoCheck ML (HTML5 + CSS3 + Vanilla JS + Nginx)

Interface web responsiva desenvolvida sem frameworks externos para envio dos 6 parâmetros celulares, visualização imediata do diagnóstico (**Maligno = 1** / **Benigno = 0**) e gerenciamento completo do histórico de avaliações salvas com filtros e paginação server-side.

> **Aviso:** Interface educacional. Não constitui ferramenta de diagnóstico médico.

---

## Arquitetura do Frontend

```mermaid
flowchart LR
    subgraph Browser["Navegador do Usuário"]
        HTML[index.html - Formulário, Tabela e Paginação]
        CSS[style.css - Layout Responsivo e Badges]
        JS[app.js - Estado, Filtros Server-Side e Fetch API]
        HTML --- CSS
        HTML --- JS
    end

    subgraph Container["Container front (Nginx Alpine :5500 -> :80)"]
        STATIC[Arquivos Estáticos /usr/share/nginx/html]
        PROXY[Proxy Reverso /api/* -> http://back:8000/api/*]
    end

    JS -->|GET / POST / PUT / DELETE| PROXY
    Browser -->|GET /| STATIC
    PROXY <--> BACK[FastAPI Backend :8000]
```

---

## Como o Frontend foi Construído

1. **Estrutura Semântica (`index.html`):**
   * Formulário único que alterna dinamicamente entre **Nova Avaliação** (`POST`) e **Editar Avaliação Salva** (`PUT`).
   * Painel de histórico com barra de filtros combinados (busca por nome + filtro por diagnóstico), tabela responsiva com rolagem horizontal e controles de paginação (**Anterior / Próxima**).

2. **Estilização e Feedback Visual (`style.css`):**
   * Paleta clínica limpa com destaque visual imediato para resultados **Maligno** (vermelho) e **Benigno** (azul).
   * Indicação visual clara do modo de edição (borda azul no formulário, badge com o ID editado e destaque na linha da tabela).

3. **Lógica de Aplicação (`app.js`):**
   * **Detecção automática de ambiente:** se aberto via VS Code Live Server (`127.0.0.1:5500`), aponta para `http://127.0.0.1:8000`; quando servido pelo Nginx no Docker (`localhost:5500`), usa caminhos relativos `/api/*` via proxy reverso.
   * **Filtros e paginação server-side:** envia `nome`, `diagnostico`, `limit` e `offset` diretamente na query string de `GET /api/avaliacoes` com *debounce* na digitação, garantindo desempenho mesmo com milhares de registros.
   * **Resiliência na inicialização:** realiza retentativas automáticas em caso de indisponibilidade temporária e exibe a mensagem amigável *"Não foi encontrado nenhum registro na base de dados."* quando o banco ainda está vazio.

4. **Servidor Web e Proxy (`nginx.conf` e `Dockerfile`):**
   * Imagem leve `nginx:alpine` que serve os arquivos estáticos na porta `80` (mapeada para `5500`) e encaminha `/api/`, `/docs` e `/openapi.json` para o container `back:8000`.

---

## Passo a Passo para Iniciar pela Primeira Vez

### Opção A — Rodando com Docker (Recomendado)
1. Certifique-se de que o Docker Desktop está aberto.
2. Na **pasta raiz** do projeto, execute:
   ```bash
   docker compose up -d --build
   ```
3. Abra `http://localhost:5500` no navegador.
4. Preencha o nome e os 6 parâmetros (exemplo Maligno: `14.5`, `0.085`, `95.0`, `650.0`, `25.5`, `0.16`) e clique em **Finalizar avaliação**.
5. O resultado será exibido no alerta colorido e salvo automaticamente na tabela de histórico, onde você pode filtrar, paginar, editar ou excluir.

### Opção B — Rodando Localmente (sem Docker)
1. Primeiro, inicie o backend na porta `8000` (conforme o passo a passo em `back/README.md`).
2. Abra a pasta `front/` no VS Code.
3. Clique com o botão direito em `front/index.html` e selecione **Open with Live Server** (ou execute `python -m http.server 5500` dentro da pasta `front/`).
4. Acesse `http://127.0.0.1:5500/front/index.html` (Live Server) ou `http://127.0.0.1:5500` (`http.server`).
