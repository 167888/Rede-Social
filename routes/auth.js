const router = require('express').Router();
const User = require('../models/User');

const MATRICULA_RE = /^[A-Za-z]{0,4}\d{5,12}$/;

// Em desenvolvimento, aceite qualquer email. Em produção, mude para true.
const VALIDAR_EMAIL_SENAI = process.env.NODE_ENV === 'production';

router.post('/cadastro', async (req, res) => {
  try {
    const { nome, username, email, senha, matricula, curso, turma, unidade, tipo, anoIngresso } = req.body;

    if (VALIDAR_EMAIL_SENAI && !User.isDominioSenai(email))
      return res.status(403).json({ erro: 'Use seu email institucional SENAI (@sp.senai.br, @aluno.senai.br…)' });

    if (!MATRICULA_RE.test(matricula?.trim()))
      return res.status(400).json({ erro: 'Matrícula inválida (ex: 12345678 ou SP12345678)' });

    const existe = await User.findOne({ $or: [{ email }, { username: username.toLowerCase() }, { matricula: matricula.toUpperCase() }] });
    if (existe) {
      if (existe.email === email.toLowerCase()) return res.status(400).json({ erro: 'E-mail já cadastrado' });
      if (existe.username === username.toLowerCase()) return res.status(400).json({ erro: 'Username já em uso' });
      return res.status(400).json({ erro: 'Matrícula já cadastrada' });
    }

    const user = await User.create({ nome, username, email, senha, matricula, curso, turma, unidade, tipo: tipo || 'aluno', anoIngresso, verificado: true });
    req.session.userId = user._id.toString();
    res.json({ ok: true, user: _pub(user) });
  } catch (e) {
    res.status(500).json({ erro: e.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, senha } = req.body;
    if (VALIDAR_EMAIL_SENAI && !User.isDominioSenai(email))
      return res.status(403).json({ erro: 'Acesso exclusivo para usuários SENAI' });

    const user = await User.findOne({ email });
    if (!user || !(await user.verificarSenha(senha)))
      return res.status(401).json({ erro: 'E-mail ou senha incorretos' });

    req.session.userId = user._id.toString();
    res.json({ ok: true, user: _pub(user) });
  } catch (e) {
    res.status(500).json({ erro: e.message });
  }
});

router.post('/logout', (req, res) => {
  req.session.destroy();
  res.json({ ok: true });
});

router.get('/eu', async (req, res) => {
  if (!req.session?.userId) return res.json({ user: null });
  const user = await User.findById(req.session.userId).select('-senha');
  res.json({ user });
});

function _pub(u) {
  return { _id: u._id, nome: u.nome, username: u.username, avatar: u.avatar, matricula: u.matricula, curso: u.curso, turma: u.turma, unidade: u.unidade, tipo: u.tipo, verificado: u.verificado };
}

module.exports = router;