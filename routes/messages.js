const router = require('express').Router();
const Message = require('../models/Message');
const User = require('../models/User');
const auth = require('../middleware/auth');

// Conversas
router.get('/conversas', auth, async (req, res) => {
  const uid = req.session.userId;
  const msgs = await Message.find({ $or: [{ sender: uid }, { receiver: uid }] }).sort({ createdAt: -1 });
  const map = new Map();
  for (const m of msgs) {
    const otherId = m.sender.toString() === uid ? m.receiver.toString() : m.sender.toString();
    if (!map.has(otherId)) map.set(otherId, m);
  }
  const list = [];
  for (const [oid, last] of map) {
    const other = await User.findById(oid).select('nome username avatar verificado');
    const naoLidas = await Message.countDocuments({ sender: oid, receiver: uid, lida: false });
    list.push({ user: other, ultima: last, naoLidas });
  }
  res.json({ conversas: list });
});

// Mensagens com um usuário
router.get('/:userId', auth, async (req, res) => {
  const uid = req.session.userId;
  const convId = [uid, req.params.userId].sort().join('_');
  const msgs = await Message.find({ convId }).populate('sender', 'nome username avatar').sort({ createdAt: 1 });
  await Message.updateMany({ sender: req.params.userId, receiver: uid, lida: false }, { lida: true });
  const other = await User.findById(req.params.userId).select('nome username avatar verificado tipo curso');
  res.json({ mensagens: msgs, convId, other });
});

module.exports = router;
