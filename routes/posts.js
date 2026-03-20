const router = require('express').Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const Post = require('../models/Post');
const User = require('../models/User');
const auth = require('../middleware/auth');

const storage = multer.diskStorage({
  destination: (_, __, cb) => {
    const d = 'public/uploads/posts';
    fs.mkdirSync(d, { recursive: true });
    cb(null, d);
  },
  filename: (_, f, cb) => cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${path.extname(f.originalname)}`)
});
const upload = multer({ storage, limits: { fileSize: 10 * 1024 * 1024 }, fileFilter: (_, f, cb) => {
  f.mimetype.startsWith('image/') ? cb(null, true) : cb(new Error('Apenas imagens'));
}});

// Feed
router.get('/feed', auth, async (req, res) => {
  const me = await User.findById(req.session.userId);
  const ids = [...me.seguindo, me._id];
  const page = parseInt(req.query.page) || 1;
  const posts = await Post.find({ autor: { $in: ids } })
    .populate('autor', 'nome username avatar verificado tipo curso')
    .populate('comentarios.autor', 'nome username avatar')
    .sort({ criadoEm: -1 })
    .skip((page - 1) * 12).limit(12);
  res.json({ posts });
});

// Explorar
router.get('/explorar', auth, async (req, res) => {
  const posts = await Post.find()
    .populate('autor', 'nome username avatar verificado tipo')
    .sort({ curtidas: -1, criadoEm: -1 }).limit(60);
  res.json({ posts });
});

// Criar
router.post('/', auth, upload.single('imagem'), async (req, res) => {
  try {
    const { legenda, local, tags, tipo } = req.body;
    const post = await Post.create({
      autor: req.session.userId,
      imagem: req.file ? `/uploads/posts/${req.file.filename}` : '',
      legenda, local,
      tags: tags ? tags.split(',').map(t => t.trim()).filter(Boolean) : [],
      tipo: tipo || 'post'
    });
    await post.populate('autor', 'nome username avatar verificado tipo curso');
    res.json({ ok: true, post });
  } catch (e) { res.status(500).json({ erro: e.message }); }
});

// Curtir
router.post('/:id/curtir', auth, async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ erro: 'Post não encontrado' });
  const uid = req.session.userId;
  const curtiu = post.curtidas.includes(uid);
  curtiu ? post.curtidas.pull(uid) : post.curtidas.push(uid);
  await post.save();
  res.json({ curtiu: !curtiu, total: post.curtidas.length });
});

// Comentar
router.post('/:id/comentar', auth, async (req, res) => {
  const post = await Post.findById(req.params.id);
  if (!post) return res.status(404).json({ erro: 'Post não encontrado' });
  post.comentarios.push({ autor: req.session.userId, texto: req.body.texto });
  await post.save();
  await Post.populate(post, { path: 'comentarios.autor', select: 'nome username avatar' });
  res.json({ ok: true, comentario: post.comentarios[post.comentarios.length - 1] });
});

// Deletar
router.delete('/:id', auth, async (req, res) => {
  const post = await Post.findOneAndDelete({ _id: req.params.id, autor: req.session.userId });
  if (!post) return res.status(404).json({ erro: 'Post não encontrado' });
  if (post.imagem) { try { fs.unlinkSync('public' + post.imagem); } catch {} }
  res.json({ ok: true });
});

// Post único
router.get('/:id', auth, async (req, res) => {
  const post = await Post.findById(req.params.id)
    .populate('autor', 'nome username avatar verificado tipo curso')
    .populate('comentarios.autor', 'nome username avatar');
  if (!post) return res.status(404).json({ erro: 'Não encontrado' });
  res.json({ post });
});

module.exports = router;
