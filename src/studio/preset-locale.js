// Display names belong to the interface. Recipe IDs, pack pins and motion tags stay portable.
globalThis.LayerLocale = (() => {
  function glossary(lines) {
    return Object.assign(Object.create(null),Object.fromEntries(lines.trim().split('\n').map(line => line.trim().split('|'))));
  }
  const color = glossary(`
墨黑|ink black
炭灰|charcoal
银灰|silver
米白|ivory
燕麦色|oat
沙色|sand
驼色|camel
栗棕|chestnut
深棕|espresso
赭红|terracotta
砖红|brick red
珊瑚色|coral
豆沙色|dusty rose
莓紫|mulberry
灰紫|mauve
丁香色|lilac
芥黄|mustard
浅杏色|apricot
橄榄绿|olive
苔绿|moss
鼠尾草绿|sage
灰绿|grey-green
豆绿|pea green
灰青|dusty teal
松绿|pine green
青绿|teal
湖蓝|lake blue
烟蓝|smoky blue
蓝灰|slate blue
靛蓝|indigo
藏青|navy
朱红|vermilion
橙色|orange
金黄|gold
翠绿|emerald
宝蓝|royal blue
紫色|purple
亮粉色|hot pink
白色|white`);
  const details = glossary(`
V领短衫|V-neck top
七分袖麻衬衫|three-quarter-sleeve linen shirt
三角插片圆领卫衣|gusseted crewneck
上梳短发|brushed-up crop
不对称波波头|asymmetric bob
两侧铲青|undercut
两粒扣西服套装|two-button suit
亚麻开领短袖衬衫|open-collar linen shirt
交背围裙|cross-back apron
交领上衣|cross-collar top
交领长衫|cross-collar tunic
交领长袍|cross-collar robe
伞摆裙|circle skirt
低发髻|low bun
低环盘发|looped chignon
低马尾|low ponytail
侧束短马尾|short side pony
侧褶马面裙|pleated mamian skirt
侧马尾|side ponytail
偏分短发|side-parted crop
偏分长发|long side part
八字刘海长发|long curtain bangs
内扣波波头|curled-under bob
半扎长发|half-up hair
卷扣小包|roll-top pouch
卷檐西部毡帽|Western felt hat
及腰直发|waist-length straight hair
双丸子头|twin buns
双叶软帽|two-leaf cap
双团卷发|twin puff buns
双排扣短褂|double-breasted tunic
双排扣西服套装|double-breasted suit
双排扣风衣|double-breasted trench
双排扣马甲|double-breasted vest
双绒发团|soft puff buns
双胸袋短牛仔夹克|two-pocket denim jacket
双马尾|twin ponytails
双麻花辫|twin plaits
反光工作背心|reflective work vest
反折棉帽|cuffed beanie
叶尖披风|leaf-tip cape
吊带伞裙|strappy sundress
后梳短发|swept-back crop
四袋中山装|four-pocket Zhongshan suit
围嘴小衫|bib-front top
围裙|apron
圆弧短发|rounded pageboy
圆框眼镜|round glasses
圆檐帽|round-brim hat
多股编发|multistrand braids
多袋夹克|field jacket
多袋短马甲|utility vest
多边形眼镜|geometric glasses
大格纹法兰绒衬衫|plaid flannel shirt
头戴耳机|headphones
套头衫|pullover
安全帽|hard hat
宽条纹球衣|wide-striped jersey
宽横条短袖|broad-striped tee
宽檐帽|wide-brim hat
宽襟祭典法被|festival happi coat
小翘发|sprout curl
尖兜帽|pointed hood
尖摆呢料马甲|pointed-hem waistcoat
尖肩片西部按扣衬衫|Western snap shirt
层次短发|layered crop
山纹抓绒衫|mountain-pattern fleece
嵌条V领毛衫|trimmed V-neck sweater
带帽大口袋棉服|hooded pocket parka
平头|flat top
弧肩风衣|rounded-shoulder shell
扇花纹振袖和服|fan-pattern furisode
扣襟披肩|buttoned capelet
折裥裙裤|pleated culottes
护目镜|goggles
披沿雨帽|sou'wester
拉链连帽卫衣|zip-up hoodie
拼布套衫|patchwork pullover
拼接夹衣|panelled jacket
拼线夹克|seamed jacket
拼肩外套|contrast-yoke jacket
拼色风衣|colour-block shell
拼袖棒球夹克|varsity jacket
按扣开衫|snap cardigan
提花毛衣|Fair Isle sweater
敞襟羽织|open-front haori
斜分波波头|side-parted bob
斜尖星帽|tilted star cap
斜襟旗袍|asymmetric qipao
斜襟隔温服|wrap-front thermal suit
方巾冠|folded kerchief
方框眼镜|square glasses
方领格纹泡袖衫|square-neck gingham blouse
方领水手衫|sailor blouse
旋儿胎发|baby hair whorl
无框眼镜|rimless glasses
月牙斜挎包|crescent bag
条纹长开衫|long striped cardigan
格纹裙|tartan skirt
梅枝长旗袍|plum-blossom qipao
棉浴衣|cotton yukata
椭圆镜框|oval glasses
横格蓬松羽绒服|quilted puffer
横纹棉衫|striped cotton top
橘红运动衫|tangerine jersey
水波锁骨卷|collarbone waves
法式三袋工作夹克|French chore jacket
法式短波波|French bob
泡泡辫|bubble braid
海浪卷|beach waves
海魂衫|Breton sailor top
深蓝运动短裤|navy athletic shorts
渐层寸头|buzz fade
渐层短卷|faded curls
渔夫帽|bucket hat
滚边工作褂|piped work coat
滚边罩袍|trimmed tabard
灯笼袖衫|lantern-sleeve blouse
灯芯绒衬衫夹克|corduroy overshirt
牛仔夹克|denim jacket
牛津衬衫|Oxford shirt
牛角扣粗呢大衣|duffle coat
狼尾层次剪|shaggy wolf cut
环绕冠辫|braided halo
珠地撞领运动衫|contrast-collar polo
白球鞋|white trainers
百褶裙|pleated skirt
盘冠辫|crown braid
盘发|pinned bun
盘扣对襟衫|frog-button jacket
眉线眼镜|browline glasses
短卷发|short curls
短檐便帽|peaked cap
短款驳领西装|cropped blazer
短碎发|choppy crop
短袖衫|short-sleeve tee
短袖衬衣拼束身胸衣|blouse and fitted bodice
空顶遮阳帽|sun visor
立领一字扣便褂|stand-collar knot-button jacket
立领夹衣|stand-collar liner
立领短外套|stand-collar jacket
竹斗笠|woven bamboo hat
箭头袋口西部演出衬衫|arrow-pocket Western shirt
精灵短发|pixie cut
系带斜裹裙|tie-waist wrap skirt
系带裹身裙|wrap dress
细条纹扣领衬衫|pinstripe button-down
细软偏刘海|wispy side fringe
织边百褶裙|woven-trim pleated skirt
织边直筒裤|banded straight trousers
织边短衣|woven-trim bolero
织锦短褂|brocade jacket
织锦袍|brocade robe
绗棉小袄|quilted cotton jacket
绞花毛衣|cable-knit sweater
绳状锁发|locs
绳结长辫|rope braid
缘边交领短襦|trimmed cross-collar ru
罗纹背心|ribbed tank
翻盖背心|flap-pocket vest
翻边水手裤|cuffed sailor trousers
翻领短衫|polo shirt
翻领长呢大衣|lapel overcoat
肩章外套|epaulette jacket
背带罩衫|pinafore smock
胸袋圆领短袖|pocket tee
腰带叠襟风衣|belted trench
花瓣叠摆裙|layered petal skirt
花瓣领开衫|petal-collar cardigan
落肩拼袖连帽衫|drop-shoulder hoodie
蓝绿背心|teal tank
蓬松卷发|rounded Afro
蓬松短卷|fluffy curls
蓬松飞机头|quiff
蛾翼披领|moth-wing capelet
袋鼠兜连帽卫衣|pouch-pocket hoodie
褶边厨师帽|pleated chef's toque
西装外套|blazer
贝雷帽|beret
贴袋衬衫|patch-pocket shirt
连体工装|coveralls
连帽卫衣|hoodie
连帽风衣|hooded windbreaker
针织开衫|knit cardigan
针织背心|sweater vest
铃形双层舞裙|tiered bell skirt
铜扣围裙|brass-button apron
锁骨直发|collarbone-length hair
镂纹圆领开衫|openwork cardigan
长卷发|long curls
长波浪|long waves
长罩褂|long work coat
长辫|long braid
阿兰绞花开衫|Aran cardigan
青果领厚开衫|shawl-collar cardigan
额前小卷|forehead curl
高丸子头|high bun
高领罗纹针织衫|ribbed turtleneck
高马尾|high ponytail
鱼骨辫|fishtail braid
鸭舌帽|baseball cap
齐耳发|ear-length bob
齐肩碎发|shoulder-length shag
齐肩细辫|shoulder-length braids
齐肩羊毛卷|shoulder-length ringlets`);
  const categories = glossary(`
现代|Modern
古代|Historical
奇幻|Fantasy
科幻|Sci-fi
家庭与日常|Home & daily life
教育与学习|Education
手艺与制作|Crafts
餐饮与商贸|Food & trade
文艺与表演|Performing arts
交通与远行|Travel & transport
自然与田野|Nature & fieldwork
科学与工程|Science & engineering
社区与服务|Community services
典籍与秘术|Lore & magic
饮食与烹饪|Cooking
健康与照护|Health & care
运动与休闲|Sport & leisure
设计与影像|Design & photography
文博与传承|Heritage & museums
传媒与通信|Media & communications
环境与栖居|Environment & habitats
居家|Home
街区市集|Town & market
学校书馆|School & library
工作室|Workshop
舞台节庆|Stage & festivals
户外山林|Woods & outdoors
水岸海洋|Coast & water
途中驿站|Travel stops
星际舱站|Space station
厨房餐室|Kitchen & dining
诊所医院|Clinic & hospital
博物展馆|Museum
花园温室|Garden & greenhouse
运动场馆|Sports venue
游戏角与游乐场|Playground
观测台|Observatory
程序员|Software developers
项目经理|Project managers
导游|Tour guides
售货员|Shop staff
护理师|Nurses
厨师|Cooks
陶艺师|Potters
舞者|Dancers
画师|Painters
书生|Scholars
摆渡人|Ferry crews
灯蛾守望人|Lamplight keepers
星图法师|Star-chart mages
炼金师|Alchemists
森林巡护人|Forest rangers
航行员|Pilots
星港机械师|Spaceport mechanics
月面地质员|Lunar geologists
街坊与家人|Neighbours & family
摇篮里的宝宝|Nursery
学步幼儿|Toddler playgroup
通学与见习|Pupils & apprentices
少年运动员|Young athletes
踏青与考察|Field trips
驿路信使|Couriers
音乐与舞台|Music & stage
花草与园圃|Gardeners
书馆与教学|Books & teaching
工艺与设计|Craft & design
技术与测量|Technical surveyors
店铺与茶坊|Shops & teahouses
港口与驿站|Harbours & waystations
新闻记者|Reporters
兽医|Veterinarians
占星先知|Oracles
城市骑行社|Cycling club
有轨电车班组|Tram crew
机场地面班组|Airfield crew
街角咖啡馆|Corner café
社区面包房|Neighbourhood bakery
周末图书集|Weekend book fair
博物馆小组|Museum team
植物染工房|Plant-dye workshop
室内乐团|Chamber ensemble
舞蹈排练室|Dance rehearsal
街区建筑事务所|Architecture studio
社区诊疗室|Community clinic
海滩救护站|Beach rescue
气象观测站|Weather station
城市温室|City greenhouse
社区广播电台|Community radio
放学后美术社|After-school art club
潮池观察队|Tide-pool explorers
街坊亲子游戏角|Family play corner
宝宝的第一个四季|Baby’s first year
动物领养小站|Animal rescue
独立游戏工作室|Indie game studio
森林周末营|Forest camp
古城织坊|Old-town weaving mill
古籍刻印坊|Woodblock print shop
山道行商|Mountain traders
运河闸口|Canal lock
皮影戏班|Shadow theatre
山城本草铺|Herbalists
报时钟楼|Clocktower guild
书院小同窗|Young scholars
云上邮局|Cloud post office
苔原花圃|Moss glade
珍珠湾潮务所|Pearl Bay
林下蘑菇茶馆|Mushroom teahouse
云海巡回乐团|Sky choir
极光小学徒|Aurora apprentices
水晶大书库|Crystal archive
轨道农场|Orbital farm
舱外作业组|Spacewalk crew
深空通信阵列|Deep-space signals
栖居舱机器人组|Habitat robotics
月面公共厨房|Lunar kitchen
星港少年学堂|Spaceport school
摇篮舱的星星|Starship nursery
成人|Adult
儿童|Child
幼儿|Toddler
婴儿|Baby
短发|Short hair
中长发|Medium & long hair
卷发|Curly hair
束发|Tied hair
编发|Braided hair
婴儿专属|Baby hairstyles
休闲便装|Casual
针织与棉衣|Knits & quilts
户外与运动|Outdoor & active
衬衫与正装|Shirts & suits
工装与罩衫|Workwear
交领与礼服|Robes & formalwear
披肩与斗篷|Capes & wraps
航行与隔温服|Flight & thermal suits
帽子与发饰|Hats & hair accessories
眼镜|Eyewear
包袋与背具|Bags & packs
首饰与挂件|Jewellery & charms
腕饰与手套|Watches & gloves
耳机与听辅|Headphones & hearing aids
领饰与围巾|Neckwear
腰带与束带|Belts & sashes
水壶|Bottles
手持物|Handheld tools
手机与电脑|Phones & laptops
春|Spring
夏|Summer
秋|Autumn
冬|Winter
日常通用|Everyday
中国|China
日本|Japan
美国|United States
欧洲|Europe
女性体型|Feminine build
男性体型|Masculine build
中性／未指定|Neutral / unspecified
本次新增|New additions
此前收录|Earlier releases
内置预设|Built-in presets
我的形象|My characters
日常|Everyday
移动|Locomotion
现代生活|Modern life
双人|Two-person
亲子|Family
手势与情绪|Gestures & emotions
姿势与休息|Poses & rest
运动与舞蹈|Exercise & dance
学习与工作|School & work
婴幼儿|Early childhood
姿态转换|Posture changes
网球|Tennis
游泳|Swimming
滑雪|Skiing
家务|Housework
音乐与游戏|Music & games
办公与协作|Office & teamwork
零售与服务|Retail & service
教学与导览|Teaching & guiding
户外与调查|Fieldwork
书画与传统工艺|Traditional arts
奇幻仪式|Fantasy rituals
科幻作业|Sci-fi operations
学习与书桌|At the desk
家具与照明|Furniture & lighting
洗漱与仪容|Washing & grooming
穿衣与整理|Getting dressed
神情与反应|Expressions & reactions
交流与示意|Signals & greetings
等候与休息|Waiting & resting
茶点与厨房|Tea & cooking
家务与收纳|Cleaning & organising
手机与通勤|Phones & commuting
阅读与课堂|Reading & class
文件与服务|Paperwork & service
园艺与观察|Gardening & observation
音乐与节拍|Music & rhythm
手工与纺织|Crafts & textiles
舞台与摄影|Stage & photography
奇幻表演|Fantasy performance
科幻与探索|Sci-fi exploration
桌面操作|Desk work
步态与移动|Walking & stepping
体能与平衡|Fitness & balance
舞步与律动|Dance steps
双人配合|Working together
亲子游戏|Family play
双人交接|Passing objects
生活起居|Daily life
表情与沟通|Expression & communication
步态与运动|Movement
体育运动|Sports
艺术与手艺|Arts & crafts
户外与探索|Outdoor exploration
互动与亲子|Partners & family
奇幻与科幻|Fantasy & sci-fi
交通工具|Transport
运动器材|Sports equipment
花草树木|Trees & flowers
建筑与设施|Buildings & facilities
书写与数码|Stationery & electronics
日用与文娱|Household & leisure
职业器具|Trade tools
奇幻与科技装置|Fantasy & technology
动物与生灵|Animals & wildlife`);
  const scenes = glossary(`
garden|Spring garden
pavilion|Rest in the pavilion
street|Street corner
market|Old-town market
grove|Moonlit grove
station|Starport observatory
study|Writing nook
stairs|Stairs and terrace
airfield|Small airfield
pool|Training pool`);
  const items = glossary(`
rover|Mountain rover
aircraft|Twin-engine plane
bicycle|City bicycle
handcart|Wooden handcart
shuttle|Maglev shuttle
grass|Grass clump
daisies|Wild daisies
poppies|Poppy bed
pine|Tiered pine
oak|Garden oak
blossom|Blossoming tree
moonshroom|Moonlit mushroom
cottage|Tiled cottage
stall|Striped market stall
pavilion|Timber pavilion
dome|Observatory dome
stairs|Staircase with landing
desk|Wooden desk
chair|Dining chair
bench|Park bench
lamp|Desk lamp
phone|Smartphone
laptop|Laptop
stool|Folding stool
mat|Striped floor mat
book|Open book
pen|Pen
camera|Camera
bowl|Bowl
spoon|Spoon
parcel|Parcel
broom|Broom
wateringCan|Watering can
plant|Potted plant
guitar|Acoustic guitar
drum|Small drum
ball|Soft ball
rattle|Baby rattle
comb|Comb
brush|Toothbrush
notebook|Spiral notebook
guide-flag|Tour flag
scanner|Barcode scanner
clipboard|Clipboard
scroll|Handscroll
quill|Calligraphy brush
fan|Folding fan
mug|Ceramic mug
lantern|Hand lantern
astrolabe|Astrolabe
prism|Floating crystal
probe|Environmental probe
beacon|Signal beacon
waygate|Crystal archway
cloth|Striped cloth
tray|Serving tray
ring|Wooden grasping ring
hoop|Embroidery hoop
ribbon|Ribbon wand
flute|Flute
mallet|Soft drum mallet
ruler|Wooden ruler
envelope|Envelope
keyring|Brass keyring
yarn|Ball of yarn
card|Paper ticket
trowel|Garden trowel
sponge|Two-tone sponge
ladle|Soup ladle
mirror|Hand mirror
sieve|Hand sieve
whisk|Bamboo tea whisk
stamp|Wooden stamp
sprayer|Mister
leaf-sprig|Leafy sprig
baton|Conductor’s baton
tambourine|Tambourine
needle|Threaded needle
microphone|Microphone
window-frame|Wood-framed window
peg-rail|Peg rail
open-shelf|Two-tier shelf
lock-panel|Door lock
threshold-rail|Wooden threshold
puddle|Rain puddle
planter-box|Planter box
card-reader|Card reader
transit-strap|Transit strap
tennis-racket|Strung tennis racket
tennis-ball|Green tennis ball
ski-runner|Twin-tip ski
ski-pole|Ski pole
swim-lane|Swimming lane
deer|Spotted sika deer
horse|Bay horse
sheep|Woolly sheep
giraffe|Reticulated giraffe
elephant|Savanna elephant
zebra|Plains zebra
bear|Brown bear
flamingo|Roseate flamingo`);
  const actions = glossary(`
idle|Idle stance
walk|Walk
run|Run
jump|Bent-knee jump
crawl|Crawl on hands and knees
sit|Sit and rest
sitdown|Sit down and stand up
sway|Gentle sway
wave|Wave
clap|Clap
drink|Drink water
phone|Check a phone
type|Type on a laptop
highfive|High five
cradle|Cradle and rock
peekaboo|Peekaboo
open-mouth|Open and close the mouth
nod|Nod
shake-head|Shake the head
look-around|Look around
fold-arms|Wait with folded arms
think|Think with chin in hand
shrug|Shrug
point|Point the way
beckon|Beckon
bow|Bow in thanks
surprise|Cup cheeks in surprise
laugh|Cover a laugh
cheer|Cheer
wipe-tears|Wipe away tears
yawn|Yawn
check-watch|Check a watch
listen|Listen closely
wake-stretch|Stretch after waking
side-stretch|Side stretch
raise-hand|Raise a hand
sidestep|Sidestep
backstep|Step back and return
quiet-walk|Tread softly
march|March in place
pivot|Pivot
skip|Skip
dance-step|Side-to-side dance
squat|Squat
lunge|Lunge
balance|Balance on one leg
jumping-jack|Jumping jack
kneel|Kneel and rise
floor-rest|Sit cross-legged
doze|Doze in a chair
recline|Lie back and rest
tummy-time|Tummy time
climb-stairs|Climb up and down stairs
ascend-stairs|Walk upstairs
turn-on-landing|Turn on the landing
descend-stairs|Walk downstairs
take-seat|Take a seat
rise-from-seat|Rise from a chair
lower-to-knee|Lower onto one knee
rise-from-knee|Rise from one knee
tennis-forehand|Tennis forehand
tennis-volley|Net volley
swim-freestyle|Freestyle swimming
swim-breaststroke|Breaststroke kick
ski-push|Double-pole ski push
ski-carve|Carve a ski turn
read|Turn a page
write|Write in a notebook
call|Answer the phone
photograph|Take a photograph
brush-teeth|Brush teeth
comb|Comb hair
eat|Eat with a spoon
stir|Stir with a spoon
sweep|Sweep the floor
water-plant|Water a plant
carry-box|Carry a box
guitar|Play seated guitar
bounce-ball|Bounce a ball
baby-reach|Reach for a ball
baby-kicks|Kick while seated
rattle|Shake a rattle
toy-drum|Tap a toy drum
handshake|Shake hands
fist-bump|Fist bump
handover|Hand over a parcel
chat|Chat face to face
mirror-game|Mirror a partner
hold-hands|Walk hand in hand
storytime|Read a picture book together
follow-rattle|Follow a rattle
roll-ball|Roll a ball together
brief-team|Give a team briefing
review-notes|Review work notes
show-plan|Show a floor plan
coffee-break|Take a coffee break
scan-code|Scan a barcode
serve-mug|Serve a mug of coffee
check-order|Check an order
wrap-parcel|Inspect a parcel
guide-flag|Raise a tour flag
show-page|Show a page
point-map|Point out a route
field-observe|Frame a field photo
survey-sample|Record a sample
carry-lantern|Carry a lantern
fan-cool|Cool off with a fan
unroll-map|Unroll a map
lift-brush|Lift a calligraphy brush
check-jade|Turn a gemstone
raise-crystal|Raise a glowing crystal
read-stars|Read the stars
mix-elixir|Mix an elixir
trace-rune|Trace a rune
light-ward|Light a ward
scan-air|Scan the air
aim-beacon|Align a beacon
compare-readings|Compare readings
dock-check|Check a cargo label
desk-notes|Write desk notes
desk-sketch|Sketch at a desk
desk-code|Code at a desk
desk-read|Read at a desk
desk-calligraphy|Practise calligraphy
switch-lamp|Switch a lamp
wash-cheeks|Wash the cheeks
dry-forehead|Dry the forehead
pat-face-dry|Pat the face dry
wipe-mouth|Wipe the mouth
tuck-hair|Tuck hair behind an ear
smooth-fringe|Sweep back a fringe
gather-ponytail|Gather a ponytail
pat-hair-flat|Smooth flyaway hair
check-ears|Check an ear in a mirror
inspect-smile|Check a smile in a mirror
rub-palms|Rub palms together
dry-fingers|Dry the fingers
smooth-brow|Rub the brow
dust-shoulder|Dust off a shoulder
pinch-nose|Pinch the nose
shade-eyes|Shade the eyes
pull-zip|Zip up a jacket
unfasten-collar|Unfasten a collar
straighten-tie|Straighten a tie
button-cuff|Button a cuff
roll-sleeve|Roll up a sleeve
pull-sleeve|Smooth a sleeve
turn-collar|Turn up a collar
smooth-jacket|Smooth a jacket
tighten-belt|Tighten a belt
pat-pockets|Check pockets
adjust-strap|Adjust a shoulder strap
tie-scarf|Wrap a scarf
straighten-hem|Straighten a hem
hold-skirt|Lift a skirt hem
press-hat|Steady a hat
tip-hat|Tip a hat
adjust-glasses|Adjust glasses
fasten-earring|Fasten an earring
brush-lint|Brush off lint
check-shoelace|Check a shoelace
quiet-sigh|Sigh quietly
hide-smile|Hide a smile
gasp|Gasp
bashful-cover|Cover the face shyly
startled-retreat|Recoil in surprise
breathe-relief|Breathe a sigh of relief
stifle-sneeze|Stifle a sneeze
ponder-chin|Rub the chin
cover-ears|Cover the ears
shield-face|Shield the face
hug-self|Hug yourself
rub-eyes|Rub sleepy eyes
hold-breath|Hold a breath
bashful-nape|Touch the nape shyly
arms-akimbo|Stand with hands on hips
palm-heart|Place a hand over the heart
cover-laugh-belly|Bend over laughing
peek-fingers|Peek through fingers
signal-stop|Signal stop
signal-slow|Signal to slow down
signal-quiet|Ask for quiet
signal-gather|Signal to gather
signal-after-you|Gesture “after you”
signal-wait|Signal to wait
signal-this-way|Indicate the way
signal-over-there|Point over a shoulder
signal-me|Point to yourself
signal-wide|Show the width
signal-height|Show the height
signal-small|Show how small
signal-frame|Frame a shot with hands
signal-circle|Draw a circle in the air
signal-cross|Cross arms to refuse
signal-timeout|Signal timeout
call-across|Call across a distance
polite-salute|Raise a hand in salute
invite-seat|Offer a seat
air-quote|Make air quotes
rest-on-knees|Rest hands on knees
prop-cheek|Rest a cheek in one hand
tap-knee|Tap a knee
lean-listen|Lean in to listen
stretch-seated|Stretch while seated
seat-twist|Twist in a chair
warm-knees|Rub knees to warm them
rest-chin-hands|Rest chin on both hands
shake-out-arms|Shake out the arms
seat-edge-peer|Peer from the edge of a seat
heel-check|Check a shoe while seated
rest-lap-cloth|Spread a cloth on the lap
baby-find-feet|Discover tiny feet
baby-toe-pat|Pat the toes
baby-knee-drums|Drum on the knees
baby-mouth-hand|Bring a hand to the mouth
baby-study-palm|Study a palm
baby-open-arms|Reach out for a cuddle
baby-touch-ears|Touch both ears
baby-rock-seat|Rock while seated
baby-flutter|Flutter little arms
baby-hide-cloth|Hide behind a cloth
baby-peel-cloth|Peel away a cloth
baby-pass-ring|Pass a toy ring between hands
baby-ring-listen|Listen to a toy ring
baby-ball-cuddle|Hug a soft ball
baby-ball-poke|Poke a ball
baby-show-toy|Show someone a rattle
baby-ribbon-follow|Follow a ribbon
baby-rub-blanket|Stroke a blanket
baby-ring-lift|Lift a toy ring
baby-pat-floor|Pat the play mat
blow-tea|Blow on hot tea
smell-tea|Smell the tea
swirl-cup|Swirl a cup
cover-cup|Cover a cup
check-cup-rim|Wipe the cup rim
raise-toast|Raise a toast
ladle-soup|Ladle soup
level-spoon|Level a spoonful
taste-soup|Taste the soup
beat-bowl|Beat an egg in a bowl
scrape-bowl|Scrape a bowl clean
blow-spoon|Blow on a spoonful
carry-tray|Carry a tray
present-dish|Present a dish
wipe-tray|Wipe a tray
dry-bowl|Dry a bowl
sift-flour|Sift flour
pinch-seasoning|Sprinkle seasoning
whisk-tea|Whisk tea
fold-napkin|Fold a napkin
wring-cloth|Wring out a cloth
shake-towel|Shake out a towel
hang-cloth|Hang up a towel
fold-towel|Fold a towel
dust-shelf|Dust a shelf
wipe-window|Wipe a window
wipe-table|Wipe a table
polish-mirror|Polish a mirror
smooth-sheet|Smooth a sheet
dust-corner|Dust a corner
turn-key|Turn a key
choose-key|Choose a key
hook-keys|Hang up the keys
sort-mail|Sort the mail
align-box-lid|Press a box lid shut
hug-parcel|Hug a parcel close
inspect-box-base|Inspect the bottom of a box
brush-mat|Brush off a mat
unlock-phone|Unlock a phone
phone-doubletap|Double-tap a screen
phone-swipe-photo|Swipe through photos
phone-record-voice|Record a voice message
phone-speaker|Listen to a voice message
phone-selfie|Take a selfie
phone-pan|Pan for a panorama
phone-show|Show the phone screen
phone-qr|Show a transit QR code
phone-pocket|Pocket a phone
phone-zoom|Zoom in on a map
phone-flashlight|Use a phone as a torch
tap-transit|Tap a transit card
check-ticket|Check a ticket
flag-taxi|Hail a taxi
hold-handrail|Hold an overhead strap
fold-route-map|Fold a route map
check-platform|Find the right platform
bookmark-page|Bookmark a page
track-line|Follow a line with a finger
find-paragraph|Find the next paragraph
hold-page|Hold a page down
check-spine|Check the book spine
underline|Underline a phrase
circle-answer|Circle an answer
tick-box|Tick a box
cross-out|Cross out a word
measure-line|Measure a line
compare-pages|Compare two pages
copy-symbol|Copy a symbol
lift-answer-card|Raise an answer card
pass-note|Pass a note
recite-line|Read a line aloud
initial-form|Sign a form
clip-paper|Clip papers together
consult-roster|Consult a roster
show-badge|Show an ID badge
scan-badge|Scan a badge
check-price|Check a price
weigh-package|Weigh a parcel by hand
point-signature|Point to the signature line
offer-receipt|Offer a receipt
seal-envelope|Seal an envelope
postmark|Apply a postmark
read-address|Read an address
present-ticket|Present a ticket
signal-checkout|Signal checkout
fold-invoice|Fold an invoice
scoop-soil|Scoop soil
tamp-soil|Tamp down soil
sow-seed|Sow a seed
mist-leaves|Mist the leaves
study-leaf|Study a leaf
brush-leaf|Brush off a leaf
smell-sprig|Smell a sprig
compare-sprigs|Compare two sprigs
note-weather|Observe the weather
test-wind|Test the wind with a ribbon
sight-compass|Take a compass bearing
mark-trail|Mark a trail
shade-lens|Shade a camera lens
check-photo|Review a photo
count-in|Count in the band
conduct-downbeat|Conduct a downbeat
conduct-cut|Cue the cutoff
conduct-swell|Conduct a crescendo
strike-drum-rim|Tap a drum rim
mute-drum|Mute a drum
shake-tambourine|Shake a tambourine
tap-tambourine|Tap a tambourine
play-flute|Play a flute phrase
pluck-string|Pluck a string
strum-chord|Strum a chord
mark-beat-knee|Tap a beat on the knee
sing-cue|Cue a vocal entry
settle-instrument|Settle an instrument
thread-needle|Thread a needle
pull-thread|Draw thread through
wind-yarn|Wind yarn
embroider-stitch|Make an embroidery stitch
tighten-hoop|Tighten an embroidery hoop
turn-embroidery|Turn over the embroidery
comb-fibres|Comb fibres
sight-ruler|Sight along a ruler
pin-fabric|Pin fabric
test-cloth|Feel a piece of cloth
polish-bead|Polish a bead
inspect-pottery|Inspect a ceramic bowl
flick-fan|Flick open a fan
hide-behind-fan|Hide behind a fan
cue-entrance|Cue a stage entrance
cue-spotlight|Cue a spotlight
slate-take|Clap a slate
show-slate|Show a slate
frame-portrait|Frame a portrait
low-angle-photo|Take a low-angle photo
pull-focus|Pull focus
check-cue-card|Check a cue card
stage-curtain|Draw a stage curtain
formal-curtsy|Take a curtsy
present-microphone|Offer the microphone
mic-check|Check a microphone
cup-starlight|Cup starlight
inspect-prism|Inspect a prism
crystal-orbit|Circle a floating crystal
lantern-listen|Listen to a lantern
lower-lantern|Lower a lantern
veil-lantern|Shield a lantern
unseal-scroll|Unseal a scroll
chant-scroll|Chant from a scroll
trace-spiral|Trace a spiral
wind-charm|Wind a ribbon charm
orbit-dial|Turn an astrolabe dial
bless-sprout|Bless a sprout
greet-stars|Greet the stars
activate-probe|Activate a probe
listen-beacon|Listen for a beacon
sweep-scanner|Sweep a scanner
overhead-reading|Take an overhead reading
triangulate|Triangulate two bearings
calibrate-dial|Calibrate a dial
match-signal|Match two signals
shield-sensor|Shield a sensor
scan-specimen|Scan a specimen
stow-sample|Stow a sample
raise-relay|Raise a relay beacon
view-star-map|Consult a star map
holo-swipe|Swipe a hologram
holo-pinch|Enlarge a hologram
record-sound|Record a sound
transmit-pulse|Transmit three pulses
stamp-form|Stamp a form
draw-arch|Draw an arch
draw-frame|Draw a frame
draw-axis|Draw an axis
sketch-curve|Sketch a curve
plot-points|Plot two points
draw-zigzag|Draw a zigzag
ink-stroke|Brush a horizontal stroke
ink-hook|Brush a hook stroke
ink-dot|Dab an ink dot
ink-wash|Paint an ink wash
affix-seal|Affix a seal
place-ruler|Align a ruler
square-corners|Square the corners
crease-paper|Crease a sheet
press-paper-edge|Press down a paper edge
align-letter|Align a letter
polish-desktop|Polish a desktop
mark-pattern|Mark a sewing pattern
press-seam|Press a seam
pin-corner|Pin a corner
trace-stencil|Trace a stencil
tap-enter|Tap Enter
drag-trackpad|Drag on a trackpad
scroll-trackpad|Scroll on a trackpad
brush-keyboard|Brush a keyboard
follow-score|Follow a musical score
point-diagram|Point out a diagram
trace-map-border|Trace a map border
dab-wet-ink|Blot wet ink
threshold|Step over a threshold
step-away|Step aside
edge-forward|Edge forward
step-back-check|Draw back a foot
wide-stance|Widen the stance
close-stance|Bring feet together
diagonal-dodge|Dodge diagonally
toe-test|Test the ground with a toe
step-over-line|Step across a line
trail-stop|Stop in a staggered stance
tight-passage|Slip through a narrow gap
rock-back|Rock onto the back foot
heel-dig|Dig in a heel
kneelift-hold|Lift and hold one knee
curl-heel|Curl a heel back
kick-forward|Swing a leg forward
leg-fan|Sweep a leg sideways
cross-knee|Cross elbow to knee
ankle-circle|Circle an ankle
side-lunge|Side lunge
split-balance|Balance in a split stance
skater-step|Skater step
quick-feet|Quick warm-up steps
single-leg-reach|Reach on one leg
v-step|V-step
grapevine-step|Grapevine
box-step|Four-count box step
mambo-rock|Mambo rock
jazz-square|Jazz square
ballet-point|Point the foot
curtsy-step|Curtsy step
kick-ball-change|Kick-ball-change
heel-toe|Heel-toe step
sweep-step|Sweep step
step-touch|Step-touch
charleston|Charleston
puddle-hop|Hop over a puddle
hop-back|Hop back
lateral-hop|Hop sideways
tuck-hop|Tuck jump
star-hop|Star jump
quarter-hop|Quarter-turn jump
half-hop|Half-turn jump
split-leap|Split leap
side-bound|Side bound
heel-click|Click heels in the air
greet-return|Exchange nods
invite-answer|Offer and accept a seat
ask-directions|Ask for directions
compare-heights|Compare heights
echo-rhythm|Echo a partner’s rhythm
show-and-tell|Show and tell
interview|Interview a partner
joint-selfie|Take a selfie together
cue-and-sing|Cue a singer
paired-bow|Exchange bows
check-in-desk|Check in at a desk
celebrate-result|Celebrate a result
discuss-page|Discuss a page
shared-lookout|Look for a landmark together
traffic-signal-pair|Signal a partner to stop
family-copy-clap|Copy a grown-up’s clap
family-find-nose|Find your nose together
family-lift-arms|Raise arms together
family-hear-bell|Listen for a bell together
family-hide-toy|Hide a toy
family-knee-song|Tap knees to a nursery song
family-show-colour|Choose a colour together
family-learn-fan|Learn to wave a fan
family-count-stars|Count stars together
pass-ticket|Pass a ticket
relay-baton|Hand over a baton
lend-book|Lend a book
deliver-letter|Deliver a letter
share-lantern|Pass a lantern
pass-tray|Hand over a tray`);
  const editorTerms=glossary(`
柔和杏眼|Soft almond eyes
清朗长眼|Clear elongated eyes
明快圆眼|Bright round eyes
英气眉峰|Defined brows
沉静柔眉|Soft low brows
舒展浅笑|Relaxed smile
立体动画|Animated portrait
游戏立绘|Game portrait
漫画|Manga
自然|Natural
原有画法|Original
柔和像素脸|Soft pixel portrait
绘本像素 · 试作|Storybook pixel portrait
绘本像素 · 分款鼻唇|Storybook with shaped nose and lips
柔彩|Soft wash
明暗块面|Cel shading
勾线|Ink outline
平直放松|Level and relaxed
唇峰柔折|Soft cupid’s bow
嘴角微垂|Slightly downturned
嘴角轻扬|Slightly upturned
固定裙围，局部补布|Fixed hem with local fabric wrapping
弹性裙围，随步幅放量|Flexible hem following the stride
束入腰头|Tucked in
宽身收口|Blouson
直落下摆|Straight hem
收脚|Tapered
直筒|Straight
阔腿|Wide leg`);
  const fields = {era:'Era',field:'Field',setting:'Setting',series:'Collection',age:'Age',hair:'Hairstyle',garment:'Clothing',gear:'Accessories',season:'Season',region:'Dress tradition',profile:'Build',source:'Source'};
  let lang='zh';
  const supported = value => /^en(?:-|$)/i.test(value || '') ? 'en' : /^zh(?:-|$)/i.test(value || '') ? 'zh' : undefined;
  function detect(url, preferences) {
    const fragment=new URLSearchParams(url.hash.slice(1));
    return supported(fragment.get('lang')) || supported(url.searchParams.get('lang')) ||
      preferences.map(supported).find(Boolean) || 'en';
  }
  const text=(zh,en)=>lang==='en' ? en : zh;
  const capital=s=>s.charAt(0).toUpperCase()+s.slice(1);
  const human=id=>capital(String(id || '').replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[-_]/g,' '));
  function word(s) {
    if(details[s]) return details[s];
    for(const [prefix,en] of Object.entries(color)) {
      if(s.startsWith(prefix) && details[s.slice(prefix.length)]) return en+' '+details[s.slice(prefix.length)];
    }
    return undefined;
  }
  function englishPerson(doc) {
    const traits=doc.label.split(/[与、]/).map(word);
    if(traits.every(Boolean)) return capital(traits.join(' · '));
    return doc.label;
  }
  function englishOption(id,zh) {return editorTerms[zh] || categories[zh] || (details[zh] && capital(details[zh])) || human(id);}
  const option=(id,zh)=>text(zh,englishOption(id,zh));
  const englishName=(kind,d)=>kind==='people' ? englishPerson(d) :
    ({actions,items,scenes}[kind]?.[d.id] || d.label);
  const name=(kind,d)=>text(d.label,englishName(kind,d));
  const category=s=>text(s,categories[s] || s);
  const original=new WeakMap();
  function applyStatic(root=document) {
    root.documentElement.lang=lang==='en'?'en':'zh-CN';
    for(const el of root.querySelectorAll('[data-en],[data-en-aria],[data-en-placeholder],[data-en-content]')) {
      if(!original.has(el)) original.set(el,{text:el.textContent,aria:el.getAttribute('aria-label'),placeholder:el.getAttribute('placeholder'),content:el.getAttribute('content')});
      const zh=original.get(el);
      if(el.hasAttribute('data-en')) el.textContent=text(zh.text,el.dataset.en);
      for(const [key,prop] of [['aria','aria-label'],['placeholder','placeholder'],['content','content']]) {
        const en=el.dataset['en'+capital(key)];
        if(en!==undefined) el.setAttribute(prop,text(zh[key],en));
      }
    }
  }
  return {get lang(){return lang;},set(value){lang=supported(value) || 'en';},detect,text,human,name,category,fields,option,englishName,englishOption,applyStatic};
})();
