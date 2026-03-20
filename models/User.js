const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const SENAI_DOMAINS = ['sp.senai.br', 'senai.br', 'aluno.senai.br', 'estudante.senai.br'];

const userSchema = new mongoose.Schema({
  // ── Identidade ─────────────────────────────────────────
  nome:       { type: String, required: true, trim: true },
  username:   { type: String, required: true, unique: true, lowercase: true, trim: true, minlength: 3 },
  email:      { type: String, required: true, unique: true, lowercase: true, trim: true },
  senha:      { type: String, required: true, minlength: 6 },
  avatar:     { type: String, default: '' },
  bio:        { type: String, default: '', maxlength: 200 },

  // ── Dados SENAI ─────────────────────────────────────────
  matricula:    { type: String, required: true, unique: true, uppercase: true, trim: true },
  curso:        { type: String, required: true, trim: true },
  turma:        { type: String, required: true, trim: true },
  unidade:      { type: String, required: true, trim: true },
  tipo:         { type: String, enum: ['aluno', 'professor', 'funcionario'], default: 'aluno' },
  anoIngresso:  { type: Number },

  // ── Rede ───────────────────────────────────────────────
  seguidores:   [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  seguindo:     [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  postsSalvos:  [{ type: mongoose.Schema.Types.ObjectId, ref: 'Post' }],

  // ── Flags ──────────────────────────────────────────────
  verificado:   { type: Boolean, default: false },
  criadoEm:     { type: Date, default: Date.now }
});

userSchema.statics.isDominioSenai = function(email) {
  const domain = email.split('@')[1]?.toLowerCase();
  return SENAI_DOMAINS.includes(domain);
};

userSchema.pre('save', async function() {
  if (!this.isModified('senha')) return;
  this.senha = await bcrypt.hash(this.senha, 12);
});

userSchema.methods.verificarSenha = function(raw) {
  return bcrypt.compare(raw, this.senha);
};

module.exports = mongoose.model('User', userSchema);