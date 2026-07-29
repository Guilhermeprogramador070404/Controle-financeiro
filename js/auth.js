import { supabase } from './supabase.js'

// Canvas background (mantém igual)
const canvas = document.getElementById('bgCanvas')
const ctx = canvas.getContext('2d')
let W, H, particles = []

function resize() { W = canvas.width = window.innerWidth; H = canvas.height = window.innerHeight }

function initParticles() {
  particles = []
  const count = Math.floor((W * H) / 18000)
  for (let i = 0; i < count; i++) {
    particles.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.5 + 0.3, vx: (Math.random() - 0.5) * 0.25, vy: (Math.random() - 0.5) * 0.25, alpha: Math.random() * 0.5 + 0.1 })
  }
}

function drawCanvas() {
  ctx.clearRect(0, 0, W, H)
  const g1 = ctx.createRadialGradient(W * 0.2, H * 0.3, 0, W * 0.2, H * 0.3, W * 0.4)
  g1.addColorStop(0, 'rgba(200,255,0,0.05)'); g1.addColorStop(1, 'transparent')
  ctx.fillStyle = g1; ctx.fillRect(0, 0, W, H)
  particles.forEach(p => {
    p.x += p.vx; p.y += p.vy
    if (p.x < 0) p.x = W; if (p.x > W) p.x = 0
    if (p.y < 0) p.y = H; if (p.y > H) p.y = 0
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2)
    ctx.fillStyle = `rgba(200,255,0,${p.alpha})`; ctx.fill()
  })
  ctx.strokeStyle = 'rgba(255,255,255,0.015)'; ctx.lineWidth = 1
  const gS = 80
  for (let x = 0; x < W; x += gS) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke() }
  for (let y = 0; y < H; y += gS) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke() }
  requestAnimationFrame(drawCanvas)
}

window.addEventListener('resize', () => { resize(); initParticles() })
resize(); initParticles(); drawCanvas()

// Verifica se já está logado
supabase.auth.getSession().then(({ data: { session } }) => {
  if (session) window.location.href = 'pages/dashboard.html'
})

// Troca de aba
window.switchTab = function(tab) {
  document.getElementById('form-login').classList.toggle('hidden', tab !== 'login')
  document.getElementById('form-register').classList.toggle('hidden', tab !== 'register')
  document.getElementById('tab-login').classList.toggle('active', tab === 'login')
  document.getElementById('tab-register').classList.toggle('active', tab === 'register')
}

// Mostrar/ocultar senha
window.togglePassword = function(id, btn) {
  const input = document.getElementById(id)
  input.type = input.type === 'password' ? 'text' : 'password'
  btn.style.opacity = input.type === 'text' ? '1' : '0.5'
}

// Força da senha
const pwInput = document.getElementById('reg-password')
if (pwInput) {
  pwInput.addEventListener('input', () => {
    const val = pwInput.value
    let score = 0
    if (val.length >= 6) score++; if (val.length >= 10) score++
    if (/[A-Z]/.test(val)) score++; if (/[0-9]/.test(val)) score++
    if (/[^A-Za-z0-9]/.test(val)) score++
    const levels = [
      { w: '0%', color: 'transparent', label: '' },
      { w: '25%', color: '#FF5757', label: 'Fraca' },
      { w: '50%', color: '#FFB547', label: 'Média' },
      { w: '75%', color: '#00BFFF', label: 'Boa' },
      { w: '100%', color: '#C8FF00', label: 'Forte' },
    ]
    const s = val.length ? Math.min(score, 4) : 0
    document.getElementById('strength-fill').style.width = levels[s].w
    document.getElementById('strength-fill').style.background = levels[s].color
    document.getElementById('strength-text').textContent = levels[s].label
    document.getElementById('strength-text').style.color = levels[s].color
  })
}

// LOGIN
window.handleLogin = async function(e) {
  e.preventDefault()
  const email    = document.getElementById('login-email').value.trim()
  const password = document.getElementById('login-password').value
  const errEl    = document.getElementById('login-error')
  const btn      = e.target.querySelector('button[type="submit"]')

  errEl.classList.add('hidden')
  btn.querySelector('span').textContent = 'Verificando...'

  const { error } = await supabase.auth.signInWithPassword({ email, password })

  if (error) {
    showError(errEl, 'E-mail ou senha incorretos.')
    btn.querySelector('span').textContent = 'Entrar na conta'
    return
  }

  btn.querySelector('span').textContent = 'Redirecionando...'
  window.location.href = 'pages/dashboard.html'
}

// CADASTRO
const CATEGORIAS_PADRAO = [
  { name: 'Alimentação', icon: '🍔', color: '#FF7043' },
  { name: 'Transporte',  icon: '🚗', color: '#42A5F5' },
  { name: 'Moradia',     icon: '🏠', color: '#AB47BC' },
  { name: 'Saúde',       icon: '💊', color: '#66BB6A' },
  { name: 'Lazer',       icon: '🎮', color: '#FFA726' },
  { name: 'Educação',    icon: '📚', color: '#26C6DA' },
  { name: 'Salário',     icon: '💼', color: '#C8FF00' },
  { name: 'Freelance',   icon: '💻', color: '#7B61FF' },
  { name: 'Outros',      icon: '📦', color: '#90A4AE' },
]

window.handleRegister = async function(e) {
  e.preventDefault()
  const name     = document.getElementById('reg-name').value.trim()
  const email    = document.getElementById('reg-email').value.trim()
  const password = document.getElementById('reg-password').value
  const errEl    = document.getElementById('reg-error')
  const btn      = e.target.querySelector('button[type="submit"]')

  errEl.classList.add('hidden')
  btn.querySelector('span').textContent = 'Criando conta...'

  // Cria o usuário no Supabase Auth
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { name } }
  })

  if (error) {
    showError(errEl, error.message === 'User already registered' ? 'E-mail já cadastrado.' : 'Erro ao criar conta.')
    btn.querySelector('span').textContent = 'Criar minha conta'
    return
  }

  // Cria as categorias padrão para o novo usuário
  const userId = data.user.id
  const categoriasComUser = CATEGORIAS_PADRAO.map(c => ({ ...c, user_id: userId }))
  await supabase.from('categories').insert(categoriasComUser)

  btn.querySelector('span').textContent = 'Pronto! Redirecionando...'
  window.location.href = 'pages/dashboard.html'
}

function showError(el, msg) {
  el.textContent = msg
  el.classList.remove('hidden')
  el.style.animation = 'none'
  el.offsetHeight
  el.style.animation = 'shake 0.4s ease'
}