# TECAT — Tenda Espírita Caboclo Arranca Toco

Web App oficial da **Tenda Espírita Caboclo Arranca Toco (TECAT)** para divulgação da agenda de giras doutrinárias, fundamentos de Umbanda Sagrada, didática dos orixás, aniversariantes e canal transparente de doações voluntárias via PIX, com estrita governança e conformidade à **Lei Geral de Proteção de Dados (Lei Federal nº 13.709/2018 - LGPD)**.

---

## 🏛️ Arquitetura do Sistema

O projeto é desacoplado em duas camadas independentes:

```
tecat/
├── docs/                      # Frontend estático hospedado no GitHub Pages
│   ├── index.html             # Aplicação SPA principal responsiva (mobile-first)
│   ├── privacidade.html       # Política de Privacidade oficial da TECAT (v1.0)
│   ├── termos.html            # Termos de Uso e Convivência Digital (v1.0)
│   ├── 404.html               # Página amigável de erro 404
│   ├── manifest.webmanifest   # Manifesto PWA para instalação como Web App
│   └── assets/
│       ├── css/
│       │   └── style.css      # Folha de estilo institucional (verde #0f382d e dourado #c59b27)
│       ├── js/
│       │   ├── config.js      # Configurações globais, URLs e versionamento de regras
│       │   ├── api.js         # Cliente HTTP (fetch, timeout de 20s, retries e bypass de CORS)
│       │   ├── app.js         # Lógica da área pública, login, portal, carrossel e consentimentos
│       │   └── gestao.js      # Painel administrativo protegido por token de sessão
│       └── img/
│           ├── logo.jpg       # Brasão oficial da TECAT
│           ├── favicon.svg    # Favicon vetorial
│           ├── icon-192.png   # Ícone PWA 192x192
│           ├── icon-512.png   # Ícone PWA 512x512
│           └── og-image.jpg   # Imagem Open Graph 1200x630 para redes sociais
├── apps-script/               # Backend Serverless no Google Apps Script
│   ├── Code.gs                # API REST JSON com doPost/doGet e LockService
│   └── appsscript.json        # Manifesto do projeto Apps Script (V8, America/Sao_Paulo)
├── .gitignore
└── README.md
```

---

## 🔒 Segurança e LGPD

1. **API Whitelist**: O backend possui lista branca rigorosa de ações permitidas (`ACOES`). Requisições não autorizadas são bloqueadas imediatamente.
2. **Sem preflight de CORS**: O cliente `api.js` utiliza requisições POST com header `Content-Type: text/plain;charset=utf-8`, permitindo comunicação direta do GitHub Pages com o Google Apps Script sem bloqueios de CORS.
3. **Proteção Administrativa**: O token da gestão é efêmero e gerado via `Utilities.getUuid()`, com validação em cache de 60 minutos e armazenamento estrito em `sessionStorage` no navegador (sendo destruído ao fechar a aba).
4. **Trilha de Auditoria**: Cada consentimento, recusa ou exclusão é registrado de forma indelével na aba `HistoricoAceites` da planilha Google vinculada.
5. **Rate Limiting**: Bloqueio temporário de força bruta na senha da gestão e cota de disparo de códigos de segurança por hora.

---

## 🚀 Como Publicar

### 1. Backend (Google Apps Script)
1. Crie ou acesse o projeto vinculado à planilha no Google Apps Script.
2. Cole o conteúdo de `apps-script/Code.gs` e substitua o `apps-script/appsscript.json`.
3. Clique em **Implantar > Nova Implantação**:
   - Tipo: **App da Web**;
   - Executar como: **Eu (seu e-mail)**;
   - Quem tem acesso: **Qualquer pessoa (mesmo anônima)**.
4. Copie a **URL do App da Web** gerada (`https://script.google.com/macros/s/.../exec`).

### 2. Frontend (GitHub Pages)
1. No arquivo `docs/assets/js/config.js`, cole a URL do App da Web na constante `API_URL`.
2. Faça commit e push para o repositório GitHub.
3. No repositório, acesse **Settings > Pages**:
   - Source: **Deploy from a branch**;
   - Branch: `main` (ou `master`);
   - Folder: `/docs`.
4. Clique em **Save**. O site estará disponível em `https://<seu-usuario>.github.io/tecat/`.
