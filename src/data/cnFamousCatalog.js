/** 중국 유명 관광지 100곳. 문체여유부 5A(2025-03-11)와 유네스코·대표 명소를 지역별로 묶었습니다. */

export const CN_FAMOUS_REGIONS = [
  { id: 'info-cn-huabei', slug: 'huabei', label: '화북', place: '华北', cover: 'beijing', sort: 20 },
  { id: 'info-cn-dongbei', slug: 'dongbei', label: '동북', place: '东北', cover: 'harbin', sort: 21 },
  { id: 'info-cn-huadong', slug: 'huadong', label: '화동', place: '华东', cover: 'shanghai', sort: 22 },
  { id: 'info-cn-shandong', slug: 'shandong', label: '산둥', place: '山东', cover: 'qingdao', sort: 23 },
  { id: 'info-cn-zhongyuan', slug: 'zhongyuan', label: '중원', place: '中原', cover: 'taihang', sort: 24 },
  { id: 'info-cn-xibei', slug: 'xibei', label: '서북', place: '西北', cover: 'xian', sort: 25 },
  { id: 'info-cn-xinan', slug: 'xinan', label: '서남', place: '西南', cover: 'chengdu', sort: 26 },
  { id: 'info-cn-nanbu', slug: 'nanbu', label: '남부', place: '华南', cover: 'hongkong', sort: 27 },
]

export const CN_CITY_REGION = {
  'info-beijing': 'info-cn-huabei',
  'info-dalian': 'info-cn-dongbei',
  'info-harbin': 'info-cn-dongbei',
  'info-baekdusan': 'info-cn-dongbei',
  'info-shanghai': 'info-cn-huadong',
  'info-huangshan': 'info-cn-huadong',
  'info-qingdao': 'info-cn-shandong',
  'info-yantai': 'info-cn-shandong',
  'info-taihang': 'info-cn-zhongyuan',
  'info-xian': 'info-cn-xibei',
  'info-chengdu': 'info-cn-xinan',
  'info-zhangjiajie': 'info-cn-xinan',
  'info-yunnan': 'info-cn-xinan',
  'info-guizhou': 'info-cn-xinan',
  'info-hongkong': 'info-cn-nanbu',
}

const CITY_INFO = {
  beijing: 'info-beijing',
  dalian: 'info-dalian',
  harbin: 'info-harbin',
  baekdusan: 'info-baekdusan',
  shanghai: 'info-shanghai',
  huangshan: 'info-huangshan',
  qingdao: 'info-qingdao',
  yantai: 'info-yantai',
  taihang: 'info-taihang',
  xian: 'info-xian',
  chengdu: 'info-chengdu',
  zhangjiajie: 'info-zhangjiajie',
  yunnan: 'info-yunnan',
  guizhou: 'info-guizhou',
  hongkong: 'info-hongkong',
}

/** [지역, 도시, 한글명, 중문명, 설명, 이동, 유형, 커먼즈 파일] */
const ROWS = [
  ['huabei', 'beijing', '자금성', '故宫博物院', '명·청 황궁입니다. 오전 입장과 사전 예약이 안전합니다.', '톈안먼 동쪽 · 지하철 1호선', 'palace', 'Forbidden City Beijing Shenwumen Gate.JPG'],
  ['huabei', 'beijing', '천단공원', '天坛公园', '황제가 하늘에 제사하던 원형 제단입니다.', '둥청구 · 지하철 5호선', 'temple', 'Temple of Heaven Park.jpg'],
  ['huabei', 'beijing', '이화원', '颐和园', '쿤밍호와 만수산이 있는 황실 정원입니다.', '하이뎬 · 지하철 4호선', 'park', 'Summer Palace, Beijing.jpg'],
  ['huabei', 'beijing', '만리장성 무톈위', '慕田峪长城', '숲과 망루가 이어지는 장성 구간입니다.', '화이러우 · 버스·택시', 'mountain', 'Mutianyu Great Wall.jpg'],
  ['huabei', 'beijing', '명십삼릉', '明十三陵', '명 황제 능과 신도가 있는 유네스코 유적입니다.', '창핑 · 버스', 'palace', 'Ming Tombs Beijing.jpg'],
  ['huabei', 'beijing', '원명원', '圆明园遗址公园', '서양루 유적이 남은 옛 황실 정원입니다.', '하이뎬 · 지하철 4호선', 'park', 'Yuanmingyuan.jpg'],
  ['huabei', 'beijing', '공왕부', '恭王府', '청대 왕부의 정원과 저택입니다.', '시청 · 지하철 6호선', 'palace', 'Prince Gong Mansion.jpg'],
  ['huabei', 'beijing', '톈안먼 광장', '天安门广场', '자금성 앞 광장과 성루를 함께 봅니다.', '둥청구 · 지하철 1호선', 'town', 'Tiananmen Square.jpg'],
  ['huabei', 'tianjin', '톈진 고문화거리', '天津古文化街', '전통 상점과 사원이 모인 거리입니다.', '난카이 · 지하철', 'town', 'Tianjin Ancient Culture Street.jpg'],
  ['huabei', 'chengde', '청더 피서산장', '承德避暑山庄', '청 황실 여름 별궁과 주변 사원입니다.', '청더 · 고속철', 'palace', 'Chengde Mountain Resort.jpg'],
  ['huabei', 'qinhuangdao', '산해관', '山海关', '장성이 바다와 만나는 관문입니다.', '친황다오 · 기차', 'palace', 'Shanhaiguan.jpg'],
  ['huabei', 'datong', '윈강석굴', '云冈石窟', '북위 시대 석굴 불상군입니다.', '다퉁 · 버스', 'temple', 'Yungang Grottoes.jpg'],
  ['huabei', 'wutaishan', '오대산', '五台山', '불교 성지 산과 사원 마을입니다.', '신장 · 버스', 'temple', 'Mount Wutai.jpg'],
  ['huabei', 'pingyao', '평요고성', '平遥古城', '명·청 성벽이 남은 옛 도시입니다.', '진중 · 기차', 'town', 'Pingyao Ancient City.jpg'],
  ['huabei', 'jinzhong', '교가대원', '乔家大院', '산시 대상인의 저택 건축입니다.', '치셴 · 버스', 'palace', 'Qiao Family Compound.jpg'],
  ['huabei', 'taihang', '태항산 대협곡', '太行山大峡谷', '절벽과 협곡 산책로가 이어집니다.', '창즈 · 버스', 'mountain', 'Taihang Mountains.jpg'],

  ['dongbei', 'shenyang', '선양고궁', '沈阳故宫', '청 초기 황궁입니다. 자금성보다 규모가 작습니다.', '선양 · 지하철', 'palace', 'Mukden Palace.jpg'],
  ['dongbei', 'dalian', '싱하이광장', '星海广场', '발해 바닷가의 도시 광장입니다.', '사허커우 · 지하철 2호선', 'beach', 'Xinghai Square Dalian.jpg'],
  ['dongbei', 'dalian', '라오후탄', '老虎滩海洋公园', '해변과 해양 전시가 있는 공원입니다.', '중산 · 버스', 'park', 'Laohutan Dalian.jpg'],
  ['dongbei', 'dalian', '뤼순 구항', '旅顺口', '항구와 요새 유적이 남은 해안입니다.', '뤼순커우 · 버스', 'beach', 'Lüshun Port.jpg'],
  ['dongbei', 'anshan', '첸산', '千山', '기암과 사원이 있는 안산의 명산입니다.', '안산 · 버스', 'mountain', 'Qianshan Anshan.jpg'],
  ['dongbei', 'benxi', '번시 수이동', '本溪水洞', '지하 하천을 배로 지나는 동굴입니다.', '번시 · 버스', 'lake', 'Benxi Water Cave.jpg'],
  ['dongbei', 'changchun', '위성황궁', '伪满皇宫博物院', '만주국 황궁 박물관입니다.', '창춘 · 버스', 'palace', 'Museum of the Imperial Palace of Manchukuo.jpg'],
  ['dongbei', 'changchun', '징웨탄', '净月潭', '숲과 호수 산책로가 있는 공원입니다.', '창춘 · 경철', 'park', 'Jingyuetan.jpg'],
  ['dongbei', 'baekdusan', '백두산 천지', '长白山天池', '화구호 천지를 오르는 고원 일정입니다.', '안투 · 셔틀', 'lake', 'Heaven Lake of Tianchi, Changbai Mountains.jpg'],
  ['dongbei', 'harbin', '성 소피아 성당', '圣索菲亚教堂', '러시아풍 성당과 광장입니다.', '다오리 · 도보', 'temple', 'Saint Sophia Cathedral Harbin.jpg'],
  ['dongbei', 'harbin', '중앙대가', '中央大街', '유럽풍 건물이 이어지는 보행 거리입니다.', '다오리 · 도보', 'town', 'Central Street Harbin.jpg'],
  ['dongbei', 'harbin', '태양도', '太阳岛', '송화강 건너 공원과 설경 명소입니다.', '쑹베이 · 케이블카·버스', 'park', 'Sun Island Harbin.jpg'],

  ['huadong', 'shanghai', '와이탄', '外滩', '황푸강 서쪽 역사 건축과 야경입니다.', '황푸 · 지하철 2·10호선', 'town', 'The Bund Shanghai.jpg'],
  ['huadong', 'shanghai', '위위안', '豫园', '명대 정원과 예원 상점가입니다.', '황푸 · 지하철 10호선', 'park', 'Yu Garden Shanghai.jpg'],
  ['huadong', 'shanghai', '동방명주', '东方明珠广播电视塔', '푸둥 스카이라인 전망 탑입니다.', '푸둥 · 지하철 2호선', 'town', 'Oriental Pearl Tower.jpg'],
  ['huadong', 'nanjing', '중산릉', '中山陵', '쑨원의 능과 계단 산책입니다.', '난징 · 지하철·버스', 'palace', 'Sun Yat-sen Mausoleum.jpg'],
  ['huadong', 'nanjing', '부자묘·진회하', '夫子庙秦淮风光带', '진회하 야경과 옛 거리입니다.', '친화이 · 지하철', 'town', 'Qinhuai River Nanjing.jpg'],
  ['huadong', 'suzhou', '졸정원', '拙政园', '쑤저우 대표 고전 정원입니다.', '구쑤 · 버스', 'park', 'Humble Administrator Garden.jpg'],
  ['huadong', 'suzhou', '한산사', '寒山寺', '종소리로 알려진 운하 옆 사찰입니다.', '구쑤 · 버스', 'temple', 'Hanshan Temple Suzhou.jpg'],
  ['huadong', 'hangzhou', '서호', '西湖', '호수 산책과 뱃놀이가 중심입니다.', '항저우 · 버스·도보', 'lake', 'West Lake Hangzhou.jpg'],
  ['huadong', 'hangzhou', '영은사', '灵隐寺', '서호 서쪽 산기슭 고찰입니다.', '시후 · 버스', 'temple', 'Lingyin Temple.jpg'],
  ['huadong', 'wuzhen', '우전 수향', '乌镇', '운하와 다리가 남은 수향 마을입니다.', '퉁샹 · 버스', 'town', 'Wuzhen.jpg'],
  ['huadong', 'huangshan', '황산', '黄山风景区', '기암과 운해를 보는 산악 경관입니다.', '황산 · 케이블카', 'mountain', 'Huangshan.jpg'],
  ['huadong', 'huangshan', '훙춘 고촌', '宏村', '백벽 가옥과 연못이 있는 옛 마을입니다.', '이현 · 버스', 'town', 'Hongcun.jpg'],
  ['huadong', 'huangshan', '시디', '西递', '황산 남쪽 고전 마을입니다.', '이현 · 버스', 'town', 'Xidi.jpg'],
  ['huadong', 'lushan', '여산', '庐山', '운해와 별장이 있는 명산입니다.', '주장 · 버스', 'mountain', 'Mount Lu.jpg'],
  ['huadong', 'jingdezhen', '징더전 고요', '景德镇古窑民俗博览区', '도자기 가마와 공방 거리입니다.', '징더전 · 버스', 'town', 'Jingdezhen.jpg'],
  ['huadong', 'wuyishan', '무이산', '武夷山', '차 산지와 구곡계 뗏목입니다.', '우이산 · 버스', 'mountain', 'Wuyi Mountains.jpg'],
  ['huadong', 'xiamen', '고랑위', '鼓浪屿', '섬 골목과 식민지 건축입니다.', '샤먼 · 페리', 'town', 'Gulangyu.jpg'],
  ['huadong', 'fuzhou', '싼팡치샹', '三坊七巷', '옛 저택 골목이 남은 거리입니다.', '푸저우 · 도보', 'town', 'Three Lanes and Seven Alleys.jpg'],

  ['shandong', 'jinan', '바오투취안', '趵突泉', '제남의 대표 샘과 공원입니다.', '리샤 · 버스', 'park', 'Baotu Spring.jpg'],
  ['shandong', 'taian', '태산', '泰山', '오악 가운데 으뜸으로 꼽히는 산입니다.', '타이안 · 케이블카·등산', 'mountain', 'Mount Tai.jpg'],
  ['shandong', 'qufu', '곡부 삼공', '曲阜三孔', '공묘, 공부, 공림을 함께 봅니다.', '취푸 · 기차', 'temple', 'Temple of Confucius Qufu.jpg'],
  ['shandong', 'qingdao', '잔교', '栈桥', '청도 앞바다로 뻗은 부두입니다.', '스난 · 지하철·도보', 'beach', 'Zhanqiao Qingdao.jpg'],
  ['shandong', 'qingdao', '라오산', '崂山', '바다와 도교 사원이 있는 산입니다.', '라오산 · 버스', 'mountain', 'Laoshan.jpg'],
  ['shandong', 'qingdao', '팔대관', '八大关', '별장과 가로수가 있는 해변 거리입니다.', '스난 · 도보', 'town', 'Badaguan Qingdao.jpg'],
  ['shandong', 'yantai', '봉래각', '蓬莱阁', '바다 위 누각과 해안 절벽입니다.', '펑라이 · 버스', 'palace', 'Penglai Pavilion.jpg'],
  ['shandong', 'yantai', '양마도', '养马岛', '해안 드라이브와 섬 산책입니다.', '무핑 · 버스', 'beach', 'Yangma Island.jpg'],

  ['zhongyuan', 'luoyang', '룽먼석굴', '龙门石窟', '이수 강변 석굴 불상군입니다.', '뤄양 · 버스', 'temple', 'Longmen Grottoes.jpg'],
  ['zhongyuan', 'luoyang', '백마사', '白马寺', '중국에 처음 세워진 불교 사찰로 전해집니다.', '뤄양 · 버스', 'temple', 'White Horse Temple.jpg'],
  ['zhongyuan', 'dengfeng', '소림사', '少林寺', '숭산 기슭의 선종 사찰입니다.', '덩펑 · 버스', 'temple', 'Shaolin Temple.jpg'],
  ['zhongyuan', 'kaifeng', '개봉 청명상하원', '清明上河园', '송대 거리를 재현한 테마 정원입니다.', '카이펑 · 버스', 'park', '清明上河园.jpg'],
  ['zhongyuan', 'anyang', '은허', '殷墟', '상나라 도읍 유적입니다.', '안양 · 버스', 'palace', 'Yinxu.jpg'],
  ['zhongyuan', 'taihang', '훙치취', '红旗渠', '절벽을 따라 판 관개 수로입니다.', '린저우 · 버스', 'mountain', 'Red Flag Canal.jpg'],
  ['zhongyuan', 'wudang', '우당산', '武当山', '도교 사원과 능선 산책입니다.', '스옌 · 버스', 'temple', 'Wudang Mountains.jpg'],
  ['zhongyuan', 'wuhan', '황학루', '黄鹤楼', '양쯔강이 내려다보이는 누각입니다.', '우창 · 지하철', 'palace', 'Yellow Crane Tower.jpg'],
  ['zhongyuan', 'enshi', '언스 대협곡', '恩施大峡谷', '카르스트 절벽 산책로입니다.', '언스 · 버스', 'mountain', 'Enshi Grand Canyon.jpg'],
  ['zhongyuan', 'zhangjiajie', '장가계 무릉원', '武陵源', '기둥 봉우리가 모인 산림 공원입니다.', '우링위안 · 셔틀', 'mountain', 'Zhangjiajie National Forest Park.jpg'],
  ['zhongyuan', 'zhangjiajie', '톈먼산', '天门山', '케이블카와 하늘 문으로 오르는 산입니다.', '융딩 · 케이블카', 'mountain', 'Tianmen Mountain.jpg'],
  ['zhongyuan', 'fenghuang', '펑황고성', '凤凰古城', '강가 목조 가옥이 남은 옛 도시입니다.', '펑황 · 버스', 'town', 'Fenghuang Ancient Town.jpg'],

  ['xibei', 'xian', '병마용', '秦始皇帝陵博物院', '진시황릉 앞 병마용 갱입니다.', '린퉁 · 버스', 'palace', 'Terracotta Army Pit 1.jpg'],
  ['xibei', 'xian', '시안 성벽', '西安城墙', '명대 성벽을 걷거나 자전거로 돕니다.', '베이린 · 지하철', 'palace', 'Xi\'an City Wall.jpg'],
  ['xibei', 'xian', '대안탑', '大雁塔', '현장의 불경 번역과 연결된 탑입니다.', '옌타 · 지하철', 'temple', 'Giant Wild Goose Pagoda.jpg'],
  ['xibei', 'xian', '화청궁', '华清宫', '온천과 당대 이궁 유적입니다.', '린퉁 · 버스', 'palace', 'Huaqing Palace.jpg'],
  ['xibei', 'huashan', '화산', '华山', '가파른 화강암 능선 산입니다.', '화인 · 케이블카', 'mountain', 'Mount Hua.jpg'],
  ['xibei', 'hukou', '후커우 폭포', '壶口瀑布', '황허가 좁은 골로 떨어지는 폭포입니다.', '옌안·린펀 · 버스', 'lake', 'Hukou Waterfall.jpg'],
  ['xibei', 'tianshui', '마이적산석굴', '麦积山石窟', '절벽에 붙은 석굴 사원입니다.', '톈수이 · 버스', 'temple', 'Maijishan Grottoes.jpg'],
  ['xibei', 'jiayuguan', '가욕관', '嘉峪关', '만리장성 서쪽 끝 관문입니다.', '자위관 · 버스', 'palace', 'Jiayuguan Fort.jpg'],
  ['xibei', 'dunhuang', '막고굴', '莫高窟', '사막 절벽의 불교 석굴입니다.', '둔황 · 버스·예약', 'temple', 'Mogao Caves.jpg'],
  ['xibei', 'dunhuang', '명사산·월아천', '鸣沙山月牙泉', '모래 언덕과 초승달 샘입니다.', '둔황 · 버스', 'mountain', 'Crescent Lake Dunhuang.jpg'],
  ['xibei', 'qinghaihu', '칭하이호', '青海湖', '고원 호수 일주와 유채 시즌이 유명합니다.', '시닝 · 버스', 'lake', 'Qinghai Lake.jpg'],
  ['xibei', 'xinjiang', '톈산 천지', '天山天池', '설산 아래 고산 호수입니다.', '우루무치 · 버스', 'lake', 'Heavenly Lake of Tianshan.jpg'],

  ['xinan', 'chengdu', '청두 판다기지', '成都大熊猫繁育研究基地', '판다를 가까이 보는 보호 기지입니다.', '청화 · 지하철·버스', 'park', 'Chengdu Research Base of Giant Panda Breeding.jpg'],
  ['xinan', 'chengdu', '두보초당', '杜甫草堂', '시인 두보의 옛집 정원입니다.', '칭양 · 버스', 'park', 'Du Fu Thatched Cottage.jpg'],
  ['xinan', 'dujiangyan', '두장옌', '都江堰', '고대 수리 시설과 강변 산책입니다.', '두장옌 · 고속철', 'lake', 'Dujiangyan.jpg'],
  ['xinan', 'qingcheng', '청성산', '青城山', '도교 사원이 있는 숲 산입니다.', '두장옌 · 버스', 'temple', 'Mount Qingcheng.jpg'],
  ['xinan', 'leshan', '러산대불', '乐山大佛', '강가 절벽에 새긴 대불입니다.', '러산 · 기차·배', 'temple', 'Leshan Giant Buddha.jpg'],
  ['xinan', 'emei', '어메이산', '峨眉山', '불교 명산과 정상 전망입니다.', '어메이산 · 케이블카', 'mountain', 'Mount Emei.jpg'],
  ['xinan', 'jiuzhaigou', '주자이거우', '九寨沟', '계단식 호수와 폭포 계곡입니다.', '주자이거우 · 셔틀', 'lake', 'Jiuzhaigou.jpg'],
  ['xinan', 'chongqing', '다쭈석각', '大足石刻', '당·송 불교 석각군입니다.', '다쭈 · 버스', 'temple', 'Dazu Rock Carvings.jpg'],
  ['xinan', 'chongqing', '우룽 카르스트', '武隆喀斯特', '천연 석회암 다리와 계곡입니다.', '우룽 · 버스', 'mountain', 'Wulong Karst.jpg'],
  ['xinan', 'yunnan', '석림', '石林', '카르스트 돌기둥 숲입니다.', '쿤밍 · 버스', 'mountain', 'Shilin Stone Forest.jpg'],
  ['xinan', 'yunnan', '다리 고성', '大理古城', '창산과 얼하이 사이 옛 도시입니다.', '다리 · 기차', 'town', 'Dali Old Town.jpg'],
  ['xinan', 'yunnan', '리장 고성', '丽江古城', '수로와 목조 가옥의 고성입니다.', '리장 · 버스', 'town', 'Old Town of Lijiang.jpg'],
  ['xinan', 'yunnan', '옥룡설산', '玉龙雪山', '리장 북쪽 설산과 케이블카입니다.', '리장 · 버스', 'mountain', 'Jade Dragon Snow Mountain.jpg'],
  ['xinan', 'guizhou', '황과수 폭포', '黄果树瀑布', '카르스트 대폭포 경관입니다.', '안순 · 버스', 'lake', 'Huangguoshu Waterfall.jpg'],

  ['nanbu', 'guangzhou', '광저우탑', '广州塔', '주장 강변 전망 탑입니다.', '하이주 · 지하철', 'town', 'Canton Tower.jpg'],
  ['nanbu', 'shenzhen', '세계지창', '世界之窗', '세계 명소를 축소한 테마 공원입니다.', '난산 · 지하철', 'park', 'Window of the World Shenzhen.jpg'],
  ['nanbu', 'guilin', '리강', '漓江', '카르스트 봉우리 사이 강 유람입니다.', '구이린·양숴 · 유람선', 'lake', 'Li River.jpg'],
  ['nanbu', 'guilin', '양숴 서거리', '阳朔西街', '리강 남쪽 거리와 자전거 코스입니다.', '양숴 · 버스', 'town', 'Yangshuo West Street.jpg'],
  ['nanbu', 'detian', '더톈 폭포', '德天瀑布', '국경 하천의 넓은 폭포입니다.', '충쭤 · 버스', 'lake', 'Detian Waterfall.jpg'],
  ['nanbu', 'sanya', '싼야 야룽완', '亚龙湾', '하이난 대표 해변 만입니다.', '싼야 · 버스', 'beach', 'Yalong Bay.jpg'],
  ['nanbu', 'hongkong', '빅토리아피크', '太平山', '홍콩 섬 정상 야경입니다.', '홍콩섬 · 피크 트램', 'mountain', 'Victoria Peak Hong Kong.jpg'],
  ['nanbu', 'macau', '성 바울 성당 유적', '大三巴牌坊', '마카오 역사 지구의 대표 유적입니다.', '마카오 · 도보', 'palace', 'Ruins of Saint Paul\'s.jpg'],
]

function regionOf(slug) {
  return CN_FAMOUS_REGIONS.find((row) => row.slug === slug)
}

export const CN_FAMOUS_SPOTS = ROWS.map((row, index) => {
  const [region, city, name, nameZh, body, tip, sightType, wiki] = row
  const regionInfo = regionOf(region)
  const id = `spot-cn-${String(index + 1).padStart(3, '0')}`
  const cityInfo = CITY_INFO[city]
  return {
    id,
    cityId: regionInfo.id,
    cityIds: [regionInfo.id, cityInfo].filter(Boolean),
    name,
    nameZh,
    body,
    tip,
    photoId: id,
    sort: index + 1,
    catalog: true,
    market: 'cn',
    src: `/samples/spots/${id}.jpg`,
    city,
    region,
    sightType,
    wiki,
    addressZh: nameZh,
  }
})

export const CN_FAMOUS_INFO = CN_FAMOUS_REGIONS.map((region) => {
  const spots = CN_FAMOUS_SPOTS.filter((row) => row.region === region.slug)
  const names = spots.slice(0, 4).map((row) => row.name).join('·')
  return {
    id: region.id,
    market: 'cn',
    place: region.place,
    title: region.label,
    body: `중국 유명 관광지 ${spots.length}곳. ${names} 등을 가까운 도시끼리 이을 수 있습니다.`,
    photoId: region.cover,
    src: region.cover === 'xian' ? '' : `/samples/${region.cover}.jpg`,
    catalog: true,
    sort: region.sort,
    spotCount: spots.length,
    region: region.slug,
  }
})

export const CN_FAMOUS_GALLERY_PHOTOS = CN_FAMOUS_SPOTS.map((row) => ({
  id: row.id,
  title: row.name,
  src: row.src,
  catalog: true,
  city: row.city,
  cities: [row.city, row.region],
  category: 'sight',
  sightType: row.sightType,
  market: 'cn',
}))

export const CN_GALLERY_CITIES = [
  { slug: 'huabei', label: '화북', labelZh: '华北' },
  { slug: 'dongbei', label: '동북', labelZh: '东北' },
  { slug: 'huadong', label: '화동', labelZh: '华东' },
  { slug: 'shandong', label: '산둥', labelZh: '山东' },
  { slug: 'zhongyuan', label: '중원', labelZh: '中原' },
  { slug: 'xibei', label: '서북', labelZh: '西北' },
  { slug: 'xinan', label: '서남', labelZh: '西南' },
  { slug: 'nanbu', label: '남부', labelZh: '华南' },
  { slug: 'tianjin', label: '톈진', labelZh: '天津' },
  { slug: 'chengde', label: '청더', labelZh: '承德' },
  { slug: 'qinhuangdao', label: '친황다오', labelZh: '秦皇岛' },
  { slug: 'datong', label: '다퉁', labelZh: '大同' },
  { slug: 'wutaishan', label: '오대산', labelZh: '五台山' },
  { slug: 'pingyao', label: '평요', labelZh: '平遥' },
  { slug: 'jinzhong', label: '진중', labelZh: '晋中' },
  { slug: 'shenyang', label: '선양', labelZh: '沈阳' },
  { slug: 'anshan', label: '안산', labelZh: '鞍山' },
  { slug: 'benxi', label: '번시', labelZh: '本溪' },
  { slug: 'changchun', label: '창춘', labelZh: '长春' },
  { slug: 'jilin', label: '지린', labelZh: '吉林' },
  { slug: 'nanjing', label: '난징', labelZh: '南京' },
  { slug: 'suzhou', label: '쑤저우', labelZh: '苏州' },
  { slug: 'hangzhou', label: '항저우', labelZh: '杭州' },
  { slug: 'wuzhen', label: '우전', labelZh: '乌镇' },
  { slug: 'lushan', label: '여산', labelZh: '庐山' },
  { slug: 'jingdezhen', label: '징더전', labelZh: '景德镇' },
  { slug: 'wuyishan', label: '무이산', labelZh: '武夷山' },
  { slug: 'xiamen', label: '샤먼', labelZh: '厦门' },
  { slug: 'fuzhou', label: '푸저우', labelZh: '福州' },
  { slug: 'jinan', label: '지난', labelZh: '济南' },
  { slug: 'taian', label: '타이안', labelZh: '泰安' },
  { slug: 'qufu', label: '취푸', labelZh: '曲阜' },
  { slug: 'luoyang', label: '뤄양', labelZh: '洛阳' },
  { slug: 'dengfeng', label: '덩펑', labelZh: '登封' },
  { slug: 'kaifeng', label: '카이펑', labelZh: '开封' },
  { slug: 'anyang', label: '안양', labelZh: '安阳' },
  { slug: 'wudang', label: '우당산', labelZh: '武当山' },
  { slug: 'wuhan', label: '우한', labelZh: '武汉' },
  { slug: 'enshi', label: '언스', labelZh: '恩施' },
  { slug: 'fenghuang', label: '펑황', labelZh: '凤凰' },
  { slug: 'huashan', label: '화산', labelZh: '华山' },
  { slug: 'hukou', label: '후커우', labelZh: '壶口' },
  { slug: 'tianshui', label: '톈수이', labelZh: '天水' },
  { slug: 'jiayuguan', label: '자위관', labelZh: '嘉峪关' },
  { slug: 'dunhuang', label: '둔황', labelZh: '敦煌' },
  { slug: 'qinghaihu', label: '칭하이호', labelZh: '青海湖' },
  { slug: 'xinjiang', label: '신장', labelZh: '新疆' },
  { slug: 'dujiangyan', label: '두장옌', labelZh: '都江堰' },
  { slug: 'qingcheng', label: '청성산', labelZh: '青城山' },
  { slug: 'leshan', label: '러산', labelZh: '乐山' },
  { slug: 'emei', label: '어메이산', labelZh: '峨眉山' },
  { slug: 'jiuzhaigou', label: '주자이거우', labelZh: '九寨沟' },
  { slug: 'guilin', label: '구이린', labelZh: '桂林' },
  { slug: 'detian', label: '더톈', labelZh: '德天' },
  { slug: 'sanya', label: '싼야', labelZh: '三亚' },
  { slug: 'macau', label: '마카오', labelZh: '澳门' },
]

function addDays(iso, n) {
  const d = new Date(`${iso}T00:00:00`)
  d.setDate(d.getDate() + n)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function threeStarNightly(place) {
  const text = String(place || '')
  if (/홍콩|마카오/.test(text)) return 145000
  if (/베이징|상하이/.test(text)) return 98000
  if (/황산/.test(text)) return 110000
  if (/장가계|리장|둔황|주자이/.test(text)) return 82000
  return 72000
}

function threeStarHotel(name, place) {
  const raw = String(name || place || '시내').replace(/\s*3성급 호텔$/, '').replace(/\s*호텔$/, '')
  return `${raw} 3성급 호텔`
}

function sample(id, sort, nights, place, title, airport, airportName, airline, flightOut, flightIn, hotel, hotelPlace, days, returnAirport = airport) {
  const start = '2026-09-15'
  const items = []
  items.push({
    id: `${id}-f0`,
    dayIndex: 0,
    time: '08:20',
    kind: 'flight',
    title: `${flightOut} 인천 → ${place}`,
    subtitle: airline,
    place: `ICN 08:20 → ${airport} 09:50`,
    cost: 420000,
    flight: { flightNo: flightOut, airline, destination: `${place} (${airport})`, arriveTime: '09:50', departTerminal: 'T1' },
  })
  for (let d = 0; d < nights; d += 1) {
    const day = days[d]
    const stayPlace = day.hotelPlace || hotelPlace
    const stayCost = threeStarNightly(`${day.hotel || hotel} ${stayPlace} ${day.place || ''}`)
    items.push({ id: `${id}-h${d}`, dayIndex: d, time: d === 0 ? '15:00' : '12:00', kind: 'hotel', title: threeStarHotel(day.hotel || hotel, stayPlace), place: stayPlace, cost: stayCost, budgetCost: stayCost, note: '3성급 1박 기준' })
    if (day.move) {
      items.push({ id: `${id}-tr${d}`, dayIndex: d, time: '08:40', kind: 'transport', title: day.move, transportMode: 'train', place: day.movePlace || '', cost: 28000 })
    }
    day.sights.forEach((sight, i) => {
      items.push({
        id: `${id}-s${d}-${i}`,
        dayIndex: d,
        time: `${String(9 + i * 2).padStart(2, '0')}:10`,
        kind: 'sight',
        title: sight,
        place: day.place,
        cost: i === 0 ? 18000 : 0,
      })
    })
    items.push({ id: `${id}-l${d}`, dayIndex: d, time: '12:30', kind: 'meal', title: day.lunch, mealSlot: 'lunch', place: day.place, cost: 28000 })
    items.push({ id: `${id}-d${d}`, dayIndex: d, time: '18:40', kind: 'meal', title: day.dinner, mealSlot: 'dinner', place: day.place, cost: 48000 })
  }
  const last = days[nights]
  last.sights.forEach((sight, i) => {
    items.push({
      id: `${id}-sL-${i}`,
      dayIndex: nights,
      time: `${String(9 + i * 2).padStart(2, '0')}:10`,
      kind: 'sight',
      title: sight,
      place: last.place,
      cost: 0,
    })
  })
  items.push({ id: `${id}-lL`, dayIndex: nights, time: '12:00', kind: 'meal', title: last.lunch, mealSlot: 'lunch', place: last.place, cost: 26000 })
  items.push({
    id: `${id}-fL`,
    dayIndex: nights,
    time: '17:50',
    kind: 'flight',
    title: `${flightIn} ${last.place} → 인천`,
    subtitle: airline,
    place: `${returnAirport} 17:50 → ICN 20:20`,
    cost: 0,
    flight: { flightNo: flightIn, airline, destination: '서울 (ICN)', arriveTime: '20:20', arriveTerminal: 'T1' },
  })
  return {
    id,
    sort,
    nights,
    place,
    title,
    destination: place,
    market: 'cn',
    trip: {
      id: `sample-${id}`,
      title,
      destination: place,
      startDate: start,
      endDate: addDays(start, nights),
      adults: 2,
      children: 0,
      market: 'cn',
      items,
    },
  }
}

export const CN_FAMOUS_SAMPLES = [
  sample('cn-huabei', 20, 4, '화북', '화북 고궁과 장성 5일', 'PEK', '北京首都国际机场', '중국국제항공', 'CA126', 'CA125', '베이징 호텔', '둥청구', [
    { place: '베이징', sights: ['자금성', '천단공원'], lunch: '베이징 오리', dinner: '후퉁 요리' },
    { place: '베이징', sights: ['이화원', '원명원'], lunch: '이화원 근처', dinner: '왕푸징' },
    { place: '베이징', sights: ['만리장성 무톈위', '명십삼릉'], lunch: '장성 입구', dinner: '베이징 요리' },
    { place: '청더', move: '베이징 → 청더', movePlace: '베이징 → 청더', hotel: '청더 호텔', hotelPlace: '청더', sights: ['청더 피서산장'], lunch: '청더', dinner: '청더 석식' },
    { place: '톈진', move: '청더 → 톈진', sights: ['톈진 고문화거리'], lunch: '톈진' },
  ], 'TSN'),
  sample('cn-dongbei', 21, 4, '동북', '동북 하얼빈과 백두산 5일', 'HRB', '哈尔滨太平国际机场', '중국남방항공', 'CZ316', 'CZ315', '하얼빈 호텔', '중앙대가', [
    { place: '하얼빈', sights: ['성 소피아 성당', '중앙대가'], lunch: '하얼빈', dinner: '러시아 요리' },
    { place: '하얼빈', sights: ['태양도'], lunch: '태양도', dinner: '하얼빈 석식' },
    { place: '백두산', move: '하얼빈 → 백두산', hotel: '이도백하 호텔', hotelPlace: '이도백하', sights: ['백두산 천지'], lunch: '북파', dinner: '온천 석식' },
    { place: '선양', move: '백두산 → 선양', hotel: '선양 호텔', hotelPlace: '선양', sights: ['선양고궁'], lunch: '선양', dinner: '동북 요리' },
    { place: '하얼빈', move: '선양 → 하얼빈', sights: ['중앙대가'], lunch: '하얼빈' },
  ]),
  sample('cn-huadong', 22, 5, '화동', '화동 상하이 쑤저우 항저우 황산 6일', 'PVG', '上海浦东国际机场', '중국동방항공', 'MU5032', 'MU5031', '상하이 호텔', '황푸', [
    { place: '상하이', sights: ['와이탄', '위위안'], lunch: '위위안', dinner: '와이탄 야경' },
    { place: '쑤저우', move: '상하이 → 쑤저우', hotel: '쑤저우 호텔', hotelPlace: '쑤저우', sights: ['졸정원', '한산사'], lunch: '쑤저우', dinner: '쑤저우 석식' },
    { place: '항저우', move: '쑤저우 → 항저우', hotel: '항저우 호텔', hotelPlace: '서호', sights: ['서호', '영은사'], lunch: '서호', dinner: '항저우 석식' },
    { place: '황산', move: '항저우 → 황산', hotel: '황산 호텔', hotelPlace: '툰시', sights: ['황산'], lunch: '황산', dinner: '황산 석식' },
    { place: '황산', hotel: '황산 호텔', hotelPlace: '툰시', sights: ['훙춘 고촌', '시디'], lunch: '이현', dinner: '툰시' },
    { place: '상하이', move: '황산 → 상하이', sights: ['동방명주'], lunch: '푸둥' },
  ]),
  sample('cn-shandong', 23, 4, '산둥', '산둥 청도 태산 곡부 5일', 'TAO', '青岛胶东国际机场', '산둥항공', 'SC4612', 'SC4611', '청도 호텔', '스난', [
    { place: '청도', sights: ['잔교', '팔대관'], lunch: '청도', dinner: '해산물' },
    { place: '청도', sights: ['라오산'], lunch: '라오산', dinner: '맥주 거리' },
    { place: '타이안', move: '청도 → 타이안', hotel: '타이안 호텔', hotelPlace: '타이안', sights: ['태산'], lunch: '타이안', dinner: '타이안 석식' },
    { place: '취푸', move: '타이안 → 취푸', hotel: '취푸 호텔', hotelPlace: '취푸', sights: ['곡부 삼공'], lunch: '취푸', dinner: '취푸 석식' },
    { place: '청도', move: '취푸 → 청도', sights: ['잔교'], lunch: '청도' },
  ], 'TAO'),
  sample('cn-zhongyuan', 24, 4, '중원', '중원 뤄양 숭산 장가계 5일', 'LYA', '洛阳北郊机场', '중국남방항공', 'CZ3398', 'CZ3397', '뤄양 호텔', '뤄양', [
    { place: '뤄양', sights: ['룽먼석굴', '백마사'], lunch: '뤄양', dinner: '뤄양 석식' },
    { place: '덩펑', move: '뤄양 → 덩펑', hotel: '덩펑 호텔', hotelPlace: '덩펑', sights: ['소림사'], lunch: '덩펑', dinner: '덩펑 석식' },
    { place: '장가계', move: '덩펑 → 장가계', hotel: '장가계 호텔', hotelPlace: '우링위안', sights: ['장가계 무릉원'], lunch: '무릉원', dinner: '장가계' },
    { place: '장가계', hotel: '장가계 호텔', hotelPlace: '우링위안', sights: ['톈먼산'], lunch: '톈먼산', dinner: '장가계 석식' },
    { place: '펑황', move: '장가계 → 펑황', sights: ['펑황고성'], lunch: '펑황' },
  ], 'DYG'),
  sample('cn-xibei', 25, 4, '서북', '서북 시안과 둔황 5일', 'XIY', '西安咸阳国际机场', '중국동방항공', 'MU2103', 'MU2104', '시안 호텔', '베이린', [
    { place: '시안', sights: ['시안 성벽', '대안탑'], lunch: '회민가', dinner: '시안 요리' },
    { place: '시안', sights: ['병마용', '화청궁'], lunch: '린퉁', dinner: '시안 석식' },
    { place: '화산', move: '시안 → 화산', hotel: '화산 호텔', hotelPlace: '화인', sights: ['화산'], lunch: '화산', dinner: '화산 석식' },
    { place: '둔황', move: '시안 → 둔황', hotel: '둔황 호텔', hotelPlace: '둔황', sights: ['막고굴'], lunch: '둔황', dinner: '둔황 석식' },
    { place: '둔황', sights: ['명사산·월아천'], lunch: '둔황' },
  ], 'DNH'),
  sample('cn-xinan', 26, 6, '서남', '서남 청두 주자이 윈난 7일', 'TFU', '成都天府国际机场', '쓰촨항공', '3U3912', '3U3911', '청두 호텔', '칭양', [
    { place: '청두', sights: ['청두 판다기지', '두보초당'], lunch: '청두', dinner: '훠궈' },
    { place: '청두', sights: ['두장옌', '청성산'], lunch: '두장옌', dinner: '청두' },
    { place: '주자이', move: '청두 → 주자이거우', hotel: '주자이 호텔', hotelPlace: '주자이거우', sights: ['주자이거우'], lunch: '주자이', dinner: '주자이 석식' },
    { place: '쿤밍', move: '청두 → 쿤밍', hotel: '쿤밍 호텔', hotelPlace: '쿤밍', sights: ['석림'], lunch: '석림', dinner: '쿤밍' },
    { place: '다리', move: '쿤밍 → 다리', hotel: '다리 호텔', hotelPlace: '다리 고성', sights: ['다리 고성'], lunch: '다리', dinner: '다리 석식' },
    { place: '리장', move: '다리 → 리장', hotel: '리장 호텔', hotelPlace: '리장 고성', sights: ['리장 고성', '옥룡설산'], lunch: '리장', dinner: '리장 석식' },
    { place: '리장', sights: ['리장 고성'], lunch: '리장' },
  ], 'LJG'),
  sample('cn-nanbu', 27, 4, '남부', '남부 홍콩 마카오 계림 5일', 'HKG', '香港国际机场', '캐세이퍼시픽', 'CX411', 'CX410', '홍콩 호텔', '침사추이', [
    { place: '홍콩', sights: ['빅토리아피크'], lunch: '홍콩', dinner: '침사추이' },
    { place: '마카오', move: '홍콩 → 마카오', hotel: '마카오 호텔', hotelPlace: '마카오', sights: ['성 바울 성당 유적'], lunch: '마카오', dinner: '마카오 석식' },
    { place: '광저우', move: '마카오 → 광저우', hotel: '광저우 호텔', hotelPlace: '광저우', sights: ['광저우탑'], lunch: '광저우', dinner: '광저우 석식' },
    { place: '구이린', move: '광저우 → 구이린', hotel: '구이린 호텔', hotelPlace: '구이린', sights: ['리강'], lunch: '리강', dinner: '구이린' },
    { place: '양숴', move: '구이린 → 양숴', sights: ['양숴 서거리'], lunch: '양숴' },
  ], 'KWL'),
]

export function cnSpotBelongsToPlace(spot, cityId) {
  if (!spot || !cityId) return false
  if (spot.cityId === cityId) return true
  return Array.isArray(spot.cityIds) && spot.cityIds.includes(cityId)
}

if (CN_FAMOUS_SPOTS.length !== 100) {
  throw new Error(`중국 유명 관광지는 100곳이어야 합니다. 지금 ${CN_FAMOUS_SPOTS.length}곳`)
}
