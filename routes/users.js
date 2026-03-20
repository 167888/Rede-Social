const router = require('express').Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const User = require('../models/User');
const Post = require('../models/Post');
const auth = require('../middleware/auth');

const storage = multer.diskStorage({
  destination: (_, __, cb) => { fs.mkdirSync('public/uploads/avatars', { recursive: true }); cb(null, 'public/uploads/avatars'); },
  filename: (req, f, cb) => cb(null, `av-${req.session.userId}${path.extname(f.originalname)}`)
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

// Perfil por username
router.get('/:username', auth, async (req, res) => {
  const user = await User.findOne({ username: req.params.username }).select('-senha').populate('seguidores', 'username avatar').populate('seguindo', 'username avatar');
  if (!user) return res.status(404).json({ erro: 'Usuário não encontrado' });
  const posts = await Post.find({ autor: user._id }).sort({ criadoEm: -1 });
  const seguindo = user.seguidores.some(f => f._id.toString() === req.session.userId);
  const sou = user._id.toString() === req.session.userId;
  res.json({ user, posts, seguindo, sou });
});

// Seguir/Desseguir
router.post('/:id/seguir', auth, async (req, res) => {
  if (req.params.id === req.session.userId) return res.status(400).json({ erro: 'Ação inválida' });
  const alvo = await User.findById(req.params.id);
  const eu = await User.findById(req.session.userId);
  const jaSigo = alvo.seguidores.includes(req.session.userId);
  if (jaSigo) { alvo.seguidores.pull(req.session.userId); eu.seguindo.pull(req.params.id); }
  else { alvo.seguidores.push(req.session.userId); eu.seguindo.push(req.params.id); }
  await Promise.all([alvo.save(), eu.save()]);
  res.json({ seguindo: !jaSigo, total: alvo.seguidores.length });
});

// Editar perfil
router.put('/perfil/editar', auth, upload.single('avatar'), async (req, res) => {
  const upd = { nome: req.body.nome, bio: req.body.bio };
  if (req.file) upd.avatar = `/uploads/avatars/${req.file.filename}`;
  const user = await User.findByIdAndUpdate(req.session.userId, upd, { new: true }).select('-senha');
  res.json({ ok: true, user });
});

// Buscar
router.get('/busca/q', auth, async (req, res) => {
  const { q } = req.query;
  if (!q || q.length < 2) return res.json({ users: [] });
  const users = await User.find({
    $or: [{ username: { $regex: q, $options: 'i' } }, { nome: { $regex: q, $options: 'i' } }, { curso: { $regex: q, $options: 'i' } }]
  }).select('nome username avatar verificado tipo curso turma').limit(15);
  res.json({ users });
});

// Sugestões
router.get('/sugestoes/lista', auth, async (req, res) => {
  const eu = await User.findById(req.session.userId);
  const users = await User.find({ _id: { $nin: [...eu.seguindo, eu._id] } })
    .select('nome username avatar verificado tipo curso seguidores').limit(8);
  res.json({ users });
});

module.exports = router;
