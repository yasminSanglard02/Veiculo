const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const db = require('../database/db');

const TABELA = 'usuarios';
const SALT_ROUNDS = 10;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function textoPreenchido(valor) {
  return typeof valor === 'string' && valor.trim() !== '';
}

// POST /usuarios - cadastra um usuário com a senha criptografada
async function createUser(req, res) {
  const { nome, email, senha, level } = req.body || {};

  if (!textoPreenchido(nome) || !textoPreenchido(email) || !textoPreenchido(senha)) {
    return res.status(400).json({ erro: 'Os campos nome, email e senha são obrigatórios' });
  }
  if (senha.length < 6) {
    return res.status(400).json({ erro: 'A senha deve ter pelo menos 6 caracteres' });
  }
  if (!EMAIL_REGEX.test(email.trim())) {
    return res.status(400).json({ erro: 'E-mail inválido' });
  }
  if (nome.trim().length > 100 || email.trim().length > 150) {
    return res.status(400).json({ erro: 'Nome (máx. 100) ou e-mail (máx. 150) muito longo' });
  }
  if (level !== undefined && level !== 1 && level !== 2) {
    return res.status(400).json({ erro: 'O campo level deve ser 1 (comum) ou 2 (administrador)' });
  }

  const emailNormalizado = email.trim().toLowerCase();

  try {
    const existente = await db(TABELA).where({ email: emailNormalizado }).first();
    if (existente) {
      return res.status(409).json({ erro: 'E-mail já cadastrado' });
    }

    const hash = await bcrypt.hash(senha, SALT_ROUNDS);

    const [usuario] = await db(TABELA)
      .insert({
        nome: nome.trim(),
        email: emailNormalizado,
        senha: hash,
        level: level ?? 1,
      })
      .returning(['id', 'nome', 'email', 'level']);

    return res.status(201).json(usuario);
  } catch (err) {
    // 23505 = unique_violation (cadastro simultâneo com o mesmo e-mail)
    if (err.code === '23505') {
      return res.status(409).json({ erro: 'E-mail já cadastrado' });
    }
    console.error(err);
    return res.status(500).json({ erro: 'Erro interno do servidor' });
  }
}

// POST /login - valida e-mail e senha e devolve um token JWT
async function authUser(req, res) {
  const { email, senha } = req.body || {};

  if (!textoPreenchido(email) || !textoPreenchido(senha)) {
    return res.status(400).json({ erro: 'Os campos email e senha são obrigatórios' });
  }

  try {
    const usuario = await db(TABELA).where({ email: email.trim().toLowerCase() }).first();

    // Mesma resposta para e-mail inexistente e senha incorreta
    const senhaCorreta = usuario ? await bcrypt.compare(senha, usuario.senha) : false;
    if (!senhaCorreta) {
      return res.status(401).json({ erro: 'Credenciais inválidas' });
    }

    const payload = { id: usuario.id, nome: usuario.nome, level: usuario.level };
    const token = jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '1h',
    });

    return res.status(200).json({ token, mensagem: 'Autenticação realizada com sucesso' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ erro: 'Erro interno do servidor' });
  }
}

module.exports = { createUser, authUser };
