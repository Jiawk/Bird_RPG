/* ============================================================
   主程序：输入 / 自动战斗 / 主循环
   ============================================================ */
'use strict';

const Input = {
  keys: {}, mouse: { x: 0, y: 0, down: false, right: false },
  moveStick: { x: 0, y: 0, active: false },
  aimStick: { x: 0, y: 0, active: false },
  isTouch: false
};

let prevBossKills = 0;
let autoSaveAcc = 0;
let autoSkillCd = 0;
const AUTO_SKILL_GAP = 1.5;   // 自动技能：每个技能之间至少 1.5 秒

/* ---------------- 启动 ---------------- */
/* 效率统计：10 个 6 秒桶滑动窗口 */
function perfInit() {
  G.perf = { buckets: [], acc: { k:0, e:0, g:0, i:0 }, t: 0 };
}
function perfAdd(kind, n) {
  if (!G.perf) perfInit();
  if (G.perf.acc[kind] === undefined) G.perf.acc[kind] = 0;
  G.perf.acc[kind] += (n || 1);
}
function perfTick(dt) {
  if (!G.perf) perfInit();
  G.perf.t += dt;
  if (G.perf.t >= 6) {
    G.perf.t = 0;
    G.perf.buckets.push(Object.assign({ k:0,e:0,g:0,i:0 }, G.perf.acc));
    G.perf.acc = { k:0, e:0, g:0, i:0 };
    if (G.perf.buckets.length > 10) G.perf.buckets.shift();
  }
}
function perfRates() {
  const p = G.perf || { buckets: [], acc: { k:0,e:0,g:0,i:0 }, t:0 };
  const sum = { k:0, e:0, g:0, i:0 };
  p.buckets.forEach(b => { for (const k in sum) sum[k] += (b[k] || 0); });
  for (const k in sum) sum[k] += (p.acc[k] || 0);
  // 窗口实际时长（分钟）
  const mins = Math.max((p.buckets.length * 6 + p.t) / 60, 1 / 60);
  const out = {};
  for (const k in sum) out[k] = Math.round(sum[k] / mins);
  return out;
}

function startGame() {
  const p = G.player;
  prevBossKills = p.bossKills;
  showScreen('game');
  enterRoom(p.room === undefined ? TOWN : p.room);
  updateHUD(1);
  autoSaveAcc = 0;
  try { if (typeof noticeLoad === 'function') noticeLoad(); } catch (e) {}

  // 账号级新手引导：旧账号可跳过，首个新角色必须完成。
  try { if (typeof startNewbieGuide === 'function') startNewbieGuide(); } catch (e) {}
  // 一次性福利邮件
  try {
    if (typeof mailEnsureWelfare === 'function') {
      const m = mailEnsureWelfare(p);
      if (m) setTimeout(() => toast('📮 收到版本福利邮件，去邮箱领取 1000 BOSS凭证'), 600);
      if (typeof mailRefreshDot === 'function') mailRefreshDot();
    }
  } catch (e) { console.warn('welfare', e); }
}

/* ---------------- 输入 ---------------- */
function initInput() {
  window.addEventListener('keydown', e => {
    const t = e.target;
    // 正在输入框里打字：不拦截任何按键（否则无法输入兑换码）
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    const k = e.key.toLowerCase();
    Input.keys[k] = true;
    if (G.screen !== 'game') return;

    // 技能 QWER + D 冲刺
    if (['q', 'w', 'e', 'r', 'd'].includes(k)) { castSkillKey(k); e.preventDefault(); return; }

    switch (k) {
      case 'a': handleCommand('autoAtk'); e.preventDefault(); break;
      case 's': handleCommand('autoSkill'); e.preventDefault(); break;
      case 'f': handleCommand('potion'); e.preventDefault(); break;
      case 'b': case 'i': handleCommand('bag'); e.preventDefault(); break;
      case 'c': handleCommand('char'); break;
      case 'k': handleCommand('skill'); break;
      case 'm': handleCommand('map'); break;
      case 't': handleCommand('craft'); break;   // T = 锻造台（打造 / 强化 / 升星）
      case 'v': handleCommand('tower'); break;   // V = 爬塔
      case 'g': handleCommand('beast'); e.preventDefault(); break;   // G = 驯兽师（坐骑/宠物）
      case 'j':
      case 'l': handleCommand('quest'); break;   // 任务面板（J / L 都可以）
      case 'x': useGatherRing(); break;          // 聚合之戒
      case 'n':                                  // 连按三次 N 才呼出调试面板
        G._nCount = (G._nCount || 0) + 1;
        clearTimeout(G._nTimer);
        G._nTimer = setTimeout(() => { G._nCount = 0; }, 700);
        if (G._nCount >= 3) { G._nCount = 0; clearTimeout(G._nTimer); handleCommand('debug'); }
        break;
      case 'h': handleCommand('town'); break;   // H = 回城
      case 'escape':
        if (!$('modal').classList.contains('hidden')) closeModal();
        else handleCommand('settings');
        break;
      case 'f5': e.preventDefault(); handleCommand('save'); break;   // 存档
      case ' ':
      case 'arrowup': case 'arrowdown': case 'arrowleft': case 'arrowright':
        e.preventDefault(); break;
    }
  });
  window.addEventListener('keyup', e => { Input.keys[e.key.toLowerCase()] = false; });

  CV.addEventListener('mousemove', e => { Input.mouse.x = e.clientX; Input.mouse.y = e.clientY; });
  CV.addEventListener('mousedown', e => {
    if (e.button === 0) {
      // 左键优先判断是否点在 NPC 上 → 交互（不再误触发攻击）
      const wx0 = e.clientX + CAM.x;
      const wy0 = e.clientY / YS + CAM.y;
      const npcL = npcAt(wx0, wy0);
      if (npcL) { G.moveTarget = null; interactNPC(npcL); return; }
      Input.mouse.down = true; Input.mouse.right = false; G.moveTarget = null;
    }
    if (e.button === 2) {
      Input.mouse.right = true;
      // 右键：点 NPC 就交互，否则走过去
      const wx = e.clientX + CAM.x;
      const wy = e.clientY / YS + CAM.y;
      const npc = npcAt(wx, wy);
      if (npc) { G.moveTarget = null; interactNPC(npc); return; }
      G.moveTarget = { x: wx, y: wy };
    }
  });
  window.addEventListener('mouseup', e => {
    if (e.button === 0) Input.mouse.down = false;
    if (e.button === 2) Input.mouse.right = false;   // 松开不停，继续走
  });
  // 触屏：轻点 NPC 交互
  let _tapX = 0, _tapY = 0, _tapT = 0;
  CV.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) return;
    _tapX = e.touches[0].clientX; _tapY = e.touches[0].clientY; _tapT = Date.now();
  }, { passive: true });
  CV.addEventListener('touchend', e => {
    if (Date.now() - _tapT > 350) return;      // 长按 / 拖动摇杆不算
    const npcT = npcAt(_tapX + CAM.x, _tapY / YS + CAM.y);
    if (npcT) { G.moveTarget = null; interactNPC(npcT); }
  }, { passive: true });

  // 首次点击/触摸时解锁音频（移动端必需）
  const _unlock = () => { if (typeof Sfx !== 'undefined') Sfx.unlock(); };
  document.addEventListener('pointerdown', _unlock, { once: true });
  document.addEventListener('touchstart', _unlock, { once: true, passive: true });

  // 全局禁用右键菜单（Mac 双指点按也不会弹出来）
  document.addEventListener('contextmenu', e => e.preventDefault());
  CV.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('resize', resizeCanvas);

  if ('ontouchstart' in window) {
    Input.isTouch = true;
    $('touch').classList.remove('hidden');
    setupSticks();
  }
}

function setupSticks() {
  const mk = (el, obj) => {
    let cx = 0, cy = 0, id = null;
    el.addEventListener('touchstart', e => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      cx = r.left + r.width / 2; cy = r.top + r.height / 2;
      id = e.changedTouches[0].identifier; obj.active = true;
    }, { passive: false });
    el.addEventListener('touchmove', e => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier !== id) continue;
        let dx = t.clientX - cx, dy = t.clientY - cy;
        const len = Math.hypot(dx, dy) || 1, max = 44;
        if (len > max) { dx = dx / len * max; dy = dy / len * max; }
        obj.x = dx / max; obj.y = dy / max;
        el.querySelector('i').style.transform = `translate(${dx}px,${dy}px)`;
      }
    }, { passive: false });
    const end = e => {
      e.preventDefault();
      obj.active = false; obj.x = 0; obj.y = 0; id = null;
      el.querySelector('i').style.transform = 'translate(0,0)';
    };
    el.addEventListener('touchend', end, { passive: false });
    el.addEventListener('touchcancel', end, { passive: false });
  };
  mk($('stickMove'), Input.moveStick);
}

/* ---------------- 玩家 ---------------- */
function updatePlayer(dt) {
  const p = G.player, w = G.world;
  if (!p || !w) return;

  for (const k in p.cd) if (p.cd[k] > 0) p.cd[k] = Math.max(0, p.cd[k] - dt);
  if (p.attackCd > 0) p.attackCd -= dt;
  if (p.attackAnim > 0) p.attackAnim -= dt;
  if (p.castAnim > 0) p.castAnim -= dt;
  if (p.swingT > 0) p.swingT -= dt;

  // 剑圣风暴 / 恶魔变身的持续效果（伤害 tick、回血、免疫倒计时）
  if (typeof updatePlayerBuffs === 'function') updatePlayerBuffs(p, dt);
  for (let i = p.buffs.length - 1; i >= 0; i--) {
    const b = p.buffs[i];
    b.t -= dt;
    if (b.t <= 0) { p.buffs.splice(i, 1); recalcStats(p); }
  }
  if (p.stats.invis > 0) p.stats.invis = Math.max(0, p.stats.invis - dt);

  if (G.debug && G.debug.infMp) p.mp = p.stats.mpMax;
  else {
    // 百分比回蓝 + 光环固定回蓝（辉煌光环）
    p.mp = Math.min(p.stats.mpMax,
      p.mp + (p.stats.mpMax * p.stats.mpRegen + (p.stats.auraMpRegen || 0)) * dt);
  }
  // 生命回复（邪恶光环）
  if (p.stats.auraHpRegenPct > 0 && !p.dead) {
    p.hp = Math.min(p.stats.hpMax, p.hp + p.stats.hpMax * p.stats.auraHpRegenPct * dt);
  }

  // 世界BOSS 击飞眩晕：期间无法移动
  if (p.stun > 0) {
    p.stun = Math.max(0, p.stun - dt);
    if (p.knock && p.knock.t > 0) {
      p.knock.t -= dt;
      const kk = p.knock;
      p.x += kk.vx * dt; p.y += kk.vy * dt;
      kk.vx *= 0.88; kk.vy *= 0.88;
    }
    return;
  }
  // 移动：方向键 / 触屏摇杆 / 按住右键跟随鼠标
  let mx = 0, my = 0;
  if (Input.keys['arrowleft'] || Input.keys['arrowright'] || Input.keys['arrowup'] || Input.keys['arrowdown']) G.moveTarget = null;
  if (Input.keys['arrowleft']) mx -= 1;
  if (Input.keys['arrowright']) mx += 1;
  if (Input.keys['arrowup']) my -= 1;
  if (Input.keys['arrowdown']) my += 1;
  if (Input.moveStick.active) { mx += Input.moveStick.x; my += Input.moveStick.y; }

  // 移速 = 基础 + 坐骑加成 + 光环加成
  const spdMul = 1 + ((p.stats && p.stats.mountSpd) || 0) + ((p.stats && p.stats.auraMoveSpd) || 0);
  const SPD = 235 * spdMul;
  let len = Math.hypot(mx, my);
  if (len > 0.1) {
    mx /= len; my /= len;
    p.x += mx * SPD * dt;
    p.y += my * SPD * dt;
  } else if (G.moveTarget) {
    const dx = G.moveTarget.x - p.x, dy = G.moveTarget.y - p.y;
    const dd = Math.hypot(dx, dy);
    if (dd > 10) {
      p.x += (dx / dd) * SPD * dt;
      p.y += (dy / dd) * SPD * dt;
      len = 1;
    } else {
      G.moveTarget = null;   // 到达
    }
  }
  p.x = clamp(p.x, p.r, w.W - p.r);
  p.y = clamp(p.y, p.r, w.H - p.r);

  // 朝向
  if (Input.isTouch && Input.aimStick.active && Math.hypot(Input.aimStick.x, Input.aimStick.y) > 0.2) {
    p.dir = Math.atan2(Input.aimStick.y, Input.aimStick.x);
  } else if (!Input.isTouch) {
    p.dir = Math.atan2((Input.mouse.y / YS) + CAM.y - p.y, Input.mouse.x + CAM.x - p.x);
  } else if (len > 0.1) {
    p.dir = Math.atan2(my, mx);
  }

  // 手动攻击
  if (Input.mouse.down || Input.keys['j']) playerAttack();

  // 自动战斗
  autoBattleTick(dt);
}

/* ---------------- 聚合之戒 ---------------- */
function useGatherRing() {
  const p = G.player, w = G.world;
  if (!p || !p.stats) return;
  if (!p.stats.gatherRing) { toast('需要装备「聚合之戒」'); return; }
  const now = Date.now();
  if (p.gatherCd && now < p.gatherCd) { toast(`聚合冷却中 ${Math.ceil((p.gatherCd - now) / 1000)}s`); return; }
  if (!w || w.isTown) { toast('城镇里没有怪物'); return; }
  p.gatherCd = now + 30000;
  let n = 0;
  w.monsters.forEach(m => {
    if (!m.alive || m.isBoss) return;
    const a = Math.random() * 6.283, d = 48 + Math.random() * 46;
    m.x = p.x + Math.cos(a) * d;
    m.y = p.y + Math.sin(a) * d;
    n++;
  });
  spawnVfx(p.x, p.y, '#ffd24a', 220, 'aoe', 0.9);
  toast(`聚合之戒：吸来 ${n} 只怪物`);
}

/* ---------------- 召唤灵兽（召唤之戒） ----------------
   进入战斗才触发；存在 30 秒；结束后冷却 60 秒 */
const SUMMON_LIFE = 30, SUMMON_CD = 60;

function summonInCombat() {
  const w = G.world;
  if (!w || w.isTown) return false;
  for (const m of w.monsters) {
    if (m.alive) return true;
  }
  return false;
}

function updatePet(dt) {
  const p = G.player, w = G.world;
  if (!p || !p.stats || !w) { G.pet = null; return; }
  const has = !!p.stats.summonRing;
  if (!has) { G.pet = null; if (G.summonCd) G.summonCd = Math.max(0, G.summonCd - dt); return; }

  if (!G.summonState) G.summonState = { left: 0, cd: 0 };

  // 冷却倒计时
  if (G.summonState.cd > 0) G.summonState.cd = Math.max(0, G.summonState.cd - dt);

  // 未召唤：只有进入战斗且冷却好了才召唤
  if (!G.pet) {
    if (G.summonState.cd > 0) return;
    if (!summonInCombat()) return;
    G.pet = {
      x: p.x - 40, y: p.y + 24, atkCd: 0, phase: 0, dir: 1,
      hpMax: Math.round(p.stats.hpMax * 0.45), hp: 0,
      atk: p.stats.power * 0.55, target: null
    };
    G.pet.hp = G.pet.hpMax;
    G.summonState.left = SUMMON_LIFE;
    spawnVfx(p.x - 40, p.y + 24, '#7ae6ff', 64, 'pillar', 0.75);
    if (typeof Sfx !== 'undefined') Sfx.play('beastRoar');
    if (typeof toast === 'function') toast(`✦ 召唤之戒：幼龙出战 ${SUMMON_LIFE}s`);
    if (typeof logMsg === 'function') logMsg(`召唤幼龙协助战斗 ${SUMMON_LIFE}s`, 'level');
  }

  // 存在时间
  G.summonState.left -= dt;
  if (G.summonState.left <= 0) {
    const pet = G.pet;
    if (pet) spawnVfx(pet.x, pet.y, '#7ae6ff', 46, 'pillar', 0.5);
    G.pet = null;
    G.summonState.cd = SUMMON_CD;
    if (typeof toast === 'function') toast(`幼龙消散，冷却 ${SUMMON_CD}s`);
    return;
  }

  const pet = G.pet;
  pet.phase += dt;
  pet.hpMax = Math.round(p.stats.hpMax * 0.45);     // 随主人成长
  pet.atk = p.stats.power * 0.55;
  if (pet.hp > pet.hpMax) pet.hp = pet.hpMax;

  // 找目标：优先附近怪物（城镇里只跟随）
  if (w.isTown) { pet.target = null; }
  else if (!pet.target || !pet.target.alive || Math.hypot(pet.target.x - pet.x, pet.target.y - pet.y) > 380) {
    pet.target = null;
    let best = null, bd = 300;
    for (const m of w.monsters) {
      if (!m.alive) continue;
      const d = Math.hypot(m.x - pet.x, m.y - pet.y);
      if (d < bd) { bd = d; best = m; }
    }
    pet.target = best;
  }

  const SPEED = 240;
  if (pet.target) {
    const t = pet.target;
    const dx = t.x - pet.x, dy = t.y - pet.y, d = Math.hypot(dx, dy) || 1;
    if (d > 52) {
      pet.x += dx / d * SPEED * dt;
      pet.y += dy / d * SPEED * dt;
      pet.dir = dx >= 0 ? 1 : -1;
    }
    pet.atkCd -= dt;
    if (pet.atkCd <= 0 && d <= 70) {
      pet.atkCd = 1.0;
      damageMonster(t, pet.atk, 'pet');
      spawnVfx(t.x, t.y, '#7fe6ff', 46, 'hit', 0.3);
      spawnVfx(pet.x, pet.y, '#4ad4ff', 30, 'melee', 0.25);
    }
  } else {
    const dx = p.x - pet.x, dy = p.y - pet.y, d = Math.hypot(dx, dy) || 1;
    if (d > 64) {
      pet.x += dx / d * SPEED * dt;
      pet.y += dy / d * SPEED * dt;
      pet.dir = dx >= 0 ? 1 : -1;
    }
    pet.atkCd = Math.min(pet.atkCd, 0.3);
  }

  if (Math.hypot(p.x - pet.x, p.y - pet.y) > 600) { pet.x = p.x - 40; pet.y = p.y + 24; }
}

/* ---------------- 出战宠物 ----------------
   跟随主人、自动索敌、按类型攻击；血量归零则收回 */
function updateBattlePet(dt) {
  const p = G.player, w = G.world;
  if (!p || !p.stats || !w) { G.bpet = null; return; }
  const def = (typeof activeBattlePet === 'function') ? activeBattlePet(p) : null;
  if (!def) { G.bpet = null; return; }

  // 阵亡冷却
  if (!G.bpet && G.bpetCd > 0) { G.bpetCd = Math.max(0, G.bpetCd - dt); return; }

  const st = battlePetStats(p, def);
  if (!G.bpet) {
    G.bpet = {
      def, x: p.x + 44, y: p.y + 26, atkCd: 0, phase: 0, dir: -1,
      hpMax: st.hpMax, hp: st.hpMax, atk: st.atk, target: null, skillCd: def.skill ? def.skill.cd : 0
    };
  }
  const pet = G.bpet;
  pet.def = def;
  pet.phase += dt;
  pet.hpMax = st.hpMax; pet.atk = st.atk;

  // 索敌
  if (w.isTown) pet.target = null;
  else if (!pet.target || !pet.target.alive || Math.hypot(pet.target.x - pet.x, pet.target.y - pet.y) > 420) {
    pet.target = null;
    let best = null, bd = 360;
    for (const m of w.monsters) {
      if (!m.alive) continue;
      const d = Math.hypot(m.x - pet.x, m.y - pet.y);
      if (d < bd) { bd = d; best = m; }
    }
    pet.target = best;
  }

  const SPEED = def.speed || 250;
  const RANGE = def.range || 60;
  if (pet.target) {
    const t = pet.target;
    const dx = t.x - pet.x, dy = t.y - pet.y, d = Math.hypot(dx, dy) || 1;
    if (d > RANGE - 10) {
      pet.x += dx / d * SPEED * dt;
      pet.y += dy / d * SPEED * dt;
      pet.dir = dx >= 0 ? 1 : -1;
    }
    pet.atkCd -= dt;
    if (pet.skillCd > 0) pet.skillCd -= dt;
    if (pet.atkCd <= 0 && d <= RANGE + 12) {
      pet.atkCd = 1 / (def.as || 1) + 0.35;
      // 宠物出手音效（节流，避免连发吵闹）
      const _now = Date.now();
      if (typeof Sfx !== 'undefined' && _now - (G._petSfxAt || 0) > 2500) {
        G._petSfxAt = _now;
        Sfx.play('petAttack', 0.55);
      }
      pet.dir = dx >= 0 ? 1 : -1;
      // 法师技能
      if (def.skill && pet.skillCd <= 0) {
        const sk = def.skill;
        pet.skillCd = sk.cd;
        const dmg = pet.atk * sk.mul;
        let dealt = 0;
        if (sk.aoe) {
          // 范围：命中半径内所有怪物
          for (const m2 of w.monsters) {
            if (!m2.alive) continue;
            if (Math.hypot(m2.x - t.x, m2.y - t.y) <= (sk.r || 80)) {
              damageMonster(m2, dmg, 'pet');
              dealt += dmg;
              if (sk.burn) m2.burn = { dps: dmg * sk.burn.dps, t: sk.burn.dur };
            }
          }
        } else {
          damageMonster(t, dmg, 'pet');
          dealt = dmg;
          if (sk.burn) t.burn = { dps: dmg * sk.burn.dps, t: sk.burn.dur };
        }
        spawnVfx(t.x, t.y, sk.color, sk.r || 70, sk.aoe ? 'aoe' : 'hit', 0.55);
        if (sk.heal) {                       // 命中回血（蘑菇精）
          pet.hp = Math.min(pet.hpMax, pet.hp + pet.hpMax * sk.heal);
          spawnVfx(pet.x, pet.y, '#9aef7a', 40, 'pillar', 0.4);
        }
        if (sk.drain) {                      // 吸血（幽影兽）
          pet.hp = Math.min(pet.hpMax, pet.hp + dealt * sk.drain);
        }
        if (typeof Sfx !== 'undefined') {
          const now2 = Date.now();
          if (now2 - (G._petSkillSfxAt || 0) > 1200) {
            G._petSkillSfxAt = now2;
            Sfx.play(def.skillSound || 'cast', 0.7);
          }
        }
      } else if (def.type === 'melee') {
        damageMonster(t, pet.atk, 'pet');
        spawnVfx(t.x, t.y, def.color || '#9fe8ff', 40, 'melee', 0.28);
      } else {
        // 远程：飞一个弹道（朝目标方向）
        const ang = Math.atan2(t.y - pet.y, t.x - pet.x);
        const spd = 620;
        w.projectiles.push({
          x: pet.x + Math.cos(ang) * 20, y: pet.y - 18 + Math.sin(ang) * 20,
          vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
          life: 1.3, dead: false, pierce: false, dmg: pet.atk,
          color: def.color || '#7fd4ff', shape: 'orb',
          hitSet: new Set(), isSkill: false, isPet: true, target: t,
          splash: null, hitFx: null
        });
      }
    }
  } else {
    const dx = p.x + 44 - pet.x, dy = p.y + 26 - pet.y, d = Math.hypot(dx, dy) || 1;
    if (d > 70) {
      pet.x += dx / d * SPEED * dt;
      pet.y += dy / d * SPEED * dt;
      pet.dir = dx >= 0 ? 1 : -1;
    }
    pet.atkCd = Math.min(pet.atkCd, 0.4);
  }

  // 离太远拉回
  if (Math.hypot(p.x - pet.x, p.y - pet.y) > 700) { pet.x = p.x + 44; pet.y = p.y + 26; }

  // 被近身怪物攻击 → 掉血；归零退场 8 秒
  if (pet.target && pet.target.alive) {
    const mt = pet.target;
    const dm = Math.hypot(mt.x - pet.x, mt.y - pet.y);
    const diff = (G.diff && DATA.DIFFICULTY[G.diff]) ? DATA.DIFFICULTY[G.diff].atkMul : 1;
    if (dm < (mt.r + 22) * (mt.atkRangeMul || 1)) {
      pet.hp -= (mt.atk * diff * 0.9) * dt;
    }
  }
  if (pet.hp <= 0) {
    spawnVfx(pet.x, pet.y, '#ff6a4a', 40, 'pillar', 0.5);
    if (typeof Sfx !== 'undefined') Sfx.play('petDie', 0.7);
    if (typeof toast === 'function') toast(`${def.name} 血量归零，8 秒后回来`);
    G.bpet = null;
    G.bpetCd = 8;
  }
}

/* ---------------- 自动战斗 ---------------- */
function autoBattleTick(dt) {
  const p = G.player, w = G.world;
  if (!w || w.isTown) return;

  if (!AUTO.atk && !AUTO.skill) return;

  const target = nearestMonster(1400);
  if (!target) { G.moveTarget = null; return; }

  // 自动转向目标
  if (AUTO.atk) p.dir = Math.atan2(target.y - p.y, target.x - p.x);

  // 自动走向目标（走到攻击距离内就停）
  if (AUTO.atk) {
    const d0 = dist(p, target);
    const reach = (p.cls === 'warrior' || p.cls === 'assassin') ? 55 : 280;
    if (d0 > reach) {
      const ang = Math.atan2(target.y - p.y, target.x - p.x);
      G.moveTarget = {
        x: target.x - Math.cos(ang) * reach * 0.8,
        y: target.y - Math.sin(ang) * reach * 0.8
      };
    } else if (G.moveTarget) {
      G.moveTarget = null;
    }
  }

  // 自动攻击
  if (AUTO.atk) playerAttack();

  // 自动技能
  if (!AUTO.skill) return;
  autoSkillCd -= dt;
  if (autoSkillCd > 0) return;

  const d = dist(p, target);
  const hpPct = p.hp / p.stats.hpMax;

  // 血少先用 D 拉开距离
  if (hpPct < 0.30 && (p.cd[p.dash] || 0) <= 0) {
    castSkillKey('d');
    autoSkillCd = AUTO_SKILL_GAP;
    return;
  }

  // Q → W → E → R 轮转（避免高优先级技能把 R 饿死）
  const ORDER = ['q', 'w', 'e', 'r'];
  if (G.autoSkillIdx === undefined) G.autoSkillIdx = 0;

  for (let n = 0; n < ORDER.length; n++) {
    const idx = (G.autoSkillIdx + n) % ORDER.length;
    const k = ORDER[idx];
    const key = p.keymap[k];
    const sp = DATA.SKILLS[key];
    if (!sp || (p.cd[key] || 0) > 0) continue;
    if (p.mp < (sp.cost || 0)) continue;

    // 距离门槛：按技能实际作用半径判断，够得着才放
    let reach;
    if (sp.kind === 'proj') reach = 620;
    else if (sp.kind === 'buff') reach = 480;
    else if (sp.kind === 'blink' || sp.kind === 'dash') reach = hpPct < 0.45 ? 9999 : -1;
    else reach = (sp.radius ? sp.radius * 42 + 90 : 300);
    if (reach < 0 || d > reach) continue;

    castSkillKey(k);
    G.autoSkillIdx = (idx + 1) % ORDER.length;   // 下次从下一个技能开始找
    autoSkillCd = AUTO_SKILL_GAP;                // 固定间隔 1.5 秒
    return;
  }
}

/* ---------------- 房间 ---------------- */
function goTown() {
  // 在圣光大陆区域回城 → 回圣光大陆主城
  const r = (G.world && typeof getRoom === 'function') ? getRoom(G.world.roomId) : null;
  const holy = !!(r && r.zone === 'holy');
  enterRoom(holy ? HOLY_TOWN : TOWN);
  saveGame();
  logMsg(holy ? '回到圣光大陆' : '回到城镇', 'info');
}

function checkBossUnlock() {
  const p = G.player;
  if (p.bossKills > prevBossKills) {
    prevBossKills = p.bossKills;
    const cur = G.world.roomId;
    if (cur !== TOWN && cur + 1 < DATA.ROOMS.length && !p.unlocked.includes(cur + 1)) {
      p.unlocked.push(cur + 1);
      toast(`已解锁：${DATA.ROOMS[cur + 1].name}`);
      logMsg(`解锁 ${DATA.ROOMS[cur + 1].name}`, 'level');
    }
    saveGame();
  }
}

/* ---------------- 主循环 ---------------- */
/* 游戏逻辑推进一步（渲染与逻辑分离，便于后台挂机） */
function stepGame(dt) {
  if (G.screen !== 'game') return;
  G.time += dt;
  updatePlayer(dt);
  updateWorld(dt);
  updatePet(dt);
  updateBattlePet(dt);
  if (G.wb && G.wb.active) {
    G.wb.t -= dt;
    if (typeof updateWbSkills === 'function') updateWbSkills(dt);
    if (G.wb.t <= 0) {
      G.wb.t = 0;
      G.wb.active = false;
      const idx = G.wb.idx;
      if (typeof wbFinish === 'function') wbFinish(G.player, idx, false);
      if (typeof toast === 'function') toast('⏱ 时间到！可以再进一次继续挑战');
      if (typeof logMsg === 'function') logMsg('⏱ 世界BOSS 挑战超时', 'bad');
      if (typeof saveGame === 'function') saveGame();
      setTimeout(() => { if (typeof goTown === 'function') goTown(); }, 800);
    }
  }
  updateTimers(dt);
  if (typeof hltTickStacks === 'function') hltTickStacks(G.player);
  updateCamera();
  perfTick(dt);
  if (typeof mailIdleTick === 'function' && G.player) mailIdleTick(G.player, dt);
  updateHUD(dt);
  checkBossUnlock();

  autoSaveAcc += dt;
  if (autoSaveAcc > 5) { autoSaveAcc = 0; saveGame(); }   // 每 5 秒自动存档
}

function loop(ts) {
  requestAnimationFrame(loop);
  if (!G.lastTs) G.lastTs = ts;
  let dt = (ts - G.lastTs) / 1000;
  G.lastTs = ts;
  dt = Math.min(dt, 0.05);
  stepGame(dt);
  render();
}

/* ---------------- 后台挂机 ----------------
   浏览器切到别的标签页时 requestAnimationFrame 会停掉，
   导致不自动打怪。这里用 setInterval 继续推进逻辑（不渲染），
   并用一段静音音频避免 Chrome 的「密集节流」（后台定时器降到 1 次/分钟）。*/
let bgTimer = null, bgLast = 0, bgAudio = null;

function bgAudioStart() {
  if (bgAudio) return;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    bgAudio = new AC();
    const osc = bgAudio.createOscillator();
    const gain = bgAudio.createGain();
    gain.gain.value = 0.0001;          // 几乎无声，但足够让浏览器认为在播音频
    osc.frequency.value = 30;
    osc.connect(gain); gain.connect(bgAudio.destination);
    osc.start();
    bgAudio._osc = osc; bgAudio._gain = gain;
  } catch (e) { bgAudio = null; }
}

function bgAudioStop() {
  if (!bgAudio) return;
  try { bgAudio._osc.stop(); bgAudio.close(); } catch (e) {}
  bgAudio = null;
}

/* 后台按「固定小步长」推进：
   游戏里很多逻辑是「每帧调用一次」（自动攻击 playerAttack()、技能轮转），
   如果后台一秒只调用 2 次，攻击/技能次数就比前台少得多 → 经验变慢。
   这里用 1/60 秒的小步长循环，让后台的逻辑调用频率和前台 60fps 完全一致。*/
const BG_STEP = 1 / 60;        // 逻辑步长
const BG_MAX_SEC = 10;         // 单次最多补 10 秒（防长时间卡顿后暴冲）
const BG_MAX_STEPS = 600;      // 单次最多 600 步，保护性能

function bgEnter() {
  if (bgTimer) return;
  bgAudioStart();
  bgLast = Date.now();
  bgTimer = setInterval(() => {
    const now = Date.now();
    let elapsed = (now - bgLast) / 1000;
    bgLast = now;
    if (elapsed <= 0) return;
    if (elapsed > BG_MAX_SEC) elapsed = BG_MAX_SEC;
    let steps = Math.round(elapsed / BG_STEP);
    if (steps > BG_MAX_STEPS) steps = BG_MAX_STEPS;
    for (let i = 0; i < steps; i++) stepGame(BG_STEP);
  }, 250);
}

function bgLeave() {
  if (bgTimer) { clearInterval(bgTimer); bgTimer = null; }
  bgAudioStop();
  G.lastTs = 0;                        // 重置，避免回前台时 dt 巨大
  bgLast = Date.now();
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) bgEnter();
  else bgLeave();
});
window.addEventListener('blur', () => { if (document.hidden) bgEnter(); });
window.addEventListener('focus', () => { if (!document.hidden) bgLeave(); });

/* ---------------- 启动 ---------------- */
window.addEventListener('error', e => {
  try { toast('JS错误: ' + (e.message || e.error)); } catch (_) {}
  console.error(e.error || e.message);
});

window.addEventListener('DOMContentLoaded', () => {
  // 先应用用户自定义数值，再初始化 UI
  try { if (typeof cfgApplyAll === 'function') cfgApplyAll(); } catch (e) { console.warn('cfg', e); }
  loadAssets();
  resizeCanvas();
  initInput();
  uiInit();
  showScreen('title');

  if (location.hash === '#create') showScreen('create');

  if (location.hash.startsWith('#dev')) {
    const dropTest = /d$/.test(location.hash);
    const charTest = /c$/.test(location.hash);
    const bagTest = /b$/.test(location.hash);
    const fxTest = /e$/.test(location.hash);
    const tipTest = /t$/.test(location.hash);
    const forgeTest = /[fg]$/.test(location.hash);
    const skillTest = /k$/.test(location.hash);
    const questTest = /q$/.test(location.hash);
    const setTest = /s$/.test(location.hash);
    const craftTest = /n$/.test(location.hash);
    const mapTest = /m$/.test(location.hash);
    const ringGift = /#rings/.test(location.hash);
    const shopTest = /#devshop/.test(location.hash);
    const n = parseInt(location.hash.slice(4), 10);
    G.diff = 'normal';
    G.player = createPlayer('human', 'archer');
    G.player.unlocked = [0,1,2,3,4,5];
    G.player.level = 8;
    recalcStats(G.player);
    if (!G.player.equip.weapon) giveStarterGear(G.player);
    G.player.hp = G.player.stats.hpMax;
    G.player.mp = G.player.stats.mpMax;
    startGame();
    if (!isNaN(n)) enterRoom(n);
    if (shopTest) {
      G.player.gold = 600000; G.player.level = 20;
      openModal('merchant', '商人 · 赵帅帅', merchantHtml());
    }
    if (dropTest) {
      G.autoPickup = false;
      G.world.monsters.filter(m => !m.isBoss).slice(0, 5)
        .forEach(m => damageMonster(m, 999999, 'melee'));
    }
    if (fxTest) {
      AUTO.atk = true; AUTO.skill = true;
      setInterval(() => {
        const p = G.player; if (!p) return;
        p.cd[p.keymap.q] = 0; p.mp = p.stats.mpMax;
        castSkillKey('q');
      }, 300);
    }
    if (tipTest) setTimeout(() => showSkillTip('q', 1080, 380), 900);
    if (charTest) handleCommand('char');
    if (forgeTest) {
      // 给几件装备 + 材料，方便看锻造台
      for (const sk in DATA.SLOTS) {
        if (DATA.RING_SLOTS.some(r => r.slot === sk)) continue;
        G.player.equip[sk] = makeItem(sk, 10, 'rare', false);
      }
      G.player.equip.weapon.enh = 7;
      G.player.materials.stone = 40; G.player.materials.protect = 3;
      G.player.gold = 50000;
      recalcStats(G.player);
      const it = makeItem('chest', 12, 'epic', false); it.enh = 11; addToBag(G.player, it);
      if (location.hash.endsWith('g')) openModal('enhance','锻造台 · 强化', enhanceItemHtml(G.player.equip.weapon.id));
      else handleCommand('enhance');
    }
    if (ringGift) {
      const n = grantAllRings(G.player);
      // 顺带穿上召唤之戒，方便查看灵兽
      const sr = (G.player.bag || []).find(x => x.ringKey === 'summon');
      if (sr) { wearRing(G.player, sr); recalcStats(G.player); }
      setTimeout(() => toast(`🎁 已发放 ${n} 枚特戒（召唤之戒已装备）`), 300);
    }
    if (mapTest) {
      G.player.unlocked = [0,1,2,3,4,5];
      G.player.gold = 50000;
      if (typeof openModal === 'function') openModal('map', '选择难度 · 兽人营地', diffPickHtml(2));
    }
    if (craftTest) {
      G.player.materials.iron = 10; G.player.materials.mithril = 6;
      G.player.materials.scale = 3; G.player.materials.shard = 1;
      G.player.materials.stone = 25; G.player.materials.protect = 2;
      G.player.gold = 20000;
      handleCommand('craft');
    }
    if (setTest) {
      const cl = G.player.cls;
      const key = cl + '_2';
      // 给两件该套装件看看效果
      ['weapon','helm'].forEach(sl => {
        const it = makeItem(sl, 20, 'epic', false);
        it.setKey = key; it.setName = DATA.SETS[cl][2].name;
        it.name = DATA.SETS[cl][2].name + '·' + DATA.SLOTS[sl].name;
        G.player.equip[sl] = it;
      });
      recalcStats(G.player);
      openModal('setinfo', '套装图鉴', setDetailHtml(key));
    }
    if (questTest) {
      G.player.unlocked = [0,1,2,3,4,5];
      G.player.quests = [
        { ...DATA.QUEST_POOL[0], have: 7 },
        { ...DATA.QUEST_POOL[1], have: 15 },
        { ...DATA.QUEST_POOL[2], have: 3 }
      ];
      G.player.questDone = 4;
      handleCommand('quest');
    }
    if (skillTest) {
      G.player.materials.breakT = 0; G.player.materials.skillT = 4;
      const cls = DATA.CLASSES[G.player.cls];
      [cls.keymap.q, cls.keymap.w].forEach(k => { skillProfOf(G.player, k).prof = 100; });
      handleCommand('skill');
    }
    if (bagTest) {
      // 塞点测试物品：药水堆叠 + 各种品质装备
      const po = DATA.POTIONS[0];
      addToBag(G.player, { ...po, type:'potion', count: 1 });
      addToBag(G.player, { ...po, type:'potion', count: 1 });
      addToBag(G.player, { ...DATA.POTIONS[1], type:'potion', count: 1 });
      ['common','uncommon','rare','epic','legendary'].forEach((q,i) => {
        const it = makeItem(Object.keys(DATA.SLOTS)[i], 8 + i*2, q, false);
        addToBag(G.player, it);
      });
      handleCommand('bag');
    }
    logMsg('调试模式', 'level');
  }
  requestAnimationFrame(loop);
});
