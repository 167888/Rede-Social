const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema({
  autor:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  texto:     { type: String, required: true, maxlength: 600 },
  curtidas:  [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  criadoEm: { type: Date, default: Date.now }
});

const postSchema = new mongoose.Schema({
  autor:      { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  imagem:     { type: String, default: '' },
  legenda:    { type: String, default: '', maxlength: 2200 },
  local:      { type: String, default: '' },
  tags:       [{ type: String }],
  curtidas:   [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  comentarios:[commentSchema],
  tipo:       { type: String, enum: ['post', 'projeto', 'conquista', 'evento'], default: 'post' },
  criadoEm:  { type: Date, default: Date.now }
});

module.exports = mongoose.model('Post', postSchema);
