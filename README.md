# API REST de Gerenciamento de Veículos

Backend em **Node.js + Express + Knex** com banco **PostgreSQL (Neon)**, para cadastrar, consultar, atualizar e remover veículos de uma montadora (CRUD).

Disciplina: Programação cliente/servidor — Prof. Henique Barbosa (FAETERJ).
Nome do aluno: Yasmin Sanglard Xavier 

## Tecnologias

- Node.js
- Express
- Knex (query builder) + `pg`
- dotenv
- cors
- bcrypt (hash de senha) — Etapa 2
- jsonwebtoken (JWT) — Etapa 2

## Etapa 2 — Autenticação e proteção de rotas

Nesta etapa a API passou a exigir autenticação para alterar dados:

- Cadastro de usuários com senha criptografada (`bcrypt.hash(senha, 10)`).
- Login com emissão de token JWT (`jwt.sign`), com expiração definida em `JWT_EXPIRES_IN`.
- Middleware `src/middlewares/auth.js`, que valida o token (`jwt.verify`) e protege `POST`, `PUT` e `DELETE` de `/veiculos`.
- As rotas `GET` continuam públicas.
- O segredo do JWT fica na variável de ambiente `JWT_SECRET` (nunca no código).

## Estrutura do projeto

```
├── server.js                       # Inicializa o Express
├── knexfile.js                     # Configuração do Knex (client pg, SSL, migrations)
├── .env                            # Variáveis de ambiente (NÃO versionado)
├── .env.example                    # Modelo do .env (sem valores reais)
└── src
    ├── routes.js                   # Rotas (públicas e protegidas)
    ├── controllers
    │   ├── controllerVeiculos.js   # CRUD de veículos
    │   └── controllerUsuarios.js   # Cadastro (createUser) e login (authUser)
    ├── middlewares
    │   └── auth.js                 # Validação do token JWT
    └── database
        ├── db.js                   # Instância do Knex (acesso a dados)
        ├── usuarios.sql            # Script SQL da tabela usuarios (alternativa)
        └── migrations
            └── 20261128000000_create_usuarios.js
```

## Como executar

1. Instale as dependências:

   ```bash
   npm install
   ```

2. Crie o arquivo `.env` na raiz (use o `.env.example` como modelo):

   ```
   DATABASE_URL='postgresql://usuario:senha@host/banco?sslmode=require&channel_binding=require'
   JWT_SECRET=um-texto-longo-aleatorio-e-dificil-de-adivinhar
   JWT_EXPIRES_IN=1h
   PORT=3000
   ```

   Dica para gerar um segredo forte:

   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

3. Crie a tabela `usuarios` (uma das opções):

   ```bash
   npm run migrate
   ```

   ou rode o script `src/database/usuarios.sql` no SQL Editor do Neon.

4. Inicie o servidor:

   ```bash
   npm run dev     # desenvolvimento (reinicia ao salvar)
   npm start       # produção
   ```

O servidor sobe em `http://localhost:3000` (ou na porta definida em `PORT`).

## Banco de dados

Tabela `usuarios` (Etapa 2):

| Coluna | Tipo | Restrições |
|---|---|---|
| id | SERIAL | PRIMARY KEY |
| nome | VARCHAR(100) | NOT NULL |
| email | VARCHAR(150) | NOT NULL, UNIQUE |
| senha | VARCHAR(100) | NOT NULL (guarda apenas o hash bcrypt, 60 caracteres) |
| level | INT | NOT NULL, DEFAULT 1 (1 = comum, 2 = administrador) |

Tabela `veiculos` (banco `banco`, no Neon):

| Coluna | Tipo | Restrições |
|---|---|---|
| id | SERIAL | PRIMARY KEY |
| modelo | VARCHAR(100) | NOT NULL |
| tipo_propulsao | tipo_propulsao_enum | NOT NULL |
| ano_modelo | SMALLINT | NOT NULL |
| autonomia_km | INT | opcional |
| capacidade_bateria_kwh | DECIMAL(6,2) | opcional |
| preco_base | DECIMAL(10,2) | NOT NULL |
| status_producao | status_producao_enum | NOT NULL, DEFAULT 'em_producao' |

Para consultar os valores válidos dos enums, rode no SQL Editor do Neon:

```sql
SELECT enum_range(NULL::tipo_propulsao_enum);
SELECT enum_range(NULL::status_producao_enum);
```

## Rotas

| Método | Rota | Acesso | Descrição | Sucesso | Erros |
|---|---|---|---|---|---|
| POST | /usuarios | Público | Cadastra usuário (senha com hash) | 201 + `id, nome, email, level` | 400, 409 (e-mail já cadastrado) |
| POST | /login | Público | Valida e-mail/senha e devolve token JWT | 200 + `token` | 400, 401 (credenciais inválidas) |
| GET | /veiculos | Público | Lista todos | 200 + array | 500 |
| GET | /veiculos/:id | Público | Busca por id | 200 + objeto | 400 (id inválido), 404 |
| POST | /veiculos | **Protegido** | Cadastra | 201 + veículo criado | 401, 400 (dados inválidos) |
| PUT | /veiculos/:id | **Protegido** | Atualiza | 200 + veículo atualizado | 401, 400, 404 |
| DELETE | /veiculos/:id | **Protegido** | Remove | 204 (sem conteúdo) | 401, 400 (id inválido), 404 |

Nas rotas protegidas é obrigatório enviar o cabeçalho:

```
Authorization: Bearer <token>
```

### Cadastro de usuário — `POST /usuarios`

```json
{ "nome": "Maria Silva", "email": "maria@email.com", "senha": "123456" }
```

- `nome`, `email` e `senha` são obrigatórios; a senha precisa ter pelo menos 6 caracteres (senão `400`).
- `level` é opcional (padrão `1`; aceita `1` ou `2`).
- A senha é gravada apenas como hash (`bcrypt.hash(senha, 10)`); a resposta nunca devolve a senha nem o hash.
- E-mail já cadastrado → `409`.

Resposta `201`:

```json
{ "id": 1, "nome": "Maria Silva", "email": "maria@email.com", "level": 1 }
```

### Login — `POST /login`

```json
{ "email": "maria@email.com", "senha": "123456" }
```

- Falta de `email` ou `senha` → `400`.
- E-mail inexistente **ou** senha incorreta → mesmo `401` com `"Credenciais inválidas"` (não revela se o e-mail existe).
- Sucesso → `200`. O payload do token contém `id`, `nome` e `level`; a expiração vem de `JWT_EXPIRES_IN`.

```json
{ "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...", "mensagem": "Autenticação realizada com sucesso" }
```

### Middleware de autenticação — `src/middlewares/auth.js`

1. Lê o cabeçalho `Authorization` no formato `Bearer <token>`.
2. Sem cabeçalho ou formato errado → `401 "Token não informado"`.
3. Valida com `jwt.verify(token, process.env.JWT_SECRET)`.
4. Token inválido, adulterado ou expirado → `401 "Token inválido ou expirado"`.
5. Token válido → salva os dados em `req.usuario` e chama `next()`.

É aplicado apenas em `POST`, `PUT` e `DELETE` de `/veiculos`, como segundo argumento da rota:

```js
router.post('/veiculos', auth, controllerVeiculos.criar);
```

### Corpo de POST e PUT

```json
{
  "modelo": "Modelo Exemplo",
  "tipo_propulsao": "hibrido",
  "ano_modelo": 2026,
  "autonomia_km": 450,
  "capacidade_bateria_kwh": 75.50,
  "preco_base": 189900.00,
  "status_producao": "em_producao"
}
```

- Obrigatórios: `modelo`, `tipo_propulsao`, `ano_modelo`, `preco_base`.
- Opcionais: `autonomia_km`, `capacidade_bateria_kwh` (aceitam nulo) e `status_producao` (se omitido, vale o padrão `em_producao`).
- No PUT, o corpo deve conter todos os campos obrigatórios.

### Validações e códigos HTTP

- `401`: token ausente, mal formatado, inválido ou expirado (rotas protegidas) ou credenciais inválidas (login).
- `409`: e-mail já cadastrado.
- `400`: campo obrigatório ausente, tipo inválido, id não numérico, JSON malformado ou valor fora do enum.
- `404`: id inexistente em GET, PUT e DELETE.
- `500`: erro inesperado do servidor.

Todas as consultas usam o Knex (`select`, `insert`, `update`, `del`), sem concatenar valores em SQL.

## Testes — Etapa 2 (autenticação)

Fluxo: cadastrar usuário → fazer login → copiar o `token` → enviar em **Headers** como `Authorization: Bearer <token>` (no Thunder Client também dá para usar a aba **Auth → Bearer**).

| # | Cenário | Requisição | Esperado |
|---|---|---|---|
| A1 | Cadastrar usuário (sucesso) | `POST /usuarios` com nome, email e senha | 201 + `id, nome, email, level` (sem senha) |
| A2 | Cadastrar sem campo obrigatório | `POST /usuarios` sem `senha` | 400 |
| A3 | Senha curta | `POST /usuarios` com `senha: "123"` | 400 |
| A4 | E-mail duplicado | `POST /usuarios` repetindo o e-mail do A1 | 409 |
| A5 | Login (sucesso) | `POST /login` com e-mail e senha corretos | 200 + `token` |
| A6 | Login sem campos | `POST /login` sem `senha` | 400 |
| A7 | Login com senha errada | `POST /login` com senha incorreta | 401 "Credenciais inválidas" |
| A8 | Login com e-mail inexistente | `POST /login` com e-mail não cadastrado | 401 "Credenciais inválidas" (mesma resposta do A7) |
| A9 | Rota protegida sem token | `POST /veiculos` sem `Authorization` | 401 "Token não informado" |
| A10 | Token mal formatado | `POST /veiculos` com `Authorization: abc123` | 401 "Token não informado" |
| A11 | Token inválido/adulterado | `POST /veiculos` com `Authorization: Bearer xyz` | 401 "Token inválido ou expirado" |
| A12 | POST com token válido | `POST /veiculos` com `Bearer <token>` | 201 |
| A13 | PUT com token válido | `PUT /veiculos/:id` com `Bearer <token>` | 200 |
| A14 | DELETE com token válido | `DELETE /veiculos/:id` com `Bearer <token>` | 204 |
| A15 | GET continua público | `GET /veiculos` sem token | 200 |
| A16 | Senha guardada como hash | `SELECT email, senha FROM usuarios;` no Neon | coluna `senha` começa com `$2b$10$` |

### Resultados — Etapa 2

<!-- Salve os prints em prints/etapa2/ com estes nomes -->

![A1 - cadastro 201](prints/etapa2/a01-usuario-cadastro-201.png)
![A2 - cadastro sem senha 400](prints/etapa2/a02-usuario-sem-senha-400.png)
![A3 - senha curta 400](prints/etapa2/a03-usuario-senha-curta-400.png)
![A4 - e-mail duplicado 409](prints/etapa2/a04-usuario-email-duplicado-409.png)
![A5 - login 200](prints/etapa2/a05-login-sucesso-200.png)
![A6 - login sem campos 400](prints/etapa2/a06-login-sem-campos-400.png)
![A7 - senha errada 401](prints/etapa2/a07-login-senha-errada-401.png)
![A8 - e-mail inexistente 401](prints/etapa2/a08-login-email-inexistente-401.png)
![A9 - sem token 401](prints/etapa2/a09-post-sem-token-401.png)
![A10 - token mal formatado 401](prints/etapa2/a10-post-token-mal-formatado-401.png)
![A11 - token inválido 401](prints/etapa2/a11-post-token-invalido-401.png)
![A12 - POST com token 201](prints/etapa2/a12-post-com-token-201.png)
![A13 - PUT com token 200](prints/etapa2/a13-put-com-token-200.png)
![A14 - DELETE com token 204](prints/etapa2/a14-delete-com-token-204.png)
![A15 - GET público 200](prints/etapa2/a15-get-publico-200.png)
![A16 - hash no banco](prints/etapa2/a16-senha-hash-banco.png)

## Testes — Etapa 1 (CRUD de veículos, Thunder Client)

Testes feitos com o Thunder Client, usando o banco do enunciado. A partir da Etapa 2, os testes de `POST`, `PUT` e `DELETE` precisam do cabeçalho `Authorization: Bearer <token>`.

| # | Cenário | Requisição | Esperado |
|---|---|---|---|
| 1 | Listar (sucesso) | `GET /veiculos` | 200 + array |
| 2 | Cadastrar (sucesso) | `POST /veiculos` com corpo completo | 201 + objeto com `id` |
| 3 | Cadastrar sem status | `POST /veiculos` sem `status_producao` | 201 + `status_producao: "em_producao"` |
| 4 | Cadastrar (erro) | `POST /veiculos` sem `modelo` | 400 |
| 5 | Cadastrar enum inválido | `POST /veiculos` com `tipo_propulsao: "xyz"` | 400 |
| 6 | Buscar por id (sucesso) | `GET /veiculos/9` (id existente) | 200 + objeto |
| 7 | Buscar por id (erro) | `GET /veiculos/9999` | 404 |
| 8 | Atualizar (sucesso) | `PUT /veiculos/:id` com corpo completo | 200 + objeto atualizado |
| 9 | Atualizar (erro) | `PUT /veiculos/9999` | 404 |
| 10 | Remover (sucesso) | `DELETE /veiculos/:id` | 204 |
| 11 | Remover (erro) | `DELETE /veiculos/9999` | 404 |
| 12 | Id inválido | `GET /veiculos/abc` | 400 |

### Resultados

### GET /veiculos
![GET lista - 200](prints/01-get-lista-200.png)

### GET /veiculos/:id
![GET por id - 200](prints/02-get-id-200.png)
![GET id inexistente - 404](prints/03-get-id-inexistente-404.png)
![GET id inválido - 400](prints/04-get-id-invalido-400.png)

### POST /veiculos
![POST sucesso - 201](prints/05-post-sucesso-201.png)
![POST sem modelo - 400](prints/06-post-sem-modelo-400.png)
![POST enum inválido - 400](prints/07-post-enum-invalido-400.png)

### PUT /veiculos/:id
![PUT sucesso - 200](prints/08-put-sucesso-200.png)
![PUT id inexistente - 404](prints/09-put-inexistente-404.png)

### DELETE /veiculos/:id
![DELETE sucesso - 204](prints/10-delete-sucesso-204.png)
![DELETE id inexistente - 404](prints/11-delete-inexistente-404.png)

## Observações

- O arquivo `.env` contém credenciais e o `JWT_SECRET`; está no `.gitignore` e não deve ser enviado ao GitHub. A pasta `node_modules` também é ignorada.
- O `.env.example` traz apenas os nomes das variáveis, sem valores reais.
- Nenhum segredo aparece no código-fonte: o servidor não inicia se `JWT_SECRET` não estiver definido.
