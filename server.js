const express = require('express');
const mongoose = require('mongoose');
const session = require('express-session');
const { MongoStore } = require('connect-mongo');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const dotenv = require('dotenv');

dotenv.config();

const app = express();
const server = http.createServer(app);
const io = new Server(server);

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/senailink';

mongoose.connect(MONGO_URI)
  .then(() => console.log('✅ MongoDB conectado!'))
  .catch(err => console.error('❌ Erro MongoDB:', err));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  secret: 'senailink-secret-2024',
  resave: false,
  saveUninitialized: false,
  store: MongoStore.create({ mongoUrl: MONGO_URI }),
  cookie: { maxAge: 1000 * 60 * 60 * 24 * 7 }
}));

app.use('/api/auth',     require('./routes/auth'));
app.use('/api/posts',    require('./routes/posts'));
app.use('/api/users',    require('./routes/users'));
app.use('/api/messages', require('./routes/messages'));

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ── Socket.IO ──────────────────────────────────────────────────────────────
const online = new Map(); // userId → socketId

io.on('connection', socket => {
  socket.on('join', userId => {
    online.set(userId, socket.id);
    io.emit('online-users', [...online.keys()]);
  });

  socket.on('chat-message', async ({ to, from, text, convId }) => {
    const Message = require('./models/Message');
    try {
      const msg = await Message.create({ sender: from, receiver: to, text, convId });
      const toSocket = online.get(to);
      const payload = { _id: msg._id, from, text, convId, createdAt: msg.createdAt };
      if (toSocket) io.to(toSocket).emit('chat-message', payload);
      socket.emit('chat-message-sent', payload);
    } catch (e) { socket.emit('error', e.message); }
  });

  socket.on('typing', ({ to, from }) => {
    const s = online.get(to);
    if (s) io.to(s).emit('typing', { from });
  });

  socket.on('disconnect', () => {
    for (const [uid, sid] of online) {
      if (sid === socket.id) { online.delete(uid); break; }
    }
    io.emit('online-users', [...online.keys()]);
  });
});

const PORT = process.env.PORT || 6141;
server.listen(PORT, () => console.log(`🚀 SENAILink → http://localhost:${PORT}`));
