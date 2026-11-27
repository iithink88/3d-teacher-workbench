// ============================================================================
//  3D 教师工作台 · 引擎 (vanilla Three.js r160, no build step)
//  代码按「7 段链式」分区：①数据 ②学生 ③教师 ④场景 ⑤界面 ⑥动画 ⑦启动
//  数据来自 window.WORKBENCH，由 generate.py 内联。
//  离线原则：无 CDN、无外部贴图，纹理一律 canvas 现场生成。
// ============================================================================
import * as THREE from 'three';

// ---------------------------------------------------------------------------
// ① 数据模型
// ---------------------------------------------------------------------------
const W = window.WORKBENCH || {};
const students = Array.isArray(W.students) ? W.students : [];
const modes = Array.isArray(W.modes) ? W.modes : [
  { id: 'lecture', name: '讲授', icon: '📖' }, { id: 'selfstudy', name: '自习', icon: '✍️' },
  { id: 'discussion', name: '讨论', icon: '💬' }, { id: 'quiz', name: '测验', icon: '📝' },
  { id: 'free', name: '活动', icon: '🎯' },
];
const features = Array.isArray(W.features) ? W.features : [];
const N = students.length;
const COLS = Math.max(1, ...students.map(s => Number(s.col) || 1));
const ROWS = Math.max(1, ...students.map(s => Number(s.row) || 1));

const state = {
  mode: W.mode || 'lecture',
  feature: null,
  selected: -1,
  highlight: -1,
  rollUsed: new Set(),
  attendanceView: false,
};

const ATT_COLOR = { present: 0x4caf50, late: 0xffb300, absent: 0xe53935, leave: 0x7e7ee0 };
const ATT_TEXT = { present: '到勤', late: '迟到', absent: '缺勤', leave: '请假' };

// ---------------------------------------------------------------------------
// DOM 引用
// ---------------------------------------------------------------------------
const $ = id => document.getElementById(id);
const appEl = $('app'), labelsEl = $('labels'), toastEl = $('toast');
const drawerEl = $('drawer'), dIco = $('d-ico'), dTitle = $('d-title'), dSub = $('d-sub'), dBody = $('drawer-body');
const leftbar = $('leftbar'), modebar = $('modebar');
const tbMode = $('tb-mode'), tbCount = $('tb-count');

// ---------------------------------------------------------------------------
// 渲染器 / 场景 / 相机 / 灯光
// ---------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
appEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xeaf2fb);
scene.fog = new THREE.Fog(0xeaf2fb, 34, 74);

const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 200);
let camTheta = 0, camPhi = 0.92;
let camRadius = Math.max(15, ROWS * 1.6 + 7);
const camTarget = new THREE.Vector3(0, 1.2, 1.2);
function applyCamera() {
  camera.position.set(
    camTarget.x + camRadius * Math.sin(camPhi) * Math.sin(camTheta),
    camTarget.y + camRadius * Math.cos(camPhi),
    camTarget.z + camRadius * Math.sin(camPhi) * Math.cos(camTheta)
  );
  camera.lookAt(camTarget);
}
applyCamera();

const hemi = new THREE.HemisphereLight(0xffffff, 0xb8c8d8, 1.05);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff4dd, 1.15);
sun.position.set(10, 22, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.near = 1; sun.shadow.camera.far = 70;
sun.shadow.camera.left = -24; sun.shadow.camera.right = 24;
sun.shadow.camera.top = 24; sun.shadow.camera.bottom = -24;
sun.shadow.bias = -0.0005;
scene.add(sun);
const fill = new THREE.DirectionalLight(0xcfe4ff, 0.5);
fill.position.set(-12, 10, -6);
scene.add(fill);

// ---------------------------------------------------------------------------
// 纹理工具（canvas 现场生成，零外部请求）
// ---------------------------------------------------------------------------
function woodTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#d9b98a'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 26; i++) {
    g.strokeStyle = `rgba(120,80,40,${0.05 + Math.random() * 0.09})`;
    g.lineWidth = 1 + Math.random() * 2;
    g.beginPath(); const y = Math.random() * 128;
    g.moveTo(0, y); g.bezierCurveTo(40, y + 5, 90, y - 5, 128, y + 2); g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 6);
  return t;
}
function blackboardTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 300;
  const g = c.getContext('2d');
  g.fillStyle = '#2f4738'; g.fillRect(0, 0, 1024, 300);
  g.fillStyle = 'rgba(255,255,255,.06)';
  for (let i = 0; i < 40; i++) g.fillRect(Math.random() * 1024, Math.random() * 300, 60, 1);
  g.fillStyle = '#f4f8f2';
  g.font = 'bold 76px "Microsoft YaHei", sans-serif';
  g.textAlign = 'center';
  g.fillText((W.school || '学校') + ' · ' + (W.className || '班级'), 512, 120);
  g.font = '34px "Microsoft YaHei", sans-serif';
  g.fillStyle = '#bfe3c8';
  g.fillText((W.subject || '信息科技') + '  3D 智能工作台', 512, 200);
  return new THREE.CanvasTexture(c);
}

// ---------------------------------------------------------------------------
// ④ 教室场景（先建场景，学生/教师随后放入）
// ---------------------------------------------------------------------------
const ROOM_W = Math.max(14, COLS * 1.7 + 3);
const ROOM_D = Math.max(14, ROWS * 1.65 + 6);
const SEAT_GAP_X = 1.55, SEAT_GAP_Z = 1.5;

function buildClassroom() {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(ROOM_W, ROOM_D),
    new THREE.MeshStandardMaterial({ map: woodTexture(), color: 0xffffff, roughness: 0.92 })
  );
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf7faff, roughness: 1, side: THREE.DoubleSide });
  // 后墙省略：俯视视角下它会在相机与教室之间形成遮挡块，去掉视野更通透。
  const left = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_D, 6), wallMat);
  left.rotation.y = Math.PI / 2; left.position.set(-ROOM_W / 2, 3, 0); scene.add(left);
  const right = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_D, 6), wallMat);
  right.rotation.y = -Math.PI / 2; right.position.set(ROOM_W / 2, 3, 0); scene.add(right);

  // 前墙 + 黑板
  const front = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, 6), new THREE.MeshStandardMaterial({ color: 0xe6edf5, roughness: 1, side: THREE.DoubleSide }));
  front.position.set(0, 3, -ROOM_D / 2); scene.add(front);
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(ROOM_W * 0.62, 2.6),
    new THREE.MeshStandardMaterial({ map: blackboardTexture(), roughness: 0.9 })
  );
  board.position.set(0, 2.9, -ROOM_D / 2 + 0.09); scene.add(board);
  // 边框用四条细木条，不再用整块 Box 盖住板面
  const boardFrameMat = new THREE.MeshStandardMaterial({ color: 0x8a6a47, roughness: 0.8 });
  const bw = ROOM_W * 0.62, bh = 2.6, ft = 0.12, bz = -ROOM_D / 2 + 0.08;
  [[0, 2.9 + bh/2, bw + ft*2, ft], [0, 2.9 - bh/2, bw + ft*2, ft]].forEach(([x,y,w,h]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.14), boardFrameMat);
    m.position.set(x, y, bz); scene.add(m);
  });
  [[-bw/2, 2.9], [bw/2, 2.9]].forEach(([x,y]) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(ft, bh, 0.14), boardFrameMat);
    m.position.set(x, y, bz); scene.add(m);
  });

  // 窗户（侧墙发光面 + 窗框）
  const winMat = new THREE.MeshBasicMaterial({ color: 0xd9f0ff });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
  for (let z = -ROOM_D / 2 + 3; z < ROOM_D / 2 - 2; z += 4) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.2), winMat);
    win.rotation.y = Math.PI / 2; win.position.set(-ROOM_W / 2 + 0.05, 3.1, z); scene.add(win);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.5, 3.5), frameMat);
    fr.position.set(-ROOM_W / 2 + 0.02, 3.1, z); scene.add(fr);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.4, 0.08), frameMat);
    bar.position.set(-ROOM_W / 2 + 0.09, 3.1, z); scene.add(bar);
  }

  // 讲台
  const podium = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 1.1, 1.1),
    new THREE.MeshStandardMaterial({ color: 0xb98a5e, roughness: 0.85 })
  );
  podium.position.set(0, 0.55, -ROOM_D / 2 + 2.2); podium.castShadow = true; scene.add(podium);
  const podiumTop = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 0.1, 1.25),
    new THREE.MeshStandardMaterial({ color: 0x8f6a45, roughness: 0.8 })
  );
  podiumTop.position.set(0, 1.12, -ROOM_D / 2 + 2.2); scene.add(podiumTop);
}
buildClassroom();

// ---------------------------------------------------------------------------
// 座位坐标：row 从前(负z)到后(正z)，col 从左(负x)到右(正x)
// ---------------------------------------------------------------------------
function seatPosition(row, col) {
  const x = (Number(col) - (COLS + 1) / 2) * SEAT_GAP_X;
  const z = (Number(row) - (ROWS + 1) / 2) * SEAT_GAP_Z + 1.2;
  return { x, z };
}

// 课桌椅（InstancedMesh 批量）
(function buildFurniture() {
  const deskGeo = new THREE.BoxGeometry(1.15, 0.08, 0.62);
  const deskMat = new THREE.MeshStandardMaterial({ color: 0xe0b98a, roughness: 0.85 });
  const legGeo = new THREE.BoxGeometry(0.07, 0.7, 0.07);
  const legMat = new THREE.MeshStandardMaterial({ color: 0x9aa6b4, roughness: 0.7, metalness: 0.3 });
  const chairGeo = new THREE.BoxGeometry(0.6, 0.08, 0.55);
  const chairMat = new THREE.MeshStandardMaterial({ color: 0x88a9c8, roughness: 0.85 });
  const desks = new THREE.InstancedMesh(deskGeo, deskMat, N);
  const chairs = new THREE.InstancedMesh(chairGeo, chairMat, N);
  const legs = new THREE.InstancedMesh(legGeo, legMat, N * 2);
  const d = new THREE.Object3D();
  students.forEach((s, i) => {
    const { x, z } = seatPosition(s.row, s.col);
    d.position.set(x, 0.78, z - 0.28); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1);
    d.updateMatrix(); desks.setMatrixAt(i, d.matrix);
    d.position.set(x, 0.46, z + 0.32); d.updateMatrix(); chairs.setMatrixAt(i, d.matrix);
    for (let k = 0; k < 2; k++) {
      d.position.set(x + (k ? 0.5 : -0.5), 0.38, z - 0.28); d.updateMatrix(); legs.setMatrixAt(i * 2 + k, d.matrix);
    }
  });
  desks.castShadow = chairs.castShadow = true;
  desks.instanceMatrix.needsUpdate = chairs.instanceMatrix.needsUpdate = legs.instanceMatrix.needsUpdate = true;
  scene.add(desks, chairs, legs);
})();

// ---------------------------------------------------------------------------
// ② 学生角色：基础几何拼装 + InstancedMesh 批量（头占身高 38%）
// ---------------------------------------------------------------------------
const SEAT_Y = 0.52;
const BODY_H = 0.62, BODY_R = 0.2;
const HEAD_R = 0.27;                 // 头直径 0.54 ≈ 总高 1.42 的 38%
const HEAD_Y = SEAT_Y + BODY_H + 0.06 + HEAD_R;

const headMesh = new THREE.InstancedMesh(
  new THREE.SphereGeometry(HEAD_R, 12, 10),
  new THREE.MeshStandardMaterial({ roughness: 0.85 }), N);
const bodyMesh = new THREE.InstancedMesh(
  new THREE.CylinderGeometry(BODY_R * 0.85, BODY_R, BODY_H, 8),
  new THREE.MeshStandardMaterial({ roughness: 0.9 }), N);
const armMesh = new THREE.InstancedMesh(
  new THREE.CylinderGeometry(0.06, 0.06, 0.5, 6),
  new THREE.MeshStandardMaterial({ roughness: 0.9 }), N * 2);
const badgeMesh = new THREE.InstancedMesh(
  new THREE.SphereGeometry(0.09, 8, 6),
  new THREE.MeshStandardMaterial({ roughness: 0.5, emissive: 0x000000 }), N);
headMesh.castShadow = bodyMesh.castShadow = true;
scene.add(headMesh, bodyMesh, armMesh, badgeMesh);

// 每生的动画状态
const st = students.map((s, i) => ({
  stand: 0, targetStand: 0,
  hand: 0, targetHand: 0,
  phase: Math.random() * Math.PI * 2,
  turn: 0,
  hl: 0,
}));

const SKIN = [0xffd9b3, 0xf1c9a5, 0xe8b98f, 0xffdfc4];
function uniformColor(s) {
  if (s.gender === 'F') return 0xf07a9e;
  return 0x4a7fd0;
}

const dummy = new THREE.Object3D();
const tmpColor = new THREE.Color();
function updateStudents(t) {
  for (let i = 0; i < N; i++) {
    const s = students[i], a = st[i];
    a.stand += (a.targetStand - a.stand) * 0.12;
    a.hand += (a.targetHand - a.hand) * 0.15;
    const { x, z } = seatPosition(s.row, s.col);
    const breathe = Math.sin(t * 1.6 + a.phase) * 0.018;
    const rise = a.stand * 0.5;                    // 站起整体上移
    const back = a.stand * 0.42;                   // 站起时往后离桌
    const absent = s.attendance === 'absent';
    const vis = absent ? 0.001 : 1;

    // 讨论模式：偶数左转、奇数右转；活动模式轻微晃动
    let faceY = 0;
    if (state.mode === 'discussion') faceY = (i % 2 ? 1 : -1) * 0.9;
    else if (state.mode === 'free') faceY = Math.sin(t * 0.7 + a.phase) * 0.25;

    // 头
    dummy.position.set(x, HEAD_Y + rise + breathe, z + back - 0.02);
    dummy.rotation.set(state.mode === 'selfstudy' ? 0.35 : 0, faceY, 0);
    dummy.scale.setScalar(vis);
    dummy.updateMatrix(); headMesh.setMatrixAt(i, dummy.matrix);
    const hl = a.hl > 0.02;
    tmpColor.setHex(hl ? 0xffd54a : SKIN[i % SKIN.length]);
    headMesh.setColorAt(i, tmpColor);

    // 身体
    dummy.position.set(x, SEAT_Y + BODY_H / 2 + rise + breathe, z + back);
    dummy.rotation.set(state.mode === 'selfstudy' ? 0.12 : 0, faceY, 0);
    dummy.scale.set(vis, vis, vis);
    dummy.updateMatrix(); bodyMesh.setMatrixAt(i, dummy.matrix);
    tmpColor.setHex(hl ? 0xffb300 : uniformColor(s));
    bodyMesh.setColorAt(i, tmpColor);

    // 双臂（举手时一只手抬起）
    for (let k = 0; k < 2; k++) {
      const side = k ? 1 : -1;
      const raised = (k === 0 && a.hand > 0.02);
      dummy.position.set(x + side * (BODY_R + 0.1),
        raised ? SEAT_Y + BODY_H + 0.22 + a.hand * 0.18 + rise : SEAT_Y + BODY_H * 0.55 + rise,
        z + back);
      dummy.rotation.set(raised ? -0.2 : 0.25, faceY, side * (raised ? 0.12 : 0.28));
      dummy.scale.set(vis, vis * (raised ? 0.8 : 1), vis);
      dummy.updateMatrix(); armMesh.setMatrixAt(i * 2 + k, dummy.matrix);
      armMesh.setColorAt(i * 2 + k, tmpColor.setHex(uniformColor(s)));
    }

    // 考勤徽标（头顶悬浮球）
    const showBadge = state.attendanceView && !absent;
    dummy.position.set(x + 0.34, HEAD_Y + rise + 0.34, z + back);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(showBadge ? 1 : 0.001);
    dummy.updateMatrix(); badgeMesh.setMatrixAt(i, dummy.matrix);
    badgeMesh.setColorAt(i, tmpColor.setHex(ATT_COLOR[s.attendance] || 0x4caf50));

    if (a.hl > 0) a.hl = Math.max(0, a.hl - 0.006);
  }
  headMesh.instanceMatrix.needsUpdate = bodyMesh.instanceMatrix.needsUpdate = true;
  armMesh.instanceMatrix.needsUpdate = badgeMesh.instanceMatrix.needsUpdate = true;
  if (headMesh.instanceColor) headMesh.instanceColor.needsUpdate = true;
  if (bodyMesh.instanceColor) bodyMesh.instanceColor.needsUpdate = true;
  if (armMesh.instanceColor) armMesh.instanceColor.needsUpdate = true;
  if (badgeMesh.instanceColor) badgeMesh.instanceColor.needsUpdate = true;
}

// ---------------------------------------------------------------------------
// ③ 教师角色（讲台前，基础几何拼装，可切换姿态）
// ---------------------------------------------------------------------------
const teacher = new THREE.Group();
(function buildTeacher() {
  const skin = new THREE.MeshStandardMaterial({ color: 0xffd9b3, roughness: 0.85 });
  const suit = new THREE.MeshStandardMaterial({ color: 0x2e3b55, roughness: 0.8 });
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 12), skin);
  head.position.y = 2.25; head.castShadow = true; teacher.add(head);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 1.0, 10), suit);
  body.position.y = 1.45; body.castShadow = true; teacher.add(body);
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.85, 8), suit);
    arm.position.set(side * 0.42, 1.5, 0); arm.rotation.z = side * 0.28; teacher.add(arm);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.95, 8), suit);
    leg.position.set(side * 0.16, 0.48, 0); teacher.add(leg);
  }
  teacher.position.set(0, 0, -ROOM_D / 2 + 3.6);
  scene.add(teacher);
})();
function setTeacherPose(mode) {
  teacher.rotation.y = 0;
  teacher.position.x = 0;
  if (mode === 'discussion') teacher.position.x = -ROOM_W * 0.22;
  if (mode === 'quiz') teacher.rotation.y = -0.15;
  if (mode === 'free') teacher.position.x = ROOM_W * 0.18;
}

// ---------------------------------------------------------------------------
// 名牌 DOM（投影学生头顶到屏幕）
// ---------------------------------------------------------------------------
const plates = students.map((s) => {
  const el = document.createElement('div');
  el.className = 'nameplate'; el.textContent = s.name;
  labelsEl.appendChild(el); return el;
});
const proj = new THREE.Vector3();
function updatePlates() {
  for (let i = 0; i < N; i++) {
    if (students[i].attendance === 'absent') { plates[i].style.display = 'none'; continue; }
    const { x, z } = seatPosition(students[i].row, students[i].col);
    proj.set(x, HEAD_Y + st[i].stand * 0.5 + 0.75, z + st[i].stand * 0.42).project(camera);
    if (proj.z > 1) { plates[i].style.display = 'none'; continue; }
    plates[i].style.display = 'block';
    plates[i].style.left = ((proj.x * 0.5 + 0.5) * window.innerWidth) + 'px';
    plates[i].style.top = ((-proj.y * 0.5 + 0.5) * window.innerHeight) + 'px';
    plates[i].style.opacity = camRadius > 26 ? '0.55' : '1';
  }
}

// ---------------------------------------------------------------------------
// ⑤ 界面功能：左侧七入口 + 底部五模式 + 右侧抽屉
// ---------------------------------------------------------------------------
function toast(msg) {
  toastEl.textContent = msg; toastEl.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => toastEl.classList.remove('show'), 1800);
}

function renderLeftbar() {
  leftbar.innerHTML = '';
  features.forEach(f => {
    const b = document.createElement('button');
    b.className = 'menu-btn' + (state.feature === f.id ? ' active' : '');
    b.innerHTML = `<span class="ico">${f.icon || '•'}</span><span class="txt">${f.name}</span>`;
    b.onclick = () => onFeature(f.id);
    leftbar.appendChild(b);
  });
}
function renderModebar() {
  modebar.innerHTML = '';
  modes.forEach((m, idx) => {
    const b = document.createElement('button');
    b.className = 'mode-btn' + (state.mode === m.id ? ' active' : '');
    b.innerHTML = `<span>${m.icon || '•'}</span>${m.name}`;
    b.onclick = () => setMode(m.id);
    modebar.appendChild(b);
  });
  const cur = modes.find(m => m.id === state.mode) || modes[0];
  tbMode.textContent = `${cur?.icon || '📖'} ${cur?.name || '讲授'}`;
}
function setMode(id) {
  state.mode = id;
  st.forEach(a => { a.targetStand = 0; a.targetHand = 0; });
  if (id === 'quiz') st.forEach(a => { if (Math.random() < 0.12) a.targetHand = 1; });
  setTeacherPose(id);
  renderModebar();
  toast(`已切换到「${modes.find(m => m.id === id)?.name || id}」模式`);
}

function openDrawer(icon, title, sub, html) {
  dIco.textContent = icon; dTitle.textContent = title; dSub.textContent = sub || '';
  dBody.innerHTML = html; drawerEl.classList.add('open');
}
function closeDrawer() { drawerEl.classList.remove('open'); state.feature = null; renderLeftbar(); }
$('drawer-close').onclick = closeDrawer;

function studentCard(i) {
  const s = students[i];
  return `<div class="stu-card">
      <div class="stu-avatar">${s.name.slice(-1)}</div>
      <h3>${s.name}</h3>
      <div class="meta">${W.className || ''} · 学号 ${s.id} · 第${s.row}排第${s.col}列</div>
      <div class="badge-row">${(s.tags || []).map(t => `<span class="badge">${t}</span>`).join('')}
        <span class="badge" style="background:#fff0e2;color:#c66">${ATT_TEXT[s.attendance] || '到勤'}</span></div>
    </div>
    <div class="info-grid">
      <div class="info-box"><div class="k">成绩</div><div class="v">${s.score}</div></div>
      <div class="info-box"><div class="k">性别</div><div class="v">${s.gender === 'F' ? '女' : '男'}</div></div>
    </div>
    <div class="chart-title">教师评语</div>
    <div class="note-box">${s.note || '暂无评语'}</div>`;
}

function onFeature(id) {
  state.feature = id; renderLeftbar();
  if (id === 'rollcall') { rollCall(); state.feature = null; renderLeftbar(); return; }
  if (id === 'attendance') { renderAttendance(); return; }
  if (id === 'archive') { openDrawer('🗂️', '档案抽屉', '点击 3D 教室中的学生查看',
      `<div style="font-size:13px;color:#778;line-height:1.8">点击场景中任意一名学生，或在下方选人：</div>
       <div class="seat-grid" style="grid-template-columns:repeat(${COLS},1fr);margin-top:12px">
       ${students.map((s, i) => `<div class="seat-cell" data-stu="${i}">${s.name.slice(-2)}</div>`).join('')}</div>`);
    dBody.querySelectorAll('[data-stu]').forEach(el => el.onclick = () => selectStudent(Number(el.dataset.stu)));
    return;
  }
  if (id === 'score') { renderScore(); return; }
  if (id === 'mode') { toast('使用屏幕底部模式条切换 1~5 种课堂模式'); closeDrawer(); return; }
  if (id === 'seating') { renderSeating(); return; }
  if (id === 'dashboard') { renderDashboard(); return; }
}

function selectStudent(i) {
  state.selected = i;
  st[i].hl = 1; st[i].targetStand = 1;
  setTimeout(() => { if (state.highlight !== i) st[i].targetStand = 0; }, 1200);
  openDrawer('🗂️', students[i].name + ' · 学生档案', `${W.className || ''} · 学号 ${students[i].id}`, studentCard(i));
}

function rollCall() {
  const pool = students.map((s, i) => i).filter(i => ['present', 'late'].includes(students[i].attendance));
  if (!pool.length) { toast('没有可点名的学生'); return; }
  if (state.rollUsed.size >= pool.length) state.rollUsed.clear();
  let pick;
  do { pick = pool[Math.floor(Math.random() * pool.length)]; } while (state.rollUsed.has(pick));
  state.rollUsed.add(pick); state.highlight = pick;
  st.forEach((a, i) => { a.targetStand = (i === pick) ? 1 : 0; a.targetHand = 0; a.hl = 0; });
  st[pick].hl = 1;
  toast(`🎯 点到：${students[pick].name}`);
  selectStudent(pick);
}

function renderAttendance() {
  state.attendanceView = true;
  const cnt = k => students.filter(s => s.attendance === k).length;
  const legend = Object.keys(ATT_TEXT).map(k => `<span style="margin-right:12px">
      <span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:#${ATT_COLOR[k].toString(16).padStart(6,'0')}"></span>
      ${ATT_TEXT[k]} ${cnt(k)}</span>`).join('');
  openDrawer('✅', '考勤点评', '3D 场景学生头顶已显示状态色',
    `<div style="font-size:13px;line-height:2">${legend}</div>
     <div class="chart-title">学生名单</div>
     ${students.map((s, i) => `<div class="bar-row" data-att="${i}" style="cursor:pointer">
        <span class="bl" style="width:70px">${s.name}</span>
        <span style="flex:1;font-size:12px;color:#778">${ATT_TEXT[s.attendance]}</span>
        <span style="width:8px;height:8px;border-radius:50%;background:#${ATT_COLOR[s.attendance].toString(16).padStart(6,'0')}"></span>
      </div>`).join('')}`);
  dBody.querySelectorAll('[data-att]').forEach(el => el.onclick = () => selectStudent(Number(el.dataset.att)));
}

function renderScore() {
  const arr = students.map(s => s.score);
  const avg = arr.reduce((a, b) => a + b, 0) / N;
  const max = Math.max(...arr), min = Math.min(...arr);
  const buckets = [['90-100', 0], ['80-89', 0], ['70-79', 0], ['60-69', 0], ['<60', 0]];
  arr.forEach(v => {
    if (v >= 90) buckets[0][1]++; else if (v >= 80) buckets[1][1]++;
    else if (v >= 70) buckets[2][1]++; else if (v >= 60) buckets[3][1]++;
    else buckets[4][1]++;
  });
  const peak = Math.max(...buckets.map(b => b[1]), 1);
  openDrawer('📊', '成绩分析', `${W.className || ''} · ${W.subject || ''}`,
    `<div class="kpi-row">
       <div class="kpi"><div class="num">${avg.toFixed(1)}</div><div class="lbl">平均分</div></div>
       <div class="kpi"><div class="num">${max}</div><div class="lbl">最高分</div></div>
       <div class="kpi"><div class="num">${min}</div><div class="lbl">最低分</div></div>
       <div class="kpi"><div class="num">${N}</div><div class="lbl">参考人数</div></div>
     </div>
     <div class="chart-title">分数段分布</div>
     ${buckets.map(([label, v]) => `<div class="bar-row">
        <span class="bl">${label}</span>
        <span class="bar-track"><span class="bar-fill" style="width:${v / peak * 100}%"></span></span>
        <span class="bv">${v}</span></div>`).join('')}`);
}

function renderSeating() {
  openDrawer('🪑', '座位表', '点击格子定位到该学生',
    `<div class="blackboard-strip">黑 板 · 讲 台</div>
     <div class="seat-grid" style="grid-template-columns:repeat(${COLS},34px)">
     ${students.map((s, i) => `<div class="seat-cell ${s.attendance}" data-seat="${i}"
        style="width:34px;height:30px;font-size:10px" title="${s.name}">${s.name.slice(-2)}</div>`).join('')}</div>`);
  dBody.querySelectorAll('[data-seat]').forEach(el => el.onclick = () => {
    const i = Number(el.dataset.seat); selectStudent(i);
    const { x, z } = seatPosition(students[i].row, students[i].col);
    camTarget.set(x, 1.2, z); applyCamera();
  });
}

function renderDashboard() {
  const n = N || 1;
  const present = students.filter(s => s.attendance === 'present').length;
  const late = students.filter(s => s.attendance === 'late').length;
  const girls = students.filter(s => s.gender === 'F').length;
  const avg = students.reduce((a, s) => a + s.score, 0) / n;
  openDrawer('📈', '数据看板', `${W.className || ''} · 实时汇总`,
    `<div class="kpi-row">
       <div class="kpi"><div class="num">${N}</div><div class="lbl">班级人数</div></div>
       <div class="kpi"><div class="num">${(present / n * 100).toFixed(0)}%</div><div class="lbl">出勤率</div></div>
       <div class="kpi"><div class="num">${avg.toFixed(1)}</div><div class="lbl">平均成绩</div></div>
       <div class="kpi"><div class="num">${late}</div><div class="lbl">迟到人数</div></div>
     </div>
     <div class="chart-title">男女比例</div>
     <div class="bar-row"><span class="bl">女生</span>
       <span class="bar-track"><span class="bar-fill" style="width:${girls / n * 100}%"></span></span>
       <span class="bv">${girls}</span></div>
     <div class="bar-row"><span class="bl">男生</span>
       <span class="bar-track"><span class="bar-fill" style="width:${(N - girls) / n * 100}%"></span></span>
       <span class="bv">${N - girls}</span></div>`);
}

// ---------------------------------------------------------------------------
// 交互：raycaster 点击学生 / 键盘 / 鼠标拖拽 / 触屏摇杆
// ---------------------------------------------------------------------------
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
let dragging = false, lastX = 0, lastY = 0;

renderer.domElement.addEventListener('pointerdown', e => {
  dragging = false; lastX = e.clientX; lastY = e.clientY;
});
renderer.domElement.addEventListener('pointermove', e => {
  if (e.buttons === 0 || e.pointerType === 'touch' && e.clientX < window.innerWidth * 0.4) return;
  if (Math.abs(e.clientX - lastX) + Math.abs(e.clientY - lastY) > 4) dragging = true;
  if (dragging) {
    camTheta -= (e.clientX - lastX) * 0.005;
    camPhi = Math.max(0.25, Math.min(1.42, camPhi - (e.clientY - lastY) * 0.004));
    lastX = e.clientX; lastY = e.clientY; applyCamera();
  }
});
renderer.domElement.addEventListener('pointerup', e => {
  if (dragging) return;
  mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(mouse, camera);
  const hit = raycaster.intersectObjects([headMesh, bodyMesh], false)[0];
  if (hit && hit.instanceId != null && hit.instanceId < N) selectStudent(hit.instanceId);
});
renderer.domElement.addEventListener('wheel', e => {
  camRadius = Math.max(6, Math.min(34, camRadius + e.deltaY * 0.02)); applyCamera();
}, { passive: true });

window.addEventListener('keydown', e => {
  if (e.key >= '1' && e.key <= '5' && modes[+e.key - 1]) setMode(modes[+e.key - 1].id);
  if (e.key.toLowerCase() === 'r') rollCall();
  if (e.key === 'Escape') closeDrawer();
});

// 触屏摇杆（左下半屏移动视角目标）
(function joystick() {
  if (!('ontouchstart' in window)) return;
  document.body.classList.add('touch');
  const base = $('joystick-base'), knob = $('joystick-knob');
  let active = false, cx = 0, cy = 0;
  base.addEventListener('touchstart', e => {
    active = true; const r = base.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2;
  }, { passive: true });
  base.addEventListener('touchmove', e => {
    if (!active) return;
    const dx = e.touches[0].clientX - cx, dy = e.touches[0].clientY - cy;
    knob.style.transform = `translate(${dx * 0.4}px,${dy * 0.4}px)`;
    const f = 0.06;
    const fx = Math.cos(camTheta) * -dy * f + Math.sin(camTheta) * dx * f;
    const fz = Math.sin(camTheta) * dy * f + Math.cos(camTheta) * dx * f;
    camTarget.x = Math.max(-ROOM_W / 2, Math.min(ROOM_W / 2, camTarget.x + fx));
    camTarget.z = Math.max(-ROOM_D / 2, Math.min(ROOM_D / 2, camTarget.z + fz));
    applyCamera();
  }, { passive: true });
  base.addEventListener('touchend', () => { active = false; knob.style.transform = ''; });
})();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------------------------------------------------------------------------
// ⑥ 动画 + ⑦ 启动
// ---------------------------------------------------------------------------
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();
  updateStudents(t);
  updatePlates();
  teacher.position.y = Math.sin(t * 1.3) * 0.02;
  renderer.render(scene, camera);
}

function start() {
  $('welcome').classList.add('hide');
  document.body.classList.add('ready');
}
$('w-start').onclick = start;

// 初始化 UI
$('tb-count').textContent = `👥 ${N} 人`;
$('w-title').textContent = W.className || '3D 工作台';
$('w-sub').textContent = [W.school, W.subject].filter(Boolean).join(' · ');
$('w-intro').textContent = W.welcome || '欢迎来到 3D 智能工作台';
renderLeftbar();
renderModebar();
setTeacherPose(state.mode);
updateStudents(0);
animate();

// 单文件模式下 three 通过 blobURL 加载，body 淡入由打包脚本处理
if (!document.body.classList.contains('ready')) document.body.classList.add('ready');
