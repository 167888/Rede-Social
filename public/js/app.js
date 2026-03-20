/* ═══════════════════════════════════════════════════════
   SENAILink · Frontend App
═══════════════════════════════════════════════════════ */

let EU = null;
let socket = null;
let chatAtual = null;       // { _id, nome, username, avatar }
let convIdAtual = null;
let tipoPostAtual = 'post';
let feedPagina = 1;
let feedCarregando = false;
let onlineUsers = [];
let typingTimer = null;

/* ── INIT ───────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', async () => {
  // Garantir estado inicial correto
  esconder('authWrap');
  esconder('appWrap');

  const { user } = await api('GET', '/api/auth/eu');
  if (user) {
    EU = user;
    iniciarApp();
  } else {
    mostrar('authWrap');
  }
});

function iniciarApp() {
  esconder('authWrap');
  mostrar('appWrap');

  socket = io();
  socket.emit('join', EU._id);

  socket.on('online-users', uids => {
    onlineUsers = uids;
    atualizarOnlines();
  });

  socket.on('chat-message', msg => {
    if (chatAtual && msg.from === chatAtual._id) {
      removerTyping();
      adicionarMensagem(msg.text, false);
    }
    carregarConversas();
  });

  socket.on('chat-message-sent', msg => {
    adicionarMensagem(msg.text, true);
  });

  socket.on('typing', ({ from }) => {
    if (chatAtual && from === chatAtual._id) mostrarTyping();
  });

  atualizarTopbar();
  carregarFeed();
  carregarSugestoes();
  carregarMeuCard();

  window.addEventListener('scroll', () => {
    if (window.innerHeight + scrollY >= document.body.offsetHeight - 400 && !feedCarregando) carregarMaisFeed();
  });

  document.addEventListener('click', e => {
    if (!e.target.closest('.tb-search')) {
      document.getElementById('searchDrop').classList.add('hidden');
    }
  });
}

/* ── AUTH ───────────────────────────────────────────── */
function authTab(aba) {
  document.querySelectorAll('.atab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.auth-panel').forEach(p => p.classList.remove('active'));
  document.querySelector(`.atab[onclick="authTab('${aba}')"]`).classList.add('active');
  document.getElementById(aba + 'Panel').classList.add('active');
  document.getElementById('authErro').textContent = '';
}

async function fazerLogin() {
  const email = v('lEmail'), senha = v('lSenha');
  if (!email || !senha) return erroAuth('Preencha todos os campos');
  const { ok, user, erro } = await api('POST', '/api/auth/login', { email, senha });
  if (!ok) return erroAuth(erro);
  EU = user; iniciarApp();
}

async function fazerCadastro() {
  const nome      = v('rNome');
  const username  = v('rUser');
  const email     = v('rEmail');
  const senha     = v('rSenha');
  const matricula = v('rMatricula');
  const turma     = v('rTurma');
  const curso     = v('rCurso');
  const unidade   = v('rUnidade');
  const tipo      = document.getElementById('rTipo')?.value || 'aluno';

  if (!nome)      return erroAuth('Preencha o nome completo');
  if (!username)  return erroAuth('Preencha o username');
  if (!email)     return erroAuth('Preencha o e-mail');
  if (!senha)     return erroAuth('Preencha a senha');
  if (!matricula) return erroAuth('Preencha a matrícula');
  if (!turma)     return erroAuth('Preencha a turma');
  if (!curso)     return erroAuth('Preencha o curso');
  if (!unidade)   return erroAuth('Preencha a unidade SENAI');

  erroAuth('Criando conta…');

  const { ok, user, erro } = await api('POST', '/api/auth/cadastro', { nome, username, email, senha, matricula, turma, curso, unidade, tipo });
  if (!ok) return erroAuth(erro || 'Erro ao criar conta');
  EU = user;
  iniciarApp();
}

async function sair() {
  await api('POST', '/api/auth/logout');
  EU = null;
  if (socket) socket.disconnect();
  location.reload();
}

function erroAuth(msg) { document.getElementById('authErro').textContent = msg; }

/* ── NAVEGAÇÃO ──────────────────────────────────────── */
function irPara(pg) {
  document.querySelectorAll('.pg').forEach(p => p.classList.remove('active'));
  document.getElementById('pg' + pg.charAt(0).toUpperCase() + pg.slice(1)).classList.add('active');

  document.querySelectorAll('[data-nav]').forEach(n => n.classList.remove('active'));
  document.querySelectorAll(`[data-nav="${pg}"]`).forEach(n => n.classList.add('active'));

  if (pg === 'explorar') carregarExplorar();
  if (pg === 'mensagens') carregarConversas();
  if (pg === 'perfil') carregarPerfilUsuario(EU.username);
}

/* ── TOPBAR ─────────────────────────────────────────── */
function atualizarTopbar() {
  document.getElementById('tbAvatar').innerHTML = avatar(EU, 36);
}

/* ── FEED ───────────────────────────────────────────── */
async function carregarFeed() {
  feedCarregando = true;
  const loader = document.getElementById('feedLoader');
  loader.style.display = 'flex';
  const { posts } = await api('GET', `/api/posts/feed?page=${feedPagina}`);
  loader.style.display = 'none';
  const c = document.getElementById('feedPosts');
  if (feedPagina === 1) {
    if (!posts?.length) { c.innerHTML = `<div class="empty-state"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M12 8v8M8 12h8"/></svg><p>Siga pessoas para ver posts aqui!</p></div>`; feedCarregando = false; return; }
    c.innerHTML = '';
  }
  (posts || []).forEach(p => c.insertAdjacentHTML('beforeend', renderPost(p)));
  if (posts?.length === 12) { feedPagina++; feedCarregando = false; }
  else feedCarregando = true;
}

async function carregarMaisFeed() { await carregarFeed(); }

function renderPost(p) {
  const curtiu = p.curtidas?.includes(EU._id);
  const tipoLabels = { post: 'Post', projeto: '🔧 Projeto', conquista: '🏆 Conquista', evento: '📅 Evento' };
  const tipoClass = { post: 'tipo-post', projeto: 'tipo-projeto', conquista: 'tipo-conquista', evento: 'tipo-evento' };
  const ultimosComentarios = (p.comentarios || []).slice(-2).map(c => `
    <div class="comment-prev">
      <strong onclick="carregarPerfilUsuario('${c.autor?.username}')">${esc(c.autor?.username)}</strong>${esc(c.texto)}
    </div>`).join('');

  return `
  <div class="post-card" id="pc-${p._id}">
    <div class="post-head">
      <div class="pa" onclick="carregarPerfilUsuario('${p.autor?.username}')">${avatar(p.autor, 38)}</div>
      <div class="post-user" onclick="carregarPerfilUsuario('${p.autor?.username}')">
        <strong>
          ${esc(p.autor?.username)}
          ${p.autor?.verificado ? `<svg class="verified-icon" viewBox="0 0 24 24" fill="#E30613"><path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>` : ''}
        </strong>
        <span>${esc(p.autor?.curso || '')}</span>
      </div>
      <span class="post-tipo-tag ${tipoClass[p.tipo] || 'tipo-post'}">${tipoLabels[p.tipo] || 'Post'}</span>
      ${p.autor?._id === EU._id ? `<button class="post-menu" onclick="deletarPost('${p._id}')">🗑️</button>` : ''}
    </div>

    ${p.imagem ? `<img class="post-img" src="${p.imagem}" alt="post" loading="lazy" onclick="abrirDetalhe('${p._id}')"/>` : ''}

    ${p.legenda ? `<div class="post-caption"><span class="pcap-user" onclick="carregarPerfilUsuario('${p.autor?.username}')">${esc(p.autor?.username)}</span>${esc(p.legenda)}</div>` : ''}

    ${p.tags?.length ? `<div class="post-tags">${p.tags.map(t => `<span class="post-tag">#${esc(t)}</span>`).join('')}</div>` : ''}

    <div class="post-actions">
      <button class="act-btn ${curtiu ? 'curtido' : ''}" id="likeBtn-${p._id}" onclick="curtir('${p._id}')">
        <svg viewBox="0 0 24 24"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
        <span id="likeCount-${p._id}">${p.curtidas?.length || 0}</span>
      </button>
      <button class="act-btn" onclick="abrirDetalhe('${p._id}')">
        <svg viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
        <span>${p.comentarios?.length || 0}</span>
      </button>
      <button class="act-btn act-save">
        <svg viewBox="0 0 24 24"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>
      </button>
    </div>

    ${(p.comentarios?.length || 0) > 2 ? `<span class="view-all-comments" onclick="abrirDetalhe('${p._id}')">Ver todos os ${p.comentarios.length} comentários</span>` : ''}
    <div class="post-comments-prev">${ultimosComentarios}</div>
    <div class="post-time">${tempoAtras(p.criadoEm)}</div>

    <div class="add-comment">
      <div class="comment-av">${avatar(EU, 28)}</div>
      <input class="comment-inp" placeholder="Adicione um comentário…"
        oninput="this.nextElementSibling.disabled=!this.value.trim()"
        onkeydown="if(event.key==='Enter'){comentar('${p._id}',this);event.preventDefault()}"/>
      <button class="comment-send" disabled onclick="comentar('${p._id}',this.previousElementSibling)">Publicar</button>
    </div>
  </div>`;
}

async function curtir(id) {
  const { curtiu, total } = await api('POST', `/api/posts/${id}/curtir`);
  const btn = document.getElementById(`likeBtn-${id}`);
  const cnt = document.getElementById(`likeCount-${id}`);
  if (btn) btn.classList.toggle('curtido', curtiu);
  if (cnt) cnt.textContent = total;
}

async function comentar(postId, input) {
  const texto = input.value.trim();
  if (!texto) return;
  const { ok, comentario } = await api('POST', `/api/posts/${postId}/comentar`, { texto });
  if (!ok) return;
  input.value = '';
  input.nextElementSibling.disabled = true;
  const prev = document.querySelector(`#pc-${postId} .post-comments-prev`);
  if (prev && comentario) {
    const el = document.createElement('div');
    el.className = 'comment-prev';
    el.innerHTML = `<strong>${esc(EU.username)}</strong>${esc(texto)}`;
    prev.appendChild(el);
  }
  toast('Comentário adicionado!');
}

async function deletarPost(id) {
  if (!confirm('Deletar este post?')) return;
  await api('DELETE', `/api/posts/${id}`);
  document.getElementById(`pc-${id}`)?.remove();
  toast('Post deletado.');
}

/* ── ASIDE ──────────────────────────────────────────── */
async function carregarMeuCard() {
  const c = document.getElementById('euCard');
  c.innerHTML = `
    <div class="me-row" onclick="irPara('perfil')">
      <div class="me-av">${avatar(EU, 44)}</div>
      <div>
        <div class="me-name">${esc(EU.nome)}</div>
        <div class="me-username">@${esc(EU.username)}</div>
      </div>
    </div>
    <div class="me-senai-badge">
      <span class="msbadge-label">SENAI</span>
      <span class="msbadge-course">${esc(EU.curso || '')} · ${esc(EU.turma || '')}</span>
    </div>`;
}

async function carregarSugestoes() {
  const { users } = await api('GET', '/api/users/sugestoes/lista');
  document.getElementById('sugestoes').innerHTML = (users || []).map(u => `
    <div class="sug-item">
      <div class="sug-av" onclick="carregarPerfilUsuario('${u.username}')">${avatar(u, 36)}</div>
      <div class="sug-info" onclick="carregarPerfilUsuario('${u.username}')">
        <strong>${esc(u.username)}</strong>
        <span>${esc(u.curso || '')}</span>
      </div>
      <button class="btn-sug-follow" onclick="seguir('${u._id}', this)">Seguir</button>
    </div>`).join('') || '<div style="padding:12px 16px;font-size:.8rem;color:var(--ink3)">Nenhuma sugestão</div>';
}

/* ── EXPLORAR ───────────────────────────────────────── */
async function carregarExplorar() {
  const { posts } = await api('GET', '/api/posts/explorar');
  const colors = { post: '#e5e7eb', projeto: '#dbeafe', conquista: '#fef9c3', evento: '#dcfce7' };
  document.getElementById('exploreGrid').innerHTML = (posts || []).map(p => `
    <div class="exp-item" onclick="abrirDetalhe('${p._id}')">
      ${p.imagem ? `<img src="${p.imagem}" alt="post" loading="lazy"/>` : `<div style="width:100%;height:100%;background:${colors[p.tipo]||'#f3f4f6'};display:flex;align-items:center;justify-content:center;font-size:2rem">${{post:'📸',projeto:'🔧',conquista:'🏆',evento:'📅'}[p.tipo]||'📸'}</div>`}
      <div class="exp-overlay">
        <div class="exp-stat">
          <svg viewBox="0 0 24 24"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" fill="white" stroke="none"/></svg>
          ${p.curtidas?.length || 0}
        </div>
        <div class="exp-stat">
          <svg viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
          ${p.comentarios?.length || 0}
        </div>
      </div>
    </div>`).join('') || '<div class="empty-state" style="grid-column:span 3"><p>Nenhum post ainda</p></div>';
}

/* ── BUSCA ──────────────────────────────────────────── */
let searchT;
async function buscar(q) {
  clearTimeout(searchT);
  const drop = document.getElementById('searchDrop');
  if (!q.trim()) { drop.classList.add('hidden'); return; }
  searchT = setTimeout(async () => {
    const { users } = await api('GET', `/api/users/busca/q?q=${encodeURIComponent(q)}`);
    if (!users?.length) { drop.innerHTML = '<div style="padding:12px 16px;font-size:.85rem;color:var(--ink3)">Nenhum resultado</div>'; }
    else drop.innerHTML = (users || []).map(u => `
      <div class="sd-item" onclick="carregarPerfilUsuario('${u.username}');document.getElementById('searchDrop').classList.add('hidden');document.getElementById('searchInput').value=''">
        ${avatar(u, 36)}
        <div>
          <div style="font-size:.85rem;font-weight:700">${esc(u.nome)}</div>
          <div style="font-size:.75rem;color:var(--ink2)">@${esc(u.username)} · ${esc(u.curso||'')}</div>
        </div>
      </div>`).join('');
    drop.classList.remove('hidden');
  }, 280);
}

/* ── PERFIL ─────────────────────────────────────────── */
async function carregarPerfilUsuario(username) {
  irPara('perfil');
  const { user, posts, seguindo, sou } = await api('GET', `/api/users/${username}`);
  if (!user) return;

  const grid = (posts || []).map(p => `
    <div class="exp-item" onclick="abrirDetalhe('${p._id}')">
      ${p.imagem ? `<img src="${p.imagem}" alt="" loading="lazy"/>` : `<div style="width:100%;height:100%;background:#f3f4f6;display:flex;align-items:center;justify-content:center;font-size:1.8rem">${{post:'📸',projeto:'🔧',conquista:'🏆',evento:'📅'}[p.tipo]||'📸'}</div>`}
      <div class="exp-overlay">
        <div class="exp-stat"><svg viewBox="0 0 24 24"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" fill="white" stroke="none"/></svg>${p.curtidas?.length||0}</div>
      </div>
    </div>`).join('');

  document.getElementById('perfilContent').innerHTML = `
  <div class="perfil-wrap">
    <div class="perfil-hero">
      <div class="perfil-av">${avatar(user, 130)}</div>
      <div class="perfil-info">
        <div class="perfil-top-row">
          <h1 class="perfil-username">
            @${esc(user.username)}
            ${user.verificado ? `<svg class="verified-icon" viewBox="0 0 24 24" fill="#E30613"><path d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>` : ''}
          </h1>
          <span class="tipo-chip tipo-${user.tipo}">${user.tipo}</span>
          ${sou
            ? `<button class="btn-outline" onclick="abrirEditar()">Editar perfil</button>`
            : `<button class="btn-red" id="btnSeguir-${user._id}" onclick="seguir('${user._id}', this)">${seguindo ? 'Seguindo' : 'Seguir'}</button>
               <button class="btn-outline" onclick="abrirChat('${user._id}','${esc(user.username)}','${user.avatar||''}','${esc(user.nome)}')">Mensagem</button>`}
        </div>
        <div class="perfil-stats">
          <div class="pstat"><strong>${posts?.length || 0}</strong><span>posts</span></div>
          <div class="pstat"><strong>${user.seguidores?.length || 0}</strong><span>seguidores</span></div>
          <div class="pstat"><strong>${user.seguindo?.length || 0}</strong><span>seguindo</span></div>
        </div>
        <div class="perfil-nome">${esc(user.nome)}</div>
        ${user.bio ? `<div class="perfil-bio">${esc(user.bio)}</div>` : ''}
        <div class="senai-info-card">
          <div class="sic-field"><div class="sic-label">Matrícula</div><div class="sic-value">${esc(user.matricula||'—')}</div></div>
          <div class="sic-field"><div class="sic-label">Curso</div><div class="sic-value">${esc(user.curso||'—')}</div></div>
          <div class="sic-field"><div class="sic-label">Turma</div><div class="sic-value">${esc(user.turma||'—')}</div></div>
          <div class="sic-field"><div class="sic-label">Unidade</div><div class="sic-value">${esc(user.unidade||'—')}</div></div>
        </div>
      </div>
    </div>
    <div class="perfil-grid">
      ${grid || `<div class="empty-state" style="grid-column:span 3"><p>Sem posts ainda</p></div>`}
    </div>
  </div>`;
}

async function seguir(userId, btn) {
  const { seguindo, total } = await api('POST', `/api/users/${userId}/seguir`);
  if (btn) btn.textContent = seguindo ? 'Seguindo' : 'Seguir';
  toast(seguindo ? 'Agora você está seguindo!' : 'Deixou de seguir.');
}

/* ── EDITAR PERFIL ──────────────────────────────────── */
function abrirEditar() {
  document.getElementById('editNome').value = EU.nome || '';
  document.getElementById('editBio').value = EU.bio || '';
  document.getElementById('editAvPrev').innerHTML = avatar(EU, 56);
  abrirModal('modalEditar');
}

function prevAvatar(input) {
  if (input.files[0]) {
    const r = new FileReader();
    r.onload = e => { document.getElementById('editAvPrev').innerHTML = `<img src="${e.target.result}"/>`; };
    r.readAsDataURL(input.files[0]);
  }
}

async function salvarPerfil() {
  const fd = new FormData();
  fd.append('nome', document.getElementById('editNome').value);
  fd.append('bio', document.getElementById('editBio').value);
  const av = document.getElementById('editAvInput').files[0];
  if (av) fd.append('avatar', av);

  const res = await fetch('/api/users/perfil/editar', { method: 'PUT', body: fd });
  const { ok, user } = await res.json();
  if (!ok) return;
  EU = { ...EU, ...user };
  fecharModal('modalEditar');
  toast('Perfil atualizado!');
  atualizarTopbar();
  carregarMeuCard();
  carregarPerfilUsuario(EU.username);
}

/* ── NOVO POST ──────────────────────────────────────── */
function abrirModalPost() {
  tipoPostAtual = 'post';
  document.querySelectorAll('.tipo-btn').forEach(b => b.classList.toggle('active', b.dataset.tipo === 'post'));
  document.getElementById('pLegenda').value = '';
  document.getElementById('pLocal').value = '';
  document.getElementById('pTags').value = '';
  document.getElementById('fileInput').value = '';
  document.getElementById('imgPrev').classList.add('hidden');
  document.getElementById('imgPrev').src = '';
  document.getElementById('uploadHint').style.display = '';
  abrirModal('modalPost');
}

function selecionarTipo(btn) {
  document.querySelectorAll('.tipo-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  tipoPostAtual = btn.dataset.tipo;
}

function prevImagem(input) {
  if (input.files[0]) {
    const r = new FileReader();
    r.onload = e => {
      document.getElementById('imgPrev').src = e.target.result;
      document.getElementById('imgPrev').classList.remove('hidden');
      document.getElementById('uploadHint').style.display = 'none';
    };
    r.readAsDataURL(input.files[0]);
  }
}

async function publicar() {
  const fd = new FormData();
  const img = document.getElementById('fileInput').files[0];
  if (img) fd.append('imagem', img);
  fd.append('legenda', document.getElementById('pLegenda').value);
  fd.append('local', document.getElementById('pLocal').value);
  fd.append('tags', document.getElementById('pTags').value);
  fd.append('tipo', tipoPostAtual);

  const res = await fetch('/api/posts', { method: 'POST', body: fd });
  const { ok, post, erro } = await res.json();
  if (!ok) return toast(erro || 'Erro ao publicar');
  fecharModal('modalPost');
  toast('Publicado com sucesso! 🚀');
  feedPagina = 1;
  feedCarregando = false;
  document.getElementById('feedPosts').innerHTML = '';
  carregarFeed();
}

/* ── DETALHE DO POST ─────────────────────────────────── */
async function abrirDetalhe(id) {
  const { post } = await api('GET', `/api/posts/${id}`);
  if (!post) return;
  const curtiu = post.curtidas?.includes(EU._id);
  const comentariosHtml = (post.comentarios || []).map(c => `
    <div style="display:flex;gap:8px;margin-bottom:12px">
      <div style="width:28px;height:28px;border-radius:50%;overflow:hidden;flex-shrink:0">${avatar(c.autor, 28)}</div>
      <div>
        <span style="font-weight:700;font-size:.82rem;cursor:pointer;margin-right:5px" onclick="fecharModal('modalDetalhe');carregarPerfilUsuario('${c.autor?.username}')">${esc(c.autor?.username)}</span>
        <span style="font-size:.82rem">${esc(c.texto)}</span>
        <div style="font-size:.68rem;color:var(--ink3);margin-top:2px">${tempoAtras(c.criadoEm)}</div>
      </div>
    </div>`).join('');

  document.getElementById('detalheContent').innerHTML = `
    ${post.imagem ? `<div class="det-imagem"><img src="${post.imagem}" alt=""/></div>` : ''}
    <div class="det-side">
      <div class="post-head" style="border-bottom:1.5px solid var(--border)">
        <div class="pa" onclick="fecharModal('modalDetalhe');carregarPerfilUsuario('${post.autor?.username}')">${avatar(post.autor, 38)}</div>
        <div class="post-user" onclick="fecharModal('modalDetalhe');carregarPerfilUsuario('${post.autor?.username}')">
          <strong>${esc(post.autor?.username)}</strong>
          <span>${esc(post.autor?.curso||'')}</span>
        </div>
        <button onclick="fecharModal('modalDetalhe')" class="modal-x" style="margin-left:auto">✕</button>
      </div>
      <div class="det-comments">
        ${post.legenda ? `<div class="comment-prev" style="margin-bottom:12px"><strong onclick="fecharModal('modalDetalhe');carregarPerfilUsuario('${post.autor?.username}')">${esc(post.autor?.username)}</strong>${esc(post.legenda)}</div>` : ''}
        ${comentariosHtml || '<div style="color:var(--ink3);font-size:.85rem;padding:10px 0">Nenhum comentário ainda</div>'}
      </div>
      <div style="padding:10px 16px;border-top:1.5px solid var(--border)">
        <div class="post-actions" style="padding:4px 0">
          <button class="act-btn ${curtiu ? 'curtido' : ''}" onclick="curtir('${post._id}')">
            <svg viewBox="0 0 24 24"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
            ${post.curtidas?.length || 0}
          </button>
        </div>
        <div style="font-size:.68rem;color:var(--ink3);text-transform:uppercase;letter-spacing:.5px">${tempoAtras(post.criadoEm)}</div>
      </div>
      <div class="add-comment" style="border-top:1.5px solid var(--border)">
        <div class="comment-av">${avatar(EU, 28)}</div>
        <input class="comment-inp" placeholder="Adicione um comentário…"
          oninput="this.nextElementSibling.disabled=!this.value.trim()"
          onkeydown="if(event.key==='Enter'){comentar('${post._id}',this);event.preventDefault()}"/>
        <button class="comment-send" disabled onclick="comentar('${post._id}',this.previousElementSibling)">Publicar</button>
      </div>
    </div>`;
  abrirModal('modalDetalhe');
}

/* ── MENSAGENS ──────────────────────────────────────── */
async function carregarConversas() {
  const { conversas } = await api('GET', '/api/messages/conversas');
  const c = document.getElementById('chatConvs');
  c.innerHTML = (conversas || []).map(cv => `
    <div class="conv-item" onclick="abrirChat('${cv.user._id}','${esc(cv.user.username)}','${cv.user.avatar||''}','${esc(cv.user.nome)}')">
      <div class="conv-av">
        ${avatar(cv.user, 46)}
        ${onlineUsers.includes(cv.user._id) ? '<div class="online-ring"></div>' : ''}
      </div>
      <div class="conv-info">
        <div class="conv-name">${esc(cv.user.username)}</div>
        <div class="conv-last">${esc(cv.ultima?.text || '')}</div>
      </div>
      ${cv.naoLidas > 0 ? `<span class="conv-unread">${cv.naoLidas}</span>` : ''}
    </div>`).join('') || '<div style="padding:20px;text-align:center;color:var(--ink3);font-size:.85rem">Nenhuma conversa</div>';
}

async function abrirChat(userId, username, av, nome) {
  chatAtual = { _id: userId, username, avatar: av, nome };
  irPara('mensagens');

  const m = document.getElementById('chatMain');
  m.innerHTML = `
    <div class="chat-header">
      <div class="chat-hav">${avatar(chatAtual, 40)}</div>
      <div>
        <div class="chat-hname">${esc(username)}</div>
        <div class="chat-hstatus">${onlineUsers.includes(userId) ? '● Online' : esc(nome)}</div>
      </div>
    </div>
    <div class="chat-msgs" id="chatMsgs"></div>
    <div class="chat-input-row">
      <textarea class="chat-inp" id="chatInp" placeholder="Mensagem…" rows="1"
        oninput="handleChatInput(this)"
        onkeydown="if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();enviarMensagem()}"></textarea>
      <button class="chat-send" onclick="enviarMensagem()">
        <svg viewBox="0 0 24 24"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
      </button>
    </div>`;

  const { mensagens, convId } = await api('GET', `/api/messages/${userId}`);
  convIdAtual = convId;
  (mensagens || []).forEach(msg => adicionarMensagem(msg.text, msg.sender?._id === EU._id, false));
  scrollChat();
}

function handleChatInput(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 100) + 'px';
  if (socket && chatAtual) socket.emit('typing', { to: chatAtual._id, from: EU._id });
}

function enviarMensagem() {
  const inp = document.getElementById('chatInp');
  if (!inp || !inp.value.trim() || !chatAtual) return;
  const text = inp.value.trim();
  socket.emit('chat-message', { to: chatAtual._id, from: EU._id, text, convId: convIdAtual || [EU._id, chatAtual._id].sort().join('_') });
  inp.value = '';
  inp.style.height = 'auto';
}

function adicionarMensagem(text, minha, scroll = true) {
  const c = document.getElementById('chatMsgs');
  if (!c) return;
  document.querySelector('.typing-indicator')?.remove();
  const el = document.createElement('div');
  el.className = `msg ${minha ? 'msg-mine' : 'msg-theirs'}`;
  el.textContent = text;
  c.appendChild(el);
  if (scroll) scrollChat();
}

function mostrarTyping() {
  let t = document.querySelector('.typing-indicator');
  if (!t) {
    const c = document.getElementById('chatMsgs');
    if (!c) return;
    t = document.createElement('div');
    t.className = 'typing-indicator';
    t.innerHTML = '<div class="ty-dot"></div><div class="ty-dot"></div><div class="ty-dot"></div>';
    c.appendChild(t);
    scrollChat();
  }
  clearTimeout(typingTimer);
  typingTimer = setTimeout(() => removerTyping(), 2000);
}

function removerTyping() { document.querySelector('.typing-indicator')?.remove(); }
function scrollChat() { const c = document.getElementById('chatMsgs'); if (c) c.scrollTop = c.scrollHeight; }

function atualizarOnlines() {}

/* ── MODAIS ─────────────────────────────────────────── */
function abrirModal(id) {
  document.getElementById(id).classList.add('open');
  document.body.style.overflow = 'hidden';
}
function fecharModal(id) {
  document.getElementById(id).classList.remove('open');
  document.body.style.overflow = '';
}

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') document.querySelectorAll('.modal.open').forEach(m => fecharModal(m.id));
});

/* ── HELPERS ─────────────────────────────────────────── */
function avatar(user, size) {
  if (!user) return `<div class="av-fallback" style="font-size:${Math.max(size*0.38,10)}px">?</div>`;
  if (user.avatar) return `<img src="${user.avatar}" style="width:100%;height:100%;object-fit:cover;border-radius:50%" alt=""/>`;
  const ini = (user.username || user.nome || '?')[0].toUpperCase();
  return `<div class="av-fallback" style="font-size:${Math.max(size*0.38,10)}px">${ini}</div>`;
}

function esc(str) {
  if (!str) return '';
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

function tempoAtras(d) {
  const s = Math.floor((Date.now() - new Date(d)) / 1000);
  if (s < 60) return 'agora';
  if (s < 3600) return `${Math.floor(s/60)}min`;
  if (s < 86400) return `${Math.floor(s/3600)}h`;
  if (s < 2592000) return `${Math.floor(s/86400)}d`;
  return new Date(d).toLocaleDateString('pt-BR');
}

function v(id) { return document.getElementById(id)?.value?.trim() || ''; }

function toast(msg, dur = 3000) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), dur);
}

async function api(method, url, body) {
  try {
    const opts = { method, headers: {} };
    if (body) { opts.headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
    const res = await fetch(url, opts);
    return res.json();
  } catch (e) { return { erro: 'Erro de rede' }; }
}

function mostrar(id) { document.getElementById(id)?.classList.remove('hidden'); }
function esconder(id) { document.getElementById(id)?.classList.add('hidden'); }