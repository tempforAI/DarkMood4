# 序章「不归谷」（prologue）—— 撰写者设计稿

> 依据 docs/STORY_BIBLE.md §1～§6（序章）、§10、§11、§12。本文件只扩写，不改动圣经已定的事实；与圣经的细节偏差见 §6。
> 章节 id `prologue`，next `ch1`，入口 `prologue_start`。所有标签、证据、游戏、探索 id 以 `prologue_` 开头。
> 序章没有命案、没有坏结局、没有 `@checkpoint`。只有一次 `@freetime 1`（久住导览与自由行动之后、19:00 晚宴之前；杜鹃广播尚未发生）。

---

## 1. 分钟级时间线（2008 年 9 月 19 日 周五）

| 时刻 | 事件 | 标签 |
|---|---|---|
| 13:20 | 酒店面包车（蜂谷开）从山下的鹃川口站出发。车上：律、小夜、吉良、有坂、柏木 | prologue_start |
| 13:52 | 驶进**鹃川隧道**（约 600 米，昭和初年的老隧道，渗水）。律给小夜看杜鹃的信（自动获得 `prologue_letter`、`prologue_clipping`）。小夜：「……律君，又是一座孤岛呢～」律：「这次是一座监狱。」蜂谷讲粗话笑话；柏木酒气；吉良拍隧道，翻剪报本；有坂推眼镜 | prologue_van |
| 14:00 | 正门。雨开始下。老樟树、红砖。黑须拄拐大笑「欢迎入狱！」久住立正敬礼。鬼塚在樟树下抽烟。蜂谷开锁、进门、上锁（门卫室出入记录） | prologue_arrive |
| 14:10 | 前台：久住按「预约表」分房（预约表一个月前由「老板的事务所」传真来；黑须含糊：「我只交代过要热闹」）。律在预约表上看见御堂、城之内、江间的名字（他出发前调过当年的判决书） | prologue_checkin |
| 14:20 | 圆城从鹃川寺步行到达（雨伞、念珠、长袖） | prologue_checkin |
| 14:25 | 中央看守所：雏站在柱子下踮脚拨杜鹃钟的分针。「是我哥哥做的。它总是慢。」吉良：「鸣泷……？」 | prologue_rotunda |
| 14:30～16:10 | **导览（久住，必经）`@explore prologue_tour`** 见 §2 | prologue_s_* / prologue_t_* |
| 16:10～16:40 | **刑场（必经）`@explore prologue_gallows`**：久住用自己的钥匙开院门 | prologue_g_* |
| 16:40 | 教诲堂：圆城在佛坛前站了很久，众人先走，他没动 | prologue_chapel |
| 16:50 | 资料室：执行记录簿「2003 年 9 月 24 日 9 时 33 分」。久住：「当日执行担当刑务官三名。其中一名，是本人。」（自动获得 `prologue_ledger`）放送室门「锁坏了」 | prologue_archive |
| 17:00～18:30 | **自由行动 `@explore prologue_free`**（和 11 个人各说一次话）→ **`@freetime 1`** | prologue_f_* / prologue_p_* |
| 18:50 | 律回 1-01 换湿衬衫，把笔记本塞到枕头下——枕头下什么也没有。小夜来敲门 | prologue_1850 |
| 18:55 | 蜂谷离席去锁正门；19:00 大门、小门上锁，钥匙随身 | （晚宴中提及） |
| 19:00 | 晚宴（食堂）。黑须致辞（拐杖、「我这张嘴，死了都闭不上」）。吉良翻剪报本，众人互相认出：审判长、检察官、鉴定人、辩护人、刑警、证人、教诲师、按按钮的刑务官、死刑犯的妹妹。气氛凝固 | prologue_dinner |
| 19:30 | 黑须宣布明晚 22:00「执行体验」：踏板上挂假人，三人同时按按钮；**明天下午抽签**选三人。城之内冷笑，鬼塚骂人，御堂离席（19:40） | prologue_dinner |
| 19:00～20:30 | 前台无人（久住在食堂上菜）。人人都离过席：蜂谷锁门、鬼塚出去抽烟两次、柏木回房拿酒、有坂去洗手间、吉良到处拍、城之内出去找信号、江间和小夜在厨房、雏端菜、圆城去教诲堂晚课、黑须回所长室拿白兰地、律也离开过一次 | prologue_dinner |
| 20:30 | 久住回前台「夜间点检」，发现**一舍的备用钥匙串挂在了二舍的钩子上**，他挂回原处，没声张（21:15 才说） | prologue_dinner |
| 20:50 | 黑须在前台给东京打完最后一通外线电话（与电视台敲定执行体验的采访）——**打得通**（`prologue_lastcall`） | prologue_dinner |
| 20:58 | 黑须回到食堂第二次干杯，吉良连拍 | prologue_dinner |
| **21:00:00** | 三声布谷（`@se cuckoo`）。喇叭里，合成的声音：「判决。」律冲出食堂（久住随后），**21:02 到放送室：屋里没有人**，笔记本电脑（锁屏）连在调音台外部输入上，卡座空着，指针随声音跳。律在空房间里听完：规则、杜鹃之歌、十四人的番号与罪状、「番号卡置于各位枕下」「本日二十三时，中央看守所，开庭」「每夜零时，本庭点名」 | prologue_broadcast |
| 21:06 | 前台墙上贴着打印的「判决书」式告示（规则＋杜鹃之歌）。自动获得 `prologue_rules`、`prologue_song`、`prologue_broadcast`、`prologue_laptop`；`@set cuckoo_rules` | prologue_notice |
| 21:07 | 食堂：众人反应。黑须拒绝报警（「开业前一天叫警察？报纸怎么写！」），城之内附和，鬼塚「我就是警察」 | prologue_notice |
| 21:10 | 律回 1-01：**番号卡压在笔记本的上面**（`prologue_card`、`prologue_pillow`） | prologue_cards |
| 21:15 | 众人带着卡回到中央看守所。久住说出 20:30 的备用钥匙（`prologue_sparekeys`）。各人的卡（`prologue_cards`） | prologue_cards |
| 21:20 | 黑须回所长室，从窗口看见前庭里「一道光，一晃一晃的」 | （21:45 他自己说） |
| 21:30 | 众人在食堂，吵 | prologue_collapse |
| **21:40** | 南方一声闷响（`@shake`），停电（`@se powerdown`）。蜂谷冲去锅炉房，21:43 发电机启动（`@se generator`），灯半亮 | prologue_collapse |
| 21:45 | 黑须拿起前台电话：没有声音。黑须：「九点二十分我看见前庭有光——是外面的人！」（`prologue_light`） | prologue_collapse |
| 21:50 | 律、久住、蜂谷冒雨到门卫室：外墙接线箱的箱门开着，线被剪断，**剪口铜芯发亮**。正门锁着；门卫室出入记录（`prologue_cutline`、`prologue_gatelog`） | prologue_gatehouse |
| 22:10 | 蜂谷开锁，开面包车载律、鬼塚到隧道北口，开进去：南口被泥石和断木封死。没有火药味（鬼塚），石头上长着青苔；蜂谷：「山上本来就有裂缝，去年梅雨塌过一回小的」（`prologue_collapse`） | prologue_tunnel |
| 22:40 | 返回，正门上锁。暴雨（`@weather storm`） | prologue_tunnel |
| **23:00** | **教学审判**（中央看守所）。十四把椅子的椅背上，不知何时贴上了称呼番号。见 §4 | prologue_trial |
| 23:52～23:58 | 律提出约定（23:52）。雏起身：「……钟又慢了。」踮脚把分针推到十二。小门弹开，木杜鹃叫了第一声——喇叭里三声布谷——「可以。」（`@set pact`）钟里的杜鹃一直叫到十二下 | prologue_pact |
| 23:59 | 散会，各回各舍 | prologue_pact |
| **0:00** | 点名广播（一舍的四个番号；每念一个停两秒，**不等任何人回答**就念下一个） | prologue_rollcall |
| 0:05 | 一舍走廊，律与小夜。小夜：「律君，这个人……在等我们替他做完一件事。」雨声 → `@chapterend` | prologue_rollcall |

---

## 2. 导览（久住，必经）

### 2.1 `@explore prologue_tour`（mode free，雨）—— 管理栋、中央看守所、舍房、五舍、浴场、锅炉房、中庭

`done.need`（11 个旗标）：

| 场所 | 调查点 / 人物 | 内容（伏笔） | 旗标 / 证据 |
|---|---|---|---|
| front_desk 前台 | key_board 钥匙板 | 每间牢房两把钥匙：一把给客人、一把挂在这里；刑场院门的钥匙只有久住和黑须有，蜂谷有一把备用；前台夜里不一定有人 | prologue_f_keys、`prologue_keyboard` |
| | phone 黑色电话 | 「谷里没有手机信号。这里连狗都打不通电话。」只有这一条外线 | prologue_f_phone |
| | chart 组织图 / clock 挂钟 | 挂钟是电钟，准；看守所里那座布谷鸟钟不准 | — |
| | 人物 久住 | 规章式的入住说明 | — |
| rotunda 中央看守所 | clock 杜鹃钟 | 胡桃木屋形，钟摆上刻着一朵小雏菊；整点叫几下报几点，半点一下；每天慢三四分钟 | prologue_f_clock、`prologue_cuckoo_clock` |
| | dome 木穹顶 | 久住：「穹顶是木结构。看守所内，禁止明火。烟也不行。」（看鬼塚） | prologue_f_dome、`prologue_dome` |
| | speaker 喇叭 / gates 铁栅门 / chairs 椅子圈 | 喇叭连着放送室；五道铁栅门；黑须摆的「监狱法庭」椅子圈（此时椅背空白） | — |
| | 人物 雏 / 御堂 | 雏：哥哥的钟；御堂坐在轮椅上看钟，一言不发 | — |
| watch_desk 看守台 | railing 栏杆 | 久住：「从这里能看见每一条走廊。看守不睡觉。」 | prologue_f_watch、`prologue_watch` |
| | baton_hook / log | 旧警棍挂在钩上；2004 年最后一本值班日志 | — |
| cellblock 一舍走廊 | cells_left / end_window / catwalk | 窥视孔与送饭口；尽头高窗外的木百叶窗；二楼铁走廊 | — |
| | 人物 吉良 / 有坂 | 吉良拍照、翻剪报本；有坂摸铁门，推眼镜 | — |
| cell 一舍一号（律的房间） | latch 门闩 | 久住示范：从里面闩上，外面用钥匙也打不开 | prologue_f_latch、`prologue_latch` |
| | desk 桌上的手电 | 每间客房一支手电——山里常停电 | — |
| | marks / pillow / window | 墙上的「正」字；枕头；铁栅小窗 | — |
| | 人物 小夜 | 「律君的房间和我的房间只隔一面墙～」 | — |
| solitary 四舍二楼·独居房 | door 铁门 | 门只能从外面锁；里面没有门闩，没有把手 | prologue_f_solitary、`prologue_solitary` |
| | lamp / window | 昼夜不灭的小灯；一线窗 | — |
| workshop 木工场 | ledger 工具借用簿 | 借出、归还、签名；工具架上每件工具下画着轮廓（锥子、凿子） | prologue_f_tools、`prologue_toolbook` |
| | photo 「优秀作品」照片 | 照片里正是那座杜鹃钟 | — |
| | 人物 有坂 | 讲班上的「自由研究」 | — |
| punish_corridor 惩罚房走廊 | bolt2 铁闩 / slot2 送饭口 | 门从走廊一侧闩上 | — |
| | 人物 柏木 | 闷，喝一口酒 | — |
| punish_cell 惩罚房 | lightwell 采光井 | 久住：「采光井通到地面。下大雨的时候……」停住，不说了 | prologue_f_lightwell、`prologue_lightwell` |
| | walls 墙 | 隔音：门一关，外面什么也听不见 | — |
| | 人物 江间 | 量了一下：「两米乘两米四，天花板二米六。」 | — |
| bath 浴场 | plug_hook 塞子 | 女浴大浴池的塞子是带铁链的橡胶塞，用完挂回钩上 | prologue_f_bath |
| | tub / taps | — | — |
| boiler_room 锅炉房 | generator 发电机 | 蜂谷：「满箱三十升，一小时烧六升，五个钟头。」 | prologue_f_generator、`prologue_generator` |
| | log_board 巡视日志 / rain_gauge 雨量计 | 每小时记一次雨量与油位 | — |
| | 人物 蜂谷 | 扳手不离身 | — |
| courtyard 中庭 | gallows_gate 刑场院门 / lightwell 采光井格栅 / drain 排水沟 | 采光井格栅比地面低；排水沟分流 | — |
| | 人物 鬼塚 / 圆城 | 鬼塚在屋檐下抽烟；圆城夏天也穿长袖 | — |

### 2.2 `@explore prologue_gallows`（必经，阴郁的高潮，`@bgm gallows`）

`done.need`（7 个旗标）：

| 场所 | 调查点 / 人物 | 内容 | 旗标 / 证据 |
|---|---|---|---|
| kyokai_room 教诲室 | altar / chairs / curtain | 死刑囚最后听经的地方；两把椅子。圆城：「我坐的是这一把。」 | prologue_f_kyokai |
| execution_room 执行室 | trapdoor 踏板 | 1.1 米见方、落差 2.6 米；蜂谷：「这个机关我修过。」底下有检修插销 | prologue_f_trapdoor、`prologue_trapdoor` |
| | noose 绞索 | 久住：「刑务官结。这种结只有我们会打，解开很难。」 | prologue_f_knot、`prologue_knot` |
| | stairs 十三级 / ring 铁环 | — | — |
| button_room 按钮室 | buttons 三个按钮 | 「三个人同时按，谁也不知道哪一个是真的。是为了让人睡得着觉。」久住的白手套在发抖 | prologue_f_buttons、`prologue_buttons` |
| | panel 配电箱 | 电磁锁的配电箱 | — |
| viewing_room 立会室 | glass 玻璃与帘子 | 御堂在轮椅上，一言不发 | prologue_f_viewing |
| gallows_basement 地下室 | exit_door 搬出口 | 「从里面上闩，一年开不了一次。」久住拉开门闩（很涩） | prologue_f_exit、`prologue_exit` |
| | coffin 白木棺 / drain | — | — |
| back_alley 后巷 | mud 红土 | 没铺路面，红土，沿内墙通到厨房后院（约 60 米）；小夜的鞋沾了红泥 | prologue_f_redclay、`prologue_redclay` |

### 2.3 `@explore prologue_free`（自由行动 17:00～18:30）

`done.need`：和雏、黑须、鬼塚、城之内、江间、吉良、御堂、柏木、圆城、有坂、蜂谷各说一次话（`prologue_m_*`）。小夜、久住可选。
场所：rotunda、front_desk、dining、kitchen、director_room、visiting_room、courtyard、front_gate、chapel、archive、boiler_room。
要点：黑须的「执行体验」海报（所长室）；城之内在食堂看文件；江间和小夜在厨房（「盐四克」）；厨房的面粉袋、后门与柴堆；
圆城在教诲堂；吉良在资料室翻旧档案；御堂在面会室隔着玻璃；鬼塚在樟树下；柏木在中庭屋檐下喝酒；有坂在食堂给学生写明信片（寄不出去）；
蜂谷在锅炉房（扳手）。前庭的门卫室外墙上有灰色的电话接线箱（为 21:50 铺垫）。

---

## 3. 证据表

| id | 名称 | 图标 | 获得 | 用途 |
|---|---|---|---|---|
| prologue_letter | 杜鹃的信 | letter | 开头自动 | 终章（固定 id） |
| prologue_clipping | 报纸的复印件 | note | 开头自动 | — |
| prologue_keyboard | 前台的钥匙板 | key | 导览 | 序章审判干扰项；第一章（院门钥匙） |
| prologue_cuckoo_clock | 杜鹃钟 | cuckoo_clock | 导览 | 终章 |
| prologue_dome | 木穹顶（禁止明火） | fire | 导览 | 第四章 |
| prologue_watch | 看守台 | baton | 导览 | 第二章 |
| prologue_latch | 客房的门闩与手电 | door | 导览 | 序章审判干扰项；第二章 |
| prologue_solitary | 独居房 | cage | 导览 | 各章收监 |
| prologue_toolbook | 木工场的工具借用簿 | book | 导览 | 第四章 |
| prologue_lightwell | 惩罚房的采光井 | window | 导览 | 第三章 |
| prologue_generator | 柴油发电机 | fuel | 导览 | 第四章 |
| prologue_trapdoor | 踏板与检修插销 | lever | 刑场 | 第一章、终章 |
| prologue_knot | 刑务官结 | noose | 刑场 | 第一章 |
| prologue_buttons | 三个按钮 | buttons | 刑场 | 第一章、终章 |
| prologue_exit | 搬出口 | door | 刑场 | 第一章、终章 |
| prologue_redclay | 后巷的红土 | mud | 刑场 | 第一章 |
| prologue_ledger | 执行记录簿 | book | 资料室（自动） | 终章 |
| prologue_experience | 执行体验 | testimony | 晚宴 | 第一章 |
| prologue_lastcall | 最后一通外线电话 | phone | 晚宴 20:50 | 审判 |
| prologue_broadcast | 杜鹃的广播 | radio | 21:06 | 审判（present 正解） |
| prologue_laptop | 放送室的笔记本电脑 | laptop | 21:06 | 审判（debate 正解）；终章 |
| prologue_rules | 杜鹃的规则（告示） | note | 21:06 自动 | 各章（固定 id） |
| prologue_song | 杜鹃之歌 | note | 21:06 自动 | 各章 |
| prologue_card | 律的称呼番号卡 | numcard | 21:10 自动 | 终章（固定 id） |
| prologue_pillow | 枕头下的笔记本 | testimony | 21:10 | 审判（debate 正解） |
| prologue_cards | 众人的称呼番号卡 | numcard | 21:15 | 审判 |
| prologue_sparekeys | 挂错的备用钥匙 | key | 21:15 | 审判 |
| prologue_light | 黑须看见的光 | testimony | 21:45 | 审判 |
| prologue_cutline | 被剪断的电话线 | cable | 21:50 | 审判 |
| prologue_gatelog | 正门出入记录 | logbook | 21:50 | 审判（compare 左栏） |
| prologue_collapse | 隧道的塌方 | testimony | 22:20 | 审判 |
| prologue_photos | 吉良的连拍（晚宴） | camera | 审判中（吉良交出） | frames |

番号与罪状（照圣经 §4）：一舍一号 律「你也曾让无辜的人走上十三级台阶」、一舍二号 小夜「你也曾以审判之名，设下一座孤岛」、一舍三号 吉良「你给一个活人起了一个鬼的名字」、
一舍四号 有坂「你看见了你被告诉要看见的东西」、二舍一号 御堂「你判了，然后你选择不看」、二舍五号 江间「你在报告上改了一个字」、二舍六号 城之内「你把一张纸锁进了柜子」、
二舍七号 柏木「你放弃了一个证人」、三舍八号 鬼塚「你用二十三天，造了一个凶手」、三舍九号 雏「你也按下了按钮」、三舍十号 圆城「你为他念了最后一段经」、
所长室 黑须「你把一个人的死，卖了两次」、宿直 久住「你按下了按钮，五年来每晚都在洗手」、锅炉 蜂谷「你用一句谎话，换了三个月的刑期」。

---

## 4. 教学审判（23:00 中央看守所）

开场：椅背上贴着番号（谁贴的不知道）。杜鹃钟 23:01 叫了十一下（慢一点点）。黑须认定是吉良的噱头；鬼塚认定是雏（「死刑犯的妹妹，复仇」）。小夜讲【审理须知】（证言交锋、出示证据、调书对照、录像逐帧、时刻表、推理回廊、信念与提示）。

| # | 游戏 | 错误说法 | 正解 |
|---|---|---|---|
| 1 | debate `prologue_g1` | 黑须：「吉良塞进卡座的{录音带}！」 | `prologue_laptop`（卡座空着，声音来自连在调音台上的陌生电脑） |
| 2 | frames `prologue_g2` | 鬼塚：「广播开始的时候，那丫头不在桌上——她在楼上」 | 吉良的连拍 DSC_0415（21:00:02）：雏提着搪瓷水壶站在厨房门口，仰头看喇叭 |
| 3 | present `prologue_g3` | 「那就是另一个人在楼上念的」 | `prologue_broadcast`（合成语音、音节等长；律 21:02 到达时声音还在响，屋里没人 → 电脑定时） |
| 4 | compare `prologue_g4` | 黑须的证言（吉良记录）「有车{从正门开进来了}」 | 左栏：正门出入记录「19:00 大门、小门上锁……21:50 正门未开」 |
| 5 | debate `prologue_g5` | 城之内：「番号卡{下午导览的时候}就放好了」 | `prologue_pillow`（18:50 枕头下只有笔记本；21:10 卡压在笔记本上） |
| 6 | sequence `prologue_g6` | 排出 18:50 → 19:00 → 20:30 → 20:50 → 21:00 → 21:20 → 21:40 → 21:50 | 卡在晚宴中放、线在 20:50 以后被剪，都是正门里面的人 |
| 7 | logic `prologue_g7` | 整理四点（含塌方是自然的——杜鹃只是在等台风；21:00 它说「已与外界隔绝」时隧道还没塌） | 杜鹃就在这十四个人里（不推出具体是谁） |

结尾：律「证据走到这里就停了。再往前一步就是猜。十二岁那年，我往前多走过一步。」→ 约定：「只要在审判里证明了真凶，谁的判决书都不许寄出去。」
御堂：「法庭不和当事人讲条件。」律：「那它就不是法庭。」——雏：「……钟又慢了。」（一句旁白，不强调）→ 钟叫 → `@se cuckoo` → 「可以。」→ `@set pact`。

---

## 5. 伏笔埋设位置

| 伏笔 | 标签 |
|---|---|
| 雏拨钟「它总是慢」、钟摆的雏菊 | prologue_rotunda、prologue_s_clock、prologue_pact |
| 钥匙板（两把钥匙；院门钥匙久住/黑须/蜂谷备用） | prologue_s_keys |
| 看守台「看守不睡觉」、警棍、值班日志 | prologue_s_watch、prologue_s_baton |
| 内侧门闩 | prologue_s_latch |
| 独居房外锁 | prologue_s_solitary |
| 工具借用簿、锥子 | prologue_s_tools |
| 采光井「下大雨的时候……」、惩罚房尺寸、隔音 | prologue_s_lightwell、prologue_t_ema1 |
| 女浴带铁链的橡胶塞 | prologue_s_plug |
| 发电机 30 升 / 6 升 / 五个钟头 | prologue_s_generator |
| 看守所禁止明火（木穹顶） | prologue_s_dome |
| 刑务官结 | prologue_g_noose |
| 三个按钮、久住发抖 | prologue_g_buttons |
| 蜂谷「这个机关我修过」、检修插销 | prologue_g_trapdoor |
| 搬出口「一年开不了一次」 | prologue_g_exit |
| 后巷红土 | prologue_g_mud |
| 圆城在教诲堂佛坛前站了很久 | prologue_chapel |
| 执行记录簿 2003.9.24 9:33 | prologue_archive |
| 圆城长袖、数念珠 | prologue_checkin、prologue_t_enjo1、prologue_p_enjo |
| 吉良的剪报本 | prologue_van、prologue_dinner、prologue_p_kira |
| 黑须拄拐、「这张嘴死了都闭不上」、从不只回一个字 | prologue_arrive、prologue_dinner |
| 蜂谷的扳手 | prologue_van、prologue_t_hachiya1 |
| 厨房面粉袋（第二章） | prologue_f_flour |
| 点名不等回答（预录，终章） | prologue_rollcall |

---

## 6. 与圣经的偏差 / 需统稿确认

1. **信封里的报纸复印件**：圣经写「1994 年报纸的复印件：『盂兰盆之鬼 死刑确定』」。死刑确定是 2000 年（最高法院驳回上诉），1994 年的报纸不可能这样写。本稿写作 **2000 年的报纸**，标题不变。
2. **「可以。」的时刻与钟声**：圣经 §3.3 为 23:5x、§6 写「杜鹃探出头叫了一声」。按 §1.3「整点叫几下报几点」，雏把分针推到整点，钟会叫十二下。
   本稿：律的手表 23:58，钟慢了一点，雏把分针推到十二（实际上拨快了约两分钟，旁白不点破）；**第一声**杜鹃一叫，广播即响「可以。」，钟里的杜鹃随后一直叫满十二下。终章「门铃机关」应按「第一声触发」理解。
3. 圣经未定其余客人如何进谷：本稿定为 11:00 面包车第一趟（江间、御堂、雏）、鬼塚与城之内自驾（车停在前庭）、圆城从鹃川寺步行。正门出入记录据此书写。
4. 前台电话接线箱位于门卫室**朝前庭一侧**的外墙（墙内），所以「正门 19:00 上锁、钥匙在蜂谷身上」即可排除外人。
5. 圣经未定的辅助事实（本稿新定，供后续章节沿用）：每间客房配一支手电；放送室的门锁坏了；客房分配依据一个月前传真来的预约表；
   20:30 久住发现一舍的备用钥匙串挂在二舍的钩上；21:20 黑须看见前庭有光；22:10～22:40 面包车去隧道查看。
6. 背景：没有面包车车内的背景，开场用 `tunnel` 背景＋雨代替（如美术能补一张 `van` 车内背景更好）。
