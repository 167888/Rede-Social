# 🔴 SENAILink — Rede Social para Alunos SENAI

Rede social exclusiva para alunos, professores e funcionários do SENAI.

## Stack
- **Frontend:** HTML5 · CSS3 · JavaScript Vanilla
- **Backend:** Node.js · Express.js
- **Banco de dados:** MongoDB · Mongoose
- **Tempo real:** Socket.IO
- **Upload:** Multer · bcryptjs

## Funcionalidades
- ✅ Autenticação exclusiva por email institucional SENAI
- ✅ Cadastro com matrícula, curso, turma e unidade
- ✅ Feed de posts dos usuários seguidos (scroll infinito)
- ✅ 4 tipos de post: Post, Projeto, Conquista, Evento
- ✅ Curtir e comentar posts
- ✅ Explorar posts com grid visual
- ✅ Busca de alunos por nome, username ou curso
- ✅ Seguir / deixar de seguir
- ✅ Mensagens privadas em tempo real (Socket.IO)
- ✅ Indicador de online e "digitando..."
- ✅ Perfil com card institucional SENAI
- ✅ Editar perfil e foto
- ✅ Design responsivo (mobile + desktop)

## Instalação

```bash
# 1. Entre na pasta
cd senailink

# 2. Instale as dependências
npm install

# 3. Inicie
npm start
# ou com hot-reload:
npm run dev
```

Acesse: **http://localhost:3000**

## Configuração (opcional)

Crie um `.env` na raiz:
```
MONGO_URI=mongodb+srv://user:pass@cluster.mongodb.net/senailink
PORT=3000
```

## Emails aceitos
```
@sp.senai.br
@senai.br
@aluno.senai.br
@estudante.senai.br
```
Adicione mais domínios em `models/User.js`.
