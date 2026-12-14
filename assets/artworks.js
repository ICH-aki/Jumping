// 作品画像とクレジット。並び順はゲームの抽選順に影響しません。
const ARTWORKS = [
  {
    "title": "叫び",
    "artist": "エドヴァルド・ムンク",
    "year": "1893年",
    "image": "assets/images/artworks/artwork-01.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:The_Scream_by_Edvard_Munch,_1893_-_Nasjonalgalleriet.png",
    "license": "パブリックドメイン"
  },
  {
    "title": "罪",
    "artist": "フランツ・フォン・シュトゥック",
    "year": "1893年",
    "image": "assets/images/artworks/artwork-02.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Franz_von_Stuck_-_Die_S%C3%BCnde_(1893).jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "死と生",
    "artist": "グスタフ・クリムト",
    "year": "1910～1915年",
    "image": "assets/images/artworks/artwork-03.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Gustav_Klimt_041.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "アテナイの学堂",
    "artist": "ラファエロ・サンティ",
    "year": "1509～1511年",
    "image": "assets/images/artworks/artwork-04.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:The_School_of_Athens_by_Raffaello_Sanzio_da_Urbino,_Vatican.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "騎士の夢",
    "artist": "ラファエロ・サンティ",
    "year": "1504年頃",
    "image": "assets/images/artworks/artwork-05.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Vision_of_a_Knight.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "三美神",
    "artist": "ラファエロ・サンティ",
    "year": "1504～1505年頃",
    "image": "assets/images/artworks/artwork-06.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Rapha%C3%ABl_-_Les_Trois_Gr%C3%A2ces_-_Google_Art_Project_2.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "四季《春》",
    "artist": "ジュゼッペ・アルチンボルド",
    "year": "1573年",
    "image": "assets/images/artworks/artwork-07.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Giuseppe_Arcimboldo_-_Spring,_1573.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "四季《夏》",
    "artist": "ジュゼッペ・アルチンボルド",
    "year": "1573年",
    "image": "assets/images/artworks/artwork-08.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Giuseppe_Arcimboldo_-_Summer,_1573.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "四季《秋》",
    "artist": "ジュゼッペ・アルチンボルド",
    "year": "1573年",
    "image": "assets/images/artworks/artwork-09.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Giuseppe_Arcimboldo_-_Autumn,_1573.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "四季《冬》",
    "artist": "ジュゼッペ・アルチンボルド",
    "year": "1573年",
    "image": "assets/images/artworks/artwork-10.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Giuseppe_Arcimboldo_-_Winter,_1573.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "ぶらんこ",
    "artist": "ジャン・オノレ・フラゴナール",
    "year": "1767年頃",
    "image": "assets/images/artworks/artwork-11.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Fragonard_-_swing.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "真珠の耳飾りの少女",
    "artist": "ヨハネス・フェルメール",
    "year": "1665年頃",
    "image": "assets/images/artworks/artwork-12.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Johannes_Vermeer_-_Girl_with_a_Pearl_Earring_-_670_-_Mauritshuis.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "シテール島の巡礼",
    "artist": "アントワーヌ・ヴァトー",
    "year": "1717年",
    "image": "assets/images/artworks/artwork-13.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:L%27Embarquement_pour_Cyth%C3%A8re,_by_Antoine_Watteau,_from_C2RMF_retouched.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "河童",
    "artist": "鳥山石燕",
    "year": "1776年",
    "image": "assets/images/artworks/artwork-14.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Kappa_jap_myth.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "狐火",
    "artist": "鳥山石燕",
    "year": "1776年",
    "image": "assets/images/artworks/artwork-15.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:SekienKitsunebi.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "鎌鼬",
    "artist": "鳥山石燕",
    "year": "1776年",
    "image": "assets/images/artworks/artwork-16.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:SekienKamaitachi.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "夜のカフェテラス",
    "artist": "フィンセント・ファン・ゴッホ",
    "year": "1888年",
    "image": "assets/images/artworks/artwork-17.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Van_Gogh_-_Terrace_of_a_Caf%C3%A9_at_Night_(Place_du_Forum)_1888.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "星月夜",
    "artist": "フィンセント・ファン・ゴッホ",
    "year": "1889年",
    "image": "assets/images/artworks/artwork-18.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Vincent_van_Gogh_Starry_Night.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "糸杉と星の見える道",
    "artist": "フィンセント・ファン・ゴッホ",
    "year": "1890年",
    "image": "assets/images/artworks/artwork-19.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Vincent_van_Gogh_-_Road_with_Cypress_and_Star_-_c._12-15_May_1890.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "ローヌ川の星月夜",
    "artist": "フィンセント・ファン・ゴッホ",
    "year": "1888年",
    "image": "assets/images/artworks/artwork-20.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Starry_Night_Over_the_Rhone.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "夜の白い家",
    "artist": "フィンセント・ファン・ゴッホ",
    "year": "1890年",
    "image": "assets/images/artworks/artwork-21.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Van_Gogh_-_Das_wei%C3%9Fe_Haus_bei_Nacht.jpeg",
    "license": "パブリックドメイン"
  },
  {
    "title": "グランド・オダリスク",
    "artist": "ジャン＝オーギュスト＝ドミニク・アングル",
    "year": "1814年",
    "image": "assets/images/artworks/artwork-22.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Ingres_-_La_grande_odalisque_-_Louvre.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "ルイ十三世の誓願",
    "artist": "ジャン＝オーギュスト＝ドミニク・アングル",
    "year": "1824年",
    "image": "assets/images/artworks/artwork-23.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Le_Voeu_de_Louis_XIII.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "戴冠式のジャンヌ・ダルク",
    "artist": "ジャン＝オーギュスト＝ドミニク・アングル",
    "year": "1854年",
    "image": "assets/images/artworks/artwork-24.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Ingres_coronation_charles_vii.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "フォリー＝ベルジェール劇場のバー",
    "artist": "エドゥアール・マネ",
    "year": "1882年",
    "image": "assets/images/artworks/artwork-25.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Edouard_Manet,_A_Bar_at_the_Folies-Berg%C3%A8re.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "草上の昼食",
    "artist": "エドゥアール・マネ",
    "year": "1863年",
    "image": "assets/images/artworks/artwork-26.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:%C3%89douard_Manet_-_Le_D%C3%A9jeuner_sur_l%27herbe.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "オランピア",
    "artist": "エドゥアール・マネ",
    "year": "1863年",
    "image": "assets/images/artworks/artwork-27.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Manet,_Edouard_-_Olympia,_1863.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "テュルプ博士の解剖学講義",
    "artist": "レンブラント・ファン・レイン",
    "year": "1632年",
    "image": "assets/images/artworks/artwork-28.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Rembrandt_-_The_Anatomy_Lesson_of_Dr._Nicolaes_Tulp.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "夜警",
    "artist": "レンブラント・ファン・レイン",
    "year": "1642年",
    "image": "assets/images/artworks/artwork-29.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:The_Nightwatch_by_Rembrandt_-_Rijksmuseum.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "エウロペの誘拐",
    "artist": "レンブラント・ファン・レイン",
    "year": "1632年",
    "image": "assets/images/artworks/artwork-30.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Rembrandt_Harmensz._van_Rijn_-_The_Abduction_of_Europa_-_Google_Art_Project.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "アダムの創造",
    "artist": "ミケランジェロ・ブオナローティ",
    "year": "1511年頃",
    "image": "assets/images/artworks/artwork-31.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Michelangelo,_The_Creation_of_Adam.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "ホラティウス兄弟の誓い",
    "artist": "ジャック＝ルイ・ダヴィッド",
    "year": "1784年",
    "image": "assets/images/artworks/artwork-32.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Jacques-Louis_David,_Le_Serment_des_Horaces.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "サン・ベルナール峠を越えるボナパルト",
    "artist": "ジャック＝ルイ・ダヴィッド",
    "year": "1800～1801年",
    "image": "assets/images/artworks/artwork-33.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:David_-_Napoleon_crossing_the_Alps_-_Malmaison1.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "ソクラテスの死",
    "artist": "ジャック＝ルイ・ダヴィッド",
    "year": "1787年",
    "image": "assets/images/artworks/artwork-34.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:David_-_The_Death_of_Socrates.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "一角獣を抱く貴婦人",
    "artist": "ラファエロ・サンティ",
    "year": "1505～1506年頃",
    "image": "assets/images/artworks/artwork-35.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Raphael_Portrait_of_a_Lady_with_a_Unicorn.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "デルフォイの巫女",
    "artist": "ミケランジェロ・ブオナローティ",
    "year": "1509年頃",
    "image": "assets/images/artworks/artwork-36.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Michelangelo_-_Delphic_Sibyl.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "民衆を導く自由の女神",
    "artist": "ウジェーヌ・ドラクロワ",
    "year": "1830年",
    "image": "assets/images/artworks/artwork-37.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Eug%C3%A8ne_Delacroix_-_Le_28_Juillet._La_Libert%C3%A9_guidant_le_peuple.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "レディ・ジェーングレイの処刑",
    "artist": "ポール・ドラローシュ",
    "year": "1833年",
    "image": "assets/images/artworks/artwork-38.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:The_Execution_of_Lady_Jane_Grey_by_Paul_Delaroche.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "孤独な木",
    "artist": "カスパー・ダーヴィト・フリードリヒ",
    "year": "1822年",
    "image": "assets/images/artworks/artwork-39.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Caspar_David_Friedrich_-_Der_einsame_Baum_(1822).jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "落穂拾い",
    "artist": "ジャン＝フランソワ・ミレー",
    "year": "1857年",
    "image": "assets/images/artworks/artwork-40.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Millet_Gleaners.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "羊飼いの少女",
    "artist": "ジャン＝フランソワ・ミレー",
    "year": "1863～1864年頃",
    "image": "assets/images/artworks/artwork-41.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Jean-Fran%C3%A7ois_Millet_Pastora.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "晩鐘",
    "artist": "ジャン＝フランソワ・ミレー",
    "year": "1857～1859年",
    "image": "assets/images/artworks/artwork-42.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:JEAN-FRAN%C3%87OIS_MILLET_-_El_%C3%81ngelus_(Museo_de_Orsay,_1857-1859._%C3%93leo_sobre_lienzo,_55.5_x_66_cm).jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "12本のひまわり",
    "artist": "フィンセント・ファン・ゴッホ",
    "year": "1888年",
    "image": "assets/images/artworks/artwork-43.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Vase_with_Twelve_Sunflowers.jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "黄色い家",
    "artist": "フィンセント・ファン・ゴッホ",
    "year": "1888年",
    "image": "assets/images/artworks/artwork-44.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Vincent_van_Gogh_-_The_yellow_house_(%27The_street%27).jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "15本のひまわり",
    "artist": "フィンセント・ファン・ゴッホ",
    "year": "1888年",
    "image": "assets/images/artworks/artwork-45.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Vincent_van_Gogh_-_Sunflowers_(1888,_National_Gallery_London).jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "4本の切ったひまわり",
    "artist": "フィンセント・ファン・ゴッホ",
    "year": "1887年",
    "image": "assets/images/artworks/artwork-46.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Van_Gogh_-_Vier_verbl%C3%BChte_Sonnenblumen.jpeg",
    "license": "パブリックドメイン"
  },
  {
    "title": "2本の切ったひまわり",
    "artist": "フィンセント・ファン・ゴッホ",
    "year": "1887年",
    "image": "assets/images/artworks/artwork-47.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:Vincent_van_Gogh_-_Sunflowers_(Metropolitan_Museum_of_Art).jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "漁師の娘",
    "artist": "ウィリアム・アドルフ・ブーグロー",
    "year": "1872年",
    "image": "assets/images/artworks/artwork-48.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:William-Adolphe_Bouguereau_(1825-1905)_-_Daughter_of_Fisherman_(1872).jpg",
    "license": "パブリックドメイン"
  },
  {
    "title": "少女",
    "artist": "ウィリアム・アドルフ・ブーグロー",
    "year": "1878年",
    "image": "assets/images/artworks/artwork-49.jpg",
    "source": "https://commons.wikimedia.org/wiki/File:William_Adolphe_Bouguereau_-_Little_Girl_-_Google_Art_Project.jpg",
    "license": "パブリックドメイン"
  }
];
