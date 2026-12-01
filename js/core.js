/* ============================================================
   核心：全局状态 / 随机 / 属性计算 / 装备生成 / 存档
   ============================================================ */
'use strict';

const TOWN = 99;   // 城镇房间 id
const HOLY_TOWN = 98;   // 圣光大陆主城 id

const G = {
  screen: 'title',
  diff: 'normal',      // 本次进图的难度
  autoPickup: true,    // 全屏自动拾取
  autoSell: false,     // 自动出售低战力装备
  debug: { noCd:false, invincible:false, infMp:false, fastSpawn:false, fastAtk:false },   // 调试开关
  player: null,
  world: null,
  time: 0,
  paused: false,
  msgLog: [],
  lastTs: 0,
  guide: null
};

/* ---------------- 工具 ---------------- */
const rnd = (a, b) => a + Math.random() * (b - a);
const rndInt = (a, b) => Math.floor(rnd(a, b + 1));
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist2 = (a, b) => { const dx = a.x - b.x, dy = a.y - b.y; return dx * dx + dy * dy; };
const dist = (a, b) => Math.sqrt(dist2(a, b));
const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'k' : Math.round(n).toString();

function weightedPick(entries) { // [{key, weight}]
  let total = 0;
  for (const e of entries) total += e.weight;
  let r = Math.random() * total;
  for (const e of entries) { r -= e.weight; if (r <= 0) return e.key; }
  return entries[entries.length - 1].key;
}

/* ---------------- 玩家创建 ---------------- */
/* ---------------- 自动出售偏好（设备级记忆） ---------------- */
const AUTOSELL_KEY = 'orc_autosell_v1';
function autoSellPrefs() {
  try { return JSON.parse(localStorage.getItem(AUTOSELL_KEY) || '{}') || {}; } catch (e) { return {}; }
}
function autoSellSavePrefs(p) {
  try {
    localStorage.setItem(AUTOSELL_KEY, JSON.stringify({
      equip: !!(p ? p.autoSell : G.autoSell),
      weapon: !!(p ? p.autoSellWeapon : G.autoSellWeapon)
    }));
  } catch (e) {}
}
/* 把偏好同步到 G（进入游戏/切角色时调用） */
function autoSellSync(p) {
  if (!p) return;
  const pre = autoSellPrefs();
  if (p.autoSell === undefined) p.autoSell = !!pre.equip;
  if (p.autoSellWeapon === undefined) p.autoSellWeapon = !!pre.weapon;
  G.autoSell = !!p.autoSell;
  G.autoSellWeapon = !!p.autoSellWeapon;
}

function createPlayer(raceKey, clsKey) {
  const race = DATA.RACES[raceKey], cls = DATA.CLASSES[clsKey];
  const _pre = autoSellPrefs();
  const p = {
    race: raceKey, cls: clsKey,
    level: 1, exp: 0, gold: 0,
    attrs: { str: 10, agi: 10, int: 10, vit: 10 },
    bonus: { str: 0, agi: 0, int: 0, vit: 0 },   // 属性书永久加成
    equip: {}, bag: [], warehouse: [], whPage: 0,
    autoSell: !!_pre.equip, autoSellWeapon: !!_pre.weapon,   // 自动出售偏好（会存档）
    mails: [], mailSeq: 1, mailTimer: 0, welfareClaimed: false,
    tutorial: { done: {}, seen: false },
    heirloom: { active: null, sign: {}, days: {}, owned: [] },
    skills: {}, active: [], passive: [],
    cd: {}, buffs: [], dots: [],
    hp: 0, mp: 0,
    x: 0, y: 0, r: 18, dir: 0,
    room: TOWN, unlocked: [0],
    materials: { iron:0, mithril:0, scale:0, shard:0, stone:0, protect:0, skillT:0, breakT:0 },
    skillProf: {}, firstKills: {}, codex: {}, ringDropAt: {},
    quests: [], questDone: 0,
    kills: 0, bossKills: 0, bossKillsByDiff: {},
    mounts: { owned: [], active: null },
    pets: { owned: [], active: null, lv: {}, usedCodes: [] },
    dailyRuns: { day: '', used: {} },
    dailyDone: {},
    stats: {}
  };
  for (const k in race.mod) p.attrs[k] += race.mod[k];
  if (race.extra && race.extra.all) for (const k in p.attrs) p.attrs[k] += race.extra.all;
  // 初始技能：QWER 四个战斗技能 + D 位移，全部 1 级
  const km = cls.keymap;
  p.keymap = { q: km.q, w: km.w, e: km.e, r: km.r, d: km.d };
  p.active = [km.q, km.w, km.e, km.r];
  p.dash = km.d;
  [km.q, km.w, km.e, km.r, km.d].forEach(k => { p.skills[k] = 1; });
  // 第一个被动开局赠送，第二个要吃书
  const passives = cls.skills.filter(s => DATA.SKILLS[s].type === 'passive');
  p.skills[passives[0]] = 1;
  p.passive = [passives[0], null, null];
  recalcStats(p);
  p.hp = p.stats.hpMax; p.mp = p.stats.mpMax;
  return p;
}

/* ---------------- 属性计算 ---------------- */
function recalcStats(p) {
  if (typeof ensureGold === 'function') ensureGold(p);
  const cls = DATA.CLASSES[p.cls], race = DATA.RACES[p.race];
  const bonus = race.extra || {};

  // 装备加成汇总
  const eq = { str:0, agi:0, int:0, vit:0, atk:0, spell:0, as:0, crit:0,
               critDmg:0, armor:0, hp:0, dodge:0, lifesteal:0, hit:0, mp:0, all:0, skillDmg:0, cdr:0, dr:0 };
  for (const s in p.equip) {
    const it = p.equip[s]; if (!it) continue;
    const st = itemStats(it);
    for (const k in st) eq[k] = (eq[k] || 0) + st[k];
  }

  const baseAll = eq.all || 0;
  const _rset0 = (typeof relicSetBonus === 'function') ? relicSetBonus(p) : { attrPct:0 };
  const _aMul = 1 + (_rset0.attrPct || 0);        // 圣物 3 件套：四维 +6%
  const A = {
    str: (p.attrs.str + p.bonus.str + baseAll + eq.str) * _aMul,
    agi: (p.attrs.agi + p.bonus.agi + baseAll + eq.agi) * _aMul,
    int: (p.attrs.int + p.bonus.int + baseAll + eq.int) * _aMul,
    vit: (p.attrs.vit + p.bonus.vit + baseAll + eq.vit) * _aMul
  };

  // 本命武器：武器种类与职业匹配 → 攻击加成 + 特效
  let weaponBonus = 0, weaponFx = 'slash', relicPct = 0;
  const wpn = p.equip.weapon;
  if (wpn && wpn.wtype && DATA.WEAPON_KINDS[wpn.wtype]) {
    const K = DATA.WEAPON_KINDS[wpn.wtype];
    weaponFx = K.fx;
    if (K.cls.includes(p.cls)) weaponBonus = K.bonus;
    if (wpn.relicPct) relicPct = wpn.relicPct;
  }

  // 特戒效果（强化会放大）
  const RSET = (typeof relicSetBonus === 'function') ? relicSetBonus(p) : { attrPct:0, finalDmg:0, expBonus:0, dropBonus:0, lifesteal:0 };
  const RFX = { expBonus:0, goldBonus:0, lifesteal:0, cleave:0, critDmg:0, dropBonus:0, revive:0, summon:0, gather:0 };
  for (const sk of DATA.RING_SLOTS.map(x => x.slot).concat(['ring','trinket'])) {
    const it = p.equip[sk];
    if (it && it.effect) {
      const m = enhMul(it);
      for (const k in it.effect) RFX[k] = (RFX[k] || 0) + it.effect[k] * m;
    }
  }

  // 宝石：已镶嵌的加成
  const GEMB = (typeof gemBonus === 'function') ? gemBonus(p) : { atk:0, spell:0, armor:0, crit:0, as:0, cdr:0, all:0 };
  if (GEMB.all) { A.str += GEMB.all; A.agi += GEMB.all; A.int += GEMB.all; }

  // 魂器：永久加成
  const SLB = (typeof soulBonus === 'function') ? soulBonus(p) : { atkPct:0, hpPct:0, armorPct:0, asPct:0, crit:0, critDmg:0, lifesteal:0 };

  // 装备图鉴：永久加成（生命/护甲/攻击/三维）
  const CXB = (typeof equipCodexBonus === 'function') ? equipCodexBonus(p) : { hpPct:0, armorPct:0, atkPct:0, allPct:0 };
  if (CXB.allPct) {
    const m = 1 + CXB.allPct;
    A.str = Math.round(A.str * m); A.agi = Math.round(A.agi * m);
    A.int = Math.round(A.int * m); A.vit = Math.round(A.vit * m);
  }

  // 套装：主属性加成
  const SB = setBonus(p);
  if (SB.pct) A[SB.primary] = Math.round(A[SB.primary] * (1 + SB.pct));
  if (SB.flat) A[SB.primary] += SB.flat;

  // 被动技能
  const pas = { hpPct:0, atkPct:0, spellPct:0, crit:0, critDmg:0, asPct:0, killMana:0, killAs:0 };
  for (const k of p.passive) {
    if (!k) continue;
    const sp = DATA.SKILLS[k].passive; if (!sp) continue;
    const lv = p.skills[k] || 1, mul = 1 + (lv - 1) * 0.2;
    for (const f in sp) pas[f] = (pas[f] || 0) + sp[f] * mul;
  }

  // Buff 加成
  const bf = { dr:0, atkPct:0, asPct:0, invis:0, hpPct:0, regen:0, metamorph:false, bladestorm:false };
  for (const b of p.buffs) {
    if (b.dr) bf.dr = Math.max(bf.dr, b.dr);
    if (b.atkPct) bf.atkPct += b.atkPct;
    if (b.asPct) bf.asPct += b.asPct;
    if (b.metamorph) {
      bf.metamorph = true;
      bf.hpPct += (b.hpPct || 0);
      bf.regen = Math.max(bf.regen, b.regen || 0);
    }
    if (b.bladestorm) bf.bladestorm = true;
  }

  const isMagic = p.cls === 'mage';
  const power =
    (isMagic
      ? cls.base.spell + (p.level - 1) * cls.growth.spell + A.int * 2.5 + eq.spell
      : cls.base.atk + (p.level - 1) * cls.growth.atk +
        (cls.primary === 'str' ? A.str : A.agi) * 2 + eq.atk)
    * (1 + (isMagic ? pas.spellPct : 0))
    * (1 + pas.atkPct + bf.atkPct)
    * (1 + weaponBonus);

  // 兽族狂暴
  let berserk = 0;
  if (bonus.berserk) {
    const hpMaxTmp = (cls.base.hp + (p.level - 1) * cls.growth.hp + A.vit * 6 + p.level * 10) * (1 + pas.hpPct);
    if (p.hp / hpMaxTmp < 0.3) berserk = bonus.berserk;
  }

  // 传家宝加成（常驻，不占装备位）
  const HL = (typeof hltBonus === 'function') ? hltBonus(p) : {};
  if (HL.str) { A.str += HL.str; }
  if (HL.agi) { A.agi += HL.agi; }
  if (HL.int) { A.int += HL.int; }
  if (HL.vit) { A.vit += HL.vit; }

  const armor = (cls.base.armor + (p.level - 1) * cls.growth.armor + eq.armor + (HL.armor || 0) + (GEMB.armor || 0)) * (1 + (CXB.armorPct || 0) + (SLB.armorPct || 0));
  const dr = armor / (armor + 1000 + p.level * 50) + (bonus.dr || 0);

  const baseHp = cls.base.hp + (p.level - 1) * cls.growth.hp + A.vit * 6 + p.level * 10;
  // 法力值数值收缩：智力系数 4 → 1.2，装备法力只按 6% 计入，传家宝按 30%
  const MP_INT_MUL = 1.2, MP_EQ_MUL = 0.06, MP_HL_MUL = 0.3;
  const baseMp = cls.base.mp + (p.level - 1) * cls.growth.mp + A.int * MP_INT_MUL + p.level * 8;

  const AURA = (typeof petAuraStats === 'function') ? petAuraStats(p) : { armor:0, moveSpd:0, as:0, mpRegenFlat:0, hpRegenPct:0, lifesteal:0, rangedAtk:0, thorns:0 };
  p.stats = {
    A,
    hpMax: Math.floor((baseHp * (1 + pas.hpPct) + eq.hp + (HL.hp || 0)) * (1 + (bf.hpPct || 0) + (CXB.hpPct || 0) + (SLB.hpPct || 0))),
    mpMax: Math.floor(baseMp + eq.mp * MP_EQ_MUL + (HL.mp || 0) * MP_HL_MUL),
    power: (power + (HL.atk || 0) + (GEMB.atk || 0) + (isMagic ? ((HL.spell || 0) + (GEMB.spell || 0)) : 0)) * (1 + berserk) * (1 + (CXB.atkPct || 0) + (SLB.atkPct || 0)),
    isMagic,
    skillMul: 1 + SB.skillDmg,
    weaponBonus, weaponFx, wtype: wpn ? wpn.wtype : null,
    setBonus: SB,
    as: cls.base.as * (1 + A.agi / 500) * (1 + pas.asPct + bf.asPct + (HL.as || 0) + (SLB.asPct || 0) + (GEMB.as || 0)),
    crit: clamp(0.05 + A.agi / 2000 + eq.crit + pas.crit + (bonus.crit || 0) + (HL.crit || 0) + (SLB.crit || 0) + (GEMB.crit || 0), 0, 0.6),
    critDmg: 1.5 + eq.critDmg + pas.critDmg + RFX.critDmg + (HL.critDmg || 0) + (SLB.critDmg || 0),
    dodge: clamp(A.agi / 3000 + eq.dodge, 0, 0.3),
    armor: armor + (AURA.armor || 0),
    dr: clamp(dr + bf.dr + (eq.dr || 0) + (HL.dr || 0), 0, 0.85),
    lifesteal: (eq.lifesteal || 0) + RFX.lifesteal + (RSET.lifesteal || 0) + (HL.lifesteal || 0) + (SLB.lifesteal || 0)
               + ((AURA.lifesteal && (p.cls === 'warrior' || p.cls === 'assassin')) ? AURA.lifesteal : 0),
    finalDmg: (RSET.finalDmg || 0),
    skillDmg: (eq.skillDmg || 0) + (HL.skillDmg || 0) + ((hltActive(p) && hltActive(p).skillDmgExtra) || 0),
    cdr: Math.min(0.6, (eq.cdr || 0) + (HL.cdr || 0) + (GEMB.cdr || 0)),
    heirloom: p.heirloom && p.heirloom.active ? p.heirloom.active : null,
    relicSetCount: RSET.count,
    relicPct,
    mpRegen: (0.02 * (1 + (bonus.mpRegen || 0) + (hltActive(p) && hltActive(p).mpRegen || 0))),
    auraMpRegen: (AURA.mpRegenFlat || 0),
    auraMoveSpd: (AURA.moveSpd || 0),
    auraAs: (AURA.as || 0),
    auraHpRegenPct: (AURA.hpRegenPct || 0),
    auraRangedAtk: (AURA.rangedAtk || 0),
    auraThorns: (AURA.thorns || 0),
    mountSpd: (typeof mountSpeed === 'function' ? mountSpeed(p) : 0),
    hltCdrExtra: (hltActive(p) && hltActive(p).cdrExtra) || 0,
    hltSkillDmgExtra: (hltActive(p) && hltActive(p).skillDmgExtra) || 0,
    hltSplit: (hltActive(p) && hltActive(p).split) || 0,
    goldBonus: (bonus.goldBonus || 0) + RFX.goldBonus,
    expBonus: (race.expBonus || 0) + RFX.expBonus + (RSET.expBonus || 0),
    cleave: RFX.cleave,
    splashPct: (typeof talentEffect === 'function' ? (talentEffect(p).splash || 0) : 0),
    splashR: (typeof talentEffect === 'function' ? (talentEffect(p).splashR || 0) : 0),
    dropBonus: RFX.dropBonus + (RSET.dropBonus || 0),
    revive: RFX.revive,
    summonRing: RFX.summon,
    gatherRing: RFX.gather,
    killMana: pas.killMana || 0,
    killAs: pas.killAs || 0,
    invis: bf.invis,
    metamorph: bf.metamorph,
    bladestorm: bf.bladestorm,
    metaRegen: bf.regen,
    metaRange: (bf.metamorph ? 600 : 0)
  };
  p.hp = Math.min(p.hp, p.stats.hpMax);
  p.mp = Math.min(p.mp, p.stats.mpMax);
}

/* ---------------- 经验 / 升级 ---------------- */
function gainExp(p, amount) {
  amount = Math.floor(amount * (1 + (p.stats.expBonus || 0)));
  if (typeof perfAdd === 'function' && amount > 0) perfAdd('e', amount);
  if (p.level >= DATA.MAX_LEVEL) return 0;
  p.exp += amount;
  let ups = 0;
  while (p.level < DATA.MAX_LEVEL && p.exp >= DATA.expForLevel(p.level)) {
    p.exp -= DATA.expForLevel(p.level);
    p.level++; ups++;
    const cls = DATA.CLASSES[p.cls];
    p.attrs.str += 1; p.attrs.agi += 1; p.attrs.int += 1; p.attrs.vit += 1;
    p.attrs[cls.primary] += 2;
  }
  if (ups) {
    recalcStats(p);
    // 30 级首次达到 → 提示可觉醒（每个角色只弹一次）
    try {
      const t = talentEnsure(p);
      if (!t.notified && p.level >= DATA.TALENT_GATES[0] && !t.key) {
        t.notified = true;
        if (typeof talentUnlockPrompt === 'function') talentUnlockPrompt();
      }
    } catch (e) {}
    p.hp = p.stats.hpMax; p.mp = p.stats.mpMax;
    logMsg(`⚔ 升级！当前等级 ${p.level}`, 'level');
    toast(`升级到 ${p.level} 级`);
    if (typeof Sfx !== 'undefined') Sfx.play('confirm');
  }
  return ups;
}

/* ---------------- 装备生成 ---------------- */
function rollQuality(weightTable) {
  const entries = Object.entries(weightTable).map(([key, weight]) => ({ key, weight }));
  return weightedPick(entries);
}

function affixValue(affix, ilvl, qMult) {
  const base = rnd(affix.v[0], affix.v[1]);
  const v = base * (1 + ilvl * affix.scale * 0.06) * qMult;
  return affix.pct ? Math.round(v * 100) / 10000 : Math.max(1, Math.round(v));
}

function makeItem(slot, ilvl, forcedQuality, preferMagic) {
  const qKey = forcedQuality || rollQuality(
    Object.fromEntries(DATA.QUALITY.map(q => [q.key, q.weight]))
  );
  const q = DATA.QUALITY.find(x => x.key === qKey);
  let wtype = null, names;
  if (slot === 'weapon') {
    const cls = G.player ? G.player.cls : 'warrior';
    const own = Object.keys(DATA.WEAPON_KINDS).filter(k => DATA.WEAPON_KINDS[k].cls.includes(cls));
    const all = Object.keys(DATA.WEAPON_KINDS);
    wtype = (Math.random() < 0.88 && own.length) ? pick(own) : pick(all);
    names = DATA.WEAPON_KINDS[wtype].names;
  } else {
    names = DATA.ITEM_NAMES[slot] || DATA.ITEM_NAMES.ring;
  }
  const baseName = pick(names);
  const PREFIX = { common:'', uncommon:'精铁', rare:'秘银', epic:'符文', legendary:'龙鳞', mythic:'虚空' };
  const name = PREFIX[qKey] + baseName;

  const stats = {};
  // 主属性
  const mainStat = DATA.AFFIXES.find(a => ['atk','spell','armor','hp'].includes(a.key));
  let mainKey;
  if (slot === 'weapon') {
    // 85% 概率偏向玩家自己的伤害类型，避免掉一堆用不上的武器
    const magic = (preferMagic === undefined) ? (Math.random() < 0.5) : preferMagic;
    mainKey = (Math.random() < 0.85) ? (magic ? 'spell' : 'atk') : (magic ? 'atk' : 'spell');
  } else {
    mainKey = pick(['armor','hp','atk','spell']);
  }
  const mainAffix = DATA.AFFIXES.find(a => a.key === mainKey);
  stats[mainKey] = Math.max(1, Math.round(
    rnd(mainAffix.v[0], mainAffix.v[1]) * (1 + ilvl * 0.09) * q.mult
  ));

  // 随机词条
  const pool = DATA.AFFIXES.filter(a => a.key !== mainKey);
  for (let i = 0; i < q.affixes; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    const a = pool.splice(idx, 1)[0];
    if (!a) break;
    stats[a.key] = (stats[a.key] || 0) + affixValue(a, ilvl, q.mult);
  }

  return {
    id: 'i' + Math.random().toString(36).slice(2, 9),
    slot, qKey, qName: q.name, color: q.color,
    name, ilvl, reqLv: Math.max(1, ilvl - 3), stats, enh: 0,   // 需求等级略低于物品等级，保证能穿
    ...(wtype ? { wtype } : {})
  };
}


/* ================= 装备图鉴 ================= */
function codexEnsure(p) {
  if (!p) return {};
  if (!p.codex || typeof p.codex !== 'object') p.codex = {};
  return p.codex;
}

/* 记录「获得过某地图某部位的装备」（分解/丢弃不影响，只加不减） */
function codexMark(p, item) {
  if (!p || !item || item.type === 'potion' || item.type === 'book') return;
  if (!item.slot || DATA.CODEX_SLOTS.indexOf(item.slot) < 0) return;
  if (item.qKey === 'relic' || item.relicKey || item.relicPieceKey) return;   // 圣物不进图鉴
  const room = DATA.codexRoomOfIlvl(item.ilvl || 1);
  if (!room) return;
  const cx = codexEnsure(p);
  const rec = cx[room.id] || (cx[room.id] = { slots: {} });
  rec.slots[item.slot] = (rec.slots[item.slot] || 0) + 1;
}

/* 某地图图鉴的收集情况 */
function codexState(p, room) {
  const cx = codexEnsure(p);
  const rec = cx[room.id] || { slots: {}, lv: 0 };
  const slots = rec.slots || {};
  const counts = DATA.CODEX_SLOTS.map(sl => slots[sl] || 0);
  const total = counts.reduce((a, b) => a + b, 0);
  const got = counts.filter(n => n > 0).length;
  const lv = rec.lv || 0;
  const next = DATA.CODEX_STEPS[lv] || null;
  return { room, slots, counts, total, got, lv, next, maxed: !next };
}

/* 全部图鉴的累计加成 */
function equipCodexBonus(p) {
  const out = { hpPct:0, armorPct:0, atkPct:0, allPct:0, lvSum:0, done:0 };
  if (!p) return out;
  const cx = codexEnsure(p);
  for (const r of DATA.ROOMS) {
    if (r.daily) continue;
    const rec = cx[r.id];
    if (!rec || !rec.lv) continue;
    out.done++;
    out.lvSum += rec.lv;
    for (let i = 0; i < rec.lv && i < DATA.CODEX_STEPS.length; i++) {
      const b = DATA.CODEX_STEPS[i].bonus;
      out.hpPct += b.hpPct;               // 小数，0.03 = +3%
      out.armorPct += b.armorPct;
      out.atkPct += b.atkPct;
      out.allPct += (b.allPct || 0);
    }
  }
  return out;
}

/* 升级一本图鉴 */
function codexUpgrade(p, roomId) {
  const room = getRoom(roomId) || DATA.ROOMS[roomId];
  if (!room || room.daily) return { ok:false, msg:'该地图没有图鉴' };
  const st = codexState(p, room);
  if (st.maxed) return { ok:false, msg:'该图鉴已满级' };
  if (st.got < DATA.CODEX_SLOTS.length) {
    return { ok:false, msg:`还差 ${DATA.CODEX_SLOTS.length - st.got} 个部位没收集到` };
  }
  const need = st.next.sets * DATA.CODEX_SLOTS.length;
  if (st.total < need) return { ok:false, msg:`需要累计 ${need} 件（当前 ${st.total} 件）` };
  // 每个部位都要集齐对应套数，避免只刷一个部位
  const lack = DATA.CODEX_SLOTS.filter((sl, i) => st.counts[i] < st.next.sets);
  if (lack.length) {
    return { ok:false, msg:`还有 ${lack.length} 个部位不足 ${st.next.sets} 件` };
  }
  const cost = DATA.codexGold(room, st.lv);
  if ((p.gold || 0) < cost) return { ok:false, msg:`金币不足（需 ${cost.toLocaleString()}）` };
  p.gold -= cost;
  if (typeof ensureGold === 'function') ensureGold(p);
  const cx = codexEnsure(p);
  const rec = cx[room.id] || (cx[room.id] = { slots: {} });
  rec.lv = st.lv + 1;
  rec.slots = rec.slots || {};
  rec.upgradedAt = Date.now();
  recalcStats(p);
  return { ok:true, lv: rec.lv, cost };
}

/* ---------------- 装备 / 背包 ---------------- */
const BAG_PAGE_SIZE = 144;        // 每页 12 列 × 12 行
const BAG_PAGES = 2;              // 装备背包 1 / 装备背包 2
const BAG_MAX = BAG_PAGE_SIZE * BAG_PAGES;   // 192 格
const MAT_CELLS = 144;            // 材料背包：12 × 12

function equipItem(p, item) {
  normalizeSlot(item);
  if (item.reqLv > p.level) { toast('等级不足，无法装备'); return false; }
  // 特戒槽只能放对应的特戒
  if (item.slot && item.slot.indexOf('ring_') === 0) {
    if (!item.ringKey || ringSlotOf(item.ringKey) !== item.slot) {
      toast('这枚戒指不能放进该特戒槽'); return false;
    }
  }
  // 特戒不能塞进普通槽
  if (item.ringKey && (!item.slot || item.slot.indexOf('ring_') !== 0)) {
    item.slot = ringSlotOf(item.ringKey);   // 自动归位
  }
  const old = p.equip[item.slot] || null;
  p.equip[item.slot] = item;
  removeFromBag(p, item);
  if (old) addToBag(p, old);
  recalcStats(p);
  return true;
}

function unequipItem(p, slot) {
  const it = p.equip[slot]; if (!it) return;
  if (p.bag.length >= BAG_MAX) { toast('背包已满'); return; }
  delete p.equip[slot];
  addToBag(p, it);
  recalcStats(p);
}

function addToBag(p, item) {
  // 装备图鉴：拿到就记，分解/丢弃不影响
  if (typeof codexMark === 'function') { try { codexMark(p, item); } catch (e) {} }
  // 药水堆叠
  if (item.type === 'potion') {
    const ex = p.bag.find(x => x.type === 'potion' && x.key === item.key);
    if (ex) { ex.count = (ex.count || 1) + (item.count || 1); return true; }
    item.count = item.count || 1;
  }
  // 属性书堆叠（同属性合成一本）
  if (item.type === 'book') {
    const ex = p.bag.find(x => x.type === 'book' && x.stat === item.stat);
    if (ex) { ex.count = (ex.count || 1) + (item.count || 1); return true; }
    item.count = item.count || 1;
  }
  if (p.bag.length >= BAG_MAX) { toast('背包已满，已自动折现'); p.gold += 20; return false; }
  p.bag.push(item); return true;
}

/* 消耗一瓶药 */
function consumePotion(p, key, n) {
  const i = p.bag.findIndex(x => x.type === 'potion' && x.key === key);
  if (i < 0) return 0;
  const it = p.bag[i];
  const take = Math.min(n || 1, it.count || 1);
  it.count -= take;
  if (it.count <= 0) p.bag.splice(i, 1);
  return take;
}

function removeFromBag(p, item) {
  const i = p.bag.findIndex(x => x.id === item.id);
  if (i >= 0) p.bag.splice(i, 1);
}

function sellItem(p, item) {
  normalizeSlot(item);
  // 圣物：抽奖限定，重复件分解成源晶 + 金币
  if (item.relicKey || item.relicPieceKey) {
    p.materials.sourceCrystal = (p.materials.sourceCrystal || 0) + 1;
    p.gold = (p.gold || 0) + 300000;
    if (typeof ensureGold === 'function') ensureGold(p);
    removeFromBag(p, item);
    toast(`分解圣物 ${item.name}：源晶 +1 · 金币 +300,000`);
    logMsg(`♻ 分解圣物 ${item.name}：源晶×1 金币×300000`, 'loot');
    if (typeof Sfx !== 'undefined') Sfx.play('shopSuccess');
    return;
  }
  // 特戒：落单的（凑不齐 2 枚同星）分解成源晶
  if (item.ringKey) {
    p.materials.sourceCrystal = (p.materials.sourceCrystal || 0) + 1;
    removeFromBag(p, item);
    toast(`分解特戒 ${item.name}：源晶 +1`);
    logMsg(`♻ 分解特戒 ${item.name}：源晶×1`, 'loot');
    if (typeof Sfx !== 'undefined') Sfx.play('shopSuccess');
    return;
  }
  // 神话（红装）出售 → 返还打造材料，而不是金币
  if (item.qKey === 'mythic') {
    p.materials.scale = (p.materials.scale || 0) + 1;
    p.materials.shard = (p.materials.shard || 0) + 2;
    removeFromBag(p, item);
    toast(`分解 ${item.name}：龙鳞片 +1 · 虚空碎片 +2`);
    logMsg(`♻ 分解神话 ${item.name}：龙鳞片+1 虚空碎片+2`, 'loot');
    return;
  }
  const q = DATA.QUALITY.find(x => x.key === item.qKey);
  const idx = DATA.QUALITY.indexOf(q);
  const price = Math.round((20 + item.ilvl * 8) * Math.pow(2.2, idx));
  p.gold += price;
  removeFromBag(p, item);
  toast(`出售 ${item.name} +${price} 金`);
}

/* 直接丢弃（不退任何东西，用于清理） */
function discardItem(p, item) {
  if (!item) return false;
  removeFromBag(p, item);
  return true;
}

/* 收集「背包里比身上弱的红装」（特戒 / 圣物 自动排除） */
function mythicSalvageList(p) {
  const out = [];
  for (const it of (p.bag || [])) {
    if (!it || it.qKey !== 'mythic') continue;      // 只处理红装
    if (it.ringKey) continue;                      // 特戒不碰
    if (it.relicKey || it.relicPieceKey) continue;  // 圣物不碰
    if (!it.slot || !DATA.SLOTS[it.slot]) continue;
    const on = p.equip[it.slot];
    if (!on) continue;                                    // 该部位没装备 → 保留，避免误分解
    if (itemPower(it) >= itemPower(on)) continue;         // 比身上强 → 留着
    out.push(it);
  }
  return out;
}

/* 背包里「多余的圣物」（同一套同一部位只留一件；圣物武器同职业只留一件） */
function extraRelicList(p) {
  const seen = new Set(), out = [];
  for (const it of (p.bag || [])) {
    if (!it) continue;
    const isRelic = it.relicKey || it.relicPieceKey;
    if (!isRelic) continue;
    const key = it.relicPieceKey || it.relicKey;
    if (!seen.has(key)) { seen.add(key); continue; }
    out.push(it);
  }
  return out;
}

/* 一键清理多余圣物 */
function salvageExtraRelics(p) {
  const list = extraRelicList(p);
  list.forEach(it => {
    p.materials.sourceCrystal = (p.materials.sourceCrystal || 0) + 1;
    p.gold = (p.gold || 0) + 300000;
    removeFromBag(p, it);
  });
  if (typeof ensureGold === 'function') ensureGold(p);
  recalcStats(p);
  return { n: list.length, crystal: list.length, gold: list.length * 300000 };
}

/* 分解（每件返还 龙鳞片1 + 虚空碎片2） */
function salvageMythic(p) {
  const list = mythicSalvageList(p);
  if (!list.length) return { n: 0 };
  let stone = 0, crystal = 0;
  list.forEach(it => {
    p.materials.scale = (p.materials.scale || 0) + 1;
    p.materials.shard = (p.materials.shard || 0) + 2;
    // v219：每件红装 0.1% 概率额外产出 1 个突破石 或 1 个源晶
    if (Math.random() < 0.001) {
      if (Math.random() < 0.5) { stone++; p.materials.talentStone = (p.materials.talentStone || 0) + 1; }
      else { crystal++; p.materials.sourceCrystal = (p.materials.sourceCrystal || 0) + 1; }
    }
    removeFromBag(p, it);
  });
  recalcStats(p);
  return { n: list.length, scale: list.length, shard: list.length * 2, stone, crystal };
}

/* 安全取槽位名（旧存档可能残留已删除的槽位） */
function slotName(sk) {
  const d = DATA.SLOTS[sk];
  return d ? d.name : '未知部位';
}

/* 惰性修正：单个物品的非法槽位就地纠正 */
function normalizeSlot(it) {
  if (!it || it.type === 'potion') return it;
  if (it.ringKey) {
    const s = ringSlotOf(it.ringKey);
    if (s && it.slot !== s) it.slot = s;
    return it;
  }
  // 普通装备不允许占用特戒槽
  if (!DATA.SLOTS[it.slot] || String(it.slot).indexOf('ring_') === 0) it.slot = 'ring';
  return it;
}

/* 迁移：把槽位已不存在的装备归位 */
function migrateItemSlots(p) {
  // 圣物补齐 qKey + 按最新定义刷新属性（解决旧存档属性不更新）
  const fixQ = x => {
    if (!x) return;
    if (x.relicKey) {
      x.qKey = 'relic';
      const def = (DATA.RELIC_WEAPONS || []).find(w => w.key === x.relicKey);
      if (def) {
        x.stats = Object.assign({}, def.stats);   // 同步最新词条
        x.relicPct = def.relicPct;
        x.color = def.color;
        x.name = x.star ? (def.name + ' ' + '★'.repeat(x.star)) : def.name;
        x.wtype = def.wtype;
      }
    }
    if (x.relicPieceKey) {
      x.qKey = 'relic';
      const m = /^set_(\w+)_(\w+)$/.exec(x.relicPieceKey);
      if (m && DATA.RELIC_SETS[m[1]] && DATA.RELIC_SETS[m[1]].pieces[m[2]]) {
        const S = DATA.RELIC_SETS[m[1]];
        x.stats = Object.assign({}, S.pieces[m[2]].stats);
        x.color = S.color;
        x.relicSet = m[1];
        x.slot = m[2];
      }
    }
  };
  if (p.equip) for (const k in p.equip) fixQ(p.equip[k]);
  if (p.bag) p.bag.forEach(fixQ);
  const valid = sk => !!DATA.SLOTS[sk];
  const isRingSlot = sk => DATA.RING_SLOTS.some(r => r.slot === sk);
  const fix = it => {
    if (!it) return it;
    // 特戒 → 归到自己的专属槽
    if (it.ringKey && ringSlotOf(it.ringKey)) { it.slot = ringSlotOf(it.ringKey); return it; }
    // 普通装备却占着特戒槽 → 退回普通戒指槽
    if (isRingSlot(it.slot)) { it.slot = 'ring'; return it; }
    if (!valid(it.slot)) it.slot = 'ring';
    return it;
  };
  for (const sk of Object.keys(p.equip)) {
    const it = p.equip[sk];
    if (!it) continue;
    if (!valid(sk)) {
      delete p.equip[sk];
      fix(it);
      if (valid(it.slot) && !p.equip[it.slot]) p.equip[it.slot] = it;
      else addToBag(p, it);
    } else fix(it);
  }
  (p.bag || []).forEach(it => { if (it.type !== 'potion') { fix(it); normalizeSlot(it); } });
  p.bag = (p.bag || []).filter(it => it.type === 'potion' || valid(it.slot));
}

/* 使用一本属性书 */
function useBook(p, stat, n) {
  const i = p.bag.findIndex(x => x.type === 'book' && x.stat === stat);
  if (i < 0) return 0;
  const it = p.bag[i];
  const take = Math.min(n || 1, it.count || 1);
  p.bonus[stat] = (p.bonus[stat] || 0) + take;
  it.count -= take;
  if (it.count <= 0) p.bag.splice(i, 1);
  recalcStats(p);
  return take;
}

/* ---------------- 新手初始装备 ---------------- */
function giveStarterGear(p) {
  const magic = p.cls === 'mage';
  for (const sk in DATA.SLOTS) {
    if (DATA.RING_SLOTS.some(r => r.slot === sk)) continue;
    if (p.equip[sk]) continue;
    p.equip[sk] = makeItem(sk, 3, 'uncommon', magic);
  }
  recalcStats(p);
  p.hp = p.stats.hpMax;
  p.mp = p.stats.mpMax;
  return p;
}

/* ---------------- 装备强化 ---------------- */
function enhMul(it) {
  const enh = DATA.ENHANCE.statMul(it.enh || 0);
  const star = 1 + (it.star || 0) * 0.5;      // 特戒星级：每星 +50% 效果
  return enh * star;
}

/* 特戒升星：同款 2 枚同星 → 1 枚 +1 星（最高 5 星） */
const RING_MAX_STAR = 5;
function ringStarMul(star) { return 1 + (star || 0) * 0.5; }

function ringMergeList(p) {
  const pool = [];
  for (const k in p.equip) {
    const it = p.equip[k];
    if (it && it.ringKey) pool.push({ src: 'equip', slot: k, ring: it });
  }
  (p.bag || []).forEach((it, i) => {
    if (it && it.ringKey) pool.push({ src: 'bag', idx: i, ring: it });
  });
  return pool;
}

function mergeRings(p, ringKey, star) {
  const pool = ringMergeList(p).filter(x => x.ring.ringKey === ringKey && (x.ring.star || 0) === star);
  if (pool.length < 2) return { ok:false, msg:'需要 2 枚同款同星特戒' };
  if (star >= RING_MAX_STAR) return { ok:false, msg:'已达 5 星' };

  // 消耗：优先消耗背包里的，其次身上的
  const used = [];
  for (const x of pool) {
    if (used.length >= 2) break;
    used.push(x);
  }
  for (const x of used) {
    if (x.src === 'equip') { p.equip[x.slot] = null; delete p.equip[x.slot]; }
  }
  used.filter(x => x.src === 'bag').forEach(x => {
    const i = p.bag.findIndex(y => y.id === x.ring.id);
    if (i >= 0) p.bag.splice(i, 1);
  });

  // 生成升星后的戒指
  const base = used[0].ring;
  const def = DATA.SPECIAL_RINGS[ringKey];
  const nr = makeRing(def, ringKey);
  nr.star = star + 1;
  nr.name = nr.name + ' ' + '★'.repeat(star + 1);
  equipSpecialRing(p, nr);
  recalcStats(p);
  return { ok:true, ring: nr };
}

/* 强化后的词条（不修改原数据） */
function itemStats(it) {
  const m = enhMul(it);
  if (m === 1) return it.stats;
  const out = {};
  for (const k in it.stats) out[k] = it.stats[k] * m;
  return out;
}

/* 强化一次，返回 {ok, msg} */
function enhanceItem(p, it, useProtect) {
  const lv = it.enh || 0;
  if (lv >= DATA.ENHANCE.max) return { ok:false, msg:'已达到 +15 上限' };
  const gold = DATA.ENHANCE.goldCost(lv);
  const stone = DATA.ENHANCE.stoneCost(lv);
  // 保护券：强化到 +(lv+1) 需要 (lv+1) 张
  const pNeed = DATA.ENHANCE.protectNeed(lv);
  const useP = !!useProtect;
  if (p.gold < gold) return { ok:false, msg:`金币不足（需 ${fmt(gold)}）` };
  if ((p.materials.stone || 0) < stone) return { ok:false, msg:`强化石不足（需 ${stone}）` };
  if (useP && (p.materials.protect || 0) < pNeed) return { ok:false, msg:`保护券不足（需 ${pNeed} 张）` };

  p.gold -= gold;
  p.materials.stone -= stone;
  if (useP) p.materials.protect -= pNeed;

  const rate = useP ? DATA.ENHANCE.rateWithProtect(lv) : DATA.ENHANCE.rate(lv);
  if (Math.random() < rate) {
    it.enh = lv + 1;
    if (typeof Sfx !== 'undefined') Sfx.play('success');
    return { ok:true, msg:`强化成功 → +${it.enh}`, up:true };
  }
  // 失败：+11 起掉一级，保护券可免
  if (!useProtect && lv >= 11) {
    it.enh = Math.max(0, lv - DATA.ENHANCE.failDrop(lv));
    if (typeof Sfx !== 'undefined') Sfx.play('fail');
    return { ok:true, msg:`强化失败，降至 +${it.enh}`, down:true };
  }
  if (typeof Sfx !== 'undefined') Sfx.play('fail');
  return { ok:true, msg:'强化失败，等级不变', down:true };
}

/* ---------------- 技能强化 ---------------- */
function skillProfOf(p, key) {
  if (!p.skillProf) p.skillProf = {};
  if (!p.skillProf[key]) p.skillProf[key] = { tier:1, prof:0 };
  return p.skillProf[key];
}

/* 杀怪加熟练度（该职业全部主动技能） */
function gainSkillProf(p, amount) {
  const cls = DATA.CLASSES[p.cls];
  const keys = [cls.keymap.q, cls.keymap.w, cls.keymap.e, cls.keymap.r, cls.keymap.d];
  for (const k of keys) {
    const sp = skillProfOf(p, k);
    if (sp.tier >= DATA.SKILL_TIER.maxTier && sp.prof >= DATA.SKILL_TIER.needProf) continue;
    sp.prof = Math.min(DATA.SKILL_TIER.needProf, sp.prof + amount);
  }
}

/* 用券加熟练度 */
function useSkillTicket(p) {
  const cls = DATA.CLASSES[p.cls];
  const keys = [cls.keymap.q, cls.keymap.w, cls.keymap.e, cls.keymap.r, cls.keymap.d];
  const target = keys.map(k => skillProfOf(p, k))
    .find(x => x.tier < DATA.SKILL_TIER.maxTier && x.prof < DATA.SKILL_TIER.needProf);
  if (!target) return false;
  target.prof = Math.min(DATA.SKILL_TIER.needProf, target.prof + DATA.SKILL_TIER.ticketProf);
  return true;
}

/* 突破：满级熟练 + 突破券 */
/* 突破到下一层需要的突破券 */
function breakCostOf(tier) {
  return DATA.SKILL_TIER.breakCost[Math.min(tier - 1, DATA.SKILL_TIER.breakCost.length - 1)];
}

function breakthrough(p, key) {
  const sp = skillProfOf(p, key);
  if (sp.tier >= DATA.SKILL_TIER.maxTier) return 'max';
  if (sp.prof < DATA.SKILL_TIER.needProf) return 'prof';
  if ((p.skills[key] || 1) < 5) return 'lv';           // 必须先把技能等级练满 Lv.5
  const cost = breakCostOf(sp.tier);
  if ((p.materials.breakT || 0) < cost) return 'ticket';
  p.materials.breakT -= cost;
  sp.tier += 1;
  sp.prof = 0;
  p.skills[key] = 1;                                   // 突破后技能等级重置
  recalcStats(p);
  return 'ok';
}

/* 技能修正：等级 → 伤害/耗蓝/范围；层数 → 冷却/控制 */
function skillMods(p, key) {
  const lv = p.skills[key] || 1;
  const tier = (p.skillProf && p.skillProf[key]) ? p.skillProf[key].tier : 1;
  const T = DATA.SKILL_TIER;
  return {
    dmgMul:    1 + (lv - 1) * T.lvDmg,
    manaMul:   Math.max(0.35, 1 - (lv - 1) * T.lvMana),
    radiusMul: 1 + (lv - 1) * T.lvRadius,
    cdMul:     Math.max(0.45, 1 - (tier - 1) * T.tierCd),
    ctrlMul:   1 + (tier - 1) * T.tierCtrl
  };
}

/* 特戒颜色（按效果区分） */
const RING_COLORS = {
  expBonus:  {color:'#b45cff', name:'经验'},
  goldBonus: {color:'#ffd24a', name:'金币'},
  lifesteal: {color:'#ff4a4a', name:'吸血'},
  cleave:    {color:'#4ad4ff', name:'切割'},
  critDmg:   {color:'#ff9a2e', name:'暴伤'},
  dropBonus: {color:'#3fd45a', name:'掉落'}
};
/* 特戒效果的中文描述表（杜绝英文 key 泄漏到界面） */
const EFFECT_INFO = {
  expBonus:  {name:'经验', pct:true,  desc: v => `经验获取 +${(v*100).toFixed(1)}%`},
  goldBonus: {name:'金币', pct:true,  desc: v => `金币获取 +${(v*100).toFixed(1)}%`},
  lifesteal: {name:'吸血', pct:true,  desc: v => `吸血 +${(v*100).toFixed(1)}%`},
  cleave:    {name:'切割', pct:true,  desc: v => `攻击时 ${(v*100).toFixed(1)}% 概率削掉目标 5% 最大生命`},
  critDmg:   {name:'暴伤', pct:true,  desc: v => `暴击伤害 +${(v*100).toFixed(1)}%`},
  dropBonus: {name:'掉落', pct:true,  desc: v => `掉落品质 +${(v*100).toFixed(1)}%`},
  revive:    {name:'复活', pct:false, desc: () => '死亡后原地复活，恢复 50% 生命（120 秒冷却）'},
  summon:    {name:'召唤', pct:false, desc: () => '召唤灵兽协助战斗，自动攻击附近怪物'},
  gather:    {name:'聚合', pct:false, desc: () => '按 X 键把全图怪物吸到身边（30 秒冷却）'}
};

/* 把一条效果翻成中文 */
function effectText(k, v) {
  const info = EFFECT_INFO[k];
  if (!info) return '未知效果';
  return info.desc(v === undefined ? 1 : v);
}
/* 只要效果名 */
function effectName(k) {
  const info = EFFECT_INFO[k];
  return info ? info.name : '未知';
}
/* 该效果是否受强化影响（数值型才受） */
function effectScales(k) {
  const info = EFFECT_INFO[k];
  return !!(info && info.pct);
}

function ringColor(it) {
  if (!it || !it.effect) return '#ff9a2e';
  const k = Object.keys(it.effect)[0];
  return (RING_COLORS[k] || {}).color || '#ff9a2e';
}

/* 通用：按定义造一枚特戒 */
function ringSlotOf(ringKey) {
  const d = DATA.RING_SLOTS.find(x => x.ring === ringKey);
  return d ? d.slot : null;
}

function makeRing(def, idSuffix) {
  const k = Object.keys(def.effect)[0];
  const ringKey = idSuffix;
  return {
    id: 'ring_' + (idSuffix || k) + '_' + Date.now() + Math.floor(Math.random() * 1000),
    type: 'ring', qKey: 'legendary', qName: '传说',
    color: (RING_COLORS[k] || {}).color || def.color || '#ff9a2e',
    name: def.name, ilvl: 20, reqLv: 1, enh: 0,
    ringKey, slot: ringSlotOf(ringKey) || 'ring_exp',
    setKey: null, stats: {}, effect: def.effect, effectDesc: def.desc || '', bound: true
  };
}

/* 放进第一个空的特戒槽，满了就进背包 */
/* 特戒一律先进背包（不自动装备、不可堆叠），由玩家自己穿戴 */
function equipSpecialRing(p, ring) {
  ring.slot = null;
  ring.ringSlot = ringSlotOf(ring.ringKey);   // 记住它该去哪个槽
  addToBag(p, ring);
  recalcStats(p);
  return ring;
}

/* 从背包把特戒穿到对应槽位 */
function wearRing(p, ring) {
  const slot = ring.ringSlot || ringSlotOf(ring.ringKey);
  if (!slot) return false;
  const i = p.bag.findIndex(x => x.id === ring.id);
  if (i < 0) return false;
  const old = p.equip[slot];
  p.bag.splice(i, 1);
  if (old) { old.slot = null; p.bag.push(old); }   // 旧的换回背包
  ring.slot = slot;
  p.equip[slot] = ring;
  recalcStats(p);
  return true;
}

/* 把 6 枚特戒各发一枚到背包（已拥有则不重复发） */
function grantAllRings(p) {
  let n = 0;
  Object.keys(DATA.SPECIAL_RINGS).forEach(k => {
    const def = DATA.SPECIAL_RINGS[k];
    const slot = ringSlotOf(k);
    // 已装备 / 背包里已有同款 → 跳过
    if (p.equip[slot]) return;
    if ((p.bag || []).some(it => it.ringKey === k)) return;
    const ring = makeRing(def, k);
    addToBag(p, ring);
    n++;
  });
  return n;
}

/* 复活消耗 */
function consumeRevive(p) {
  const RFX = p.stats && p.stats.revive ? p.stats.revive : 0;
  if (!RFX) return false;
  const now = Date.now();
  if (p.reviveCd && now < p.reviveCd) return false;
  p.reviveCd = now + 120000;
  return true;
}

/* ---------------- BOSS 首杀戒指 ---------------- */
/* 首杀只记录成就，不再自动发戒；戒指改为在「装备图鉴」里手动领取 */
function markFirstKill(p, bossKey) {
  if (!p.firstKills) p.firstKills = {};
  if (p.firstKills[bossKey]) return false;
  p.firstKills[bossKey] = true;
  return true;
}

function ringClaimed(p, bossKey) {
  return !!(p.ringClaimed && p.ringClaimed[bossKey]);
}

/* 领取首杀戒指 → 进背包（玩家需自己穿戴） */
function claimFirstKillRing(p, bossKey) {
  const def = DATA.BOSS_RINGS[bossKey];
  if (!def) return { ok:false, msg:'无此奖励' };
  if (!p.firstKills || !p.firstKills[bossKey]) return { ok:false, msg:'尚未首杀该 BOSS' };
  if (ringClaimed(p, bossKey)) return { ok:false, msg:'该奖励已领取' };
  if (!p.ringClaimed) p.ringClaimed = {};
  p.ringClaimed[bossKey] = true;
  const ring = makeRing(DATA.SPECIAL_RINGS[def.ring], def.ring);
  const ok = addToBag(p, ring);
  if (!ok) { p.ringClaimed[bossKey] = false; return { ok:false, msg:'背包已满' }; }
  recalcStats(p);
  return { ok:true, ring };
}

/* ---------------- 传家宝 ---------------- */
function hltEnsure(p) {
  if (!p.heirloom) p.heirloom = {};
  const h = p.heirloom;
  if (!h.sign) h.sign = {};        // key -> 已签到天数
  if (!h.owned) h.owned = [];      // 已获得的 key
  if (h.active === undefined) h.active = null;
  if (!h.lastDay) h.lastDay = {};  // key -> 最后签到日期
  return h;
}
function todayKey() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function hltByKey(k) { return DATA.HEIRLOOMS.find(x => x.key === k) || null; }

/* 签到一天：返回 {ok, days, got} */
/* 当前正在签到的传家宝 key（同一时间只能有一件） */
function hltSigningKey(p) {
  const h = hltEnsure(p);
  for (const k in h.sign) {
    if ((h.sign[k] || 0) > 0 && !h.owned.includes(k)) return k;
  }
  return null;
}

function hltSign(p, key) {
  const h = hltEnsure(p);
  const w = hltByKey(key);
  if (!w) return { ok:false, msg:'未知传家宝' };
  if (h.owned.includes(key)) return { ok:false, msg:'你已经拥有这件传家宝了' };

  // 只能选择一种传家宝签到
  const cur = hltSigningKey(p);
  if (cur && cur !== key) {
    const cw = hltByKey(cur);
    return { ok:false, msg:`你正在签到【${cw ? cw.alias : cur}】，请先取消或完成它` };
  }
  const today = todayKey();
  if (h.lastDay[key] === today) return { ok:false, msg:'今天已经签到过了，明天再来' };
  h.lastDay[key] = today;
  h.sign[key] = (h.sign[key] || 0) + 1;
  let got = false;
  if (h.sign[key] >= (w.days || 7)) {
    h.sign[key] = 0;
    if (!h.owned.includes(key)) h.owned.push(key);
    got = true;
  }
  return { ok:true, days: h.sign[key], got, need: w.days || 7 };
}

/* 取消签到进度（清零） */
function hltCancelSign(p, key) {
  const h = hltEnsure(p);
  h.sign[key] = 0;
  delete h.lastDay[key];
  return true;
}

/* 选择 / 放弃 */
function hltSelect(p, key) {
  const h = hltEnsure(p);
  if (!h.owned.includes(key)) return { ok:false, msg:'还没有获得这件传家宝' };
  h.active = key;
  recalcStats(p);
  return { ok:true };
}
function hltDrop(p) {
  const h = hltEnsure(p);
  h.active = null;
  recalcStats(p);
  return { ok:true };
}

/* 当前传家宝加成（供 recalcStats 调用） */
function hltBonus(p) {
  const out = { atk:0, spell:0, str:0, agi:0, int:0, vit:0, hp:0, mp:0,
                crit:0, critDmg:0, as:0, hit:0, cdr:0, skillDmg:0, dr:0, lifesteal:0 };
  const h = p.heirloom;
  if (!h || !h.active) return out;
  const w = hltByKey(h.active);
  if (!w || !h.owned || !h.owned.includes(h.active)) return out;
  for (const k in w.stats) out[k] = (out[k] || 0) + w.stats[k];
  return out;
}

/* ---------------- 传家宝：动态叠加与特效 ---------------- */
const HLT_STACK_TIMEOUT = 5;      // 未攻击多少秒后清零

function hltActive(p) {
  const h = p.heirloom;
  if (!h || !h.active || !h.owned || !h.owned.includes(h.active)) return null;
  return hltByKey(h.active);
}

/* 每次攻击调用：叠层 + 刷新计时 */
function hltOnAttack(p) {
  const w = hltActive(p);
  if (!w || !w.stack) return;
  if (!p.hltStk) p.hltStk = 0;
  p.hltStk += 1;
  const capCount = Math.round(w.stack.cap / (w.stack.as || w.stack.atkPct || w.stack.spellPct || w.stack.dr || w.stack.lifesteal || 0.1));
  if (p.hltStk > capCount) p.hltStk = capCount;
  p.hltStkAt = G ? G.time : 0;
}

/* 每帧调用：5 秒不攻击则清零 */
function hltTickStacks(p) {
  if (!p || !p.hltStk) return;
  const w = hltActive(p);
  if (!w || !w.stack) { p.hltStk = 0; return; }
  if ((G ? G.time : 0) - (p.hltStkAt || 0) > HLT_STACK_TIMEOUT) p.hltStk = 0;
}

/* 当前叠加提供的动态加成 */
function hltDyn(p) {
  const out = { as:0, atkPct:0, spellPct:0, lifesteal:0, dr:0, stacks:0 };
  const w = hltActive(p);
  if (!w || !w.stack) return out;
  const n = p.hltStk || 0;
  if (n <= 0) return out;
  out.stacks = n;
  const st = w.stack;
  if (st.as) out.as = Math.min(st.cap, st.as * n);
  if (st.atkPct) out.atkPct = Math.min(st.cap, st.atkPct * n);
  if (st.spellPct) out.spellPct = Math.min(st.cap, st.spellPct * n);
  if (st.lifesteal) out.lifesteal = Math.min(st.cap, st.lifesteal * n);
  if (st.dr) out.dr = Math.min(st.cap, st.dr * n);
  return out;
}

/* 传家宝提供的战力（用于排行榜 / 面板） */
function hltPower(p) {
  const w = hltActive(p);
  if (!w) return 0;
  let v = 0;
  for (const k in w.stats) {
    const s = w.stats[k];
    v += (PCT_AFFIX.includes(k) || k === 'cdr' || k === 'skillDmg') ? s * 600 : s * 1.6;
  }
  return Math.round(v);
}

/* ---------------- 新手指引 ---------------- */
function tutEnsure(p) {
  if (!p.tutorial) p.tutorial = { done: {}, seen: false };
  if (!p.tutorial.done) p.tutorial.done = {};
  return p.tutorial;
}
function tutDoneCount(p) {
  const t = tutEnsure(p);
  return DATA.TUTORIAL.filter(x => t.done[x.key]).length;
}
function tutAllDone(p) { return tutDoneCount(p) >= DATA.TUTORIAL.length; }

/* 完成一条指引并发放奖励 */
function tutComplete(p, key) {
  const t = tutEnsure(p);
  const item = DATA.TUTORIAL.find(x => x.key === key);
  if (!item) return { ok: false, msg: '未知指引' };
  if (t.done[key]) return { ok: false, msg: '这条已经领过了' };
  t.done[key] = true;

  let msg = '';
  if (item.reward === 'starter') {
    // 一套 1 级初始装备 + 血瓶
    ['weapon','helm','chest','legs','boots','neck','ring','trinket'].forEach(sl => {
      const it = makeItem(sl, 1, 'uncommon', DATA.CLASSES[p.cls].primary === 'int');
      it.reqLv = 1;
      if (!addToBag(p, it)) p.gold += 50;
    });
    p.materials.potion0 = (p.materials.potion0 || 0);
    const potion = { ...DATA.POTIONS[0], type:'potion', count: 10,
      id: 'p' + Math.random().toString(36).slice(2, 8) };
    if (!addToBag(p, potion)) p.gold += 100;
    msg = '获得 8 件初始装备 + 小型红药 ×10';
  } else if (item.reward === 'stone') {
    p.materials.stone = (p.materials.stone || 0) + 2;
    p.materials.skillT = (p.materials.skillT || 0) + 2;
    msg = '获得 强化石 ×2 + 技能强化券 ×2';
  } else {
    p.gold += 1000;
    msg = '获得 1,000 金币';
  }
  recalcStats(p);
  return { ok: true, msg, title: item.title };
}

/* ---------------- 圣物套装 ---------------- */
function relicSetCount(p) {
  let n = 0, cls = null;
  for (const sl of ['helm','chest','legs','boots','neck','ring','trinket']) {
    const it = p.equip[sl];
    if (it && it.relicSet) { n++; cls = it.relicSet; }
  }
  return { n, cls };
}
function relicSetBonus(p) {
  const { n, cls } = relicSetCount(p);
  const B = DATA.RELIC_SET_BONUS;
  const out = { count:n, cls, attrPct:0, finalDmg:0, expBonus:0, dropBonus:0, lifesteal:0,
                name: cls && DATA.RELIC_SETS[cls] ? DATA.RELIC_SETS[cls].full : null };
  if (n >= 3) out.attrPct += B.b3.attrPct;
  if (n >= 5) out.finalDmg += B.b5.finalDmg;
  if (n >= 7) {
    out.expBonus += B.b7.expBonus;
    out.dropBonus += B.b7.dropBonus;
    out.lifesteal += B.b7.lifesteal;
  }
  return out;
}

/* ---------------- 职业套装 ---------------- */
function setBonus(p) {
  const sets = DATA.SETS[p.cls];
  if (!sets) return { count: 0, pct: 0, flat: 0, skillDmg: 0, all: {} };
  const counts = {};
  for (const sl of DATA.SET_SLOTS) {
    const it = p.equip[sl];
    if (it && it.setKey) counts[it.setKey] = (counts[it.setKey] || 0) + 1;
  }
  let best = null, bestN = 0;
  for (const k in counts) {
    if (counts[k] > bestN) { bestN = counts[k]; best = sets.find(x => x.key === k); }
  }
  if (!best) return { count: 0, pct: 0, flat: 0, skillDmg: 0, all: counts };
  return {
    count: bestN, key: best.key, name: best.name, color: best.color,
    primary: best.primary, total: 6, all: counts,
    pct: bestN >= 4 ? best.b4.pct : 0,
    flat: bestN >= 6 ? best.b6.flat : 0,
    skillDmg: bestN >= 6 ? best.b6.skillDmg : 0
  };
}

/* 某套装的件数 */
function setCount(p, key) {
  let n = 0;
  for (const sl of DATA.SET_SLOTS) {
    const it = p.equip[sl];
    if (it && it.setKey === key) n++;
  }
  return n;
}

/* ---------------- 战力值 ---------------- */
const PCT_AFFIX = ['as','crit','critDmg','dodge','lifesteal','hit'];

/* 单件装备的战力贡献 */
function itemPower(it) {
  if (!it) return 0;
  const qi = DATA.QUALITY.findIndex(q => q.key === it.qKey);
  const m = enhMul(it);
  let v = ((qi + 1) * 30 + it.ilvl * 6) * m + (it.enh || 0) * 22;
  for (const k in it.stats) {
    const s = it.stats[k] * m;
    v += PCT_AFFIX.includes(k) ? s * 600 : s * 1.6;
  }
  return v;
}

/* 装备总战力 */
function gearPower(p) {
  let v = 0;
  for (const sl in DATA.SLOTS) v += itemPower(p.equip[sl]);
  return v;
}

/* 角色总战力：装备 + 技能 + 等级 + 属性书 */
function combatPower(p) {
  let sp = 0;
  for (const k in p.skills) sp += (p.skills[k] || 0) * 26;
  const book = (p.bonus.str + p.bonus.agi + p.bonus.int + p.bonus.vit) * 12;
  return Math.round(gearPower(p) + sp + p.level * 18 + book + (typeof hltPower === 'function' ? hltPower(p) : 0));
}

/* 换装后的战力变化（正数=更强） */
function equipDeltaPower(p, item) {
  if (!item || item.type === 'potion') return 0;
  // 特戒的目标槽位与 item.slot 不同，要单独解析
  const slot = item.ringKey ? (item.ringSlot || ringSlotOf(item.ringKey)) : item.slot;
  if (!slot) return 0;
  const before = gearPower(p);
  const cur = p.equip[slot];
  p.equip[slot] = item;
  const after = gearPower(p);
  if (cur) p.equip[slot] = cur; else delete p.equip[slot];
  return Math.round(after - before);
}

/* 该装备是否不如身上的（可以卖） */
function isWorseThanEquipped(p, it) {
  if (!it || it.type === 'potion') return false;
  normalizeSlot(it);
  if (it.ringKey) return false;            // 特戒永远保留
  if (it.qKey === 'mythic') return false;  // 红色（神话）装备永远保留
  if (it.relicKey || it.relicPieceKey) return false;   // 圣物武器/套装：禁止出售
  // 本命武器（武器种类适配本职业）永远保留
  if (it.slot === 'weapon' && it.wtype && DATA.WEAPON_KINDS[it.wtype]
      && DATA.WEAPON_KINDS[it.wtype].cls.includes(p.cls)) return false;
  const cur = p.equip[it.slot];
  if (!cur) return false;                 // 空槽位别卖
  return equipDeltaPower(p, it) <= 0;
}

/* 一键出售劣质装备，返回卖出件数与金币 */
/* 金币升级技能等级（Lv.1 → Lv.5） */
function skillLvCost(lv) {
  const i = Math.max(0, (lv || 1) - 1);
  return DATA.SKILL_LV_COST[i] !== undefined ? DATA.SKILL_LV_COST[i] : null;
}
function upgradeSkillGold(p, key) {
  const lv = p.skills[key] || 1;
  if (lv >= 5) return { ok:false, msg:'该技能已满级 Lv.5' };
  const cost = skillLvCost(lv);
  if (cost === null) return { ok:false, msg:'已满级' };
  if (p.gold < cost) return { ok:false, msg:`金币不足（需 ${fmt(cost)}）` };
  p.gold -= cost;
  p.skills[key] = lv + 1;
  recalcStats(p);
  return { ok:true, lv: p.skills[key], cost };
}

/* ---------------- 仓库（3 页 × 30 格）---------------- */
const WH_PAGES = 3, WH_PAGE_SIZE = 30, WH_MAX = WH_PAGES * WH_PAGE_SIZE;

function whEnsure(p) {
  if (!Array.isArray(p.warehouse)) p.warehouse = [];
  if (typeof p.whPage !== 'number') p.whPage = 0;
}

function toWarehouse(p, item) {
  whEnsure(p);
  const i = p.bag.findIndex(x => x.id === item.id);
  if (i < 0) return { ok:false, msg:'不在背包中' };
  if (p.warehouse.length >= WH_MAX) return { ok:false, msg:`仓库已满（${WH_MAX} 格）` };
  p.bag.splice(i, 1);
  p.warehouse.push(item);
  return { ok:true };
}

function toBag(p, item) {
  whEnsure(p);
  const i = p.warehouse.findIndex(x => x.id === item.id);
  if (i < 0) return { ok:false, msg:'不在仓库中' };
  if (p.bag.length >= BAG_MAX) return { ok:false, msg:'背包已满' };
  p.warehouse.splice(i, 1);
  p.bag.push(item);
  return { ok:true };
}

/* 背包整理：按类型分组，组内按战力从高到低 */
const BAG_TYPE_ORDER = ['weapon','helm','chest','legs','boots','neck','ring','trinket',
                        'ring_exp','ring_revive','ring_summon','ring_cleave','ring_drop','ring_gather'];
function bagTypeRank(it) {
  if (!it) return 99;
  if (it.ringKey) {
    const i = BAG_TYPE_ORDER.indexOf('ring_' + it.ringKey);
    return i >= 0 ? i : 9;
  }
  if (it.slot) { const i = BAG_TYPE_ORDER.indexOf(it.slot); return i >= 0 ? i : 8; }
  if (it.type === 'book') return 20;
  if (it.type === 'potion') return 21;
  return 22;
}
function sortBag(p) {
  if (!p.bag || !p.bag.length) return 0;
  p.bag.sort((a, b) => {
    const ra = bagTypeRank(a), rb = bagTypeRank(b);
    if (ra !== rb) return ra - rb;                    // 先按类型
    const pa = itemPower(a), pb = itemPower(b);
    if (pb !== pa) return pb - pa;                    // 再按战力降序
    return (b.star || 0) - (a.star || 0);
  });
  p.bagPage = 0;                                       // 回到第一页
  return p.bag.length;
}

/* 是否为「低战力武器」：背包里的武器、战力不高于身上那把、且不是红装/特戒 */
function isLowPowerWeapon(p, it) {
  if (!it || it.slot !== 'weapon' || it.ringKey) return false;
  if (it.qKey === 'mythic') return false;                 // 红装不卖
  if (it.relicKey || it.relicPieceKey) return false;      // 圣物不卖
  const cur = p.equip.weapon;
  if (!cur) return false;                                  // 身上没武器就留着
  return equipDeltaPower(p, it) <= 0;                      // 不比身上强 → 低战力
}

/* 一键出售背包里的低战力武器（不含红装 / 特戒） */
function sellAllLowWeapons(p) {
  let n = 0, gold = 0;
  for (let i = p.bag.length - 1; i >= 0; i--) {
    const it = p.bag[i];
    if (!isLowPowerWeapon(p, it)) continue;
    const q = DATA.QUALITY.find(x => x.key === (it.qKey || it.quality)) || { key:'common' };
    const price = Math.round((20 + it.ilvl * 8) * Math.pow(2.2, DATA.QUALITY.indexOf(q)));
    p.gold += price; gold += price; n++;
    p.bag.splice(i, 1);
  }
  return { n, gold };
}

function sellAllWorse(p) {
  let n = 0, gold = 0;
  for (let i = p.bag.length - 1; i >= 0; i--) {
    const it = p.bag[i];
    if (!isWorseThanEquipped(p, it)) continue;
    const q = DATA.QUALITY.find(x => x.key === it.qKey);
    const price = Math.round((20 + it.ilvl * 8) * Math.pow(2.2, DATA.QUALITY.indexOf(q)));
    p.gold += price; gold += price; n++;
    p.bag.splice(i, 1);
  }
  return { n, gold };
}

/* ---------------- 收藏图鉴 ---------------- */
function codexKills(p, bossKey) { return (p.codex && p.codex[bossKey]) || 0; }
function codexLevel(kills) {
  let lv = 0;
  for (const L of DATA.CODEX_LEVELS) if (kills >= L.kills) lv = L.lv;
  return lv;
}
function codexBonus(p, roomId) {
  const bossKey = DATA.ROOMS[roomId] && DATA.ROOMS[roomId].boss;
  if (!bossKey) return { dmg:0, drop:0, exp:0, lv:0 };
  const lv = codexLevel(codexKills(p, bossKey));
  if (!lv) return { dmg:0, drop:0, exp:0, lv:0 };
  const L = DATA.CODEX_LEVELS[lv - 1];
  return { dmg:L.dmg, drop:L.drop, exp:L.exp, lv };
}
/* 当前地图图鉴加成（战斗里用） */
function currentCodex(p) {
  if (!G.world || G.world.isTown) return { dmg:0, drop:0, exp:0, lv:0 };
  return codexBonus(p, G.world.roomId);
}

/* ---------------- 推荐战力 ---------------- */
/* ---------------- 金币安全化 ---------------- */
/* 任何地方把金币弄成 NaN / 字符串 / 数组时，这里兜底修正 */

/* ================= 天赋系统 ================= */
function talentEnsure(p) {
  if (!p) return null;
  if (!p.talent || typeof p.talent !== 'object') {
    p.talent = { key:null, lv:0, notified:false, reviveCd:0 };
  }
  if (p.talent.key === undefined) p.talent.key = null;
  if (p.talent.lv === undefined) p.talent.lv = 0;
  if (p.talent.notified === undefined) p.talent.notified = false;
  if (p.talent.reviveCd === undefined) p.talent.reviveCd = 0;
  return p.talent;
}

/* 天赋等级 → 阶级（1..9；10 视为「超神圆满」） */
function talentTier(p) {
  const t = talentEnsure(p);
  if (!t || !t.key || t.lv < 1) return null;
  const idx = Math.min(t.lv, 9) - 1;
  return { lv: t.lv, maxed: t.lv >= 10, tier: DATA.TALENT_TIERS[idx], idx };
}

/* 天赋数值（随等级线性成长） */
function talentEffect(p) {
  const t = talentEnsure(p);
  const out = { poison:0, poisonDur:0, regen:0, exec:0, revive:0, revCd:60, splash:0, splashR:0 };
  if (!t || !t.key || t.lv < 1) return out;
  const def = DATA.TALENTS[t.key];
  if (!def) return out;
  const lv = t.lv;
  if (def.base.splash) {
    out.splash = def.base.splash + (lv - 1) * def.per.splash;
    out.splashR = def.base.radius + (lv - 1) * def.per.radius;
  }
  if (def.base.poison) {
    out.poison = def.base.poison + (lv - 1) * def.per.poison;
    out.poisonDur = def.base.dur + (lv - 1) * def.per.dur;
  }
  if (def.base.regen) out.regen = def.base.regen + (lv - 1) * def.per.regen;
  if (def.base.exec)  out.exec  = def.base.exec  + (lv - 1) * def.per.exec;
  if (def.base.revive) {
    out.revive = def.base.revive + (lv - 1) * def.per.revive;
    out.revCd = def.revCd || 60;
  }
  return out;
}

/* 觉醒（只能一次，随机） */
function talentAwaken(p) {
  const t = talentEnsure(p);
  if (t.key) return null;
  if (p.level < DATA.TALENT_GATES[0]) return null;
  const key = DATA.TALENT_ORDER[Math.floor(Math.random() * DATA.TALENT_ORDER.length)];
  t.key = key; t.lv = 1;
  return key;
}

/* 把当前天赋兑换成「裂地之力」（近战专属、不可逆、不返还材料） */
function talentExchangeQuake(p) {
  const t = talentEnsure(p);
  if (!t.key) return { ok:false, msg:'还没有觉醒天赋' };
  if (t.key === 'quake') return { ok:false, msg:'当前已经是裂地之力' };
  if (!(p.cls === 'warrior' || p.cls === 'assassin')) return { ok:false, msg:'仅限近战职业（剑圣 / 恶魔猎手）' };
  if (t.locked) return { ok:false, msg:'天赋已锁定，无法再次兑换' };
  const cost = DATA.TALENT_EXCHANGE;
  if ((p.gold || 0) < cost.gold) return { ok:false, msg:`金币不足（需 ${cost.gold.toLocaleString()}）` };
  if ((p.materials.sourceCrystal || 0) < cost.crystal) return { ok:false, msg:`源晶不足（需 ${cost.crystal}）` };
  p.gold -= cost.gold;
  p.materials.sourceCrystal -= cost.crystal;
  if (typeof ensureGold === 'function') ensureGold(p);
  const oldKey = t.key, oldLv = t.lv || 0;
  t.key = 'quake';
  t.lv = 1;
  t.locked = true;
  t.exchangedFrom = oldKey;
  recalcStats(p);
  return { ok:true, oldKey, oldLv };
}

/* 下一次突破的门槛与消耗 */
function talentNext(p) {
  const t = talentEnsure(p);
  if (!t.key) return { none:true, reason:'尚未觉醒天赋' };
  if (t.lv >= 10) return { maxed:true, reason:'天赋已达上限（超神圆满）' };
  const toLv = t.lv + 1;
  const needLv = DATA.TALENT_GATES[toLv - 1];
  const cost = DATA.talentCost(toLv);
  const mats = p.materials || {};
  const okLv = p.level >= needLv;
  const okMats = (mats.talentStone||0) >= cost.stone
              && (mats.sourceCrystal||0) >= cost.crystal
              && (p.gold||0) >= cost.gold;
  return { toLv, needLv, cost, okLv, okMats, ok: okLv && okMats };
}

/* 执行突破 */
function talentBreak(p) {
  const n = talentNext(p);
  if (n.none || n.maxed) { toast(n.reason); return false; }
  if (!n.okLv) { toast('需要角色等级 Lv.' + n.needLv); return false; }
  if (!n.okMats) { toast('天赋突破石 / 源晶 / 金币 不足'); return false; }
  p.materials.talentStone -= n.cost.stone;
  p.materials.sourceCrystal -= n.cost.crystal;
  p.gold -= n.cost.gold;
  if (typeof ensureGold === 'function') ensureGold(p);
  p.talent.lv = n.toLv;
  return true;
}


/* ================= 七天签到 ================= */
function signinEnsure(p) {
  if (!p.signin || typeof p.signin !== 'object') p.signin = { idx: 0, last: null };
  if (typeof p.signin.idx !== 'number') p.signin.idx = 0;
  if (p.signin.last === undefined) p.signin.last = null;
  return p.signin;
}
/* 今天是否可以签到 */
function signinCanClaim(p) {
  const si = signinEnsure(p);
  if (si.idx >= DATA.SIGNIN.days.length) return false;
  return si.last !== todayStr();
}

/* 领取第 idx+1 天奖励 */
function signinClaim(p) {
  const si = signinEnsure(p);
  if (si.idx >= DATA.SIGNIN.days.length) return { ok:false, msg:'七天奖励已全部领取' };
  if (si.last === todayStr()) return { ok:false, msg:'今天已经签到过了，明天再来' };
  const d = DATA.SIGNIN.days[si.idx];
  const out = { ok:true, day:d.day, name:d.name, extra:'' };

  if (d.kind === 'gold') {
    p.gold = (p.gold || 0) + d.amount;
    if (typeof ensureGold === 'function') ensureGold(p);
  } else if (d.kind === 'mat') {
    for (const k in d.items) p.materials[k] = (p.materials[k] || 0) + d.items[k];
  } else if (d.kind === 'pet') {
    const ps = petEnsure(p);
    if (ps.owned.includes(d.key)) {
      p.materials.sourceCrystal = (p.materials.sourceCrystal || 0) + 1;
      out.extra = '（已拥有，兑换为源晶 ×1）';
    } else {
      ps.owned.push(d.key);
      if (!ps.active) ps.active = d.key;
    }
  } else if (d.kind === 'mount') {
    const ms = mountEnsure(p);
    if (ms.owned.includes(d.key)) {
      p.materials.sourceCrystal = (p.materials.sourceCrystal || 0) + 1;
      out.extra = '（已拥有，兑换为源晶 ×1）';
    } else {
      ms.owned.push(d.key);
      ms.active = d.key;
    }
  }

  si.idx += 1;
  si.last = todayStr();
  recalcStats(p);
  return out;
}

function ensureGold(p) {
  if (!p) return 0;
  const v = p.gold;
  if (typeof v === 'number' && isFinite(v)) {
    p.gold = Math.max(0, Math.round(v));
    p.goldBackup = p.gold;          // 记住最近一次合法值
    return p.gold;
  }
  let n = Number(v);
  if (!isFinite(n)) {
    // 例如 "123,45" / "[object Object]" 这类脏数据，取前导数字
    const m = String(v == null ? '' : v).match(/-?\d+/);
    n = m ? Number(m[0]) : NaN;
  }
  // 实在修不出来 → 回退到上一次合法值（避免玩家金币被清零）
  if (!isFinite(n) || n <= 0) {
    const bak = Number(p.goldBackup);
    if (isFinite(bak) && bak > 0) n = bak;
  }
  p.gold = Math.max(0, Math.round(isFinite(n) ? n : 0));
  if (p.gold > 0) p.goldBackup = p.gold;
  return p.gold;
}

/* ---------------- 坐骑 / 宠物 ---------------- */


/* 宠物改动迁移：幼龙改为召唤物后，把旧存档里的幼龙退回资源 */
function migrateBattlePets(p) {
  const st = battlePetEnsure(p);
  if (!st.owned.length) return;
  if (st.owned.includes('dragonling')) {
    st.owned = st.owned.filter(k => k !== 'dragonling');
    if (st.active === 'dragonling') st.active = null;
    p.materials.petRein = (p.materials.petRein || 0) + 5;
    p.gold = (p.gold || 0) + 5000000;
    if (typeof toast === 'function') toast('幼龙已改为召唤之戒召唤物：退回宠物缰绳×5 + 500万金');
  }
}



/* ================= 宝石 ================= */
function gemEnsure(p) {
  if (!p.gems || typeof p.gems !== 'object') p.gems = {};
  return p.gems;
}
function gemKey(color, lv) { return color + lv; }
function gemCount(p, color, lv) { return gemEnsure(p)[gemKey(color, lv)] || 0; }
function gemAdd(p, color, lv, n) {
  const g = gemEnsure(p);
  const k = gemKey(color, Math.max(1, Math.min(DATA.GEM_MAX, lv)));
  g[k] = (g[k] || 0) + (n || 1);
}
function gemTake(p, color, lv, n) {
  const g = gemEnsure(p);
  const k = gemKey(color, lv);
  const have = g[k] || 0;
  if (have < n) return false;
  g[k] = have - n;
  if (g[k] <= 0) delete g[k];
  return true;
}

/* 装备槽开孔与镶嵌：按「槽位」存，不跟装备走 */
function socketEnsure(p) {
  if (!p.sockets || typeof p.sockets !== 'object') p.sockets = {};
  if (!p.socketGems || typeof p.socketGems !== 'object') p.socketGems = {};
  return p;
}
function socketCount(p, slot) {
  socketEnsure(p);
  return Math.max(0, Math.min(DATA.GEM_SOCKET_MAX, p.sockets[slot] || 0));
}
function socketGemAt(p, slot, idx) {
  socketEnsure(p);
  const arr = p.socketGems[slot] || [];
  return arr[idx] || null;
}
/* 开孔：1 源晶 1 孔，每槽最多 2 孔 */
function openSocket(p, slot) {
  socketEnsure(p);
  const cur = socketCount(p, slot);
  if (cur >= DATA.GEM_SOCKET_MAX) return { ok:false, msg:'该装备槽已开满 2 孔' };
  const crystal = p.materials.sourceCrystal || 0;
  if (crystal < 1) return { ok:false, msg:'源晶不足（开 1 孔需要 1 个源晶）' };
  p.materials.sourceCrystal = crystal - 1;
  p.sockets[slot] = cur + 1;
  return { ok:true, sockets: cur + 1 };
}
/* 镶嵌 / 替换 */
function socketGem(p, slot, idx, color, lv) {
  socketEnsure(p);
  const n = socketCount(p, slot);
  if (idx < 0 || idx >= n) return { ok:false, msg:'这个孔还没开' };
  if (!gemTake(p, color, lv, 1)) return { ok:false, msg:'背包里没有这颗宝石' };
  const arr = p.socketGems[slot] || (p.socketGems[slot] = []);
  const old = arr[idx];
  arr[idx] = { color, lv };
  if (old) gemAdd(p, old.color, old.lv, 1);   // 换下的宝石退回背包
  recalcStats(p);
  return { ok:true, replaced: old || null };
}
/* 取下 */
function unsocketGem(p, slot, idx) {
  socketEnsure(p);
  const arr = p.socketGems[slot] || [];
  const g = arr[idx];
  if (!g) return { ok:false, msg:'这个孔是空的' };
  arr[idx] = null;
  gemAdd(p, g.color, g.lv, 1);
  recalcStats(p);
  return { ok:true, gem: g };
}
/* 合成：3 颗同级 + 金币 → 1 颗高一级 */
function mergeGems(p, color, lv) {
  if (lv >= DATA.GEM_MAX) return { ok:false, msg:'已经是最高级' };
  if (gemCount(p, color, lv) < 3) return { ok:false, msg:'需要 3 颗同级宝石' };
  const cost = DATA.gemMergeCost(lv);
  if ((p.gold || 0) < cost) return { ok:false, msg:`金币不足（需 ${cost.toLocaleString()}）` };
  gemTake(p, color, lv, 3);
  p.gold -= cost;
  if (typeof ensureGold === 'function') ensureGold(p);
  gemAdd(p, color, lv + 1, 1);
  return { ok:true, lv: lv + 1, cost };
}
/* 宝石转化：同级别换颜色，消耗金币 */
function convertGem(p, fromColor, lv, toColor) {
  if (!fromColor || !toColor) return { ok:false, msg:'宝石无效' };
  if (fromColor === toColor) return { ok:false, msg:'不能转成同一种宝石' };
  if (!gemTake(p, fromColor, lv, 1)) return { ok:false, msg:'没有这颗宝石' };
  const cost = DATA.gemConvertCost(lv);
  if ((p.gold || 0) < cost) { gemAdd(p, fromColor, lv, 1); return { ok:false, msg:`金币不足（需 ${cost.toLocaleString()}）` }; }
  p.gold -= cost;
  if (typeof ensureGold === 'function') ensureGold(p);
  gemAdd(p, toColor, lv, 1);
  return { ok:true, cost };
}

/* 全部已镶嵌宝石的加成 */
function gemBonus(p) {
  const out = { atk:0, spell:0, armor:0, crit:0, as:0, cdr:0, all:0, count:0 };
  if (!p) return out;
  socketEnsure(p);
  for (const slot in p.socketGems) {
    (p.socketGems[slot] || []).forEach(g => {
      if (!g) return;
      const c = DATA.GEM_COLOR_BY_KEY[g.color];
      if (!c) return;
      out.count++;
      const v = DATA.gemValue(g.color, g.lv);
      if (c.stat === 'crit') out.crit += v / 100;
      else if (c.stat === 'as') out.as += v / 100;
      else if (c.stat === 'cdr') out.cdr += v / 100;
      else if (c.stat === 'all') out.all += v;
      else if (c.stat === 'spell') out.spell += v;
      else if (c.stat === 'armor') out.armor += v;
      else if (c.stat === 'atk') out.atk += v;
    });
  }
  return out;
}


/* ================= 每日活跃（日活任务） ================= */
DATA.ACTIVITY_TASKS = [
  { key:'boss',  need:10, name:'击杀任意 BOSS 10 只', tip:'任意难度、任意地图的 BOSS 都算' },
  { key:'daily', need:null, name:'完成全部每日副本', tip:'传送员 → 每日副本，把 5 个都打一遍' },
  { key:'tower', need:1, name:'挑战一次试炼之塔', tip:'胜负不论，进一次就算' }
];
DATA.ACTIVITY_REWARD = { soulEner:1, sourceCrystal:1, petRein:1 };

function activityEnsure(p) {
  const today = todayStr();
  if (!p.activity || p.activity.date !== today) {
    p.activity = { date: today, boss: 0, tower: 0, claimed: false };
  }
  const a = p.activity;
  if (typeof a.boss !== 'number') a.boss = 0;
  if (typeof a.tower !== 'number') a.tower = 0;
  if (typeof a.claimed !== 'boolean') a.claimed = false;
  return a;
}
/* 今日已完成几个每日副本 */
function activityDailyDone(p) {
  const day = todayStr();
  let n = 0;
  (DATA.DAILY_ROOMS || []).forEach(cfg => {
    if (p.dailyDone && p.dailyDone[cfg.key + '@' + day]) n++;
  });
  return n;
}
function activityState(p) {
  const a = activityEnsure(p);
  const dailyTotal = (DATA.DAILY_ROOMS || []).length;
  const dailyDone = activityDailyDone(p);
  const list = [
    { key:'boss',  name:DATA.ACTIVITY_TASKS[0].name, tip:DATA.ACTIVITY_TASKS[0].tip,
      cur:Math.min(a.boss, 10), need:10, done:a.boss >= 10 },
    { key:'daily', name:DATA.ACTIVITY_TASKS[1].name, tip:DATA.ACTIVITY_TASKS[1].tip,
      cur:dailyDone, need:dailyTotal, done:dailyDone >= dailyTotal },
    { key:'tower', name:DATA.ACTIVITY_TASKS[2].name, tip:DATA.ACTIVITY_TASKS[2].tip,
      cur:Math.min(a.tower, 1), need:1, done:a.tower >= 1 }
  ];
  const allDone = list.every(x => x.done);
  return { list, allDone, claimed:a.claimed, canClaim:allDone && !a.claimed };
}
function activityBossKill(p) {
  const a = activityEnsure(p);
  a.boss += 1;
  return a.boss;
}
function activityTowerTry(p) {
  const a = activityEnsure(p);
  a.tower += 1;
  return a.tower;
}
function activityClaim(p) {
  const st = activityState(p);
  if (!st.allDone) return { ok:false, msg:'还有任务没完成' };
  if (st.claimed) return { ok:false, msg:'今天已经领过了' };
  const R = DATA.ACTIVITY_REWARD;
  for (const k in R) p.materials[k] = (p.materials[k] || 0) + R[k];
  activityEnsure(p).claimed = true;
  return { ok:true, reward:R };
}


/* ================= 世界 BOSS ================= */
/* 规则：每只 BOSS 每天各能成功通关 1 次（最多 3 次/天）；
   失败/超时可无限重试；永久进度决定解锁顺序（打完上一只才能打下一只） */
function wbEnsure(p) {
  const today = todayStr();
  const N = DATA.WORLD_BOSSES.length;
  if (!p.wboss || p.wboss.date !== today) {
    const killed = (p.wboss && p.wboss.killed) || 0;
    p.wboss = { date: today, killed, cleared: new Array(N).fill(false) };
  }
  if (typeof p.wboss.killed !== 'number') p.wboss.killed = 0;
  // 兼容旧存档（clearedToday 布尔）
  if (!Array.isArray(p.wboss.cleared)) {
    const arr = new Array(N).fill(false);
    if (p.wboss.clearedToday) arr[Math.max(0, p.wboss.killed - 1)] = true;
    p.wboss.cleared = arr;
    delete p.wboss.clearedToday;
  }
  while (p.wboss.cleared.length < N) p.wboss.cleared.push(false);
  return p.wboss;
}
/* 第 i 只是否已解锁（永久进度） */
function wbUnlocked(p, i) {
  const st = wbEnsure(p);
  return i <= st.killed && i < DATA.WORLD_BOSSES.length;
}
function wbNextIdx(p) {
  const st = wbEnsure(p);
  return st.killed >= DATA.WORLD_BOSSES.length ? -1 : st.killed;
}
function wbState(p) {
  const st = wbEnsure(p);
  const lvOk = p.level >= DATA.WB_REQLV;
  const cleared = st.cleared.slice();
  const unlocked = DATA.WORLD_BOSSES.map((_, i) => i <= st.killed);
  const readyCount = DATA.WORLD_BOSSES.filter((_, i) => unlocked[i] && !cleared[i]).length;
  return {
    killed: st.killed, cleared, unlocked, lvOk, readyCount,
    nextIdx: wbNextIdx(p),
    allDone: st.killed >= DATA.WORLD_BOSSES.length,
    canEnter: lvOk && readyCount > 0
  };
}
/* 第 i 只现在能不能进 */
function wbEnter(p, idx) {
  const st = wbState(p);
  const i = Number(idx);
  if (!st.lvOk) return { ok:false, msg:`需要 Lv.${DATA.WB_REQLV} 才能挑战世界 BOSS` };
  if (!(i >= 0 && i < DATA.WORLD_BOSSES.length)) return { ok:false, msg:'没有这只世界 BOSS' };
  if (!st.unlocked[i]) return { ok:false, msg:'先击杀上一只才能挑战它' };
  if (st.cleared[i]) return { ok:false, msg:`今天已经击杀过【${DATA.WORLD_BOSSES[i].name}】了` };
  return { ok:true, idx:i, roomId: 201 + i, def: DATA.WORLD_BOSSES[i] };
}
/* 结算：win=true 才发奖并标记今日已通关；失败不消耗次数 */
function wbFinish(p, idx, win) {
  const st = wbEnsure(p);
  const i = Number(idx);
  if (!win) return { ok:false, killed:st.killed };
  if (i >= 0 && i < DATA.WORLD_BOSSES.length) {
    st.cleared[i] = true;
    if (i + 1 > st.killed) st.killed = i + 1;
  }
  const R = (DATA.WB_REWARD && DATA.WB_REWARD[i]) || {};
  const got = [];
  for (const k in R) {
    if (k === 'gold') {
      p.gold = (p.gold || 0) + R.gold;
      if (typeof ensureGold === 'function') ensureGold(p);
      got.push(`金币×${R.gold.toLocaleString()}`);
    } else {
      p.materials[k] = (p.materials[k] || 0) + R[k];
      const m = DATA.MATERIALS[k];
      got.push(`${m ? m.name : k}×${R[k]}`);
    }
  }
  recalcStats(p);
  return { ok:true, killed:st.killed, got };
}
/* ================= 魂器 ================= */
function soulEnsure(p) {
  if (!p.souls || typeof p.souls !== 'object') p.souls = {};
  return p.souls;
}
function soulLevelSet(p, key, lv) {
  const st = soulEnsure(p);
  st[key] = Math.max(0, Math.min(DATA.SOUL_TIERS, lv | 0));
  return st[key];
}
function soulLevel(p, key) {
  const lv = Math.max(0, Math.min(DATA.SOUL_TIERS, soulEnsure(p)[key] || 0));
  // 兼容旧存档：已经拥有但没有等级 → 视为已激活 Lv.1
  if (lv < 1 && typeof soulOwned === 'function' && soulOwned(p, key)) return 1;
  return lv;
}

function soulBonus(p) {
  const out = { atkPct:0, hpPct:0, armorPct:0, asPct:0, crit:0, critDmg:0, lifesteal:0, total:0 };
  if (!p) return out;
  const st = soulEnsure(p);
  DATA.SOULS.forEach(sd => {
    if (typeof soulOwned === 'function' && !soulOwned(p, sd.key)) return;
    const lv = Math.max(0, Math.min(DATA.SOUL_TIERS, st[sd.key] || 0));
    if (!lv) return;
    out.total += lv;
    const v = DATA.soulValue(sd.stat, lv);
    if (sd.stat === 'atk') out.atkPct += v;
    else if (sd.stat === 'hp') out.hpPct += v;
    else if (sd.stat === 'armor') out.armorPct += v;
    else if (sd.stat === 'as') out.asPct += v;
    else if (sd.stat === 'crit') out.crit += v;
    else if (sd.stat === 'critDmg') out.critDmg += v;
    else if (sd.stat === 'lifesteal') out.lifesteal += v;
  });
  return out;
}

/* ---------- 魂器获得 ---------- */
function soulOwnedEnsure(p) {
  if (!Array.isArray(p.soulsOwned)) p.soulsOwned = [];
  return p.soulsOwned;
}
function soulOwned(p, key) { return soulOwnedEnsure(p).includes(key); }
function soulGrant(p, key) {
  const sd = DATA.SOULS.find(x => x.key === key);
  if (!sd) return { ok:false, msg:'没有这件魂器' };
  if (soulOwned(p, key)) return { ok:false, msg:'已经拥有' };
  soulOwnedEnsure(p).push(key);
  soulLevelSet(p, key, 1);          // 获得即激活，立刻拥有基础属性
  recalcStats(p);
  return { ok:true, soul: sd };
}
/* 死灵刀：10 个碎片合成 */
function soulCraft(p, craftKey) {
  const key = craftKey || DATA.SOUL_BY_FRAGMENT;
  const sd = DATA.SOULS.find(x => x.key === key);
  if (!sd) return { ok:false, msg:'没有这件魂器' };
  if (soulOwned(p, key)) return { ok:false, msg:`已经拥有【${sd.name}】` };
  const need = (DATA.SOUL_CRAFT_COST && DATA.SOUL_CRAFT_COST[key]) || 30;
  const have = p.materials.soulShard || 0;
  if (have < need) return { ok:false, msg:`碎片不足（${have}/${need}）` };
  p.materials.soulShard = have - need;
  soulOwnedEnsure(p).push(key);
  soulLevelSet(p, key, 1);
  recalcStats(p);
  return { ok:true, key };
}
/* 兑换码 */
function redeemSoulCode(p, raw) {
  const code = String(raw || '').trim().toUpperCase();
  if (!code) return { ok:false, msg:'请输入兑换码' };
  const key = DATA.SOUL_CODE_MAP[code];
  if (!key) return { ok:false, msg:'兑换码无效' };
  const sd = DATA.SOULS.find(x => x.key === key);
  if (soulOwned(p, key)) return { ok:false, msg:`已经拥有【${sd.name}】` };
  const used = p.soulCodesUsed || (p.soulCodesUsed = []);
  if (used.includes(code)) return { ok:false, msg:'这个兑换码已经用过了' };
  used.push(code);
  soulOwnedEnsure(p).push(key);
  soulLevelSet(p, key, 1);
  recalcStats(p);
  return { ok:true, key, soul: sd };
}

/* 进阶一件魂器 */
function soulUpgrade(p, key) {
  const sd = DATA.SOULS.find(x => x.key === key);
  if (!sd) return { ok:false, msg:'没有这件魂器' };
  if (!soulOwned(p, key)) return { ok:false, msg:'还没有获得这件魂器' };
  const lv = soulLevel(p, key);
  if (lv >= DATA.SOUL_TIERS) return { ok:false, msg:'已经满阶' };
  const cost = DATA.soulCost(lv + 1);
  const ener = p.materials.soulEner || 0;
  if (ener < cost.ener) return { ok:false, msg:`魂能不足（需 ${cost.ener}，现有 ${ener}）` };
  if ((p.gold || 0) < cost.gold) return { ok:false, msg:`金币不足（需 ${cost.gold.toLocaleString()}）` };
  p.materials.soulEner = ener - cost.ener;
  p.gold -= cost.gold;
  if (typeof ensureGold === 'function') ensureGold(p);
  soulEnsure(p)[key] = lv + 1;
  recalcStats(p);
  return { ok:true, lv: lv + 1, cost };
}

/* ================= 出战宠物 ================= */
function battlePetEnsure(p) {
  if (!p.bpets) p.bpets = { owned: [], active: null, cd: 0 };
  if (!Array.isArray(p.bpets.owned)) p.bpets.owned = [];
  if (p.bpets.cd === undefined) p.bpets.cd = 0;
  return p.bpets;
}
function battlePetByKey(k) { return DATA.BATTLE_PETS.find(x => x.key === k) || null; }
function activeBattlePet(p) {
  const st = battlePetEnsure(p);
  if (!st.active || !st.owned.includes(st.active)) return null;
  return battlePetByKey(st.active);
}
/* 宠物实战数值：随主人成长 */
function battlePetStats(p, def) {
  if (!def || !p.stats) return null;
  const d = def || activeBattlePet(p);
  if (!d) return null;
  const hpMax = Math.round(p.stats.hpMax * d.hpMul);
  const atk = Math.round(p.stats.power * d.atkMul);
  return { hpMax, atk, as: d.as, range: d.range, speed: d.speed };
}
/* 招募 / 出战 / 收回 */
function battlePetRecruit(p, key) {
  const def = battlePetByKey(key);
  if (!def) return { ok:false, msg:'没有这只宠物' };
  const st = battlePetEnsure(p);
  if (st.owned.includes(key)) return { ok:false, msg:'已经拥有' };
  const cost = def.cost;
  if (!cost) return { ok:false, msg:'这只宠物只能通过抽奖获得' };
  const rein = p.materials.petRein || 0;
  if (rein < cost.rein) return { ok:false, msg:`宠物缰绳不足（需 ${cost.rein}）` };
  if ((p.gold || 0) < cost.gold) return { ok:false, msg:`金币不足（需 ${cost.gold.toLocaleString()}）` };
  p.materials.petRein = rein - cost.rein;
  p.gold -= cost.gold;
  if (typeof ensureGold === 'function') ensureGold(p);
  st.owned.push(key);
  return { ok:true, key };
}
function battlePetToggle(p, key) {
  const st = battlePetEnsure(p);
  if (st.active === key) { st.active = null; if (G.bpet) G.bpet = null; return { ok:true, active:false }; }
  if (!st.owned.includes(key)) return { ok:false, msg:'还没拥有这只宠物' };
  st.active = key;
  G.bpet = null;                     // 重新生成
  return { ok:true, active:true };
}
/* 抽奖直接给宠物 */
function battlePetGrant(p, key) {
  const st = battlePetEnsure(p);
  if (st.owned.includes(key)) return false;
  st.owned.push(key);
  return true;
}

function mountEnsure(p) {
  if (!p.mounts) p.mounts = { owned: [], active: null };
  if (!p.mounts.usedCodes) p.mounts.usedCodes = [];
  return p.mounts;
}
function petEnsure(p) {
  if (!p.pets) p.pets = { owned: [], active: null, lv: {}, usedCodes: [] };
  if (!p.pets.lv) p.pets.lv = {};
  if (!p.pets.usedCodes) p.pets.usedCodes = [];
  return p.pets;
}
function mountByKey(k) { return DATA.MOUNTS.find(m => m.key === k) || null; }
function petByKey(k) { return DATA.PETS.find(x => x.key === k) || null; }

/* 当前坐骑移动速度加成 */
function mountSpeed(p) {
  const m = mountEnsure(p);
  const d = m.active ? mountByKey(m.active) : null;
  return d ? d.spd : 0;
}

/* 当前出战宠物 + 光环等级 */
function activePet(p) {
  const st = petEnsure(p);
  if (!st.active || !st.owned.includes(st.active)) return null;
  const def = petByKey(st.active);
  if (!def) return null;
  const lv = Math.min(3, Math.max(1, st.lv[st.active] || 1));
  return { def, lv, value: def.values[lv - 1] };
}

/* 光环提供的属性（并入 recalcStats） */
function petAuraStats(p) {
  const out = { armor: 0, moveSpd: 0, as: 0, mpRegenFlat: 0, hpRegenPct: 0,
                lifesteal: 0, rangedAtk: 0, thorns: 0, has: false };
  const ap = activePet(p);
  if (!ap) return out;
  out.has = true;
  const { def, lv, value } = ap;
  switch (def.effect) {
    case 'mpRegen':  out.mpRegenFlat = value; break;
    case 'armor':    out.armor = value; break;
    case 'endurance':out.moveSpd = value; out.as = def.extra[lv - 1]; break;
    case 'unholy':   out.moveSpd = value; out.hpRegenPct = def.extra[lv - 1]; break;
    case 'vampiric': out.lifesteal = value; break;
    case 'trueshot': out.rangedAtk = value; break;
    case 'thorns':   out.thorns = value; break;
  }
  return out;
}

/* 坐骑兑换码 */
function redeemMountCode(p, code) {
  const c = String(code || '').trim().toUpperCase();
  if (!c) return { ok:false, msg:'请输入兑换码' };
  const ms = mountEnsure(p);
  ms.usedCodes = ms.usedCodes || [];
  if (ms.usedCodes.includes(c)) return { ok:false, msg:'这个兑换码已经用过了' };
  for (const k in DATA.MOUNT_CODES) {
    if (DATA.MOUNT_CODES[k].includes(c)) {
      const def = mountByKey(k);
      ms.usedCodes.push(c);
      const isNew = !ms.owned.includes(k);
      if (isNew) { ms.owned.push(k); ms.active = k; }   // 直接骑上
      return { ok:true, key:k, name:def ? def.name : k, isNew, def };
    }
  }
  return { ok:false, msg:'兑换码无效' };
}

/* 兑换码 */
function redeemPetCode(p, code) {
  const c = String(code || '').trim().toUpperCase();
  if (!c) return { ok:false, msg:'请输入兑换码' };
  const st = petEnsure(p);
  if (st.usedCodes.includes(c)) return { ok:false, msg:'这个兑换码已经用过了' };
  for (const k in DATA.PET_CODES) {
    if (DATA.PET_CODES[k].includes(c)) {
      const def = petByKey(k);
      st.usedCodes.push(c);
      const isNew = !st.owned.includes(k);
      if (isNew) { st.owned.push(k); st.lv[k] = st.lv[k] || 1; }
      return { ok:true, key:k, name:def ? def.name : k, isNew, def };
    }
  }
  return { ok:false, msg:'兑换码无效' };
}

/* ---------------- 每日副本次数 ---------------- */
function dailyEnsure(p) {
  const day = todayStr();
  if (!p.dailyRuns || p.dailyRuns.day !== day) p.dailyRuns = { day, used: {} };
  return p.dailyRuns;
}
function dailyUsed(p, key) {
  const d = dailyEnsure(p);
  return d.used[key] || 0;
}
function dailyLeft(p, key) {
  return Math.max(0, DATA.DAILY_LIMIT - dailyUsed(p, key));
}
function dailyConsume(p, key) {
  const d = dailyEnsure(p);
  if ((d.used[key] || 0) >= DATA.DAILY_LIMIT) return false;
  d.used[key] = (d.used[key] || 0) + 1;
  return true;
}

/* 该难度是否已解锁 */
function diffUnlocked(p, diff) {
  const cfg = DATA.DIFF_UNLOCK[diff];
  if (!cfg || !cfg.need) return true;
  const byDiff = (p && p.bossKillsByDiff) || {};
  return (byDiff[cfg.need] || 0) > 0;
}

/* 解锁进度文案 */
function diffLockText(p, diff) {
  const cfg = DATA.DIFF_UNLOCK[diff];
  if (!cfg || !cfg.need) return '';
  const byDiff = (p && p.bossKillsByDiff) || {};
  if ((byDiff[cfg.need] || 0) > 0) return '';
  return cfg.desc + '（当前 ' + (byDiff[cfg.need] || 0) + ' 次）';
}

function requiredCP(room, diff) {
  const base = DATA.ROOM_CP[room] || 3000;
  const mul = DATA.DIFF_CP_MUL[diff] || 1;
  return Math.round(base * mul);
}

/* 战力评估 */
function cpVerdict(have, need) {
  const r = need > 0 ? have / need : 2;
  if (r >= 1.00) return { key:'ok',   color:'#5fdc4a', text:'战力充足', ratio:r };
  if (r >= 0.80) return { key:'near', color:'#ffb347', text:'勉强能打', ratio:r };
  if (r >= 0.55) return { key:'low',  color:'#ff8a5a', text:'战力偏低', ratio:r };
  return           { key:'bad',  color:'#ff5a4a', text:'战力严重不足', ratio:r };
}

/* ---------------- 装备达成度 ---------------- */
/* 返回 { filled, minIdx, avgIdx, score, tierName } */
function gearTier(p) {
  const slots = DATA.LOOT_SLOTS;
  let filled = 0, minIdx = 99, sum = 0, score = 0;
  for (const sl of slots) {
    const it = p.equip[sl];
    if (it) {
      const qi = DATA.QUALITY.findIndex(q => q.key === it.qKey);
      filled++;
      minIdx = Math.min(minIdx, qi);
      sum += qi;
      score += (qi + 1) * 12 + it.ilvl * 2;
    }
  }
  if (filled === 0) return { filled: 0, minIdx: -1, avgIdx: -1, score: 0, tierName: '无装备' };
  const avgIdx = sum / filled;
  const tierName = filled === slots.length && minIdx >= 0
    ? DATA.QUALITY[minIdx].name
    : '未集齐';
  return { filled, minIdx, avgIdx, score, tierName };
}

/* 难度是否"装备够格"：返回 'ok' | 'low' | 'high' */
function diffReadiness(p, diffKey) {
  const gt = gearTier(p);
  if (gt.filled < DATA.LOOT_SLOTS.length) return 'low';
  const g = gt.minIdx;
  if (diffKey === 'normal') return g >= 1 ? 'ok' : 'low';
  if (diffKey === 'hard')   return g >= 2 ? 'ok' : 'low';
  if (diffKey === 'hell')   return g >= 3 ? 'ok' : 'low';
  return 'ok';
}

/* ---------------- 技能 ---------------- */
function learnSkill(p, key) {
  const sp = DATA.SKILLS[key];
  if (!sp || sp.cls !== p.cls) return false;
  if (!p.skills[key]) { p.skills[key] = 1; return 'new'; }
  if (p.skills[key] >= 5) return 'max';
  p.skills[key]++; recalcStats(p); return 'up';
}

function skillLevel(p, key) { return p.skills[key] || 0; }

/* ---------------- 存档 ---------------- */
const THEME = (typeof window !== 'undefined' && window.__THEME) || 'classic';
const SAVE_KEY = 'wow_like_save_v1_' + THEME;
const LEGACY_KEY = 'wow_like_save_v1';

/* 老存档迁移：经典版首次运行把旧 key 的内容搬过来 */
function migrateLegacySave() {
  try {
    if (THEME !== 'classic') return;
    if (localStorage.getItem(SAVE_KEY)) return;
    const old = localStorage.getItem(LEGACY_KEY);
    if (old) localStorage.setItem(SAVE_KEY, old);
  } catch (_) {}
}
migrateLegacySave();

const MAX_CHARS = 4;          // 一个存档最多 4 个角色

/* 把当前角色写回角色表 */
function syncActiveChar() {
  if (!Array.isArray(G.chars)) G.chars = [];
  if (G.player) G.chars[G.active] = G.player;
}

function saveGame() {
  if (!G.player) return;
  if (typeof ensureGold === 'function') ensureGold(G.player);
  try {
    syncActiveChar();
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      v: 2, diff: G.diff, active: G.active, chars: G.chars, guide: G.guide, savedAt: Date.now()
    }));
    return true;
  } catch (e) { console.error(e); return false; }
}

/* 切换角色 */
/* ---------------- 技能表迁移 ---------------- */
/* 技能被改名/替换后，把旧存档里的等级、快捷栏、keymap 迁移到新技能 */
const SKILL_RENAMES = { vanish: 'metamorphosis', execute: 'bladestorm' };

function migrateSkills(p) {
  if (!p || !p.cls || !DATA.CLASSES[p.cls]) return;
  p.skills = p.skills || {};
  // 1) 技能等级转移
  for (const oldK in SKILL_RENAMES) {
    const newK = SKILL_RENAMES[oldK];
    if (!DATA.SKILLS[newK]) continue;
    if (p.skills[oldK] !== undefined) {
      p.skills[newK] = Math.max(p.skills[newK] || 0, p.skills[oldK]);
      delete p.skills[oldK];
    }
    // 清理已不存在的技能
  }
  // 2) 删除所有已不存在的技能等级
  for (const k in p.skills) {
    if (!DATA.SKILLS[k]) delete p.skills[k];
  }
  // 3) 快捷栏数组迁移
  if (Array.isArray(p.active)) {
    p.active = p.active.map(k => SKILL_RENAMES[k] || k).filter(k => DATA.SKILLS[k]);
  }
  // 4) keymap 一律以职业定义为准（修复旧存档指向已删除技能）
  const km = DATA.CLASSES[p.cls].keymap;
  if (km) {
    p.keymap = { q: km.q, w: km.w, e: km.e, r: km.r, d: km.d };
    p.dash = km.d;
  }
}

function switchChar(idx) {
  if (!Array.isArray(G.chars) || !G.chars[idx]) return false;
  if (idx === G.active) return false;
  syncActiveChar();
  G.active = idx;
  G.player = G.chars[idx];
  migrateItemSlots(G.player);
  if (typeof migrateSkills === 'function') migrateSkills(G.player);
  if (typeof migrateBattlePets === 'function') migrateBattlePets(G.player);
  if (typeof autoSellSync === 'function') autoSellSync(G.player);
  recalcStats(G.player);
  return true;
}

/* 新增角色（返回新索引，满 4 个返回 -1） */
function addChar(player) {
  if (!Array.isArray(G.chars)) G.chars = [];
  if (G.chars.length >= MAX_CHARS) return -1;
  syncActiveChar();
  G.chars.push(player);
  G.active = G.chars.length - 1;
  G.player = player;
  return G.active;
}

/* 删除角色（至少保留 1 个） */
function deleteChar(idx) {
  if (!Array.isArray(G.chars) || G.chars.length <= 1) return false;
  if (!G.chars[idx]) return false;
  syncActiveChar();
  G.chars.splice(idx, 1);
  if (idx < G.active) G.active--;
  else if (idx === G.active) G.active = Math.max(0, G.active - 1);
  G.active = Math.min(G.active, G.chars.length - 1);
  G.player = G.chars[G.active];
  recalcStats(G.player);
  return true;
}

function loadGameData(raw) {
  try {
    const d = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!d) return null;
    // v1：单角色 → 包成角色表
    if (d.player) return { v:2, diff: d.diff, active:0, chars:[d.player] };
    // v2：多角色
    if (Array.isArray(d.chars) && d.chars.length) {
      return { v:2, diff: d.diff, active: Math.min(d.active || 0, d.chars.length - 1), chars: d.chars };
    }
    return null;
  } catch (e) { return null; }
}

function loadGame() {
  const raw = localStorage.getItem(SAVE_KEY);
  const d = loadGameData(raw);
  if (!d) return false;
  G.diff = d.diff || 'normal';
  G.chars = d.chars || [];
  G.guide = (d.guide && typeof d.guide === 'object') ? d.guide : { version:0, mandatory:false };
  G.active = Math.min(d.active || 0, Math.max(0, G.chars.length - 1));
  G.player = G.chars[G.active];
  G.player.buffs = []; G.player.dots = []; G.player.cd = {};
  // 兼容：补齐缺失字段
  G.player.unlocked = G.player.unlocked || [0];
  if (!G.player.keymap) {
    const km = DATA.CLASSES[G.player.cls].keymap;
    G.player.keymap = { q: km.q, w: km.w, e: km.e, r: km.r, d: km.d };
    G.player.active = [km.q, km.w, km.e, km.r];
    G.player.dash = km.d;
  }
  // 技能改版迁移（vanish→metamorphosis / execute→bladestorm）
  if (typeof migrateSkills === 'function') migrateSkills(G.player);
  if (typeof migrateBattlePets === 'function') migrateBattlePets(G.player);
  // 自动出售偏好（记住勾选状态）
  if (typeof autoSellSync === 'function') autoSellSync(G.player);
  G.player.kills = G.player.kills || 0;
  G.player.materials = G.player.materials || { iron:0, mithril:0, scale:0, shard:0 };
  // 旧存档迁移：单个 quest → 数组
  if (G.player.quest && !Array.isArray(G.player.quests)) {
    G.player.quests = [G.player.quest];
  }
  G.player.quests = G.player.quests || [];
  delete G.player.quest;
  G.player.questDone = G.player.questDone || 0;
  G.player.bagPage = G.player.bagPage || 0;
  G.player.skillProf = G.player.skillProf || {};
  G.player.firstKills = G.player.firstKills || {};
  G.player.codex = G.player.codex || {};
  G.player.ringDropAt = G.player.ringDropAt || {};
  // 迁移：旧 ring2~ring5 → 新专属槽
  ['ring2','ring3','ring4','ring5'].forEach(old => {
    const it = G.player.equip[old];
    if (it && it.ringKey) {
      delete G.player.equip[old];
      const slot = ringSlotOf(it.ringKey);
      if (slot && !G.player.equip[slot]) G.player.equip[slot] = it;
    } else if (it) delete G.player.equip[old];
  });
  if (!G.player.materials) G.player.materials = {};
  ['stone','protect','skillT','breakT'].forEach(k => { G.player.materials[k] = G.player.materials[k] || 0; });
  (G.player.bag || []).forEach(it => { if (it.type === 'potion' && !it.count) it.count = 1; });
  G.player.bossKills = G.player.bossKills || 0;
  migrateItemSlots(G.player);
  recalcStats(G.player);
  return true;
}

function hasSave() { return !!localStorage.getItem(SAVE_KEY); }
function clearSave() { localStorage.removeItem(SAVE_KEY); }

function exportSave() {
  saveGame();
  const raw = localStorage.getItem(SAVE_KEY);
  if (!raw) return;
  const blob = new Blob([raw], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `我的第一款游戏_存档_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function importSave(file) {
  const reader = new FileReader();
  reader.onload = e => {
    const d = loadGameData(e.target.result);
    if (!d) { toast('存档文件无效'); return; }
    localStorage.setItem(SAVE_KEY, JSON.stringify(d));
    if (loadGame()) { toast('存档已导入'); startGame(); }
  };
  reader.readAsText(file);
}

/* ---------------- 消息 ---------------- */
function logMsg(text, type) {
  G.msgLog.push({ text, type: type || 'info', t: G.time });
  if (G.msgLog.length > 60) G.msgLog.shift();
}
