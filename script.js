// ===========================
//   絆 (Kizuna) - Interactive
// ===========================

document.addEventListener('DOMContentLoaded', () => {
  initParticles();
  initQuoteCarousel();
  initScrollReveal();
  initMessageWall();
  initNetworkCanvas();
});

// ===== PARTICLE BACKGROUND =====
function initParticles() {
  const canvas = document.getElementById('canvas-bg');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize);

  const PARTICLE_COUNT = 60;
  const particles = [];

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    particles.push(createParticle());
  }

  function createParticle() {
    return {
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      vx: (Math.random() - 0.5) * 0.4,
      vy: (Math.random() - 0.5) * 0.4,
      radius: Math.random() * 2.5 + 0.5,
      alpha: Math.random() * 0.5 + 0.1,
      color: Math.random() > 0.6 ? '#c0392b' : '#d4a843',
    };
  }

  function drawLine(p1, p2, distance, maxDist) {
    const alpha = (1 - distance / maxDist) * 0.15;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.strokeStyle = `rgba(192, 57, 43, ${alpha})`;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const MAX_DIST = 120;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;

      if (p.x < 0 || p.x > canvas.width) p.vx *= -1;
      if (p.y < 0 || p.y > canvas.height) p.vy *= -1;

      // Draw connections
      for (let j = i + 1; j < particles.length; j++) {
        const q = particles[j];
        const dx = p.x - q.x;
        const dy = p.y - q.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < MAX_DIST) {
          drawLine(p, q, dist, MAX_DIST);
        }
      }

      // Draw particle
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = p.color.replace(')', `, ${p.alpha})`).replace('rgb', 'rgba');
      if (p.color.startsWith('#')) {
        const hex = p.color.slice(1);
        const r = parseInt(hex.slice(0, 2), 16);
        const g = parseInt(hex.slice(2, 4), 16);
        const b = parseInt(hex.slice(4, 6), 16);
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${p.alpha})`;
      }
      ctx.fill();
    }

    requestAnimationFrame(tick);
  }

  tick();
}

// ===== QUOTE CAROUSEL =====
const quotes = [
  {
    text: '絆は距離では測れない。心と心がつながっている限り、どんなに遠くても一つだ。',
    source: '— 古い日本のことわざより',
  },
  {
    text: '人と人との絆こそが、嵐の中でも揺るがない大地のようなものだ。',
    source: '— 無名',
  },
  {
    text: '一人の涙は一粒の雫、みんなの絆は大きな川になる。',
    source: '— 日本の教え',
  },
  {
    text: '絆は言葉ではなく、共に過ごした時間と思い出の中に宿る。',
    source: '— 無名',
  },
  {
    text: '困難な時こそ、人々の絆の強さが試される。そしてその絆は、乗り越えるたびに深まる。',
    source: '— 無名',
  },
];

function initQuoteCarousel() {
  const container = document.querySelector('.quote-carousel');
  const dotsContainer = document.querySelector('.quote-dots');
  if (!container || !dotsContainer) return;

  let current = 0;
  const items = container.querySelectorAll('.quote-item');
  const dots = dotsContainer.querySelectorAll('.quote-dot');

  function showQuote(index) {
    items.forEach((item, i) => item.classList.toggle('active', i === index));
    dots.forEach((dot, i) => dot.classList.toggle('active', i === index));
    current = index;
  }

  dots.forEach((dot, i) => {
    dot.addEventListener('click', () => showQuote(i));
  });

  showQuote(0);

  setInterval(() => {
    showQuote((current + 1) % quotes.length);
  }, 5000);
}

// ===== SCROLL REVEAL =====
function initScrollReveal() {
  const revealEls = document.querySelectorAll('.reveal');

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('revealed');
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.1 }
  );

  revealEls.forEach((el) => observer.observe(el));
}

// ===== MESSAGE WALL =====
const defaultMessages = [
  {
    from: '田中花子',
    to: 'お母さんへ',
    text: 'いつも支えてくれてありがとう。あなたとの絆は私の宝物です。',
    type: 'family',
  },
  {
    from: '鈴木一郎',
    to: '親友の健太へ',
    text: '20年の友情、これからもよろしく。辛い時も楽しい時も、ずっと一緒にいてくれて本当にありがとう。',
    type: 'friendship',
  },
  {
    from: '佐藤美咲',
    to: 'チームのみんなへ',
    text: '一緒に乗り越えた困難が、私たちをもっと強くしてくれた。みんなとの絆に感謝。',
    type: 'community',
  },
  {
    from: '山田太郎',
    to: '愛する妻へ',
    text: '10年経った今も、あなたと過ごす毎日が一番の幸せ。これからもずっとよろしく。',
    type: 'love',
  },
];

function initMessageWall() {
  const wall = document.getElementById('message-wall');
  const form = document.getElementById('message-form');
  if (!wall || !form) return;

  // Load saved messages from localStorage
  const saved = JSON.parse(localStorage.getItem('kizuna_messages') || '[]');
  const allMessages = [...defaultMessages, ...saved];

  allMessages.forEach((msg, i) => {
    renderMessage(msg, wall, i * 80);
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    const from = form.querySelector('#msg-from').value.trim();
    const to = form.querySelector('#msg-to').value.trim();
    const text = form.querySelector('#msg-text').value.trim();
    const type = form.querySelector('#msg-type').value;

    if (!from || !to || !text) return;

    const newMsg = { from, to, text, type };
    renderMessage(newMsg, wall, 0);

    // Save to localStorage
    saved.push(newMsg);
    localStorage.setItem('kizuna_messages', JSON.stringify(saved));

    form.reset();
    showNotification('メッセージが追加されました ✨');
  });
}

function renderMessage(msg, wall, delay) {
  const card = document.createElement('div');
  card.className = `message-card type-${msg.type}`;
  card.style.animationDelay = `${delay}ms`;

  const typeLabels = {
    family: '家族',
    friendship: '友情',
    love: '愛',
    community: 'コミュニティ',
    other: 'その他',
  };

  const header = document.createElement('div');
  header.className = 'message-header';

  const fromEl = document.createElement('span');
  fromEl.className = 'message-from';
  fromEl.textContent = msg.from;

  const badgeEl = document.createElement('span');
  badgeEl.className = 'message-type-badge';
  badgeEl.textContent = typeLabels[msg.type] || msg.type;

  header.appendChild(fromEl);
  header.appendChild(badgeEl);

  const toEl = document.createElement('div');
  toEl.className = 'message-to';
  toEl.textContent = '→ ' + msg.to;

  const textEl = document.createElement('div');
  textEl.className = 'message-text';
  textEl.textContent = msg.text;

  card.appendChild(header);
  card.appendChild(toEl);
  card.appendChild(textEl);

  wall.insertBefore(card, wall.firstChild);
}

function showNotification(text) {
  let notif = document.querySelector('.notification');
  if (!notif) {
    notif = document.createElement('div');
    notif.className = 'notification';
    document.body.appendChild(notif);
  }
  notif.textContent = text;
  notif.classList.add('show');
  setTimeout(() => notif.classList.remove('show'), 3000);
}

// ===== NETWORK VISUALIZATION =====
function initNetworkCanvas() {
  const canvas = document.getElementById('network-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  // Set canvas resolution
  const W = canvas.offsetWidth || 700;
  const H = canvas.offsetHeight || 400;
  canvas.width = W;
  canvas.height = H;

  const nodes = [
    { x: W / 2, y: H / 2, label: '絆', size: 28, main: true },
    { x: W * 0.2, y: H * 0.25, label: '家族', size: 18 },
    { x: W * 0.8, y: H * 0.25, label: '友情', size: 18 },
    { x: W * 0.15, y: H * 0.7, label: '愛', size: 18 },
    { x: W * 0.85, y: H * 0.7, label: '絆の心', size: 16 },
    { x: W * 0.5, y: H * 0.12, label: 'コミュニティ', size: 14 },
    { x: W * 0.5, y: H * 0.88, label: '信頼', size: 16 },
    { x: W * 0.35, y: H * 0.45, label: '思い出', size: 14 },
    { x: W * 0.65, y: H * 0.55, label: '共感', size: 14 },
  ];

  const edges = [
    [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8],
    [1, 3], [1, 5], [2, 4], [2, 5], [3, 6], [4, 6], [7, 1], [8, 2],
    [7, 8],
  ];

  let time = 0;
  let hovered = null;

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left) * (W / rect.width);
    const my = (e.clientY - rect.top) * (H / rect.height);

    hovered = null;
    for (const node of nodes) {
      const dx = mx - node.x;
      const dy = my - node.y;
      if (Math.sqrt(dx * dx + dy * dy) < node.size + 10) {
        hovered = node;
        break;
      }
    }
    canvas.style.cursor = hovered ? 'pointer' : 'default';
  });

  canvas.addEventListener('mouseleave', () => {
    hovered = null;
  });

  function draw() {
    ctx.clearRect(0, 0, W, H);
    time += 0.02;

    // Draw edges
    for (const [a, b] of edges) {
      const na = nodes[a];
      const nb = nodes[b];
      const isHighlighted = hovered && (hovered === na || hovered === nb);

      ctx.beginPath();
      ctx.moveTo(na.x, na.y);
      ctx.lineTo(nb.x, nb.y);

      if (isHighlighted) {
        ctx.strokeStyle = 'rgba(212, 168, 67, 0.7)';
        ctx.lineWidth = 2;
      } else {
        ctx.strokeStyle = 'rgba(192, 57, 43, 0.25)';
        ctx.lineWidth = 1;
      }
      ctx.stroke();
    }

    // Pulsating glow for center node
    const pulse = Math.sin(time) * 0.3 + 0.7;

    // Draw nodes
    for (const node of nodes) {
      const isHov = hovered === node;
      const r = node.size + (isHov ? 6 : 0);

      // Glow
      if (node.main) {
        const grd = ctx.createRadialGradient(node.x, node.y, 0, node.x, node.y, r * 3);
        grd.addColorStop(0, `rgba(192, 57, 43, ${0.4 * pulse})`);
        grd.addColorStop(1, 'rgba(192, 57, 43, 0)');
        ctx.beginPath();
        ctx.arc(node.x, node.y, r * 3, 0, Math.PI * 2);
        ctx.fillStyle = grd;
        ctx.fill();
      }

      // Circle
      ctx.beginPath();
      ctx.arc(node.x, node.y, r, 0, Math.PI * 2);
      if (node.main) {
        ctx.fillStyle = isHov ? '#e74c3c' : '#c0392b';
        ctx.shadowColor = '#c0392b';
        ctx.shadowBlur = 15 * pulse;
      } else {
        ctx.fillStyle = isHov ? 'rgba(212, 168, 67, 0.9)' : 'rgba(212, 168, 67, 0.55)';
        ctx.shadowColor = '#d4a843';
        ctx.shadowBlur = isHov ? 12 : 4;
      }
      ctx.fill();
      ctx.shadowBlur = 0;

      // Label
      ctx.font = `${node.main ? 'bold ' : ''}${node.main ? 20 : 13}px 'Noto Serif JP', 'Hiragino Mincho ProN', 'Yu Mincho', serif`;
      ctx.fillStyle = node.main ? '#fff' : (isHov ? '#fff' : 'rgba(255,255,255,0.85)');
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(node.label, node.x, node.y);
    }

    requestAnimationFrame(draw);
  }

  draw();
}
