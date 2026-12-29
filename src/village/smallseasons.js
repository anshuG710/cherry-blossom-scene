// The seventy-two small seasons: about five days each, every one named after something that can be seen or heard just then.
// They came from China; the astronomer Shibukawa Shunkai rewrote them for Japan in 1685. The dates move by a day from year to year.
import { daysIn } from './calendar.js';

const YEAR = `
0405 玄鳥至 | Tsubame kitaru | Swallows return
0410 鴻雁北 | Kōgan kaeru | Wild geese fly north
0415 虹始見 | Niji hajimete arawaru | Rainbows first appear
0420 葭始生 | Ashi hajimete shōzu | Reeds begin to sprout
0425 霜止出苗 | Shimo yamite nae izuru | Frosts end, rice seedlings grow
0430 牡丹華 | Botan hana saku | Peonies bloom
0505 蛙始鳴 | Kawazu hajimete naku | Frogs begin to sing
0510 蚯蚓出 | Mimizu izuru | Earthworms surface
0515 竹笋生 | Takenoko shōzu | Bamboo shoots emerge
0521 蚕起食桑 | Kaiko okite kuwa o hamu | Silkworms feast on mulberry
0526 紅花栄 | Benibana sakau | Safflowers flourish
0531 麦秋至 | Mugi no toki itaru | Wheat ripens
0606 蟷螂生 | Kamakiri shōzu | Praying mantises hatch
0611 腐草為螢 | Kusaretaru kusa hotaru to naru | Fireflies rise from the damp grass
0616 梅子黄 | Ume no mi kibamu | Plums turn yellow
0621 乃東枯 | Natsukarekusa karuru | Self-heal withers
0627 菖蒲華 | Ayame hana saku | Irises bloom
0702 半夏生 | Hange shōzu | Crow-dipper sprouts
0707 温風至 | Atsukaze itaru | Warm winds blow
0712 蓮始開 | Hasu hajimete hiraku | The first lotus opens
0717 鷹乃学習 | Taka sunawachi waza o narau | Young hawks learn to fly
0723 桐始結花 | Kiri hajimete hana o musubu | Paulownia trees bear seed
0729 土潤溽暑 | Tsuchi uruōte mushi atsushi | Damp earth, heavy air
0803 大雨時行 | Taiu tokidoki furu | Great rains come and go
0808 涼風至 | Suzukaze itaru | The first cool breeze
0813 寒蝉鳴 | Higurashi naku | Evening cicadas sing
0818 蒙霧升降 | Fukaki kiri matō | Thick mist drifts down
0823 綿柎開 | Wata no hana shibe hiraku | Cotton bolls open
0828 天地始粛 | Tenchi hajimete samushi | The heat lets go
0902 禾乃登 | Kokumono sunawachi minoru | Rice ripens
0908 草露白 | Kusa no tsuyu shiroshi | Dew glistens white on the grass
0913 鶺鴒鳴 | Sekirei naku | Wagtails sing
0918 玄鳥去 | Tsubame saru | Swallows leave
0923 雷乃収声 | Kaminari sunawachi koe o osamu | Thunder falls silent
0928 蟄虫坏戸 | Mushi kakurete to o fusagu | Insects close their doors
1003 水始涸 | Mizu hajimete karuru | The paddies are drained
1008 鴻雁来 | Kōgan kitaru | Wild geese return
1013 菊花開 | Kiku no hana hiraku | Chrysanthemums bloom
1018 蟋蟀在戸 | Kirigirisu to ni ari | Crickets sing by the door
1023 霜始降 | Shimo hajimete furu | First frost
1028 霎時施 | Kosame tokidoki furu | Light rain, now and then
1102 楓蔦黄 | Momiji tsuta kibamu | Maple and ivy turn
1107 山茶始開 | Tsubaki hajimete hiraku | Camellias begin to bloom
1112 地始凍 | Chi hajimete kōru | The earth begins to freeze
1117 金盞香 | Kinsenka saku | Daffodils bloom
1122 虹蔵不見 | Niji kakurete miezu | Rainbows hide
1127 朔風払葉 | Kitakaze konoha o harau | The north wind takes the leaves
1202 橘始黄 | Tachibana hajimete kibamu | Wild oranges turn gold
1207 閉塞成冬 | Sora samuku fuyu to naru | The sky closes, winter is here
1212 熊蟄穴 | Kuma ana ni komoru | Bears retreat to their dens
1217 鱖魚群 | Sake no uo muragaru | Salmon gather upstream
1222 乃東生 | Natsukarekusa shōzu | Self-heal sprouts
1227 麋角解 | Sawashika no tsuno otsuru | Deer shed their antlers
0101 雪下出麦 | Yuki watarite mugi nobiru | Wheat sprouts under the snow
0105 芹乃栄 | Seri sunawachi sakau | Parsley thrives
0110 水泉動 | Shimizu atataka o fukumu | Springs begin to stir
0115 雉始雊 | Kiji hajimete naku | Pheasants begin to call
0120 款冬華 | Fuki no hana saku | Butterbur buds
0125 水沢腹堅 | Sawamizu kōri tsumeru | Ice thickens on the streams
0130 鶏始乳 | Niwatori hajimete toya ni tsuku | Hens begin to lay
0204 東風解凍 | Harukaze kōri o toku | The east wind melts the ice
0209 黄鶯睍睆 | Kōō kenkan su | Bush warblers sing in the hills
0214 魚上氷 | Uo kōri o izuru | Fish rise through the ice
0219 土脉潤起 | Tsuchi no shō uruoi okoru | Rain softens the soil
0224 霞始靆 | Kasumi hajimete tanabiku | Haze begins to drift
0301 草木萌動 | Sōmoku mebae izuru | Grass sprouts, trees bud
0306 蟄虫啓戸 | Sugomori mushito o hiraku | Sleeping insects wake
0311 桃始笑 | Momo hajimete saku | The first peach blossoms
0316 菜虫化蝶 | Namushi chō to naru | Caterpillars become butterflies
0321 雀始巣 | Suzume hajimete sukū | Sparrows begin to nest
0326 櫻始開 | Sakura hajimete saku | The first cherry blossoms
0331 雷乃発声 | Kaminari sunawachi koe o hassu | Distant thunder`;

/** All of them, in the order of the village's year, which begins on the fourth of April. `from`: days since then. */
export const smallSeasons = YEAR.trim().split('\n').map((line, i) => {
  const [, month, day, kanji, romaji, words] = line.match(/^(\d\d)(\d\d) (\S+) \| (.+) \| (.+)$/), from = Math.round((Date.UTC(+month > 3 ? 2025 : 2026, month - 1, +day) - Date.UTC(2025, 3, 4)) / 864e5);
  return { kanji, romaji, words, from, number: (i + 12) % 72 + 1 };
});
/** The one that `turn` of the year (moment().turn) falls into. */
export function smallSeason(turn) { const day = daysIn(turn); return smallSeasons.findLast(s => s.from <= day) ?? smallSeasons.at(-1); }
