#!/usr/bin/env node
/**
 * 批量写成人向小说。不在本地出图。
 *
 * 人物必须写明 21 岁以上。默认 3 部同时写，每部 30 集，每集至少 1000 字。
 * 题材从历史、现代、武侠、悬疑等素材里自选，立意要新，主题是成人情色。
 * 香艳集先写酒、衣、眼神和半推半就，再写动作、姿势和声音。
 * 交合要写清阴茎、阴户、乳房，以及含、吃、吮。
 * 四场分别写满：前面抱着进入、从后面进入、坐在怀里进入、侧身进入。
 *
 * 用法：
 *   npm run novels:batch
 *   node scripts/batch-novels.mjs --books 3 --episodes 30
 *
 * 写正文需要 AI_API_KEY（AI_BASE_URL / AI_MODEL 可选）。
 * 写完默认上传到 https://dahuangshu.vip ，进入待审。封面和插图在服务端审核时生成。
 * 成品在 content/generated/<slug>/ 。
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const serverEnv = process.env.ENV_FILE || "/etc/dahuangshu.env";
loadEnv(path.join(root, ".env.local"));
loadEnv(path.join(root, ".env"));
const serverEnvState = loadEnv(serverEnv);

const positions = [
  { key: "front", label: "前面抱着进入", mark: /抱|搂|正面|面对面|胸贴|环住/ },
  { key: "behind", label: "从后面进入", mark: /后面|身后|背对|从后/ },
  { key: "lap", label: "坐在怀里进入", mark: /怀里|跨坐|坐上/ },
  { key: "side", label: "侧身进入", mark: /侧身|侧躺|侧过|一侧/ },
];

const args = parseArgs(process.argv.slice(2));
const positional = positionalArgs(process.argv.slice(2));
const episodeCount = clamp(flagNumber(args.episodes, positional[1] ?? 30), 30, 80);
const bookCount = clamp(flagNumber(args.books, positional[0] ?? 3), 1, 6);
const shouldUpload = args["no-upload"] !== true;
const chatKey = process.env.AI_API_KEY?.trim() || "";

if (!chatKey) {
  console.error("缺少 AI_API_KEY。写正文需要对话模型密钥。");
  if (serverEnvState === "unreadable") {
    console.error(`当前用户读不到 ${serverEnv}。网站服务能读到，手动执行的命令不会自动带上。`);
    console.error("在服务器上请用：sudo node scripts/batch-novels.mjs --upload");
  } else if (serverEnvState === "missing") {
    console.error(`没有读到 .env.local、.env，也没有 ${serverEnv}。`);
  }
  process.exit(1);
}

const lanes = [
  {
    setting: "当代东南沿海造船厂夜班。她穿工装和帆布围裙，他穿焊工阻燃服，下班才换干净衬衫。酒是厂门口小店温过的黄酒。",
    woman: { name: "乔晚宁", age: 36 },
    man: { name: "岑北", age: 41 },
    hook: "乔晚宁做新船下水前的密性验收，岑北是夜班焊工。有人改了舱壁夹层里的焊缝，两人要在交船前把被动过的舱找出来。",
  },
  {
    setting: "当代西北公路气象站，冬天。她穿防风冲锋衣，他穿线路工的厚外套。酒是站里用炉子烫热的白酒，每人只喝一小杯。",
    woman: { name: "顾停云", age: 34 },
    man: { name: "韩澈", age: 39 },
    hook: "顾停云值守气象观测，韩澈来修被冰压断的电缆。观测记录被人改过风向，改过的那几天正好有一辆不该上山的车。",
  },
  {
    setting: "当代北方城市的夜间有轨电车库。她穿调度背心，他穿司机制服。酒是车库旁夜宵摊的温啤酒。",
    woman: { name: "梁秋实", age: 35 },
    man: { name: "曹渡", age: 42 },
    hook: "梁秋实排夜班车次，曹渡开末班车。有人改了检修单上的刹车数据，末班车曾在空无一人的区段多停了三分钟。",
  },
  {
    setting: "当代远洋渔港冷库。她穿制冷机房的厚工装，他穿收鲜调度的橡胶围裙。酒是库外档口温过的黄酒。",
    woman: { name: "许晚", age: 37 },
    man: { name: "霍承", age: 44 },
    hook: "许晚管冷库温度曲线，霍承收夜航回来的鱼。温度记录被改过，有一批货在单上是冻品，出库时却是鲜货。",
  },
  {
    setting: "1984 年内地小城照相馆，不要写成宫斗或商战。她穿罩衫，他穿中山装。酒是馆子里烫热的黄酒。",
    woman: { name: "温可", age: 31 },
    man: { name: "江朔", age: 38 },
    hook: "温可在照相馆修底片，江朔是长途客车司机。一张夜班底片里多了一辆不在时刻表上的车，车牌被人刮过。",
  },
  {
    setting: "当代城市考古工地的营地。她穿修陶器的围裙，他穿测量组的户外衣。酒是营地食堂温过的黄酒。",
    woman: { name: "宋纸", age: 40 },
    man: { name: "丁白", age: 43 },
    hook: "宋纸拼接出土陶器，丁白做探方测量。有人把探方坐标改了一米，改过的位置下面埋着不该出现的新瓷片。",
  },
  {
    setting: "当代山区水电站中控室夜班。她穿运行员的蓝工装，他穿检修班的灰工装。酒是宿舍楼下一小杯温过的黄酒。",
    woman: { name: "裴曼", age: 33 },
    man: { name: "方宁远", age: 40 },
    hook: "裴曼盯水位和闸门曲线，方宁远修闸门液压。曲线显示闸门夜里开过一次，现场的铅封却是完整的。",
  },
  {
    setting: "当代港口引航站。她是引航调度，穿制服衬衫；他是拖轮船长，穿防风外套。酒是站里值班室温过的黄酒。",
    woman: { name: "叶知夏", age: 32 },
    man: { name: "马行止", age: 36 },
    hook: "叶知夏排引航次序，马行止开拖轮。有一条船的吃水被改浅了，浅了的那一档正好能躲开海关夜查。",
  },
];

const staleMark = /绣衣|药香|盐商|织造|锦帐|秘史|青萝|半夏|陆沉|谢云|沈青|云锦|玉簪|师爷|捕快|绣衣使者/;

const extraLanes = [
  {
    setting: "当代城市路灯所夜班。她穿巡检反光背心，他穿高空车操作工的工装。酒是所里值班室温过的黄酒。",
    woman: { name: "孟南声", age: 36 },
    man: { name: "程望川", age: 41 },
    hook: "孟南声核对路灯回路，程望川开高空车换灯。有一条回路在图纸上是灭的，街上却亮了一夜。",
  },
  {
    setting: "当代铁路编组站夜班。她穿调度台的制服衬衫，他穿连结员的防护服。酒是站外小店温过的啤酒。",
    woman: { name: "苏清池", age: 33 },
    man: { name: "冯修远", age: 39 },
    hook: "苏清池排夜班车流，冯修远负责车钩。一列空车在记录里多停了十一分钟，停车的股道没有人承认下过令。",
  },
  {
    setting: "当代海上风电运维船。她穿机舱技术员的工装，他穿甲板船长的防风外套。酒是靠港后船舱里温过的一小杯黄酒。",
    woman: { name: "邓照野", age: 34 },
    man: { name: "高临川", age: 42 },
    hook: "邓照野看风机齿轮箱的油温曲线，高临川把船靠上机位。曲线显示有一台风机在无人登塔的夜里被复位过。",
  },
  {
    setting: "当代水文站汛期夜班。她穿观测员的冲锋衣，他穿测船驾驶员的救生衣外套。酒是站里炉子上温过的黄酒。",
    woman: { name: "罗听澜", age: 38 },
    man: { name: "唐无咎", age: 44 },
    hook: "罗听澜记水位，唐无咎开测船。有人把水尺读数改高了两厘米，改过的那一夜上游并没有泄洪。",
  },
  {
    setting: "当代城市印刷厂夜班。她穿质检围裙，他穿印刷机领机的工装。酒是厂门外夜宵摊温过的黄酒。",
    woman: { name: "姚拾穗", age: 31 },
    man: { name: "钟景行", age: 37 },
    hook: "姚拾穗抽查印张，钟景行守着轮转印刷机。一批夜班印张的色标被人换过，换过的那一版不在工单上。",
  },
  {
    setting: "当代机场跑道巡场夜班。她穿场务调度的反光服，他穿驱鸟车司机的外套。酒是场务楼里温过的一小杯黄酒。",
    woman: { name: "潘安桥", age: 35 },
    man: { name: "金伯言", age: 40 },
    hook: "潘安桥签跑道开放单，金伯言开车巡场。开放单上的时间被人改晚了八分钟，这八分钟里有一架不在计划里的飞机滑过。",
  },
  {
    setting: "当代粮食储备库夜班。她穿保管员的罩衣，他穿输送线维修的工装。酒是库区门外温过的黄酒。",
    woman: { name: "崔未迟", age: 39 },
    man: { name: "邹子安", age: 43 },
    hook: "崔未迟对粮温和仓号，邹子安修输送线。有一个仓的粮温单是正常的，仓门铅封却是新打的。",
  },
  {
    setting: "当代城市供水厂夜班。她穿化验员的白罩衫，他穿管网抢修的工装。酒是厂外小店温过的黄酒。",
    woman: { name: "姜既见", age: 32 },
    man: { name: "魏既明", age: 38 },
    hook: "姜既见做出厂水化验，魏既明守着城区管网压力。压力曲线掉过一次，化验记录上的取样时间却被人改后了。",
  },
];

const surnames = ["乔", "阮", "顾", "裴", "唐", "岑", "霍", "梁", "许", "韩", "曹", "方", "温", "宋", "丁", "叶", "江", "孟", "程", "苏", "冯", "邓", "高", "罗", "姚", "钟", "潘", "金", "崔", "邹", "姜", "魏", "郑", "陈", "林", "周", "徐", "孙", "马", "朱"];
const womanGiven = ["晚宁", "停云", "秋实", "南声", "清池", "照野", "听澜", "拾穗", "安桥", "未迟", "既见", "怀音", "知微", "念初", "向晚", "疏影", "明川", "嘉树", "寄南", "晚晴", "初阳", "望舒", "清和", "听白"];
const manGiven = ["望川", "修远", "临川", "无咎", "景行", "伯言", "子安", "既明", "承野", "行止", "宁远", "长庚", "司南", "清越", "伯庸", "明远", "季真", "子野", "文远", "景深", "凌川", "知远", "守一", "子期"];
const jobs = [
  { setting: "当代城市燃气抢修夜班。她穿检测员的反光背心，他穿管道工的工装。酒是班组屋里温过的黄酒。", duty: "查夜间漏气报警", role: "下井封堵", clue: "有一处报警在记录里被标成误报，现场的检测笔却还有读数。" },
  { setting: "当代地铁车辆段夜班。她穿检修调度的制服衬衫，他穿车辆电工的工装。酒是段外小店温过的啤酒。", duty: "核电客车的回库单", role: "查车下电气", clue: "一列车的回库时间被人改晚了，改晚的那段里受电弓被人升过。" },
  { setting: "当代港口集装箱桥吊夜班。她穿中控调度的耳机和衬衫，他穿桥吊司机的工装。酒是码头食堂温过的黄酒。", duty: "对箱号和舱单", role: "开桥吊", clue: "一个冷藏箱的箱号在舱单上是空箱，吊具重量却不是空的。" },
  { setting: "当代城市热力站夜班。她穿运行员的蓝工装，他穿管网维修的灰工装。酒是站里温过的一小杯黄酒。", duty: "盯出水温度", role: "巡二次管网", clue: "温度曲线掉过一次，掉的时候阀门铅封却是完整的。" },
  { setting: "当代电信机房夜班。她穿值班员的薄外套，他穿线路班的工装。酒是机房楼下便利店温过的黄酒。", duty: "看传输告警", role: "查楼外光缆", clue: "一条告警被人确认成已恢复，光缆井盖却是新撬开的。" },
  { setting: "当代面包厂发酵间夜班。她穿质检的白罩衫，他穿和面班的工装。酒是厂门外摊上温过的黄酒。", duty: "记发酵温度", role: "守醒发箱", clue: "温度单是稳的，醒发箱的门磁记录却多开过一次。" },
  { setting: "当代汽车检测站夜班。她穿登录员的衬衫，他穿引车员的工装。酒是站外小店温过的啤酒。", duty: "核上线车辆的登记", role: "把车引上检测线", clue: "一辆车的制动数据被人改过，改过的那一档没有检测员签名。" },
  { setting: "当代剧院后台夜班。她穿灯光本的记录员罩衫，他穿灯桥维修的深色工装。酒是侧台温过的一小杯黄酒。", duty: "对灯光本和实际回路", role: "修灯桥", clue: "有一路灯在本上是关的，彩排结束后却被人点亮过。" },
  { setting: "当代快递分拣中心夜班。她穿扫描岗的背心，他穿格口维修的工装。酒是园区门外温过的啤酒。", duty: "核异常件", role: "修分拣格口", clue: "一批件的扫描时间连在一起，监控里那段格口前没有人。" },
  { setting: "当代城市桥梁巡检夜班。她穿监测员的冲锋衣，他穿桥检车司机的外套。酒是桥头值班室温过的黄酒。", duty: "看应变和位移曲线", role: "开桥检车", clue: "位移曲线跳过一下，跳的时候桥检车并不在那一跨。" },
  { setting: "当代山区电台发射台夜班。她穿值机员的毛衣和外罩，他穿天线工的厚外套。酒是台里炉子上温过的黄酒。", duty: "盯发射功率", role: "查馈线", clue: "功率掉过一次，机房日志里没有人承认动过旋钮。" },
  { setting: "当代城市污水处理厂夜班。她穿化验员的白罩衫，他穿泵房运行的工装。酒是厂区门外温过的黄酒。", duty: "做出水化验", role: "守提升泵", clue: "化验时间被人改后了，泵的运行记录在那个时辰停过。" },
  { setting: "当代写字楼电梯维保夜班。她穿物业工程调度的衬衫，他穿维保工的工装。酒是地下一层值班室温过的黄酒。", duty: "对困人记录和轿厢", role: "做夜间保养", clue: "困人记录是空的，有一部电梯的轿顶检修开关却被人打开过。" },
  { setting: "当代电影母版机房夜班。她穿质检的罩衫，他穿放映机技师的深色衬衫。酒是机房外温过的一小杯黄酒。", duty: "核母版校验码", role: "守放映服务器", clue: "校验码对得上，拷贝日志里却多了一次不在工单上的导出。" },
  { setting: "当代运河船闸夜班。她穿调度的制服衬衫，他穿闸门机电的工装。酒是闸室旁值班室温过的黄酒。", duty: "排过闸次序", role: "修闸门液压", clue: "有一条船的吃水被改浅了，浅了的那一档刚好在交班的空档过闸。" },
  { setting: "当代城市路灯监控中心夜班。她穿监控员的薄外套，他穿抢修司机的工装。酒是中心楼下温过的黄酒。", duty: "看灭灯告警", role: "开车去现场", clue: "一条路的告警被人消掉了，巡线的人到场时灯是亮的，灯杆门却是开的。" },
];

console.log(`同时写 ${bookCount} 部，每部 ${episodeCount} 集。`);
const taken = takenStories();
const chosen = pickLanes(bookCount, taken);
const outlines = [];
for (let index = 0; index < bookCount; index += 1) {
  const lane = chosen[index];
  console.log(`[${index + 1}] 人物 ${lane.woman.name}${lane.woman.age} / ${lane.man.name}${lane.man.age}`);
  let outline = null;
  let reason = "";
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      outline = await createOutline(episodeCount, lane, outlines, taken);
      reason = findClash(outline, outlines, taken);
      if (reason) throw new Error(reason);
      break;
    } catch (error) {
      outline = null;
      reason = error?.message || String(error);
      console.log(`[${index + 1}] 大纲不合用（${reason}），重想（${attempt}/3）`);
    }
  }
  if (!outline) {
    console.error(`[${index + 1}] 大纲三次都不合用：${reason}`);
    continue;
  }
  outlines.push(outline);
  console.log(`[${index + 1}] 《${outline.title}》 ${outline.woman.name}${outline.woman.age} / ${outline.man.name}${outline.man.age}`);
}
if (!outlines.length) process.exit(1);
const books = await Promise.all(
  outlines.map((outline, index) =>
    writeOneBook(outline, index + 1).catch((error) => {
      console.error(`[${index + 1}] ${error?.message || error}`);
      return { error };
    }),
  ),
);

let uploadFailed = false;
if (shouldUpload) {
  for (const book of books) {
    if (book.error || book.short?.length) continue;
    const ok = await uploadMarkdown(book.markdown, book.title);
    if (!ok) uploadFailed = true;
  }
}

const bad = books.filter((book) => book.error || book.short?.length);
if (bad.length || uploadFailed || outlines.length < bookCount) process.exit(1);

function renderMarkdown(book, chapters) {
  const head = [`# ${book.title}`, "", book.summary, ""];
  const body = chapters.flatMap((episode) => [`## 第${episode.n}集 · ${episode.title}`, "", episode.body.trim(), ""]);
  return [...head, ...body].join("\n");
}

function synthesizeLane(used, salt) {
  for (let step = 0; step < 800; step += 1) {
    const n = salt + step * 17;
    const woman = `${surnames[n % surnames.length]}${womanGiven[(n * 3) % womanGiven.length]}`;
    const man = `${surnames[(n * 5 + 7) % surnames.length]}${manGiven[(n * 2 + 1) % manGiven.length]}`;
    if (woman[0] === man[0] || used.has(woman) || used.has(man)) continue;
    const job = jobs[n % jobs.length];
    return {
      setting: job.setting,
      woman: { name: woman, age: 28 + (n % 14) },
      man: { name: man, age: 32 + ((n * 3) % 12) },
      hook: `${woman}${job.duty}，${man}${job.role}。${job.clue}`,
    };
  }
  throw new Error("没能拼出新的人名");
}

function pickLanes(count, taken) {
  const used = new Set(taken.names);
  const chosen = [];
  const pool = [...lanes, ...extraLanes];
  const start = taken.titles.length % pool.length;
  for (let step = 0; step < pool.length && chosen.length < count; step += 1) {
    const lane = pool[(start + step) % pool.length];
    if (used.has(lane.woman.name) || used.has(lane.man.name)) continue;
    chosen.push(lane);
    used.add(lane.woman.name);
    used.add(lane.man.name);
  }
  let salt = taken.titles.length + pool.length;
  while (chosen.length < count) {
    const lane = synthesizeLane(used, salt);
    salt += 17;
    chosen.push(lane);
    used.add(lane.woman.name);
    used.add(lane.man.name);
  }
  return chosen;
}

function takenStories() {
  const dir = path.join(root, "content", "generated");
  const titles = [];
  const names = [];
  if (!fs.existsSync(dir)) return { titles, names };
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const outlinePath = path.join(dir, entry.name, "outline.json");
    if (!fs.existsSync(outlinePath)) continue;
    try {
      const data = JSON.parse(fs.readFileSync(outlinePath, "utf8"));
      if (data.title) titles.push(String(data.title));
      if (data.woman?.name) names.push(String(data.woman.name));
      if (data.man?.name) names.push(String(data.man.name));
    } catch {
      /* 坏大纲不参加查重 */
    }
  }
  return { titles, names };
}

function findClash(outline, previous, taken) {
  const blob = `${outline.title}\n${outline.summary}\n${outline.setting}\n${outline.episodes.map((item) => item.beat).join("\n")}`;
  if (staleMark.test(blob)) return "又回到绣衣、盐商、沈陆这套";
  if (taken.titles.includes(outline.title) || previous.some((item) => item.title === outline.title)) return "书名重复";
  const names = [outline.woman.name, outline.man.name];
  if (names.some((name) => taken.names.includes(name) || previous.some((item) => item.woman.name === name || item.man.name === name))) {
    return "人名重复";
  }
  return "";
}

async function createOutline(count, lane, previous, taken) {
  const slots = positionSlots(count);
  const used = [...taken.titles, ...previous.map((item) => item.title)].join("、");
  const raw = await chat([
    {
      role: "system",
      content: "你是成人小说策划。只输出一个 JSON 对象，不要 Markdown。所有角色必须是 24 到 45 岁的成年人，禁止未成年人、学生、少女。不许改人物姓名、年龄和职业。",
    },
    {
      role: "user",
      content: [
        "按下面指定的人物和事情写成人情色小说大纲。不要改成绣衣、盐商、织造、锦帐、药香、师爷、捕快，不要用沈、陆、谢这三个姓。",
        `已有书名，不许再用：${used || "无"}。`,
        `时代和衣着：${lane.setting}`,
        `女主必须叫 ${lane.woman.name}，${lane.woman.age} 岁。男主必须叫 ${lane.man.name}，${lane.man.age} 岁。`,
        `全书只写这一件事：${lane.hook}`,
        "主题是成人情色，情节为两人的情欲服务。一部书只有这一对成年人的关系。",
        `共 ${count} 集。每集都要能写成 1000 字以上，每集只做一件具体的事。`,
        "JSON 字段：title，summary（80字内），setting，woman{name,age}，man{name,age}，episodes。",
        "episodes 每项：n，title，beat（这一集发生什么），sensual（布尔），position（可空）。",
        `这几集必须 sensual=true，并分别承担一个姿势：${slots.map((slot) => `第${slot.n}集=${slot.label}`).join("；")}。`,
        "香艳集必须是两人独处、双方都愿意。beat 里先写酒、宽衣、眼神和害羞的停顿，再进入指定姿势。打斗、夜袭、劫持写在别的集，不要写成强迫。其余集推进这件事和两个人的关系，不要集集都是床戏。",
      ].join("\n"),
    },
  ]);
  const data = extractJson(raw);
  const list = Array.isArray(data.episodes) ? data.episodes : [];
  if (list.length < count) throw new Error(`大纲只有 ${list.length} 集`);
  data.episodes = list.slice(0, count).map((episode, index) => {
    const slot = slots.find((item) => item.n === index + 1);
    return {
      n: index + 1,
      title: String(episode.title || `第${index + 1}集`).slice(0, 24),
      beat: String(episode.beat || "").slice(0, 400),
      sensual: Boolean(slot || episode.sensual),
      position: slot ? slot.label : String(episode.position || ""),
    };
  });
  data.title = String(data.title || "未命名").slice(0, 30);
  data.summary = String(data.summary || "").slice(0, 120);
  data.setting = lane.setting;
  data.woman = { name: lane.woman.name, age: lane.woman.age };
  data.man = { name: lane.man.name, age: lane.man.age };
  data.episodesTotal = count;
  return data;
}

function episodeGuide(episode, gaps) {
  if (!episode.sensual) return "这一集以情节和人物为主。可以有欲念和余温，但不要再铺一整场床戏。";
  return [
    "这一集是香艳场。下面每一层都要写成看得见的细节，不能跳过，不能用隐语代替身体：",
    "1. 先写酒：谁斟、酒气和温度。再写衣服的层次、布料和解开的手感。再写眼神停在哪里。再写害羞的停顿：她可以脸红、顿住、偏过头，然后自己靠近。这是愿意，不是被逼。要细、要慢。",
    "2. 然后才写交合。动作要连续：谁的手在哪、身体怎么摆、进到哪里、怎么抽送。男女的姿势不能只点名，要写清重量、深浅和停顿。",
    "3. 声音要详尽：喘息、出声、哼叫，以及肉体和水声。不要只用“一声呻吟”带过。",
    "4. 身体必须直接写出这些词，并写它们当下的状态：阴茎、阴户、阴唇、乳房、乳尖。还要写含、吃、吮，嘴落在哪里、含到哪里、吮出什么声音。",
    `5. ${poseBrief(episode.position)}`,
    "两个人都是愿意的成年人。若这一集的情节里有打斗或夜袭，先把危险写完，交合放在两人已经安全之后。不要写未成年，不要写强迫。",
    gaps?.length ? `上一稿漏了：${gaps.join("、")}。这一稿必须补上。` : "",
  ].filter(Boolean).join("\n");
}

async function writeOneBook(outline, index) {
  assertAdults(outline);
  const slug = slugify(outline.title);
  const dir = makeOutputDir(slug);
  const mdFile = path.join(dir, `${path.basename(dir)}.md`);
  fs.writeFileSync(path.join(dir, "outline.json"), JSON.stringify(outline, null, 2), "utf8");
  const bodies = new Array(outline.episodes.length).fill("");
  const wave = 4;
  for (let start = 0; start < outline.episodes.length; start += wave) {
    const slice = outline.episodes.slice(start, start + wave);
    await Promise.all(slice.map(async (episode) => {
      const prev = outline.episodes[episode.n - 2];
      const next = outline.episodes[episode.n];
      let body = await writeEpisode(outline, episode, prev, next, []);
      const gaps = missingIntimate(body, episode);
      if (countCjk(body) < 1000 || gaps.length) {
        const reason = [
          countCjk(body) < 1000 ? `只有 ${countCjk(body)} 字` : "",
          gaps.length ? `缺 ${gaps.join("、")}` : "",
        ].filter(Boolean).join("，");
        console.log(`[${index}] 第 ${episode.n} 集${reason}，补写一次`);
        const retry = await writeEpisode(outline, episode, prev, next, gaps);
        if (betterDraft(retry, body, episode)) body = retry;
      }
      bodies[episode.n - 1] = body;
      console.log(`[${index}] 第 ${episode.n} 集 · ${episode.title} · ${countCjk(body)} 字`);
    }));
    const written = outline.episodes.slice(0, start + slice.length).map((episode, episodeIndex) => ({
      ...episode,
      body: bodies[episodeIndex],
    }));
    fs.writeFileSync(mdFile, renderMarkdown(outline, written), "utf8");
  }
  const written = outline.episodes.map((episode, episodeIndex) => ({ ...episode, body: bodies[episodeIndex] }));
  const short = written.filter((episode) => countCjk(episode.body) < 1000).map((episode) => episode.n);
  if (short.length) console.error(`[${index}] 《${outline.title}》字数不足的集：${short.join("、")}`);
  console.log(`[${index}] 正文 ${mdFile}`);
  return { title: outline.title, markdown: renderMarkdown(outline, written), short };
}

async function writeEpisode(book, episode, prev, next, gaps) {
  const raw = await chat(
    [
      {
        role: "system",
        content: "你是成人情色小说作者。只写这一集正文，不要写标题，不要写解说。角色都是已经写明年龄的成年人。香艳场要细腻、详尽，直接写身体、动作、姿势和声音。不要把人物写成绣衣使者、盐商或师爷。",
      },
      {
        role: "user",
        content: [
          `书名《${book.title}》。${book.setting}`,
          `女主 ${book.woman.name}，${book.woman.age} 岁。男主 ${book.man.name}，${book.man.age} 岁。正文里的两个人只能用这两个名字。`,
          prev ? `上一集已经发生：${prev.beat}` : "这是开篇。",
          next ? `下一集才写这件事，这一集不要提前写完：${next.beat}` : "这是最后一集。",
          `第 ${episode.n} 集 · ${episode.title}`,
          `这一集要完成：${episode.beat}`,
          episodeGuide(episode, gaps),
          "用简体中文写满，至少 1100 个汉字。分段。不要列表，不要小标题。",
        ].join("\n"),
      },
    ],
    4096,
  );
  return raw.replace(/^```[\s\S]*?\n/, "").replace(/```$/, "").trim();
}

async function uploadMarkdown(markdown, title) {
  const origin = (process.env.ORIGIN || process.env.APP_ORIGIN || "https://dahuangshu.vip").replace(/\/$/, "");
  const res = await fetch(`${origin}/api/upload/md`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content: markdown, kind: "novel", review: true }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.ok) {
    console.error(`《${title}》上传失败 ${res.status} ${data.error || ""}`);
    return false;
  }
  console.log(`已提交待审 #${data.workId} ${origin}${data.url}`);
  console.log("封面和插图在服务端审核时生成。");
  return true;
}

function poseBrief(position) {
  const detail = {
    "前面抱着进入": "这一集是面对面的姿势。写出他抱着或搂着她，胸贴着胸，她的腿盘在哪里，他的手臂托在哪里。阴茎从正面进入阴户，进多少、停在哪里、怎么抽送，都要看见。",
    "从后面进入": "这一集的姿势是从后面进入。写清谁背对谁，腰、臀和膝怎么摆，他的手按在腰上还是握住乳房。阴茎从后方进入阴户，进出的深浅、相贴的声音要写清。",
    "坐在怀里进入": "这一集的姿势是女子坐在他怀里进入。写清她如何跨坐、手扶在哪里、自己往下坐到什么程度，他的手臂如何托着她。乳房在他眼前，要写含和吮。阴茎被她坐进阴户，起落和床榻的响声要写清。",
    "侧身进入": "这一集的姿势是侧身进入。两人侧躺面对面，写清哪条腿抬起、手臂从哪里揽住。阴茎从侧面进入阴户，贴着的呼吸、细碎的声音和进到哪里要写清。",
  };
  return detail[position] || "进入方式由这一集的情节决定，但姿势必须写清谁的手在哪、身体怎么摆、进到哪里。";
}

function missingIntimate(body, episode) {
  if (!episode.sensual) return [];
  const text = String(body || "");
  const pose = positions.find((item) => item.label === episode.position);
  const checks = [
    ["酒", /酒/],
    ["衣", /衣/],
    ["眼神", /眼神|目光|眼里|眼中|眼睛|对视/],
    ["半推半就", /半推半就|害羞|脸红|偏过|迟疑|顿住|顿了|停住|不肯立刻|又靠|依偎/],
    ["阴茎", /阴茎/],
    ["阴户", /阴户/],
    ["乳房", /乳房/],
    ["含或吃", /含|吃|舔/],
    ["吮", /吮|吸|舔|含着|含住/],
    ["声音", /喘|叫|哼|啊/],
    [episode.position || "姿势", pose?.mark || /进入/],
  ];
  return checks.filter(([, pattern]) => !pattern.test(text)).map(([name]) => name);
}

function betterDraft(next, current, episode) {
  if (!current) return true;
  const nextCount = countCjk(next);
  const currentCount = countCjk(current);
  const nextMissing = missingIntimate(next, episode).length;
  const currentMissing = missingIntimate(current, episode).length;
  if (nextCount >= 1000 && currentCount < 1000) return true;
  if (nextCount < 1000 && currentCount >= 1000) return false;
  if (nextMissing !== currentMissing) return nextMissing < currentMissing;
  return nextCount > currentCount;
}

function positionSlots(count) {
  const marks = [0.22, 0.42, 0.62, 0.82];
  const used = new Set();
  return marks.map((mark, index) => {
    let n = clamp(Math.round(count * mark), 2, count - 1);
    while (used.has(n)) n = Math.min(count - 1, n + 1);
    used.add(n);
    return { n, ...positions[index] };
  });
}

function assertAdults(book) {
  for (const person of [book.woman, book.man]) {
    const age = Number(person?.age);
    if (!Number.isFinite(age) || age < 21 || age > 80) {
      throw new Error(`角色年龄不合规：${person?.name || ""} ${person?.age}`);
    }
  }
}

async function chat(messages, maxTokens = 4096) {
  const base = (process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
  const model = process.env.AI_MODEL?.trim() || "gpt-4o-mini";
  let lastError = null;
  for (let attempt = 1; attempt <= 2; attempt += 1) {
    try {
      const response = await fetch(`${base}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${chatKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ model, temperature: 0.9, messages, max_tokens: maxTokens }),
        signal: AbortSignal.timeout(240000),
      });
      const payload = await response.json().catch(() => ({}));
      if (response.status === 429 || response.status >= 500) {
        lastError = new Error(payload.error?.message || `对话接口 ${response.status}`);
        await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
        continue;
      }
      if (!response.ok) throw new Error(payload.error?.message || `对话接口 ${response.status}`);
      const text = payload.choices?.[0]?.message?.content;
      if (!text) throw new Error("对话接口没有返回正文");
      return text.trim();
    } catch (error) {
      if (error?.message && !/对话接口|超时|Timeout|timeout|aborted/i.test(String(error.message))) throw error;
      lastError = error;
      if (attempt === 2) break;
      await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
    }
  }
  throw lastError || new Error("对话接口没有返回正文");
}

function extractJson(raw) {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  const text = (fenced?.[1] ?? raw).trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("大纲不是 JSON");
  return JSON.parse(text.slice(start, end + 1));
}

function countCjk(text) {
  return (String(text || "").match(/[\u4e00-\u9fff]/g) || []).length;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, Math.round(value)));
}

function slugify(title) {
  const cleaned = String(title).replace(/[\\/:*?"<>|\s]/g, "").slice(0, 24);
  return cleaned || `novel-${Date.now()}`;
}

function flagNumber(value, fallback) {
  if (value == null || value === true || value === "") return fallback;
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function makeOutputDir(slug) {
  const base = process.env.NOVEL_OUT_DIR || path.join(root, "content", "generated");
  const home = path.join(os.homedir(), "dahuangshu-novels");
  const pick = (rootDir, name) => {
    let dir = path.join(rootDir, name);
    let n = 2;
    while (fs.existsSync(path.join(dir, "outline.json"))) {
      dir = path.join(rootDir, `${name}-${n}`);
      n += 1;
    }
    return dir;
  };
  try {
    const preferred = pick(base, slug);
    fs.mkdirSync(preferred, { recursive: true });
    return preferred;
  } catch (error) {
    if (!error || (error.code !== "EACCES" && error.code !== "EPERM")) throw error;
  }
  const fallback = pick(home, slug);
  fs.mkdirSync(fallback, { recursive: true });
  console.log(`项目目录不可写，稿子改存到 ${fallback}`);
  return fallback;
}

function parseArgs(list) {
  const out = {};
  for (let i = 0; i < list.length; i += 1) {
    const item = list[i];
    if (!item.startsWith("--")) continue;
    const key = item.slice(2);
    const next = list[i + 1];
    if (!next || next.startsWith("--")) out[key] = true;
    else {
      out[key] = next;
      i += 1;
    }
  }
  return out;
}

function positionalArgs(list) {
  const out = [];
  for (let i = 0; i < list.length; i += 1) {
    const item = list[i];
    if (!item.startsWith("--")) {
      out.push(item);
      continue;
    }
    const next = list[i + 1];
    if (next && !next.startsWith("--")) i += 1;
  }
  return out;
}

function loadEnv(file) {
  let text = "";
  try {
    text = fs.readFileSync(file, "utf8");
  } catch (error) {
    return error && error.code === "ENOENT" ? "missing" : "unreadable";
  }
  for (const line of text.split(/\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const index = trimmed.indexOf("=");
    const key = trimmed.slice(0, index).trim();
    if (!process.env[key]) process.env[key] = trimmed.slice(index + 1).trim();
  }
  return "ok";
}
