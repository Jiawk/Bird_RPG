/* ============================================================
   数据表 V2：QWER+D 技能 / 重平衡数值 / 难度分级
   ============================================================ */
'use strict';

const DATA = {};

/* ---------------- 种族 ---------------- */
DATA.RACES = {
  human: {
    key:'human', name:'人类', color:'#3c6db0',
    desc:'联盟的中坚力量，攻守均衡，适应力强',
    mod:{str:2, agi:1, int:1, vit:2},
    talent:'外交：金币获取 +15%', extra:{goldBonus:0.15}
  },
  orc: {
    key:'orc', name:'兽人', color:'#8b2f22',
    desc:'崇尚荣耀的战士民族，越战越勇',
    mod:{str:3, agi:1, int:-1, vit:2},
    talent:'狂暴：生命低于 30% 时攻击 +30%', extra:{berserk:0.30}
  },
  undead: {
    key:'undead', name:'亡灵', color:'#5a7a5a',
    desc:'被遗忘者的复仇军团，肉身早已腐朽',
    mod:{str:1, agi:1, int:2, vit:0},
    talent:'亡者之躯：受到伤害减免 8%', extra:{dr:0.08}
  },
  elf: {
    key:'elf', name:'暗夜精灵', color:'#6b4fa0',
    desc:'月光下的古老守护者，敏捷而致命',
    mod:{str:0, agi:3, int:1, vit:0},
    talent:'影遁：闪避 +8%，经验 +10%', extra:{dodge:0.08}, expBonus:0.10
  }
};

/* ---------------- 职业（每职业 5 主动 + 2 被动 = 7） ---------------- */
DATA.CLASSES = {
  warrior: { key:'warrior', name:'剑圣', primary:'str', weapon:'剑', color:'#c0392b',
    desc:'挥刀成风、以力破巧的近战英雄',
    base:{hp:200, mp:40, atk:14, spell:0, as:1.00, armor:8},
    growth:{hp:24, mp:3, atk:2.4, spell:0, armor:1.6},
    skills:['whirlwind','shieldwall','battleShout','bladestorm','charge','critMastery','toughness'],
    keymap:{ q:'whirlwind', w:'shieldwall', e:'battleShout', r:'bladestorm', d:'charge' } },

  mage: { key:'mage', name:'大法师', primary:'int', weapon:'法杖', color:'#5b8dd6',
    desc:'掌控奥术与冰霜的施法者',
    base:{hp:120, mp:140, atk:6, spell:16, as:0.90, armor:3},
    growth:{hp:13, mp:16, atk:1.0, spell:2.8, armor:0.7},
    skills:['fireball','frostNova','blizzard','arcaneTorrent','blink','arcaneMastery','manaSurge'],
    keymap:{ q:'fireball', w:'frostNova', e:'blizzard', r:'arcaneTorrent', d:'blink' } },

  archer: { key:'archer', name:'月之女祭司', primary:'agi', weapon:'弓', color:'#4f9d63',
    desc:'月神庇佑的远程猎手',
    base:{hp:150, mp:70, atk:12, spell:0, as:1.15, armor:5},
    growth:{hp:17, mp:6, atk:2.0, spell:0, armor:1.1},
    skills:['multishot','pierceArrow','freezeTrap','rapidFire','backjump','eagleEye','swiftness'],
    keymap:{ q:'multishot', w:'pierceArrow', e:'freezeTrap', r:'rapidFire', d:'backjump' } },

  assassin: { key:'assassin', name:'恶魔猎手', primary:'agi', weapon:'匕首', color:'#8e44ad',
    desc:'追逐恶魔之力、以命换命的刺客',
    base:{hp:135, mp:60, atk:16, spell:0, as:1.30, armor:4},
    growth:{hp:15, mp:5, atk:2.6, spell:0, armor:0.9},
    skills:['backstab','poisonBlade','fanOfKnives','metamorphosis','shadowstep','lethality','shadowDance'],
    keymap:{ q:'backstab', w:'poisonBlade', e:'fanOfKnives', r:'metamorphosis', d:'shadowstep' } }
};

/* ---------------- 技能 ----------------
   Q/W/E/R = 4 个战斗技能，D = 位移技能
------------------------------------------------ */
DATA.SKILLS = {
  /* --- 战士 --- */
  whirlwind:    {name:'旋风斩', cls:'warrior', type:'active', kind:'aoe', cd:8,  cost:0,  dmg:1.3, hits:3, radius:3.4, desc:'对周围敌人造成 3 段 130% 攻击力伤害'},
  shieldwall:   {name:'盾墙',   cls:'warrior', type:'active', kind:'buff', cd:30, cost:0, buff:{dr:0.45, dur:6}, desc:'6 秒内受到伤害降低 45%'},
  battleShout:  {name:'战斗怒吼',cls:'warrior', type:'active', kind:'buff', cd:30, cost:0, buff:{atkPct:0.30, dur:10}, desc:'10 秒内攻击力 +30%'},
  bladestorm:   {name:'剑圣风暴', cls:'warrior', type:'active', kind:'bladestorm', cd:60, cost:0,
                 dmg:3.0, radius:200, dur:7, tick:0.25,
                 desc:'持续 7 秒高速旋转，每秒对周围 200 范围造成 300% 普攻伤害；期间免疫伤害与控制'},
  charge:       {name:'冲锋',   cls:'warrior', type:'active', kind:'dash', cd:10, cost:0, dmg:1.2, range:9, stun:0.8, desc:'冲向目标，眩晕 0.8 秒'},
  critMastery:  {name:'致命一击',cls:'warrior', type:'passive', kind:'passive', desc:'暴击率 +15%，暴击伤害 +50%', passive:{crit:0.15, critDmg:0.5}},
  toughness:    {name:'坚韧',   cls:'warrior', type:'passive', kind:'passive', desc:'生命上限 +15%', passive:{hpPct:0.15}},

  /* --- 法师 --- */
  fireball:     {name:'火球术', cls:'mage', type:'active', kind:'proj', cd:1.6, cost:10, dmg:1.8, speed:18, burn:{dps:0.30, dur:3}, desc:'180% 法强伤害并灼烧 3 秒'},
  frostNova:    {name:'冰霜新星',cls:'mage', type:'active', kind:'aoe', cd:12, cost:20, dmg:0.9, radius:4.0, freeze:1.6, desc:'冻结周围敌人 1.6 秒'},
  blizzard:     {name:'暴风雪', cls:'mage', type:'active', kind:'aoe', cd:16, cost:35, dmg:1.0, hits:4, radius:5.0, desc:'区域持续伤害 4 段'},
  arcaneTorrent:{name:'奥术洪流',cls:'mage', type:'active', kind:'aoe', cd:22, cost:45, dmg:2.6, radius:4.4, desc:'对周围敌人造成 260% 法强伤害'},
  blink:        {name:'闪现',   cls:'mage', type:'active', kind:'blink', cd:9, cost:8, dist:9, desc:'向鼠标方向瞬移 9 米'},
  arcaneMastery:{name:'奥术精通',cls:'mage', type:'passive', kind:'passive', desc:'法术强度 +18%', passive:{spellPct:0.18}},
  manaSurge:    {name:'法力涌动',cls:'mage', type:'passive', kind:'passive', desc:'击杀敌人恢复 8% 法力', passive:{killMana:0.08}},

  /* --- 弓箭手 --- */
  multishot:    {name:'多重射击',cls:'archer', type:'active', kind:'proj', cd:5,  cost:8,  dmg:0.9, count:3,  spread:0.30, speed:20, desc:'同时射出 3 箭，每箭 90%'},
  pierceArrow:  {name:'穿透箭', cls:'archer', type:'active', kind:'proj', cd:7,  cost:10, dmg:2.2, speed:26, pierce:true, desc:'直线穿透，220% 攻击力'},
  freezeTrap:   {name:'冰冻陷阱',cls:'archer', type:'active', kind:'trap', cd:14, cost:12, dmg:1.2, root:2.5, radius:2.6, desc:'放置陷阱，触发定身 2.5 秒'},
  rapidFire:    {name:'急速射击',cls:'archer', type:'active', kind:'buff', cd:24, cost:0, buff:{asPct:0.60, dur:8}, desc:'8 秒内攻速 +60%'},
  backjump:     {name:'后跳',   cls:'archer', type:'active', kind:'blink', cd:8, cost:0, dist:7, desc:'向后跳 7 米'},
  eagleEye:     {name:'鹰眼',   cls:'archer', type:'passive', kind:'passive', desc:'暴击率 +12%', passive:{crit:0.12}},
  swiftness:    {name:'疾风',   cls:'archer', type:'passive', kind:'passive', desc:'攻击速度 +12%', passive:{asPct:0.12}},

  /* --- 刺客 --- */
  backstab:     {name:'背刺',   cls:'assassin', type:'active', kind:'melee', cd:4,  cost:0, dmg:2.4, arc:1.6, range:2.8, desc:'对前方敌人造成 240% 伤害'},
  poisonBlade:  {name:'毒刃',   cls:'assassin', type:'active', kind:'melee', cd:6,  cost:6, dmg:1.0, arc:1.8, range:2.8, poison:{dps:0.35, dur:6}, desc:'附加中毒，每秒 35% 攻击力，持续 6 秒'},
  fanOfKnives:  {name:'刀扇',   cls:'assassin', type:'active', kind:'aoe', cd:9,  cost:10, dmg:1.4, radius:3.8, desc:'对周围所有敌人造成 140% 伤害'},
  metamorphosis:{name:'恶魔变身',cls:'assassin', type:'active', kind:'metamorph', cd:180, cost:30,
                 dur:45, hpPct:0.30, regen:0.02, range:600,
                 desc:'变身恶魔 45 秒：生命上限 +30%、持续回血，攻击变为 600 射程远程混乱伤害并溅射'},
  shadowstep:   {name:'影袭',   cls:'assassin', type:'active', kind:'dash', cd:8, cost:0, dmg:1.6, range:10, desc:'瞬移到目标背后并造成 160% 伤害'},
  lethality:    {name:'致命偷袭',cls:'assassin', type:'passive', kind:'passive', desc:'暴击伤害 +60%', passive:{critDmg:0.6}},
  shadowDance:  {name:'影舞',   cls:'assassin', type:'passive', kind:'passive', desc:'击杀后 3 秒内攻速 +35%', passive:{killAs:0.35}}
};

/* ---------------- 装备 ---------------- */
DATA.SLOTS = {
  weapon:{name:'武器', icon:'⚔'}, helm:{name:'头盔', icon:'⛑'},
  chest:{name:'胸甲', icon:'🛡'},  legs:{name:'护腿', icon:'👖'},
  boots:{name:'战靴', icon:'🥾'},  neck:{name:'项链', icon:'📿'},
  ring:{name:'戒指', icon:'💍'},
  trinket:{name:'饰品', icon:'🔮'},
  ring_exp:{name:'经验之戒', icon:'◎'},
  ring_revive:{name:'复活之戒', icon:'✦'},
  ring_summon:{name:'召唤之戒', icon:'❖'},
  ring_cleave:{name:'切割之戒', icon:'◆'},
  ring_drop:{name:'爆率之戒', icon:'◇'},
  ring_gather:{name:'聚合之戒', icon:'❂'}
};

/* 品质：白→绿→蓝→紫→橙→红（数值拉开，让"集齐某档"有质变） */
DATA.QUALITY = [
  {key:'common',   name:'普通', color:'#c8c8c8', affixes:0, mult:1.00, lvl:0,  weight:4200},
  {key:'uncommon', name:'优秀', color:'#3fd45a', affixes:1, mult:1.35, lvl:1,  weight:2800},
  {key:'rare',     name:'精良', color:'#4a9eff', affixes:2, mult:1.80, lvl:4,  weight:1600},
  {key:'epic',     name:'史诗', color:'#b45cff', affixes:3, mult:2.40, lvl:9,  weight:520},
  {key:'legendary',name:'传说', color:'#ff9a2e', affixes:4, mult:3.20, lvl:16, weight:120},
  {key:'mythic',   name:'神话', color:'#ff3b3b', affixes:5, mult:4.40, lvl:24, weight:185},
  {key:'relic',    name:'圣物', color:'#ffe9a8', affixes:6, mult:5.60, lvl:34, weight:0}
];

DATA.BOSS_WEIGHTS = {rare:4000, epic:3900, legendary:1500, mythic:45};   // 神话约 0.48%（红装更难）

DATA.AFFIXES = [
  {key:'str',name:'力量',v:[2,6],scale:0.35}, {key:'agi',name:'敏捷',v:[2,6],scale:0.35},
  {key:'int',name:'智力',v:[2,6],scale:0.35}, {key:'vit',name:'体质',v:[2,6],scale:0.35},
  {key:'atk',name:'攻击力',v:[5,14],scale:0.85}, {key:'spell',name:'法术强度',v:[5,14],scale:0.85},
  {key:'as',name:'攻击速度',v:[3,9],scale:0.0015,pct:true},
  {key:'crit',name:'暴击率',v:[2,5],scale:0.0012,pct:true},
  {key:'critDmg',name:'暴击伤害',v:[8,20],scale:0.004,pct:true},
  {key:'armor',name:'护甲',v:[6,16],scale:0.85},
  {key:'hp',name:'生命值',v:[20,60],scale:2.4},
  {key:'dodge',name:'闪避率',v:[1,4],scale:0.001,pct:true},
  {key:'lifesteal',name:'吸血',v:[1,3],scale:0.0008,pct:true},
  {key:'hit',name:'命中',v:[2,5],scale:0.001,pct:true},
  {key:'mp',name:'法力值',v:[12,36],scale:1.6},
  {key:'all',name:'全属性',v:[1,4],scale:0.2}
];

/* ---------------- 武器种类（与本命职业匹配有加成） ---------------- */
/* 圣物武器：200k 金币兑换，20 级可用，属性优于同级别神话装备 */
/* 圣物武器削血：命中后有 RELIC_PROC 几率削掉目标 5% 最大生命 */
DATA.RELIC_PROC = 0.05;
DATA.RELIC_WEAPONS = [
  { key:'relic_sword', cls:'warrior', wtype:'sword',
    name:'圣物·灰烬使者', color:'#ffe9a8', price:500000, reqLv:20,
    stats:{ atk:760, str:120, critDmg:0.60, crit:0.10, skillDmg:0.05, hit:0.12 },
    relicPct:0.05,
    desc:'命中后有 5% 几率削掉目标 5% 最大生命；技能增伤 5%' },
  { key:'relic_staff', cls:'mage', wtype:'staff',
    name:'圣物·艾露尼斯', color:'#ffe9a8', price:500000, reqLv:20,
    stats:{ spell:760, int:120, critDmg:0.60, crit:0.10, skillDmg:0.05, hit:0.12 },
    relicPct:0.05,
    desc:'命中后有 5% 几率削掉目标 5% 最大生命；技能增伤 5%' },
  { key:'relic_bow', cls:'archer', wtype:'bow',
    name:'圣物·索利达尔', color:'#ffe9a8', price:500000, reqLv:20,
    stats:{ atk:760, agi:120, critDmg:0.60, crit:0.10, skillDmg:0.05, hit:0.12 },
    relicPct:0.05,
    desc:'命中后有 5% 几率削掉目标 5% 最大生命；技能增伤 5%' },
  { key:'relic_dagger', cls:'assassin', wtype:'dagger',
    name:'圣物·埃辛诺斯', color:'#ffe9a8', price:500000, reqLv:20,
    stats:{ atk:760, agi:120, critDmg:0.60, crit:0.15, skillDmg:0.05, hit:0.12 },
    relicPct:0.05,
    desc:'命中后有 5% 几率削掉目标 5% 最大生命；技能增伤 5%' }
];


/* 圣物套装：4 职业 × 7 件，金币兑换，单件强于神话（红装）
   套装效果：3件 四维+6% ｜ 5件 最终伤害+6% ｜ 7件 经验/爆率/吸血 各+6% */
DATA.RELIC_SETS = {
  /* 剑圣：护甲 & 血量显著高于其他职业，附物理攻击与物爆 */
  warrior: {
    cls:'warrior', name:'破军', full:'破军·天罡', color:'#ffe9a8', price:500000, reqLv:20,
    pieces: {
      helm:    { slotName:'战盔', stats:{ armor:760, hp:2400, str:300, atk:420, crit:0.05 } },
      chest:   { slotName:'胸甲', stats:{ armor:1100, hp:3600, str:380, atk:560, crit:0.06 } },
      legs:    { slotName:'腿铠', stats:{ armor:920, hp:2900, str:340, atk:500, crit:0.05 } },
      boots:   { slotName:'战靴', stats:{ armor:700, hp:2200, str:280, atk:440, as:0.03 } },
      neck:    { slotName:'项饰', stats:{ armor:320, hp:1600, str:260, atk:520, crit:0.09, critDmg:0.45 } },
      ring:    { slotName:'指环', stats:{ armor:300, hp:1500, str:250, atk:480, crit:0.07, hit:0.06 } },
      trinket: { slotName:'印记', stats:{ armor:280, hp:1400, str:260, atk:500, lifesteal:0.03, critDmg:0.35 } }
    }
  },
  /* 法师：法术暴击 / 冷却缩减 / 蓝量 / 技能增伤 */
  mage: {
    cls:'mage', name:'星穹', full:'星穹·霜语', color:'#ffe9a8', price:500000, reqLv:20,
    pieces: {
      helm:    { slotName:'兜帽', stats:{ armor:420, int:300, hp:1600, mp:700, crit:0.06, skillDmg:0.02 } },
      chest:   { slotName:'法袍', stats:{ armor:600, int:380, hp:2200, mp:1000, crit:0.07, skillDmg:0.03 } },
      legs:    { slotName:'护腿', stats:{ armor:500, int:340, hp:1900, mp:850, cdr:0.03, skillDmg:0.02 } },
      boots:   { slotName:'布靴', stats:{ armor:380, int:280, hp:1500, mp:650, cdr:0.03, skillDmg:0.02 } },
      neck:    { slotName:'颈饰', stats:{ int:320, spell:620, mp:1200, crit:0.10, critDmg:0.40, skillDmg:0.03 } },
      ring:    { slotName:'指环', stats:{ int:300, spell:560, mp:1100, crit:0.09, cdr:0.04, skillDmg:0.03 } },
      trinket: { slotName:'秘宝', stats:{ int:310, spell:580, mp:1150, crit:0.08, critDmg:0.40, skillDmg:0.04 } }
    }
  },
  /* 月之女祭司：纯物理射手 —— 攻速 / 攻击 / 吸血 / 物爆 / 物爆伤 / 命中（无智力、无生命） */
  archer: {
    cls:'archer', name:'月华', full:'月华·流光', color:'#ffe9a8', price:500000, reqLv:20,
    pieces: {
      helm:    { slotName:'轻盔', stats:{ armor:380, agi:340, atk:1250, hp:900, dr:0.02, as:0.06, crit:0.05 } },
      chest:   { slotName:'皮甲', stats:{ armor:520, agi:400, atk:1300, hp:1400, dr:0.03, as:0.07, crit:0.06 } },
      legs:    { slotName:'护腿', stats:{ armor:440, agi:350, atk:1100, hp:1100, dr:0.02, as:0.06, crit:0.05 } },
      boots:   { slotName:'疾行靴', stats:{ armor:380, agi:380, atk:1300, hp:800, dr:0.02, as:0.12, crit:0.04 } },
      neck:    { slotName:'月链', stats:{ agi:440, atk:1650, hp:700, dr:0.02, crit:0.09, critDmg:0.35, hit:0.06 } },
      ring:    { slotName:'月戒', stats:{ agi:420, atk:1350, hp:700, dr:0.02, crit:0.08, critDmg:0.35, as:0.05 } },
      trinket: { slotName:'月符', stats:{ agi:430, atk:1400, hp:700, dr:0.03, lifesteal:0.04, crit:0.06, hit:0.06 } }
    }
  },
  /* 恶魔猎手：攻速 / 攻击 / 吸血 / 物爆 / 物爆伤 / 命中 */
  assassin: {
    cls:'assassin', name:'影煞', full:'影煞·噬魂', color:'#ffe9a8', price:500000, reqLv:20,
    pieces: {
      helm:    { slotName:'面罩', stats:{ armor:400, agi:310, hp:1500, atk:650, as:0.06, crit:0.06 } },
      chest:   { slotName:'影衣', stats:{ armor:540, agi:380, hp:2000, atk:820, as:0.07, crit:0.07 } },
      legs:    { slotName:'影裤', stats:{ armor:460, agi:340, hp:1700, atk:740, as:0.06, crit:0.06 } },
      boots:   { slotName:'影靴', stats:{ armor:360, agi:300, hp:1400, atk:680, as:0.10, crit:0.05 } },
      neck:    { slotName:'影链', stats:{ agi:420, atk:1500, crit:0.10, critDmg:0.45, hit:0.07 } },
      ring:    { slotName:'影戒', stats:{ agi:420, atk:1450, crit:0.09, critDmg:0.40, lifesteal:0.03 } },
      trinket: { slotName:'影珠', stats:{ agi:450, atk:1600, lifesteal:0.04, crit:0.07, hit:0.07 } }
    }
  }
};

/* 圣物套装效果门槛 */
DATA.RELIC_SET_BONUS = {
  b3: { attrPct: 0.06 },                                    // 四维 +6%
  b5: { finalDmg: 0.06 },                                   // 最终伤害 +6%
  b7: { expBonus: 0.06, dropBonus: 0.06, lifesteal: 0.06 }   // 经验/爆率/吸血 各 +6%
};

DATA.WEAPON_KINDS = {
  sword:   {label:'剑',   cls:['warrior'],  bonus:0.12, fx:'slash', names:['长剑','阔剑','骑士剑','军刀']},
  axe:     {label:'斧',   cls:['warrior'],  bonus:0.12, fx:'slash', names:['战斧','巨斧','劈山斧']},
  bow:     {label:'弓',   cls:['archer'],   bonus:0.12, fx:'arrow', names:['长弓','猎弓','复合弓','精灵弓']},
  crossbow:{label:'弩',   cls:['archer'],   bonus:0.10, fx:'arrow', names:['手弩','重弩','连弩']},
  dagger:  {label:'匕首', cls:['assassin'], bonus:0.12, fx:'stab',  names:['匕首','短刀','袖剑','毒匕']},
  staff:   {label:'法杖', cls:['mage'],     bonus:0.12, fx:'spell', names:['法杖','秘法杖','星辉杖','冰晶杖']},
  orb:     {label:'法球', cls:['mage'],     bonus:0.10, fx:'spell', names:['法球','奥术球','虚空球']}
};

DATA.ITEM_NAMES = {
  weapon:['长剑','战斧','法杖','猎弓','匕首','巨锤','符文剑'],
  helm:['头盔','兜帽','王冠','面甲'], chest:['胸甲','法袍','皮甲','链甲'],
  legs:['护腿','战裙','腿甲'], boots:['战靴','软履','铁靴'],
  neck:['项链','护符','吊坠'], ring:['戒指','指环','印记'],
  trinket:['饰品','图腾','宝珠','徽记']
};

/* ---------------- 怪物（数值已按房间定死，不再叠加等级系数） ---------------- */
DATA.MONSTERS = {
  centaur:   {name:'半人马斥候', color:'#a9825a', hp:60, atk:6,  spd:2.7, r:17, exp:14,  gold:[8,18]},
  kobold:    {name:'狗头人矿工', color:'#b5651d', hp:140, atk:11, spd:2.3, r:17, exp:32,  gold:[16,34]},
  grunt:     {name:'兽人步兵',   color:'#6b8e23', hp:260, atk:18, spd:2.4, r:19, exp:62,  gold:[28,58]},
  skeleton:  {name:'骷髅战士',   color:'#dcd6c8', hp:430, atk:27, spd:2.5, r:18, exp:110, gold:[44,88]},
  doomguard: {name:'恶魔卫士',   color:'#7d2b8b', hp:650, atk:38, spd:2.5, r:21, exp:180, gold:[64,128]},
  abyssal:   {name:'深渊魔仆',   color:'#c0392b', hp:950, atk:52, spd:2.4, r:22, exp:280, gold:[90,180]},

  /* ===== 圣光大陆（60-120） ===== */
  lightspawn:  {name:'圣光余烬',   color:'#8fb8e8', hp:1500, atk:70,  spd:2.4, r:20, exp:560,   gold:[140,280]},
  vrykul:      {name:'维库劫掠者', color:'#9a7a4a', hp:2400, atk:95,  spd:2.3, r:22, exp:1120,  gold:[220,440]},
  valkyr:      {name:'瓦格里侍女', color:'#8fb8e8', hp:3800, atk:130, spd:2.6, r:21, exp:2240,  gold:[340,680]},
  titanforged: {name:'泰坦造物',   color:'#a88ad0', hp:6000, atk:175, spd:2.2, r:24, exp:4480,  gold:[520,1040]},
  naaru:       {name:'纳鲁哨兵',   color:'#9fd8ff', hp:9500, atk:240, spd:2.4, r:23, exp:8960,  gold:[800,1600]},
  voidlord:    {name:'虚空仆从',   color:'#7a4ab8', hp:15000,atk:320, spd:2.3, r:26, exp:17920, gold:[1200,2400]}
};

/* BOSS：魔兽争霸3 冰封王座角色 */
/* 全局怪物强度倍率（便于统一调平衡） */
DATA.MON_HP_MUL  = 1.30;   // 小怪血量 +30%
DATA.BOSS_HP_MUL = 1.50;   // BOSS 血量 +50%
DATA.MON_ATK_MUL = 1.20;   // 所有怪物伤害 +20%

/* 地狱难度额外倍率（在难度倍率之上再叠乘）
   小怪：血量 +300% → ×4    伤害 +300% → ×4
   BOSS：血量 +500% → ×6    伤害 +500% → ×6 */
DATA.HELL_MON_HP_MUL  = 4.0;
DATA.HELL_MON_ATK_MUL = 4.0;
DATA.HELL_BOSS_HP_MUL  = 6.0;
DATA.HELL_BOSS_ATK_MUL = 6.0;

DATA.BOSSES = {
  bossWolf:     {name:'基尔加丹',        title:'燃烧军团的欺诈者',  color:'#c09a70', hp:1500, atk:12,  spd:2.6, r:30, exp:320,  gold:[200,400]},
  bossKobold:   {name:'拉格纳罗斯',      title:'炎魔之王',    color:'#c97b2e', hp:4200, atk:15,  spd:2.3, r:32, exp:800,  gold:[450,800]},
  bossGrom:     {name:'格罗姆·地狱咆哮', title:'战歌氏族的酋长',  color:'#7a9b2e', hp:11500, atk:34,  spd:2.5, r:34, exp:1800, gold:[900,1500]},
  bossKel:      {name:'克尔苏加德',      title:'亡灵天灾的巫妖',  color:'#7fb3d5', hp:25000, atk:54,  spd:2.3, r:34, exp:3400, gold:[1600,2600]},
  bossMannoroth:{name:'玛诺洛斯',        title:'燃烧军团的毁灭者',color:'#a83232', hp:52000, atk:98,  spd:2.4, r:38, exp:6000, gold:[2800,4400]},
  bossArchimonde:{name:'阿克蒙德',       title:'污染者',          color:'#5b2c6f', hp:95000, atk:145, spd:2.5, r:40, exp:10000,gold:[5000,8000]},
  lichKing:     {name:'巫妖王 · 阿尔萨斯', title:'霜之哀伤的主人',  color:'#8fd8ff', hp:180000, atk:190, spd:2.2, r:44, exp:26000,gold:[9000,14000]},

  /* ===== 圣光大陆 BOSS（60-120） ===== */
  bossLight:   {name:'圣光先锋 · 图拉扬', title:'圣光的执剑者', color:'#8fb8e8', hp:420000,  atk:260, spd:2.4, r:38, exp:14000,  gold:[2000,3600]},
  bossVrykul:  {name:'维库之王 · 斯卡迪', title:'北境的霜巨人', color:'#9a7a4a', hp:700000,  atk:360, spd:2.3, r:40, exp:28000,  gold:[3200,5600]},
  bossValkyr:  {name:'瓦格里女王 · 希格琳',title:'英灵的选择者', color:'#8fb8e8', hp:1150000, atk:500, spd:2.5, r:40, exp:56000,  gold:[5000,8600]},
  bossTitan:   {name:'泰坦守望者 · 奥尔加隆',title:'星空的审判者',color:'#a88ad0', hp:1900000, atk:700, spd:2.2, r:42, exp:112000, gold:[8000,14000]},
  bossNaaru:   {name:'纳鲁之影 · 阿达尔', title:'纯粹圣光的碎片', color:'#9fd8ff', hp:3200000, atk:980, spd:2.4, r:44, exp:224000, gold:[13000,22000]},
  bossVoid:    {name:'虚空之主 · 迪门修斯',title:'吞噬万物的虚空', color:'#7a4ab8', hp:5600000, atk:1400,spd:2.3, r:46, exp:448000, gold:[22000,38000]}
};

/* ---------------- 房间 ---------------- */
DATA.ROOMS = [
  {id:0, name:'贫瘠之地',    lv:1,  reqLv:1,  mons:'centaur',   boss:'bossWolf',      count:50, elite:20, bosses:2,  bg:'#26221a', accent:'#5a4a32', desc:'半人马在荒野游荡'},
  {id:1, name:'废弃矿洞',    lv:11, reqLv:11, mons:'kobold',    boss:'bossKobold',    count:50, elite:20, bosses:2, bg:'#241f18', accent:'#5a4a30', desc:'矿车早已锈死'},
  {id:2, name:'兽人营地',    lv:21, reqLv:21, mons:'grunt',     boss:'bossGrom',      count:50, elite:20, bosses:2, bg:'#241a14', accent:'#6b4a2a', desc:'战鼓声从未停歇'},
  {id:3, name:'亡灵墓穴',    lv:31, reqLv:31, mons:'skeleton',  boss:'bossKel',       count:50, elite:20, bosses:2, bg:'#1a1f26', accent:'#3f5568', desc:'死亡并非终点'},
  {id:4, name:'燃烧军团裂隙',lv:41, reqLv:41, mons:'doomguard', boss:'bossMannoroth', count:50, elite:20, bosses:2, bg:'#26141a', accent:'#6b2438', desc:'虚空在低语'},
  {id:5, name:'深渊祭坛',    lv:51, reqLv:51, mons:'abyssal',   boss:'bossArchimonde',count:50, elite:20, bosses:2, bg:'#1c1226', accent:'#4a2a6b', desc:'污染者的王座'},
  {id:6, name:'冰冠堡垒 · 王座', lv:58, reqLv:1, mons:'skeleton', boss:'lichKing', count:0, elite:0, bosses:1, bg:'#101822', accent:'#2a4a6b', desc:'霜之哀伤在低语', challenge:true},

  /* ===== 圣光大陆（60-120，每 10 级一档，需从「圣光大陆」传送位面进入） ===== */
  {id:7,  name:'圣光前哨',   lv:60, reqLv:60,  zone:'holy', mons:'lightspawn',  boss:'bossLight',   count:50, elite:20, bosses:2, bg:'#1e2430', accent:'#7fa8d8', desc:'圣光的边缘，暗影初现'},
  {id:8,  name:'维库人营地', lv:70, reqLv:70,  zone:'holy', mons:'vrykul',      boss:'bossVrykul',  count:50, elite:20, bosses:2, bg:'#232019', accent:'#9a7a4a', desc:'北境巨人的战鼓'},
  {id:9,  name:'瓦格里圣殿', lv:80, reqLv:80,  zone:'holy', mons:'valkyr',      boss:'bossValkyr',  count:50, elite:20, bosses:2, bg:'#1c2230', accent:'#8fb8e8', desc:'女武神在挑选英灵'},
  {id:10, name:'泰坦造物厅', lv:90, reqLv:90,  zone:'holy', mons:'titanforged', boss:'bossTitan',   count:50, elite:20, bosses:2, bg:'#241f28', accent:'#a88ad0', desc:'远古机械仍在运转'},
  {id:11, name:'纳鲁之环',   lv:100,reqLv:100, zone:'holy', mons:'naaru',       boss:'bossNaaru',   count:50, elite:20, bosses:2, bg:'#1a2436', accent:'#9fd8ff', desc:'纯粹圣光凝聚成形'},
  {id:12, name:'虚空王座',   lv:110,reqLv:110, zone:'holy', mons:'voidlord',    boss:'bossVoid',    count:50, elite:20, bosses:2, bg:'#1a1024', accent:'#7a4ab8', desc:'虚空在吞噬一切'}
];

DATA.POTIONS = [
  {key:'hp1', name:'小型红药', price:50,  hp:120,  color:'#e74c3c'},
  {key:'hp2', name:'中型红药', price:150, hp:380,  color:'#c0392b'},
  {key:'mp1', name:'小型蓝药', price:60,  mp:90,   color:'#3498db'},
  {key:'mp2', name:'中型蓝药', price:180, mp:280,  color:'#2980b9'}
];

DATA.BOOKS = {
  str:{name:'《力量之书》', color:'#e67e22', stat:'str'},
  agi:{name:'《敏捷之书》', color:'#2ecc71', stat:'agi'},
  int:{name:'《智力之书》', color:'#9b59b6', stat:'int'}
};

/* ---------------- 难度（每次进图选择） ---------------- */
DATA.DIFFICULTY = {
  normal:{key:'normal', name:'简单', hpMul:1.00, atkMul:1.00, dropMul:1.00, expMul:1.00, asMul:1.20, color:'#7fd4a8', req:'绿装'},
  hard:  {key:'hard',   name:'困难', hpMul:2.20, atkMul:1.45, dropMul:1.35, expMul:1.60, asMul:1.50, color:'#ffb347', req:'蓝装'},
  hell:  {key:'hell',   name:'地狱', hpMul:4.60, atkMul:2.60, dropMul:1.80, expMul:2.40, asMul:1.90, color:'#ff5a40', req:'紫装'}
};
DATA.DIFF_ORDER = ['normal', 'hard', 'hell'];
/* 难度解锁：需要先击杀上一难度的 BOSS
   normal 无限制；hard 需击杀普通BOSS；hell 需击杀困难BOSS */
DATA.DIFF_UNLOCK = {
  normal: { need: null,   desc: '无限制' },
  hard:   { need: 'normal', desc: '需先击杀「普通」难度 BOSS' },
  hell:   { need: 'hard',   desc: '需先击杀「困难」难度 BOSS' }
};

/* ---------------- 材料（合成史诗装备用） ---------------- */
DATA.MATERIALS = {
  iron:   {name:'魔铁锭', color:'#9aa0a6', icon:'▰',
    desc:'最常见的打造材料，用于熔铸史诗品质装备。',
    use:'锻造台（按 T 打开）→ 材料合成装备'},
  mithril:{name:'秘银矿', color:'#7fb3d5', icon:'▰',
    desc:'稀有金属，用于熔铸传说品质装备，也是史诗配方的辅料。',
    use:'锻造台（按 T 打开）→ 材料合成装备'},
  scale:  {name:'龙鳞片', color:'#ff9a2e', icon:'▰',
    desc:'巨龙身上剥下的鳞片，传说与神话装备的核心材料；出售神话装备也会返还。',
    use:'锻造台（按 T 打开）→ 材料合成装备'},
  shard:  {name:'虚空碎片', color:'#b45cff', icon:'▰',
    desc:'虚空裂隙中凝结的碎片，神话装备的核心材料；出售神话装备也会返还。',
    use:'锻造台（按 T 打开）→ 材料合成装备'},
  stone:  {name:'强化石', color:'#9aa0a6', icon:'◆',
    desc:'提升装备强化等级所需的消耗品，等级越高消耗越多。',
    use:'锻造台（按 T 打开）→ 装备强化'},
  protect:{name:'强化保护券', color:'#4a9eff', icon:'◇',
    desc:'强化失败时保护装备不掉级。所需数量随等级提升，成功率提高 50%。',
    use:'锻造台（按 T 打开）→ 装备强化 → 勾选「使用保护券」'},
  soulShard:{name:'魂器碎片', color:'#b0e4ff', icon:'◈',
    desc:'BOSS 掉落的魂器碎片，10 个可合成「死灵刀」。',
    use:'右上角「魂器」→ 死灵刀 → 碎片合成'},
  soulEner:{name:'魂能', color:'#8ad4ff', icon:'✦',
    desc:'魂器进阶用的精华，只有 BOSS 才会掉落。',
    use:'右上角「魂器」→ 选择魂器 → 进阶'},
  petRein:{name:'宠物缰绳', color:'#c8a26a', icon:'❖',
    desc:'驯服出战宠物用的缰绳，只有 BOSS 才会掉落。',
    use:'主城左下角「驯兽师 · 铃」→ 宠物 → 招募'},
  skillT: {name:'技能强化券', color:'#3fd45a', icon:'✦',
    desc:'直接提升技能熟练度，让你更快攒满一次突破所需的熟练度。',
    use:'技能页（按 K 打开）→ 每个技能右侧的「强化券」按钮'},
  breakT: {name:'技能突破券', color:'#b45cff', icon:'✧',
    desc:'技能突破层数的门票。突破到 2/3/4/5/6 层分别需要 1/3/5/7/9 张。',
    use:'技能页（按 K 打开）→ 每个技能右侧的「突破」按钮'},
  bossToken:{name:'BOSS击杀凭证', color:'#ff9a3c', icon:'⬢',
    desc:'击败 BOSS 的荣誉证明。可用于兑换神秘物品（内容待定）。',
    use:'暂无（后续开放神秘兑换）'},
  talentStone:  {name:'天赋突破石', color:'#ffd24a', icon:'◆',
    desc:'天赋突破的核心材料。只有 BOSS 会掉落，掉率极低。',
    use:'天赋 → 突破（右上角「天赋」按钮）'},
  sourceCrystal:{name:'源晶', color:'#ff7ae0', icon:'❖',
    desc:'蕴含本源之力的晶体，天赋突破必需。只有 BOSS 会掉落。',
    use:'天赋 → 突破（右上角「天赋」按钮）'}
};

/* 合成配方：3 材料 + 金币 → 指定品质随机部位 */
DATA.CRAFT = [
  { need:{ iron:8, mithril:4 },              gold:10000, quality:'epic',      name:'史诗装备（当前等级）' },
  { need:{ mithril:8, scale:4 },             gold:30000, quality:'legendary', name:'传说装备（当前等级）' },
  { need:{ scale:6, shard:6 },               gold:50000, quality:'mythic',    name:'神话装备（当前等级）' }
];

/* ---------------- 悬赏任务 ---------------- */
/* 每次交任务的打造材料奖励
   3 次 → 可造史诗（铁8 秘银4）
   6 次 → 可造传说（秘银8 龙鳞4）
   9 次 → 可造神话（龙鳞6 碎片6） */
DATA.QUEST_MATS = { iron: 3, mithril: 2, scale: 1, shard: 1 };

DATA.QUEST_POOL = [
  {id:'q1', name:'清剿荒野', room:0, need:80, exp:260,  gold:220,  mats:{iron:2}},
  {id:'q2', name:'矿洞除虫', room:1, need:80, exp:620,  gold:480,  mats:{iron:3,mithril:1}},
  {id:'q3', name:'击退兽人', room:2, need:80, exp:1400, gold:900,  mats:{iron:2,mithril:2}},
  {id:'q4', name:'净化亡灵', room:3, need:80, exp:2600, gold:1500, mats:{iron:2,mithril:2,scale:1}},
  {id:'q5', name:'封印恶魔', room:4, need:80, exp:4800, gold:2600, mats:{iron:3,mithril:2,scale:1}},
  {id:'q6', name:'深渊终战', room:5, need:80, exp:8000, gold:4200, mats:{iron:3,mithril:2,scale:1,shard:1}},

  /* ===== 圣光大陆（60-120） ===== */
  {id:'q7',  name:'圣光前哨', room:7,  need:100, exp:26000,  gold:9000,  mats:{iron:3,mithril:3,scale:2,shard:1}},
  {id:'q8',  name:'维库之乱', room:8,  need:100, exp:52000,  gold:16000, mats:{iron:4,mithril:3,scale:2,shard:2}},
  {id:'q9',  name:'英灵试炼', room:9,  need:100, exp:105000, gold:28000, mats:{iron:4,mithril:4,scale:3,shard:2}},
  {id:'q10', name:'泰坦遗迹', room:10, need:100, exp:210000, gold:48000, mats:{iron:5,mithril:4,scale:3,shard:3}},
  {id:'q11', name:'纳鲁之环', room:11, need:100, exp:420000, gold:82000, mats:{iron:5,mithril:5,scale:4,shard:3}},
  {id:'q12', name:'虚空终局', room:12, need:100, exp:840000, gold:140000,mats:{iron:6,mithril:5,scale:5,shard:4}}
];

/* ---------------- 职业专属套装（每图一套，共 6×4 = 24 套） ---------------- */
const SET_SLOTS = ['weapon','helm','chest','legs','boots','neck'];
DATA.SET_SLOTS = SET_SLOTS;

const SET_NAMES = {
  warrior:  ['荒野破军', '矿脉破军', '战歌破军', '亡灵破军', '燃烧破军', '深渊破军', '冰冠破军',
             '圣光破军', '维库破军', '英灵破军', '泰坦破军', '纳鲁破军', '虚空破军'],
  mage:     ['荒野霜语', '矿脉霜语', '战歌霜语', '亡灵霜语', '燃烧霜语', '深渊霜语', '冰冠霜语',
             '圣光霜语', '维库霜语', '英灵霜语', '泰坦霜语', '纳鲁霜语', '虚空霜语'],
  archer:   ['荒野风行', '矿脉风行', '战歌风行', '亡灵风行', '燃烧风行', '深渊风行', '冰冠风行',
             '圣光风行', '维库风行', '英灵风行', '泰坦风行', '纳鲁风行', '虚空风行'],
  assassin: ['荒野影杀', '矿脉影杀', '战歌影杀', '亡灵影杀', '燃烧影杀', '深渊影杀', '冰冠影杀',
             '圣光影杀', '维库影杀', '英灵影杀', '泰坦影杀', '纳鲁影杀', '虚空影杀']
};

DATA.SETS = {};
for (const cls in SET_NAMES) {
  DATA.SETS[cls] = SET_NAMES[cls].map((name, room) => ({
    key: cls + '_' + room,
    cls, room, name,
    color: DATA.ROOMS[room].accent,
    primary: DATA.CLASSES[cls].primary,
    slots: SET_SLOTS,
    total: 6,
    b4: { pct: 0.10 + room * 0.05 },                       // 4 件：主属性 +10%~+35%
    b6: { flat: 15 + room * 10, skillDmg: 0.08 + room * 0.05 } // 6 件：主属性 +15~+65，技能 +8%~+33%
  }));
}

/* 技能 → 图标索引（skills.png 24 格）
   0火 1水 2石 3叶 4星 5幽 6电 7爆
   8星芒 9紫焰 10咒 11骷髅 12钩 13箭
   14红宝 15蓝宝 16金宝 17绿宝 18银宝 19紫宝 20白宝 21黑宝
   22剑 23斧 */
DATA.SKILL_ICON = {
  // 战士（剑圣）0-6
  whirlwind:29, shieldwall:1, battleShout:2, bladestorm:0, charge:4,
  critMastery:5, toughness:6,
  // 法师（大法师）7-13
  fireball:7, frostNova:8, blizzard:9, arcaneTorrent:10, blink:11,
  arcaneMastery:12, manaSurge:13,
  // 猎人（月之女祭司）14-20
  multishot:14, pierceArrow:15, freezeTrap:16, rapidFire:17, backjump:18,
  eagleEye:19, swiftness:20,
  // 盗贼（恶魔猎手）21-27
  backstab:21, poisonBlade:22, fanOfKnives:23, metamorphosis:28, shadowstep:25,
  lethality:26, shadowDance:27
};

/* ---------------- 强化 ---------------- */
/* 强化表（按《数值配置表》[4.1]，下标 = 当前强化等级） */
DATA.ENHANCE = {
  max: 15,
  GOLD:  [120, 480, 1080, 1920, 3000, 4320, 5880, 7680, 9720, 12000, 14520, 17280, 20280, 23520, 27000],
  STONE: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
  RATE:  [1.00, 0.90, 0.85, 0.80, 0.75, 0.70, 0.60, 0.50, 0.40, 0.30, 0.25, 0.20, 0.15, 0.12, 0.10],
  STAT_STEP: 0.06,     // 每级属性倍率
  GOLD_MUL: 1,         // 强化金币系数
  goldCost:  lv => Math.round(DATA.ENHANCE.GOLD[Math.min(lv, 14)] * (DATA.ENHANCE.GOLD_MUL || 1)),
  stoneCost: lv => DATA.ENHANCE.STONE[Math.min(lv, 14)],
  rate:      lv => DATA.ENHANCE.RATE[Math.min(lv, 14)],
  // 保护券：消耗约为目标等级的一半，成功率提高 50%（上限 100%）
  protectNeed: lv => Math.ceil((lv + 1) / 2),
  rateWithProtect: lv => Math.min(1, DATA.ENHANCE.RATE[Math.min(lv, 14)] * 1.5),
  failDrop: lv => lv >= 11 ? 1 : 0,
  statMul: lv => 1 + lv * (DATA.ENHANCE.STAT_STEP || 0.06)
};

/* ---------------- 技能强化 ---------------- */
/* 技能等级（Lv.1~5）金币升级费用：下标 = 当前等级-1
   Lv1→2 1万 · Lv2→3 3万 · Lv3→4 5万 · Lv4→5 8万（合计 17 万）
   第 5 个值 10 万预留给后续扩展到 Lv.6 */
DATA.SKILL_LV_COST = [10000, 30000, 50000, 80000, 100000];

DATA.SKILL_TIER = {
  maxTier: 6,
  breakCost: [1, 3, 5, 7, 9],      // 突破到 2/3/4/5/6 层所需突破券
  needProf: 100,
  tierDmg: 0.08,       // 每层 +8% 伤害
  tierCd: 0.05,        // 每层 -5% 冷却
  killProf: 1.5,
  // 技能等级 Lv 成长
  lvDmg: 0.20,      // 每级 +20% 伤害
  lvMana: 0.10,     // 每级 -10% 法力消耗
  lvRadius: 0.06,   // 每级 +6% 作用范围
  // 突破层数成长
  tierCtrl: 0.25,   // 每层 +25% 控制时长       // 每杀一只怪 +1.5%
  ticketProf: 15       // 技能强化券 +15%
};

/* ---------------- 爬塔 ---------------- */
DATA.TOWER = {
  maxFloor: 20,
  dailyAttempts: 2,
  // 适配 60 级版本：以玩家 Lv.51~60 的战力为基准
  // 20 层时血量 ×8.0、攻击 ×6.0（原为 ×12.8 / ×6.7，重排后更平滑）
  HP_STEP: 0.37,      // 每层血量增幅
  ATK_STEP: 0.26,     // 每层攻击增幅
  hpMul:  f => 1 + (f - 1) * DATA.TOWER.HP_STEP,
  atkMul: f => 1 + (f - 1) * DATA.TOWER.ATK_STEP,
  // 塔内怪物等级随层数提升（1 层 = 玩家等级，20 层 = 玩家等级 +19）
  levelOf: (f, baseLv) => Math.max(1, Math.min(70, (baseLv || 1) + (f - 1))),
  reward: f => ({
    gold: 1200 * f,
    stone: 2 + Math.floor(f / 2),
    protect: f % 5 === 0 ? 1 : 0,
    skillT: f % 3 === 0 ? 1 : 0,
    breakT: f % 10 === 0 ? 1 : 0
  })
};

/* ---------------- 材料 / 券 ---------------- */
DATA.MATS2 = {
  stone:   {name:'强化石',     color:'#9aa0a6'},
  protect: {name:'强化保护券', color:'#4a9eff'},
  skillT:  {name:'技能强化券', color:'#3fd45a'},
  breakT:  {name:'技能突破券', color:'#b45cff'}
};

/* ---------------- BOSS 首杀戒指 ---------------- */
DATA.MAIL = {
  cap: 1000,                 // 邮箱上限
  idleMinutes: 20,           // 每 20 分钟发一封
  idleReward: { gold: 4000, stone: 1, protect: 0, skillT: 0 }
};

/* 抽奖奖池：prob 为单抽概率，总和 = 1 */
DATA.LOTTERY = {
  cost1: 10,        // 单抽消耗 BOSS 击杀凭证
  cost10: 100,      // 十连消耗
  cost100: 1000,    // 百连消耗
  prizes: [
    { id:'relic', short:'圣物', icon:'🏆',  name:'圣物套装·随机一件', prob:0.010235, color:'#ffd24a', kind:'relic',
      desc:'本职业 7 件套中随机 1 件' },
    { id:'mountwolf', short:'幽灵狼', icon:'🐺', name:'坐骑 · 幽灵狼', prob:0.001023, color:'#9fe8ff', kind:'mount',
      key:'spectralwolf', dupCrystal:1, desc:'稀有坐骑；重复获得自动兑换为 源晶 ×1' },
    { id:'mountdragon', short:'多彩巨龙', icon:'🐲', name:'坐骑 · 多彩巨龙', prob:0.000512, color:'#ff9a2e', kind:'mount',
      key:'dragon', dupCrystal:2, desc:'稀有坐骑；重复获得自动兑换为 源晶 ×2' },
    { id:'soulArmilla', short:'浑天仪', icon:'◉', name:'魂器 · 浑天仪', prob:0.005117, color:'#6fe0b0', kind:'soul',
      key:'armilla', dupSoulEner:10, desc:'魂器「浑天仪」；重复获得自动兑换为 魂能 ×10' },
    { id:'petvoid', short:'虚空幼崽', icon:'🐾', name:'宠物 · 虚空幼崽', prob:0.001023, color:'#c08cff', kind:'pet',
      key:'voidling', desc:'唯一宠物来源；重复获得自动兑换为 宠物缰绳 ×2' },
    { id:'token100', short:'凭证100', icon:'⬢', name:'BOSS击杀凭证 ×100', prob:0.020000, color:'#ff9a3c', kind:'mat', key:'bossToken', amount:100 },
    { id:'token10', short:'凭证10', icon:'⬢',  name:'BOSS击杀凭证 ×10',  prob:0.102350, color:'#ff9a3c', kind:'mat', key:'bossToken', amount:10 },
    { id:'scale1',  short:'龙鳞1',  icon:'▰',  name:'龙鳞片 ×1',         prob:0.102350, color:'#ff9a2e', kind:'mat', key:'scale',     amount:1 },
    { id:'shard2',  short:'碎片2',  icon:'▰',  name:'虚空碎片 ×2',       prob:0.102350, color:'#b45cff', kind:'mat', key:'shard',     amount:2 },
    { id:'stone1',  short:'强化1',  icon:'◆',  name:'强化石 ×1',         prob:0.255875, color:'#9aa0a6', kind:'mat', key:'stone',     amount:1 },
    { id:'protect1', short:'保护1',  icon:'◇',  name:'强化保护券 ×1',     prob:0.133055, color:'#4a9eff', kind:'mat', key:'protect',   amount:1 },
    { id:'skillT1',  short:'技强1',  icon:'✦',  name:'技能强化券 ×1',     prob:0.133055, color:'#3fd45a', kind:'mat', key:'skillT',    amount:1 },
    { id:'breakT1',  short:'突破1',  icon:'✧',  name:'技能突破券 ×1',     prob:0.133055, color:'#b45cff', kind:'mat', key:'breakT',    amount:1 }
  ]
};

/* 装备掉落倍率（1 = 原版；0.2 = 五分之一） */
DATA.EQ_DROP_MUL = 0.24;   // v214：从 0.35 降到 0.24，装备更难出

/* 怪物金币独立倍率，避免随装备掉落倍率膨胀 */
DATA.GOLD_DROP_MUL = 0.70;


/* ---------------- 新手指引 ---------------- */
DATA.TUTORIAL = [
  { key:'keys', title:'常用按键', reward:'gold',
    body:`<b>移动</b>：W A S D 或 方向键<br>
<b>普通攻击</b>：鼠标左键点怪物，或按 <b>空格</b><br>
<b>技能</b>：Q / W / E / R / D 五个技能键<br>
<b>自动战斗</b>：<b>A</b> 自动攻击 · <b>S</b> 自动技能<br>
<b>喝药</b>：<b>F</b> 使用药水<br>
<b>面板</b>：<b>B</b> 背包 · <b>C</b> 角色 · <b>K</b> 技能 · <b>L</b> 任务<br>
<b>地图</b>：<b>M</b> 选择关卡 · <b>T</b> 锻造台 · <b>V</b> 爬塔<br>
<b>其他</b>：鼠标右键与 NPC 交互 · <b>H</b> 回城 · <b>F5</b> 存档<br>
<b>提示</b>：点右上角「设置」可以调整音效和画质` },

  { key:'level', title:'如何打怪升级', reward:'starter',
    body:`<b>第一步</b>：点「传送员」选一张副本，走进去<br>
<b>第二步</b>：按 <b>A</b> 开自动攻击，按 <b>S</b> 开自动技能<br>
<b>第三步</b>：站在怪堆里挂机，经验会自动累积<br><br>
升级会提升四维属性、解锁新技能槽。<br>
<b>小技巧</b>：装备越好、清怪越快，升级越效率。<br>
高级副本的单只怪经验远高于低级副本。` },

  { key:'dungeon', title:'如何进副本', reward:'gold',
    body:`点主城的 <b>传送员 · 岳跃冲</b>，或按 <b>M</b> 打开关卡列表。<br><br>
共 6 张副本，等级要求依次为：<br>
Lv.1 / 11 / 21 / 31 / 41 / 51<br><br>
每个副本只掉落<b>对应等级段</b>的装备：<br>
第 1 张最高 10 级，第 2 张最高 20 级，以此类推。<br><br>
<b>难度</b>分简单 / 困难 / 地狱，越难掉落越好、经验越多。` },

  { key:'equip', title:'如何操作装备', reward:'gold',
    body:`按 <b>B</b> 打开背包，点任意装备会弹出详情：<br><br>
<b>穿戴</b>：换到身上对应部位<br>
<b>强化</b>：进锻造台消耗强化石提升等级<br>
<b>出售</b>：换金币（红装出售返还龙鳞片和碎片）<br>
<b>放入仓库</b>：仓库在三页 90 格，可长期存放<br><br>
<b>背包工具栏</b>：整理背包 / 一键分解红装 / 一键出售低战力<br>
<b>小技巧</b>：点「整理背包」会按类型和战力自动重排。` },

  { key:'enhance', title:'如何强化技能和装备', reward:'stone',
    body:`<b>一、强化装备</b><br>
① 按 <b>T</b> 打开锻造台，选择「装备强化」。<br>
② 点击想强化的武器或防具，确认当前强化等级与下一等级效果。<br>
③ 每次强化消耗<b>金币 + 强化石</b>；强化石主要来自每日强化副本、挂机邮件、爬塔和抽奖。<br>
④ 勾选<b>强化保护券</b>后，失败不会掉级，成功率提高 50%；高等级强化建议优先准备保护券。<br>
⑤ 强化成功后装备属性立即提升，失败时按强化规则处理。<br><br>
<b>二、升级与突破技能</b><br>
① 按 <b>K</b> 打开技能页面，选择需要培养的主动技能。<br>
② 使用<b>金币</b>把技能升级到 Lv.5：每级提高伤害、降低耗蓝、增加作用范围。<br>
③ 打怪会积累该职业全部主动技能的<b>熟练度</b>；也可以使用技能强化券加速。<br>
④ 熟练度满且技能 Lv.5 后，使用<b>技能突破券</b>突破阶数。突破会重置技能等级，需要再次升级。<br>
⑤ 突破提升伤害、减少冷却，并强化冻结、眩晕、定身等控制效果。` },

  { key:'quest', title:'如何完成任务', reward:'gold',
    body:`按 <b>L</b> 打开任务面板，也能去主城找 <b>任务官 · 黄仁勋</b>。<br><br>
最多同时接 3 条悬赏任务，每条要求击杀 80 只怪。<br>
打够之后回任务官处交任务。<br><br>
<b>奖励</b>：经验 + 金币 + <b>四种打造材料</b><br>
（魔铁锭 / 秘银矿 / 龙鳞片 / 虚空碎片）<br><br>
打造成装备的材料<b>只能靠任务获得</b>，别漏交。` },

  { key:'tower', title:'如何爬塔', reward:'gold',
    body:`主城左侧有 <b>试炼之塔 · 入口</b>。<br><br>
共 20 层，每天 2 次挑战机会。<br>
层数越高，怪物血量和攻击越强，但经验和奖励也越好。<br><br>
塔内怪物等级 = 你的等级 + 层数，所以越往上越硬。<br>
<b>建议</b>：装备成型、血瓶充足后再往上冲。` },

  { key:'codex', title:'如何收集图鉴', reward:'gold',
    body:`右上角有两个图鉴按钮：<br><br>
<b>装备图鉴</b>：收集各种品质的装备，集齐有属性加成<br>
<b>收藏图鉴</b>：记录你击败过的怪物，BOSS 首杀还能领特戒<br><br>
首杀奖励需要<b>手动点「领取」</b>才会发到背包，别忘了领。<br>
特戒领到后会进背包，需要自己穿上才生效。` },


  { key:'lottery', title:'如何抽奖', reward:'gold',
    body:`主城找 <b>抽奖专员 · 李准</b>，用 <b>BOSS击杀凭证</b> 抽奖。<br>
凭证来源：每击杀 1 个 BOSS 掉 1 个。<br><br>
<b>单抽</b>：10 凭证　　<b>十连抽</b>：100 凭证<br>
圆形转盘 + 金色指针，<b>指针停在哪格就中哪格</b>。<br><br>
<b>奖池</b>（共 9 格）：<br>
🏆 圣物套装随机 1 件（本职业 7 件中随机）　<b>1%</b><br>
BOSS击杀凭证 ×100　5%<br>
BOSS击杀凭证 ×10　10%<br>
龙鳞片 ×10　10%　　虚空碎片 ×20　10%<br>
强化石 ×10　25%　　强化保护券 ×10　13%<br>
技能强化券 ×10　13%　技能突破券 ×10　13%<br><br>
奖品<b>直接进背包/材料仓</b>，不用再点领取。<br>
抽中圣物会有全屏广播。<br><br>
<b>白嫖途径</b>：<br>
· 邮箱里有一封<b>一次性福利</b>（1000 凭证）<br>
· <b>每晚 20 点</b>在线，邮箱自动发 <b>100 抽</b>` },
  { key:'beast', title:'坐骑、光环与宠物（驯兽师）', reward:'gold',
    body:`主城<b>左下角</b>找 <b>驯兽师 · 铃</b>（快捷键 <b>G</b>）。<br><br>
      里面分三块：<br>
      <b>坐骑</b>：只加移动速度，用金币直接买。<br>
      <b>光环</b>：给全队增益（回蓝/护甲/攻速…），用兑换码获得。<br>
      <b>出战宠物</b>：会跟着你打怪的伙伴，需要在 BOSS 身上刷 <b>宠物缰绳</b> 来招募。<br><br>
      宠物分 <b>物理近战 / 物理远程 / 远程法师</b>，同时只能出战一只；<br>
      血量与攻击随你的属性成长，左上角头像旁边能看到当前宠物。` },
  { key:'heirloom', title:'如何获得传家宝', reward:'gold',
    body:`主城找 <b>传家宝 · 古籍</b>（新手指引左边），打开一本可以翻页的古书。<br><br>
每一页记载一件魔兽经典武器：<b>风剑、橙锤、鸡腿杖、蛋刀、橙弓、奶橙锤、橙斧、CTM 橙杖、霜之哀伤</b>。<br><br>
<b>获取方式：签到</b><br>
· 每件武器独立签到，<b>每天 1 次</b><br>
· 累计 <b>7 天</b>即可获得该传家宝<br>
· 「取消签到进度」会把已累计天数<b>清零</b><br><br>
<b>获得之后</b><br>
· 「选择此传家宝」→ 属性加成生效（<b>同时只能选一件</b>）<br>
· 「放弃此传家宝」→ 收回加成，下次再选<br>
· 传家宝加成<b>常驻，不占装备位</b>，和装备叠加` },
  { key:'shop', title:'如何在商店买东西', reward:'gold',
    body:`主城找 <b>商人 · 赵帅帅</b>。<br><br>
<b>第一行</b>：红药 / 蓝药<br>
<b>第二行</b>：4 个职业的圣物武器（500,000 金）<br>
<b>第三行往下</b>：每个职业竖着一列，7 件圣物套装<br><br>
点格子才会在右侧显示详情和兑换按钮（不是悬停）。<br>
圣物单件属性强于红装，集齐 3/5/7 件还有套装效果。<br><br>
<b>抽奖专员 · 李准</b> 那里可以用 BOSS击杀凭证抽奖。` }
];


/* ---------------- 传家宝（Heirloom）----------------
   9 件，数据来自《传家宝武器.xlsx》
   stats 为常驻加成（不替换装备，独立叠加）；fx 为特效说明 */
DATA.HEIRLOOMS = [
  { key:'thunderfury', name:'雷霆之怒，逐风者的祝福之剑', alias:'风剑', cls:['warrior','assassin'],
    color:'#7fd4ff', days:7,
    lore:`风元素领主桑德兰王子被炎魔拉格纳罗斯偷袭封印，灵魂被拆成左右两半，禁锢在熔火之心的加尔与迦顿男爵身上。玩家集齐左右两半脸，完成漫长任务释放王子灵魂，才铸成此剑——魔兽世界第一把真正"出圈"的橙武。`,
    fame:`击中时触发连锁闪电，并降低目标 25% 攻速。当年防战的群拉神器，仇恨极强；自带蓝色闪电特效，颜值天花板。它的台词至今被反复引用：「英雄，愿你有一份不悔的爱情。」`,
    stats:{ atk:520, str:180, agi:120, crit:0.08, hit:0.06 },
    fx:'每次攻击叠加 10% 攻速，上限 100%；5 秒不攻击则清零', stack:{ as:0.10, cap:1.0 } },

  { key:'sulfuras', name:'萨弗拉斯，炎魔拉格纳罗斯之手', alias:'橙锤', cls:['warrior','assassin'],
    color:'#ff7a2a', days:7,
    lore:`炎魔之王拉格纳罗斯本人的武器，出自熔火之心。玩家要先锻造出萨弗隆战锤，再用大螺丝掉落的「萨弗拉斯之眼」合成，是魔兽最早的橙色武器之一。`,
    fame:`当年版本伤害上限最高的双手武器。命中触发火球灼烧，近战反伤火焰伤害；造型就是大螺丝手里的熔岩巨锤，辨识度拉满。萨满配合风怒图腾，伤害爆炸。`,
    stats:{ atk:680, str:260, vit:120, critDmg:0.35, hp:1200 },
    fx:'每次攻击叠加 10% 攻击力，上限 100%；5 秒不攻击则清零', stack:{ atkPct:0.10, cap:1.0 } },

  { key:'atiesh', name:'埃提耶什，守护者的传说之杖', alias:'鸡腿杖', cls:['mage'],
    color:'#b48cff', days:7,
    lore:`提瑞斯法守护者麦迪文的法杖，正是它打开了黑暗之门。要在纳克萨玛斯收集 40 块碎片，历经多轮任务才能合成。TBC 上线后永久绝版，如今再无获取途径。`,
    fame:`给小队高额法强、法爆与回蓝光环；自带「卡拉赞传送门」，全队一键直达。不同职业的杖尾飘带颜色不同，是全游戏最稀有的橙武之一。`,
    stats:{ spell:760, int:260, mp:1500, crit:0.10, cdr:0.06 },
    fx:'每次攻击叠加 10% 法强，上限 100%；5 秒不攻击则清零', stack:{ spellPct:0.10, cap:1.0 } },

  { key:'warglaive', name:'埃辛诺斯战刃', alias:'蛋刀', cls:['assassin'],
    color:'#5fdc4a', days:7,
    lore:`上古之战中，伊利丹击杀恶魔指挥官埃辛诺斯，夺取了这对恶魔战刃。黑暗神殿尾王伊利丹掉落，分主手副手，必须凑齐一整套才算毕业。`,
    fame:`套装特效：对恶魔攻强 +200，攻击有概率触发高额急速。TBC 物理 DPS 的毕业天花板，绿邪能弯刃，幻化人气第一。当年流传一句话：「蛋刀一出，再无兄弟。」`,
    stats:{ atk:600, agi:240, crit:0.12, as:0.10 },
    fx:'每次攻击叠加 10% 吸血，上限 50%；5 秒不攻击则清零', stack:{ lifesteal:0.10, cap:0.5 } },

  { key:'thori', name:'索利达尔，群星之怒', alias:'橙弓', cls:['archer'],
    color:'#ffd24a', days:7,
    lore:`太阳井高地的基尔加丹掉落，由太阳井能量灌注而成的精灵风格星辰长弓，是猎人专属的传说武器。`,
    fame:`不需要携带箭矢，自动生成魔法箭，省去背包位置。面板伤害远超同期所有远程武器，稳固射击收益巨大——猎人信仰武器。`,
    stats:{ atk:540, agi:260, as:0.50, hit:0.08 },
    fx:'分裂箭：普通攻击同时射出 3 支箭，攻击 3 个不同敌人', split:3 },

  { key:'valanyr', name:'瓦兰奈尔，远古王者之锤', alias:'奶橙锤', cls:['archer','mage'],
    color:'#ffd98a', days:7,
    lore:`泰坦铸造，赐予初代土灵之王。洛肯被腐化后打碎了这把锤子，碎片散落奥杜尔；玩家集齐 30 块碎片，在尤格萨隆体内重铸修复。`,
    fame:`魔兽唯一一把治疗向橙武。治疗法术触发护盾，吸收本次治疗量 15% 的伤害，抬血之后还给队友保命盾，开荒神器，金色泰坦风格。`,
    stats:{ hp:2600, vit:220, dr:0.06 },
    fx:'回蓝速度 +100%；所有技能冷却 -50%', mpRegen:1.0, cdrExtra:0.5 },

  { key:'shadowmourne', name:'影之哀伤', alias:'橙斧', cls:['warrior','assassin'],
    color:'#8fd8ff', days:7,
    lore:`ICC 冰冠堡垒中，灰烬审判军为对抗巫妖王、对抗霜之哀伤而打造。任务漫长，需要吸收上千亡魂，用萨隆邪铁与冰封王座碎片铸造，与霜之哀伤同源相抗。`,
    fame:`攻击吸取灵魂碎片，叠满 10 层释放 AOE 暗影伤害，同时给自己巨额力量 buff。冰蓝色符文巨斧，WLK 版本物理输出天花板，配套还有玩具与坐骑奖励。`,
    stats:{ atk:720, str:300, critDmg:0.50, hp:1000 },
    fx:'每次攻击叠加 10% 减伤，上限 50%；5 秒不攻击则清零', stack:{ dr:0.10, cap:0.5 } },

  { key:'dragonwrath', name:'巨龙之怒，泰蕾苟萨的寄魂杖', alias:'CTM 橙杖', cls:['mage'],
    color:'#4ad4ff', days:7,
    lore:`蓝龙泰蕾苟萨为阻止死亡之翼的阴谋而牺牲，灵魂被封进世界树枝条做成的法杖。火焰之地任务线逐步升级，做完全公会都能拿到小泰蕾苟萨宠物。`,
    fame:`伤害法术有概率复制一次伤害（含 DOT 与爆发法术）；使用可以变身蓝龙高速飞行，全图飞驰，是 CTM 版本的法系毕业武器。`,
    stats:{ spell:820, int:280, crit:0.11, skillDmg:0.10 },
    fx:'技能增伤 +30%；所有技能冷却 -50%', skillDmgExtra:0.30, cdrExtra:0.5 },

  { key:'frostmourne', name:'霜之哀伤', alias:'孝子剑', cls:['warrior','assassin'],
    color:'#a8d8ff', days:7,
    lore:`恐惧魔王奉基尔加丹之命锻造，用来囚禁巫妖王耐奥祖的意志——一个精心布置的陷阱，封在诺森德的冰穴中，专门引诱强大的战士前来拾取。洛丹伦王子阿尔萨斯为对抗瘟疫、为复仇，不顾警告拔出了它，灵魂当场被吞噬，堕落为死亡骑士。他持剑屠戮洛丹伦、复活克尔苏加德，最终登上冰封王座与耐奥祖融合，成为新的巫妖王。ICC 决战中，弗丁举起灰烬使者将霜之哀伤劈碎，剑内囚禁的万千亡魂终于得到释放——原版霜之哀伤就此毁灭，玩家永远无法获取，也无法幻化。`,
    fame:`噬魂诅咒：击杀目标即吞噬其灵魂，不断壮大自身，同时缓慢侵蚀持有者的灵魂；寒冰符文：自带冰霜瘟疫与死灵法术，挥剑便能召唤亡灵；灵魂连通：巫妖王可以透过剑看到持有者所见所闻，远程操控其意志。魔兽剧情第一神器，悲剧故事的天花板，名气甚至超过绝大多数橙武。`,
    stats:{ atk:900, str:380, critDmg:0.60, lifesteal:0.08, hp:1500 },
    fx:'每次攻击叠加 5% 攻速与 5% 攻击力，上限 50%；5 秒不攻击则清零', stack:{ as:0.05, atkPct:0.05, cap:0.5 } }
];


/* ---------------- 剧情：银月城之战 ---------------- */
DATA.LORE_SCENES = {
  silvermoon: {
    title: '银月城之战',
    sub: '阿尔萨斯杀死希尔瓦娜斯、把她变成女妖',
    lines: [
      { who:'n', text:'希尔瓦娜斯拼死阻拦亡灵大军，被霜之哀伤重创。' },
      { who:'s', text:'了结我吧！我只求……一个干净的死亡。' },
      { who:'l', text:'（冷酷）你给我添了这么多麻烦，女人，我绝不会给你安宁的死亡！' },
      { who:'n', text:'（阿尔萨斯使用死灵法术，撕裂她的灵魂，把她转化为女妖）' },
      { who:'l', text:'女妖。是我创造了你。你可以尽情哀嚎发泄痛苦，希尔瓦娜斯，这是别人得不到的优待。而你的哀嚎，也会带给别人痛苦。现在，你这个麻烦的游侠，必须侍奉我。' },
      { who:'s', text:'绝不。我永远不会侍奉你，屠夫！' },
      { who:'l', text:'你的游侠们，也会和你一样，加入我的天灾军团。' }
    ]
  },
  lordaeron: {
    title: '洛丹伦伏击',
    sub: '希尔瓦娜斯挣脱控制后，伏击阿尔萨斯',
    lines: [
      { who:'n', text:'希尔瓦娜斯用特制毒箭偷袭阿尔萨斯，让他全身麻痹、无法行动。' },
      { who:'l', text:'希尔瓦娜斯！' },
      { who:'s', text:'你自投罗网了，阿尔萨斯。现在，该算总账了。' },
      { who:'l', text:'叛徒！你对我做了什么？' },
      { who:'s', text:'这是我专门为你炼制的毒箭。你现在感受到的麻痹，仅仅只是你施加给我的痛苦里微不足道的一小部分。' },
      { who:'l', text:'那你干脆杀了我。' },
      { who:'s', text:'痛快的死？就像你当初给我的那种？别想。你要像我一样，受尽折磨。' },
      { who:'s', text:'替我向地狱问好，你这杂碎。' },
      { who:'n', text:'就在她准备动手的时候，克尔苏加德带着亡灵大军赶到，救下阿尔萨斯。' },
      { who:'s', text:'（撤退时）这事没完，阿尔萨斯！我会永不停歇地追杀你！' }
    ]
  }
};

DATA.RING_DROP_PCT = 0.5;   // BOSS 掉特戒基础概率（%）

DATA.BOSS_RINGS = {
  bossWolf:      {ring:'exp',    name:'经验之戒'},
  bossKobold:    {ring:'drop',   name:'爆率之戒'},
  bossGrom:      {ring:'cleave', name:'切割之戒'},
  bossKel:       {ring:'revive', name:'复活之戒'},
  bossMannoroth: {ring:'summon', name:'召唤之戒'},
  bossArchimonde:{ring:'gather', name:'聚合之戒'}
};

/* ---------------- 7 枚固定特戒（每个槽位只认自己的戒指） ---------------- */
DATA.RING_SLOTS = [
  {slot:'ring_exp',    ring:'exp',    name:'经验之戒', color:'#b45cff', desc:'经验获取 +25%'},
  {slot:'ring_revive', ring:'revive', name:'复活之戒', color:'#f7e26b', desc:'死亡后原地复活（120 秒冷却）'},
  {slot:'ring_summon', ring:'summon', name:'召唤之戒', color:'#4ad4ff', desc:'战斗中召唤幼龙协战（30 秒 / 冷却 60 秒）'},
  {slot:'ring_cleave', ring:'cleave', name:'切割之戒', color:'#ff5a4a', desc:'8% 概率削减目标 5% 最大生命'},
  {slot:'ring_drop',   ring:'drop',   name:'爆率之戒', color:'#3fd45a', desc:'掉落品质 +35%'},
  {slot:'ring_gather', ring:'gather', name:'聚合之戒', color:'#ffd24a', desc:'按 X 把全图怪物吸到身边（30s CD）'}
];

DATA.SPECIAL_RINGS = {
  exp:    {name:'经验之戒', color:'#ff3b3b', effect:{expBonus:0.25}},
  revive: {name:'复活之戒', color:'#ff3b3b', effect:{revive:1}},
  summon: {name:'召唤之戒', color:'#ff3b3b', effect:{summon:1}},
  cleave: {name:'切割之戒', color:'#ff3b3b', effect:{cleave:0.08}},
  drop:   {name:'爆率之戒', color:'#ff3b3b', effect:{dropBonus:0.35}},
  gather: {name:'聚合之戒', color:'#ff3b3b', effect:{gather:1}}
};

/* 每图「普通」难度的推荐战力
   标定依据：该图 BOSS 血量 × 期望击杀 40 秒 → 所需 DPS，再折算成战力
   普通难度 BOSS 血：1500 / 4200 / 11500 / 25000 / 52000 / 95000 / 180000 */
DATA.ROOM_CP = [1800, 3600, 7800, 15000, 27000, 46000, 82000,
                120000, 185000, 280000, 420000, 640000, 950000];   // 7-12 圣光大陆
/* 难度对战力的要求倍率（困难/地狱的怪强度提升远大于血量线性成长） */
DATA.DIFF_CP_MUL = { normal: 1.00, hard: 1.75, hell: 3.20 };

/* 小怪/BOSS 近身攻击范围倍率（v216：当前范围 ×3） */
DATA.MON_ATK_RANGE_MUL = 3;



/* ---------------- 坐骑系统 ---------------- */
/* 只加移动速度，无战斗加成 */
DATA.MOUNT_TIERS = {
  normal:{key:'normal', name:'普通', color:'#4a9eff', price:5000000},
  rare:  {key:'rare',   name:'稀有', color:'#b45cff', price:10000000},
  epic:  {key:'epic',   name:'史诗', color:'#ff9a2c', price:20000000}
};

DATA.MOUNTS = [
  {key:'spectralhorse', name:'幽灵战马', tier:'normal', spd:0.20, idx:0, desc:'被遗忘者的战马，蹄下生寒'},
  {key:'spectralwolf',  name:'幽灵狼',   tier:'normal', spd:0.25, idx:1, desc:'幽魂之狼，疾行无声'},
  {key:'pvpram',        name:'联盟军马', tier:'normal', spd:0.30, idx:2, desc:'战场功勋换来的军马'},
  {key:'raven',         name:'渡鸦坐骑', tier:'rare',   spd:0.40, idx:3, desc:'暗影中振翅的渡鸦'},
  {key:'darkphoenix',   name:'暗影凤凰', tier:'rare',   spd:0.50, idx:4, desc:'不灭的暗影之焰'},
  {key:'scorpion',      name:'部落蝎王', tier:'rare',   spd:0.45, idx:5, desc:'部落驯养的巨蝎'},
  {key:'dragon',        name:'多彩巨龙', tier:'epic',   spd:0.60, idx:6, desc:'五色巨龙之力'},
  {key:'lion',          name:'狮鹫之王', tier:'epic',   spd:0.70, idx:7, desc:'风中的王者'},
  {key:'serpent',       name:'熊猫人翔龙',tier:'epic',  spd:0.80, idx:8, desc:'云端翔龙，御风而行'}
];
/* 购买坐骑需要的宠物缰绳：按稀有度递进，10 → 50 */
DATA.MOUNTS.forEach(m => { m.rein = 10 + m.idx * 5; });

/* ---------------- 宠物 / 光环系统 ---------------- */
/* 同名光环不叠加；光环范围 90 码 */
DATA.AURA_RANGE = 90;

DATA.PETS = [
  { key:'brilliance', name:'卡嘉长萧', aura:'辉煌光环', owner:'大法师',
    attr:'回蓝', icon:0, color:'#4a9eff',
    desc:'只给魔法单位加快回蓝',
    values:[0.75, 1.5, 2.25], unit:'蓝/秒',
    effect:'mpRegen',
    lore:'人族法师流的回蓝核心，男女巫与破法者靠它续命。' },
  { key:'devotion', name:'风暴狮角', aura:'专注光环', owner:'圣骑士',
    attr:'护甲', icon:1, color:'#ffd24a',
    desc:'给全体友军加护甲',
    values:[150, 300, 450], unit:'护甲',
    effect:'armor',
    lore:'步兵与骑士扛伤的根本，物理伤害直接削一截。' },
  { key:'endurance', name:'古之忍耐姜歌', aura:'耐久光环', owner:'牛头人酋长',
    attr:'移速/攻速', icon:2, color:'#ff9a5a',
    desc:'全体友军移速、攻速双加成',
    values:[0.10, 0.20, 0.30], unit:'移速',
    extra:[0.05, 0.10, 0.15],
    effect:'endurance',
    lore:'兽族核心光环，大 G、狼骑、白牛全吃收益。' },
  { key:'unholy', name:'毁灭之角', aura:'邪恶光环', owner:'死亡骑士',
    attr:'移速/回血', icon:3, color:'#3fd45a',
    desc:'全体友军移速 + 生命持续回血',
    values:[0.10, 0.20, 0.30], unit:'移速',
    extra:[0.005, 0.010, 0.015],
    effect:'unholy',
    lore:'UD 灵魂光环，蜘蛛流、狗流标配。' },
  { key:'vampiric', name:'天灾骨钟', aura:'吸血光环', owner:'恐惧魔王',
    attr:'吸血', icon:4, color:'#ff3b5b',
    desc:'仅近战单位按伤害比例吸血',
    values:[0.15, 0.30, 0.45], unit:'吸血',
    effect:'vampiric',
    lore:'狂狗流、胖子的对拼资本，远程单位不吃。' },
  { key:'trueshot', name:'阿利亚之笛', aura:'强击光环', owner:'月之女祭司',
    attr:'远程攻击', icon:5, color:'#7fd4ff',
    desc:'仅远程友军增加攻击力',
    values:[0.10, 0.20, 0.30], unit:'攻击',
    effect:'trueshot',
    lore:'AC、小鹿、奇美拉的爆发来源。' },
  { key:'thorns', name:'荆棘之种', aura:'荆棘光环', owner:'丛林守护者',
    attr:'反伤', icon:6, color:'#9fe6b8',
    desc:'敌方近战攻击我方时受到反伤',
    values:[0.10, 0.20, 0.30], unit:'反弹',
    effect:'thorns',
    lore:'近战敌人的噩梦，远程与魔免单位不受影响。' }
];

DATA.PET_UP_COST = [0, 1000000, 2000000];   // 升到 L2 / L3 的花费

/* ================= 出战宠物（会打怪的伙伴） ================= */
/* sprite：units 图集槽位；type：melee 物理近战 / ranged 物理远程 / magic 远程法师（带小技能） */
DATA.PET_TYPES = {
  melee:  { name:'物理近战', color:'#ff9a5a' },
  ranged: { name:'物理远程', color:'#7fd4ff' },
  magic:  { name:'远程法师', color:'#c08cff' }
};
DATA.BATTLE_PETS = [
  { key:'wolf',      name:'月影灵狼', sprite:22, render:'spiritwolf', type:'melee', color:'#9fe8ff',
    hpMul:1.15, atkMul:1.05, as:1.4, range:58, speed:320,
    summonSound:'beastRoar', skillSound:'petAttack',
    skill:{ name:'月影撕咬', cd:4, mul:3.2, r:80, color:'#9fe8ff', aoe:true, drain:0.35 },
    desc:'最强近战：范围撕咬并吸取生命，攻速与体型全面压制', cost:{ rein:50, gold:100000000 } },
  { key:'slime',     name:'磐岩玄龟', render:'beast', beast:'turtle', sprite:11, type:'melee', color:'#c8b48a',
    hpMul:0.95, atkMul:0.34, as:1.3, range:54, speed:210,
    desc:'血厚皮糙，伤害偏低，适合扛怪', cost:{ rein:10, gold:5000000 } },
  { key:'waterslime',name:'碧水灵鹿', render:'beast', beast:'deer', sprite:12, type:'ranged', color:'#a8f0c8',
    hpMul:0.5,  atkMul:0.44, as:1.2, range:260, speed:230,
    desc:'远程喷射水弹，安全输出', cost:{ rein:10, gold:5000000 } },
  { key:'lava',      name:'炎羽凤', render:'beast', beast:'phoenix', sprite:23, type:'melee',  color:'#ffb04a',
    hpMul:0.85, atkMul:0.42, as:1.1, range:56, speed:220,
    summonSound:'petAttack', skillSound:'petFire',
    skill:{ name:'岩浆喷发', cd:6, mul:1.4, r:96, color:'#ff5a28', aoe:true, burn:{ dps:0.35, dur:3 } },
    desc:'血厚近战，每 6 秒喷发岩浆（范围 + 点燃）', cost:{ rein:10, gold:5000000 } },
  { key:'frost',     name:'霜语狐', render:'beast', beast:'fox', sprite:24, type:'ranged', color:'#ffb86a',
    hpMul:0.5, atkMul:0.5, as:1.2, range:280, speed:230,
    summonSound:'petIce', skillSound:'petIce',
    skill:{ name:'寒冰锥', cd:5, mul:1.9, r:70, color:'#9fe8ff' },
    desc:'远程冰锥，单体高伤', cost:{ rein:10, gold:5000000 } },
  { key:'fungus',    name:'青木麒麟', render:'beast', beast:'qilin', sprite:25, type:'magic', color:'#c9a8ff',
    hpMul:0.6, atkMul:0.45, as:1.4, range:260, speed:235,
    summonSound:'petSpore', skillSound:'petSpore',
    skill:{ name:'孢子爆发', cd:8, mul:2.0, r:110, color:'#9aef7a', aoe:true, heal:0.25 },
    desc:'范围孢子爆发，命中后给自己回血', cost:{ rein:10, gold:5000000 } },
  { key:'voiddragon',name:'虚空麒麟', render:'beast', beast:'qilin', sprite:26, type:'magic', color:'#c08cff',
    hpMul:0.55, atkMul:0.6, as:1.5, range:300, speed:250,
    summonSound:'beastRoar', skillSound:'cast',
    skill:{ name:'暗影新星', cd:7, mul:2.4, r:120, color:'#b45cff', aoe:true },
    desc:'远程法师，暗影新星大范围伤害', cost:{ rein:10, gold:5000000 } },
  { key:'shade',     name:'影豹', render:'beast', beast:'panther', sprite:27, type:'melee', color:'#6ff0d8',
    hpMul:0.65, atkMul:0.62, as:1.6, range:58, speed:290,
    summonSound:'petAttack', skillSound:'petAttack',
    skill:{ name:'撕裂', cd:5, mul:2.6, r:60, color:'#4ff0d0', drain:0.5 },
    desc:'高速近战，撕裂并吸取生命', cost:{ rein:10, gold:5000000 } },
  { key:'dragonling',name:'幼龙', render:'beast', beast:'dragon', sprite:8, type:'magic', color:'#7fe0a8',
    hpMul:0.5, atkMul:0.55, as:1.5, range:290, speed:250,
    summonSound:'beastRoar', skillSound:'cast',
    skill:{ name:'龙息火球', cd:6, mul:1.8, r:76, color:'#ff7a28', aoe:true },
    desc:'远程火球，每 6 秒喷一口龙息（范围伤害）', cost:{ rein:5, gold:2000000 } },
  { key:'stoneslime',name:'岩石史莱姆', render:'beast', beast:'slime', sprite:11, type:'melee', color:'#b9b09a',
    hpMul:0.95, atkMul:0.34, as:1.3, range:54, speed:210,
    summonSound:'petAttack',
    desc:'血厚皮糙，伤害偏低，适合扛怪', cost:{ rein:5, gold:2000000 } },
  { key:'mushroom',  name:'蘑菇精', render:'beast', beast:'mushroom', sprite:25, type:'magic', color:'#9aef7a',
    hpMul:0.6, atkMul:0.45, as:1.4, range:260, speed:235,
    summonSound:'petSpore', skillSound:'petSpore',
    skill:{ name:'孢子爆发', cd:8, mul:2.0, r:110, color:'#9aef7a', aoe:true, heal:0.25 },
    desc:'范围孢子爆发，命中后给自己回血', cost:{ rein:5, gold:2000000 } },
  { key:'voiddragonling',name:'虚空幼龙', render:'beast', beast:'dragon', sprite:26, type:'magic', color:'#c08cff',
    hpMul:0.55, atkMul:0.6, as:1.5, range:300, speed:250,
    summonSound:'beastRoar', skillSound:'cast',
    skill:{ name:'暗影新星', cd:7, mul:2.4, r:120, color:'#b45cff', aoe:true },
    desc:'远程法师，暗影新星大范围伤害', cost:{ rein:5, gold:2000000 } },
  { key:'shadowbeast',name:'幽影兽', render:'beast', beast:'shadow', sprite:27, type:'melee', color:'#b06aff',
    hpMul:0.65, atkMul:0.62, as:1.6, range:58, speed:290,
    summonSound:'petAttack', skillSound:'petAttack',
    skill:{ name:'撕裂', cd:5, mul:2.6, r:60, color:'#b06aff', drain:0.5 },
    desc:'高速近战，撕裂并吸取生命', cost:{ rein:5, gold:2000000 } },
  { key:'voidling',  name:'虚空之眼', render:'beast', beast:'voidling', sprite:13, type:'magic',  color:'#c08cff',
    hpMul:0.45, atkMul:0.66, as:1.7, range:280, speed:260,
    skill:{ name:'暗影箭', cd:8, mul:2.4, r:60, color:'#b45cff' },
    desc:'抽奖限定，远程暗影箭（单体高伤）', cost:null, lottery:true }
];


/* 坐骑兑换码：9 种 × 10 个 */
DATA.MOUNT_CODES = (function () {
  const LET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const out = {};
  DATA.MOUNTS.forEach((m, mi) => {
    const list = [];
    for (let i = 0; i < 10; i++) {
      let h = (mi + 1) * 53197 + (i + 1) * 7919;
      let seg = '';
      for (let k = 0; k < 4; k++) { h = (h * 1103515245 + 12345) % 2147483648; seg += LET[h % LET.length]; }
      const TAG = { spectralhorse:'HRS', spectralwolf:'WLF', pvpram:'PVP', raven:'RVN',
                    darkphoenix:'PHX', scorpion:'SCP', dragon:'DRG', lion:'LON', serpent:'SRN' };
      list.push('MNT-' + (TAG[m.key] || m.key.slice(0, 3).toUpperCase()) + '-' + (i + 1) + seg);
    }
    out[m.key] = list;
  });
  return out;
})();

/* 宠物兑换码：7 种 × 10 个 */
DATA.PET_CODES = (function () {
  const LET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const out = {};
  DATA.PETS.forEach((pt, pi) => {
    const list = [];
    for (let i = 0; i < 10; i++) {
      let h = (pi + 1) * 7919 + (i + 1) * 104729;
      let seg = '';
      for (let k = 0; k < 4; k++) { h = (h * 1103515245 + 12345) % 2147483648; seg += LET[h % LET.length]; }
      list.push('PET-' + pt.key.slice(0, 3).toUpperCase() + '-' + (i + 1) + seg);
    }
    out[pt.key] = list;
  });
  return out;
})();


/* ================= 宝石系统 ================= */
DATA.GEM_MAX = 9;
DATA.GEM_COLORS = [
  { key:'red',    name:'红宝石', color:'#ff5a5a', stat:'atk',       label:'攻击力',   per:22,   unit:'' },
  { key:'blue',   name:'蓝宝石', color:'#5aa8ff', stat:'spell',     label:'法术强度', per:22,   unit:'' },
  { key:'yellow', name:'黄宝石', color:'#ffd24a', stat:'armor',     label:'护甲',     per:30,   unit:'' },
  { key:'purple', name:'紫宝石', color:'#b45cff', stat:'crit',      label:'暴击率',   per:0.3,  unit:'%' },
  { key:'orange', name:'橙宝石', color:'#ff9a3c', stat:'as',        label:'攻击速度', per:0.5,  unit:'%' },
  { key:'black',  name:'黑宝石', color:'#9aa0a6', stat:'cdr',       label:'冷却缩减', per:0.4,  unit:'%' },
  { key:'rainbow',name:'彩宝石', color:'#ff7ae0', stat:'all',       label:'力智敏',   per:6,    unit:'' }
];
DATA.GEM_COLOR_BY_KEY = DATA.GEM_COLORS.reduce((m, c) => (m[c.key] = c, m), {});
/* 某颗宝石（颜色 + 等级）的数值 */
DATA.gemValue = (colorKey, lv) => {
  const c = DATA.GEM_COLOR_BY_KEY[colorKey];
  if (!c) return 0;
  const L = Math.max(1, Math.min(DATA.GEM_MAX, lv || 1));
  if (c.unit === '%') return +(c.per * L).toFixed(2);
  return Math.round(c.per * L);
};
/* 合成金币：3 颗 L 级 + 金币 → 1 颗 L+1 级（1→2 级 5 万，8→9 级 500 万） */
DATA.gemMergeCost = (lv) => {
  const L = Math.max(1, Math.min(DATA.GEM_MAX - 1, lv || 1));
  return Math.round(50000 * Math.pow(100, (L - 1) / 7));
};
/* 宝石转化：同色同级互换（换个颜色），消耗金币 */
DATA.gemConvertCost = (lv) => Math.round(80000 * Math.max(1, lv));
/* 宝石副本掉落 */
DATA.GEM_DROP = { countMin: 5, countMax: 10, lv12: 0.96, lv34: 0.03, lv5: 0.01 };
/* 每个装备槽最多开孔数 / 开孔消耗 */
DATA.GEM_SOCKET_MAX = 2;
DATA.GEM_SOCKET_COST = { sourceCrystal: 1 };

/* ---------------- 每日副本（传送员 → 每天 2 次） ---------------- */
/* 怪物等级跟随玩家等级，奖励固定按类型发放 */
DATA.DAILY_LIMIT = 2;

DATA.DAILY_ROOMS = [
  { id:101, key:'daily_eq',   name:'每日装备强化材料', short:'强化材料', icon:'◆',
    color:'#9aa0a6', mons:'vrykul',   boss:'bossVrykul', bossName:'重铸者 · 铁砧', count:18, monsLv:0, bossLv:2,
    desc:'大量强化石与保护券，专供装备强化',
    reward:{ stone:5, protect:1 }, rewardGold:[600,1200], rewardExp:1.0 },
  { id:102, key:'daily_skill', name:'每日技能强化材料', short:'技能材料', icon:'✦',
    color:'#3fd45a', mons:'doomguard', boss:'bossMannoroth', bossName:'符文史者 · 厄咒', count:18, monsLv:0, bossLv:2,
    desc:'技能强化券与突破券，加速技能成长',
    reward:{ skillT:3, breakT:1 }, rewardGold:[600,1200], rewardExp:1.0 },
  { id:103, key:'daily_craft', name:'每日装备合成材料', short:'合成材料', icon:'▰',
    color:'#7fb3d5', mons:'abyssal',   boss:'bossArchimonde', bossName:'熔铸者 · 卡兹格', count:18, monsLv:0, bossLv:2,
    desc:'魔铁锭 / 秘银矿 / 龙鳞片 / 虚空碎片',
    reward:{ iron:10, mithril:6, scale:3, shard:2 }, rewardGold:[500,1000], rewardExp:1.0 },
  { id:104, key:'daily_gold', name:'每日金币',         short:'金币',     icon:'◉',
    color:'#ffd24a', mons:'kobold',    boss:'bossKobold', bossName:'贪婪督军 · 金牙', count:20, monsLv:0, bossLv:2,
    desc:'怪物携带大量金币，清完即可暴富',
    reward:{}, rewardGold:[5000,10000], rewardExp:1.0 },
  { id:105, key:'daily_gem', name:'宝石矿洞', short:'宝石', icon:'◈',
    color:'#c08cff', mons:'voidlord', boss:'bossVoid', bossName:'矿脉守卫 · 虚空之眼', count:16, monsLv:0, bossLv:2,
    desc:'5~10 颗宝石，低概率出 3~4 级，1% 出 5 级',
    reward:{}, rewardGold:[800,1600], rewardExp:1.0, gems:true }
];

/* 把每日副本挂进 DATA.ROOMS（沿用现有的进图/刷怪/掉落逻辑），
   但在地图列表里过滤掉，只能从传送员进入 */
DATA.DAILY_ROOMS.forEach((r, i) => {
  DATA.ROOMS.push({
    id: r.id, name: r.name, lv: 1, reqLv: 1,
    mons: r.mons, boss: r.boss || 'bossKel', count: r.count, elite: 0, bosses: 1,
    bg: '#1a1f26', accent: '#3f5568', desc: r.desc,
    daily: true, dailyKey: r.key, dailyCfg: r
  });
});

/* 按 id 取房间（每日副本 id 是 101+，不能用下标） */
function getRoom(id) {
  return DATA.ROOMS.find(r => r.id === id) || null;
}

/* 当天日期 key */
function todayStr() {
  const d = new Date();
  const p2 = n => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
}

/* ---------------- 收藏图鉴（每个 BOSS 一条线，10 级） ---------------- */
DATA.CODEX_LEVELS = [
  {lv:1,  kills:3,    dmg:0.02, drop:0.02, exp:0.02},
  {lv:2,  kills:6,    dmg:0.04, drop:0.04, exp:0.04},
  {lv:3,  kills:12,   dmg:0.07, drop:0.06, exp:0.07},
  {lv:4,  kills:20,   dmg:0.10, drop:0.09, exp:0.10},
  {lv:5,  kills:35,   dmg:0.14, drop:0.12, exp:0.14},
  {lv:6,  kills:55,   dmg:0.18, drop:0.16, exp:0.18},
  {lv:7,  kills:80,   dmg:0.23, drop:0.20, exp:0.23},
  {lv:8,  kills:120,  dmg:0.28, drop:0.25, exp:0.28},
  {lv:9,  kills:180,  dmg:0.34, drop:0.30, exp:0.34},
  {lv:10, kills:260,  dmg:0.42, drop:0.38, exp:0.42}
];

/* 普通装备可掉落的部位（特戒槽不参与随机掉落） */
DATA.LOOT_SLOTS = ['weapon','helm','chest','legs','boots','neck','ring','trinket'];

/* 技能特效配色 */
DATA.SKILL_COLOR = {
  fireball:'#ff6a2a', frostNova:'#6fd4ff', blizzard:'#bfe9ff',
  arcaneTorrent:'#b45cff', blink:'#9f7fff',
  whirlwind:'#ffb347', shieldwall:'#c9a24a', battleShout:'#ff8a3d',
  bladestorm:'#ffd24a', charge:'#ffb347',
  multishot:'#8fe36a', pierceArrow:'#b6ff8a', freezeTrap:'#6fd4ff',
  rapidFire:'#ffe08a', backjump:'#8fe36a',
  backstab:'#c06bff', poisonBlade:'#7fdc5a', fanOfKnives:'#c06bff',
  metamorphosis:'#ff3b3b', shadowstep:'#9f7fff'
};

/* 魔兽头像图集索引（avatars.png 12 格） */
DATA.RACE_AVATAR  = { human:0, orc:1, undead:2, elf:3 };
DATA.CLASS_AVATAR = { warrior:4, mage:5, archer:6, assassin:7 };
/* 高清职业头像（avatarsHd 图集）：0=剑圣 1=恶魔猎手，未列出的职业用 CLASS_AVATAR */
DATA.AVATAR_HD = { warrior:0, assassin:1 };

DATA.MAX_LEVEL = 120;
/* 经验曲线：1~25 级沿用原版 100×lv^1.5；26 级起每级 ×2.4（25 级之后非常慢） */
DATA.EXP_TAIL_FROM = 26;
DATA.EXP_TAIL_MUL = 2.4;
DATA.EXP_GEOM_MUL = 1.08447;   // 30 级起：每 5 级 ×1.5（等价每级 ×1.08447）
DATA.expForLevel = (lv) => {
  if (lv < DATA.EXP_TAIL_FROM) return Math.floor(100 * Math.pow(lv, 1.5));
  if (lv < 30) {
    const base = Math.floor(100 * Math.pow(DATA.EXP_TAIL_FROM - 1, 1.5));
    return Math.round(base * Math.pow(DATA.EXP_TAIL_MUL, lv - (DATA.EXP_TAIL_FROM - 1)));
  }
  // 30~59：每级需求 = 上一级 × 1.08447（每 5 级 ×1.5）
  const b0 = Math.floor(100 * Math.pow(DATA.EXP_TAIL_FROM - 1, 1.5));
  const n29 = Math.round(b0 * Math.pow(DATA.EXP_TAIL_MUL, 29 - (DATA.EXP_TAIL_FROM - 1)));
  if (lv < 60) return Math.round(n29 * Math.pow(DATA.EXP_GEOM_MUL, lv - 29));

  /* 60~119：按「地狱难度挂机时长」定标
     60-70 每级 1 小时、70-80 每级 2 小时、80-90 每级 3 小时……每档 +1 小时。
     收益按每 10 级翻倍估算（I60 = 2.3M/分钟 的地狱实测收益）。 */
  const I60_HOUR = 2.3e6 * 60;            // 60 级地狱一小时收益 ≈ 1.38e8
  const band = Math.floor((lv - 60) / 10); // 0=60-69, 1=70-79 ...
  const hours = band + 1;                  // 每级需要的挂机小时数
  const income = I60_HOUR * Math.pow(2, band);
  const need = income * hours;
  const n59 = Math.round(n29 * Math.pow(DATA.EXP_GEOM_MUL, 30));   // 59→60 的需求，保证不倒退
  return Math.round(Math.max(n59, need));
};

/* ================= 天赋系统 ================= */
/* 9 个天赋等级（觉醒即「黑铁」，突破 9 次到「超神级」） */
DATA.TALENT_TIERS = [
  {key:'iron',     name:'黑铁',   color:'#8c8c8c'},
  {key:'bronze',   name:'青铜',   color:'#c07a3a'},
  {key:'silver',   name:'白银',   color:'#cfd6dd'},
  {key:'gold',     name:'黄金',   color:'#ffd24a'},
  {key:'platinum', name:'铂金',   color:'#9fe8ff'},
  {key:'diamond',  name:'钻石',   color:'#7ad4ff'},
  {key:'holy',     name:'圣级',   color:'#ffe9a8'},
  {key:'god',      name:'神级',   color:'#ff9a2e'},
  {key:'supergod', name:'超神级', color:'#ff3b3b'}
];
/* 突破门槛：30 / 40 / … / 120（共 10 个节点：觉醒 + 9 次突破） */
DATA.TALENT_GATES = [30, 40, 50, 60, 70, 80, 90, 100, 110, 120];

/* 4 个天赋：效果随「天赋等级」线性成长 */
DATA.TALENTS = {
  soulPoison: {
    key:'soulPoison', name:'灵魂之毒', color:'#7fdc5a',
    desc:'普攻命中后附加剧毒，每秒造成怪物总血量的百分比伤害。',
    per:{ poison:0.005, dur:1 },      // 每级 +0.5% 伤害、+1 秒
    base:{ poison:0.005, dur:10 }     // 初始：0.5% / 10 秒
  },
  recovery: {
    key:'recovery', name:'恢复之力', color:'#5fd45f',
    desc:'每秒恢复自身总血量的百分比生命。',
    per:{ regen:0.005 },
    base:{ regen:0.005 }
  },
  execute: {
    key:'execute', name:'绝杀之力', color:'#ff5a40',
    desc:'普攻与技能命中有概率直接斩杀目标。',
    per:{ exec:0.005 },
    base:{ exec:0.005 }
  },
  quake: {
    key:'quake', name:'裂地之力', color:'#ffb347',
    desc:'近战普攻命中后，向目标周围裂开冲击波，对附近其他敌人造成溅射伤害。仅限近战职业。',
    base:{ splash:0.30, radius:100 },
    per:{ splash:0.05, radius:5 },
    meleeOnly:true, exchangeOnly:true
  },
  revive: {
    key:'revive', name:'复活之力', color:'#c06bff',
    desc:'被击杀后有概率原地满血复活（冷却 60 秒）。',
    per:{ revive:0.005 },
    base:{ revive:0.005 }, revCd:60
  }
};
DATA.TALENT_ORDER = ['soulPoison', 'recovery', 'execute', 'revive'];

/* 第 5 个天赋「裂地之力」：不参与觉醒，只能由近战职业兑换获得（不可逆） */
DATA.TALENT_EXCHANGE = { gold: 5000000, crystal: 10 };

/* 突破消耗：等级越高越贵（stone 突破石 / crystal 源晶 / gold 金币） */
DATA.talentCost = (toLv) => {
  // toLv: 目标天赋等级 2..10
  const n = toLv - 1;
  return {
    stone:   Math.round(2 * Math.pow(1.75, n - 1)),
    crystal: Math.round(1 * Math.pow(1.70, n - 1)),
    gold:    Math.round(1000000 * Math.pow(2.15, n - 1))   // v218：×50
  };
};

/* BOSS 掉落新材料（概率极低，随难度微增） */
DATA.TALENT_DROP = { stone: 0.020, crystal: 0.010 };
/* 宠物缰绳：按难度给不同爆率（简单 1% / 困难 2% / 地狱 3%） */
DATA.PET_REIN_DROP = { normal: 0.01, hard: 0.02, hell: 0.03 };   // 宠物缰绳与源晶同爆率（再 ×难度系数）

/* ================= 七天签到 ================= */
/* 每天可领一次，共 7 天；同一天不能重复领 */
DATA.SIGNIN = {
  days: [
    { day:1, name:'100,000 金币',        sprite:'coin',      color:'#ffd24a', kind:'gold',  amount:100000 },
    { day:2, name:'强化石×100 + 保护券×10', sprite:'stone',  color:'#9aa0a6', kind:'mat',
      items:{ stone:100, protect:10 } },
    { day:3, name:'BOSS击杀凭证×1000（100 抽）', sprite:'bossToken', color:'#ff9a3c', kind:'mat',
      items:{ bossToken:1000 } },
    { day:4, name:'天赋突破石×1',        sprite:'talentStone', color:'#ffd24a', kind:'mat', items:{ talentStone:1 } },
    { day:5, name:'源晶×1',              sprite:'sourceCrystal', color:'#ff7ae0', kind:'mat', items:{ sourceCrystal:1 } },
    { day:6, name:'耐久光环（宠物）',     sprite:'pet2',      color:'#5fd45f', kind:'pet',  key:'endurance' },
    { day:7, name:'坐骑 · 幽灵战马',      sprite:'mount0',    color:'#c06bff', kind:'mount', key:'spectralhorse' }
  ]
};

/* ================= 装备图鉴（按地图收集 → 升级） ================= */
/* 每张地图 = 一本图鉴，6 个部位各收集过 1 件即算「集齐 1 套」。
   之后继续收集可升到 2 / 3 / 5 套，逐级给永久加成。 */
DATA.CODEX_SLOTS = ['weapon', 'helm', 'chest', 'legs', 'boots', 'neck'];
DATA.CODEX_STEPS = [
  { sets: 1,  cost: 1000000,  bonus: { hpPct:0.02, armorPct:0.01, atkPct:0.01, allPct:0.01 } },
  { sets: 2,  cost: 2000000,  bonus: { hpPct:0.02, armorPct:0.01, atkPct:0.01, allPct:0.01 } },
  { sets: 3,  cost: 3000000,  bonus: { hpPct:0.03, armorPct:0.02, atkPct:0.02, allPct:0.015 } },
  { sets: 5,  cost: 5000000,  bonus: { hpPct:0.04, armorPct:0.02, atkPct:0.02, allPct:0.02 } },
  { sets: 8,  cost: 10000000, bonus: { hpPct:0.05, armorPct:0.03, atkPct:0.03, allPct:0.02 } },
  { sets: 12, cost: 15000000, bonus: { hpPct:0.06, armorPct:0.04, atkPct:0.04, allPct:0.025 } },
  { sets: 15, cost: 20000000, bonus: { hpPct:0.07, armorPct:0.05, atkPct:0.05, allPct:0.03 } },
  { sets: 20, cost: 25000000, bonus: { hpPct:0.09, armorPct:0.06, atkPct:0.06, allPct:0.04 } }
];
/* 激活/升级金币：固定档位价，与地图等级无关 */
DATA.codexGold = (room, stepIdx) => {
  const st = DATA.CODEX_STEPS[stepIdx];
  return st ? st.cost : 0;
};
/* 物品等级 → 归属地图（取 lv 不大于 ilvl 的最高档） */
DATA.codexRoomOfIlvl = (ilvl) => {
  const rooms = DATA.ROOMS.filter(r => !r.daily && r.id <= 12);
  let best = null;
  for (const r of rooms) {
    if ((r.lv || 1) <= ilvl && (!best || r.lv > best.lv)) best = r;
  }
  return best || rooms[0] || null;
};
/* ================= 魂器系统 ================= */
/* 7 件魂器，各自专精一条属性；每件可升 10 阶，属性按阶线性放大 */
DATA.SOULS = [
  { key:'spear', name:'破晓枪', color:'#ffd24a', idx:0, stat:'atk',
    desc:'专精攻击，越阶越锋锐' },
  { key:'armilla', name:'浑天仪', color:'#6fe0b0', idx:1, stat:'hp',
    desc:'专精生命上限，扛伤更稳' },
  { key:'blade', name:'死灵刀', color:'#9a7fff', idx:2, stat:'critDmg',
    desc:'专精暴击伤害，越打越痛' },
  { key:'wood', name:'空桑之木', color:'#c88a5a', idx:3, stat:'as',
    desc:'专精攻击速度，出手更快' },
  { key:'vase', name:'流云瓶', color:'#8fe8ff', idx:4, stat:'armor',
    desc:'专精护甲，物理伤害减免' },
  { key:'feather', name:'孔雀翎', color:'#7fd4ff', idx:5, stat:'crit',
    desc:'专精暴击率，频繁出暴击' },
  { key:'scythe', name:'噬魂刃', color:'#9fe86a', idx:6, stat:'lifesteal',
    desc:'专精吸血，边打边回血' }
];
/* 每阶数值（第 1 阶 ~ 第 10 阶）：按专精给不同成长 */
DATA.SOUL_TIERS = 10;
/* 魂器每阶数值：Lv.1 就是「激活基础属性」，Lv.10 = 基础 × 2（线性过渡） */
DATA.SOUL_BASE = {
  atk: 0.10,        // 攻击力 +10% → 满阶 +20%
  hp: 0.15,         // 生命上限 +15% → +30%
  armor: 0.20,      // 护甲 +20% → +40%
  as: 0.25,         // 攻击速度 +25% → +50%
  crit: 0.05,       // 暴击率 +5% → +10%
  critDmg: 0.15,    // 暴击伤害 +15% → +30%
  lifesteal: 0.05   // 吸血 +5% → +10%
};
DATA.soulValue = (stat, lv) => {
  const base = DATA.SOUL_BASE[stat];
  if (!base) return 0;
  const n = Math.max(0, Math.min(DATA.SOUL_TIERS, lv));
  if (n <= 0) return 0;                                  // 未激活 = 0
  return +(base * (1 + (n - 1) / (DATA.SOUL_TIERS - 1))).toFixed(4);
};
/* 升到第 lv 阶的花费 */
DATA.soulCost = (lv) => ({
  ener: 3 + lv * 3,
  gold: Math.round(400000 * Math.pow(1.85, lv - 1))
});
/* BOSS 掉魂能 */
DATA.SOUL_DROP = 0.020;

/* ---------- 魂器获取方式 ---------- */
/* armilla 浑天仪：抽奖 0.5%（重复给魂能 10）
   blade   死灵刀：10 个魂器碎片合成
   其余 5 件：兑换码（后续签到等活动开放） */
DATA.SOUL_FRAGMENT_COST = 10;
/* 每件魂器用碎片合成需要多少个（所有魂器都可以合成） */
DATA.SOUL_CRAFT_COST = {
  blade: 10, armilla: 30, spear: 30, wood: 30, vase: 30, feather: 30, scythe: 30
};
DATA.SOUL_BY_LOTTERY = 'armilla';
DATA.SOUL_BY_FRAGMENT = 'blade';
/* 魂器碎片：按难度 1% / 2% / 3%（和宠物缰绳同一套规则） */
DATA.SOUL_SHARD_DROP = { normal: 0.01, hard: 0.02, hell: 0.03 };

/* 兑换码：5 件魂器 × 10 个，格式 SOL-XXX-XXXX */
DATA.SOUL_CODES = (function () {
  const LET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // 去掉易混淆的 I O 0 1
  const TAG = { spear:'SPR', wood:'WOD', vase:'VAS', feather:'FTH', scythe:'SCY' };
  const seen = new Set();
  const out = {};
  let seed = 20261130;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  ['spear','wood','vase','feather','scythe'].forEach(k => {
    const list = [];
    while (list.length < 10) {
      let seg = '';
      for (let j = 0; j < 4; j++) seg += LET[Math.floor(rnd() * LET.length)];
      const code = 'SOL-' + TAG[k] + '-' + seg;
      if (seen.has(code)) continue;
      seen.add(code);
      list.push(code);
    }
    out[k] = list;
  });
  return out;
})();
/* 码 → 魂器 key */
DATA.SOUL_CODE_MAP = (function () {
  const m = {};
  for (const k in DATA.SOUL_CODES) DATA.SOUL_CODES[k].forEach(c => { m[c] = k; });
  return m;
})();

/* ================= 世界 BOSS（每只每天 1 次，限时 90 秒） ================= */
DATA.WB_REQLV = 45;
/* 百分比类伤害（圣物削血 / 毒 / 切割）在世界BOSS身上按这个「参考血量」计算，
   否则 5% × 30000M = 15 亿，任何角色一击就能顶满伤害上限 */
DATA.WB_PCT_REF = 3000000000;
DATA.WB_TIME = 90;
/* 血量按「40s 打掉第三只」反推：DPS ≈ 攻击 40207 × 暴击期望 2.78 × 攻速 32.8 ≈ 367 万/秒
   boss3 护甲 10000 → 减伤 33.3% → 有效 DPS 244 万 → 98M 血量 ≈ 40 秒 */
DATA.WORLD_BOSSES = [
  { key:'wb1', name:'熔火领主', boss:'bossWb1', hp:50000000, atk:2500, armor:8000, cap:0, dps:0.06,
    color:'#ff7a3c', desc:'烈焰缠身，血量最薄的一只' },
  { key:'wb2', name:'深渊君主', boss:'bossWb2', hp:100000000, atk:3500, armor:20000, cap:0.05, dps:0.04,
    color:'#b45cff', desc:'深渊之力，攻防全面强化' },
  { key:'wb3', name:'虚空之影', boss:'bossWb3', hp:500000000, atk:4500, armor:50000, cap:0.05, dps:0.025,
    color:'#ff3b8a', desc:'虚空尽头，最厚血最硬甲' }
];
/* 世界 BOSS 本体现在走独立数值，不吃难度倍率 */
DATA.BOSSES.bossWb1 = { name:'熔火领主', title:'世界BOSS', hp:50000000, atk:2500, armor:8000, spd:1.05, r:46, exp:0, gold:[0,0], color:'#ff7a3c', worldBoss:true };
DATA.BOSSES.bossWb2 = { name:'深渊君主', title:'世界BOSS', hp:100000000, atk:3500, armor:20000, spd:1.10, r:50, exp:0, gold:[0,0], color:'#b45cff', worldBoss:true };
DATA.BOSSES.bossWb3 = { name:'虚空之影', title:'世界BOSS', hp:500000000, atk:4500, armor:50000, spd:1.15, r:54, exp:0, gold:[0,0], color:'#ff3b8a', worldBoss:true };

/* 每只世界BOSS 的技能参数（左突右撞 / 漫天火雨） */
DATA.WB_SKILLS = [
  { charge:{ first:20, cd:30, stun:1.5, dmgPct:0.20, range:1.0 },
    rain:  { first:10, cd:25, count:10, radius:62 } },
  { charge:{ first:10, cd:15, stun:2.0, dmgPct:0.20, range:1.7 },
    rain:  { first:3,  cd:7,  count:10, radius:62 } },
  { charge:{ first:20, cd:30, stun:1.5, dmgPct:0.20, range:1.0 },
    rain:  { first:10, cd:25, count:10, radius:62 } }
];

/* 击杀奖励（每只每天只能领一次，成功当天不再可进） */
DATA.WB_REWARD = [
  { sourceCrystal:1, gold:100000 },
  { talentStone:2 },
  { petRein:1, soulEner:1 }
];
/* 三张世界 BOSS 场景（只能从挑战入口进） */
DATA.WB_ROOMS = DATA.WORLD_BOSSES.map((b, i) => ({
  id: 201 + i, name: b.name, lv: 45, reqLv: 45,
  mons: 'skeleton', boss: b.boss, count: 0, elite: 0, bosses: 1,
  bg: '#1a1220', accent: b.color, desc: b.desc,
  wb: true, wbIdx: i
}));
DATA.WB_ROOMS.forEach(r => DATA.ROOMS.push(r));
