"use client";
import { usePreferences } from "./preferences";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Dialog } from "./dialog";
import { GameArt } from "./game-art";
import type { Game } from "@/lib/catalog";
import {TutorialVideo} from './tutorial-video';

const rules: Record<string, string[]> = {
  "ten-seconds": [
    "Başla düyməsini bas və sayğacın işə düşməsini gözlə.",
    "Saniyəölçəni 10,00 saniyədə saxla.",
  ],
  golf: [
    "Meydanda barmağını geri çək və burax. Çəkdiyin istiqamətin əksinə zərbə vurulur.",
    "Uzağa çəksən zərbə güclənir. Qum topu yavaşıdır, suya düşəndə top əvvəlki yerinə qayıdır.",
    "Hər dəlikdə hər oyunçu ən çox 3 zərbə vurur. Hər zərbədən sonra növbə dəyişir.",
  ],
  race: [
    "Qaz pedalını basılı saxla və sükanı sağa-sola çevir. Sürəti azaltmaq üçün tormozu bas.",
    "Konuslardan, yeşiklərdən və su gölməçələrindən yayın.",
    "Üç dövrəni mümkün qədər tez bitir.",
  ],
  estate: [
    "Zər at və düşdüyün boş əmlakı al. Rəqibin əmlakına düşsən, icarə ödə.",
    "Bir rəng qrupunun hamısını alanda əmlaka bina tikə və icarəni artıra bilərsən.",
    "12 raundun sonunda ən böyük sərvətin sahibi qalibdir. Hamı müflis olsa, son qalan oyunçu udur.",
  ],
  "daily-quiz": [
    "Bakı vaxtı ilə hər gün beş sual açılır. Hər sual üçün bir cavab seç.",
    "Beşinci sualdan sonra nəticəni dostlarınla paylaşa bilərsən.",
  ],
  reaction: [
    "Başla və ekranın yaşıl olmasını gözlə. Yaşıl siqnal gələn kimi toxun. Klaviaturada Enter və ya boşluq düyməsi də işləyir.",
    "Siqnaldan əvvəl toxunsan, cəhd sayılmır. Beş düzgün cəhddən sonra orta reaksiya vaxtını görəcəksən.",
    "Ən sürətli cəhd bu brauzerdə şəxsi rekord kimi saxlanır.",
  ],
  vampire: [
    "4–10 nəfər otağa qoşulur. Oyun başlayanda hər kəs öz gizli rol kartını açır.",
    "Gecə vampirlər hədəf seçir. Həkim bir oyunçunu qoruyur, detektiv isə bir oyunçunun hansı tərəfdə olduğunu öyrənir. Həkim və detektiv 5 nəfərdən başlayaraq qoşulur.",
    "Gündüz danışın və səs verin. Ən çox səs alan oyunçu çıxır. Birincilik bərabərdirsə, heç kim çıxmır.",
    "Kəndlilər bütün vampirləri tapanda qalib gəlir. Vampirlərin sayı digər oyunçuların sayına çatanda vampirlər qalib gəlir.",
  ],
  ludo:["Daşı evdən çıxarmaq üçün 6 at. Hər 6-dan sonra yenidən zər ata bilərsən.","Ulduzlu və başlanğıc xanalarında daşlar təhlükəsizdir. Başqa xanada rəqibin üstünə düşsən, onun daşı evə qayıdır.","Mərkəzə çatmaq üçün dəqiq zər at. Dörd daşını birinci çatdıran qalibdir."],
  "block-master": ["Bloku taxtaya sürüşdür və ya seçib xanaya toxun.","Tam xətlər silinir. Ardıcıl xətt təmizlədikcə kombo xalı artır.","Üç blok bitəndə yeniləri gəlir. Heç bir blok yerləşmirsə oyun bitir."],
  hangman: ["Hərflərə toxunaraq gizli sözü tap.","Hər tapılan söz 100 xal verir. Səhv limiti: asan 6, orta 5, çətin 4.","Sözün dili ayrıca seçilir. Hədiyyəli oyunda dil və səviyyəni restoran müəyyən edir."],
  "sliding-puzzle": ["Şəkli tamamlamaq üçün qonşu parçanı boş xanaya sürüşdür.","Asan 3×3, orta 4×4, çətin 5×5 taxtadır. Tam həll 100 xal verir."],
  naval: ["Gəmiləri kənardan taxtaya sürüşdür. Sonra rəqibin dənizində xana seçib atəş aç.","Oyunçular növbə ilə atəş açır. İsabət əlavə növbə vermir.","Rəqibin bütün gəmilərini birinci batır və 100 xal qazan."],
  checkers: ["Daşı seç, sonra işarələnmiş xanaya toxun. Vurmaq məcburidir; ardıcıl vurmada bütün yolu seç.","Adi daş geri də vura bilər. Dama diaqonal üzrə uzağa gedir; son sırada dərhal dama olur.","Rəqibin daşları və ya qanuni gedişi qalmasa, qalib gəlirsən. Botla qələbə 100 xaldır.","Eyni mövqe 3 dəfə təkrarlansa və ya 15 gediş yalnız damalarla vurmasız keçsə, heç-heçədir. Sonluq limitləri də tətbiq olunur."],
  "who-am-i": ["Telefonu alnında, ekranı dostlarına tərəf tut. Sözü görmədən tap; dostların izah etsin.","Tapılan sözü “Tapdım”, çətin sözü “Keç” ilə qeyd edin. Sözün özünü deməyin.","Hər tapılan söz 1 xal verir. Keçmək xal azaltmır.","Vaxt bitəndə kart gizlənir. Telefonu növbəti oyunçuya ötürün. Bütün raundlardan sonra nəticələr görünür.","Dostlarla əyləncə oyunudur. Nəticələr əl ilə qeyd olunur və kupon qazandırmır."],
  "okey-101":["101 xal və ya 5 cütlə açıl. Daş götür, perləri düz və son daşı ataraq əlini bitir.","1 əl · 3 bot · sabit 101/5 cüt · əlavə cəriməsiz. Hər dəfə sən başlayırsan.","Per eyni rəngdə ardıcıl 3 və ya daha çox daş, yaxud müxtəlif rəngdə eyni rəqəmli 3–4 daşdır. 12-13-1 keçərli deyil.","Göstəricidən sonrakı daş okeydir və istənilən daşı əvəz edir. Saxta okey həmin rəqəm və rəngdir, sərbəst daş deyil.","Cütlə açılan oyunçu yeni per aça bilməz, amma masadakı perlərə daş əlavə edə bilər. Bir növbədə ardıcıllığın hər ucuna ən çox 2 daş əlavə olunur.","Atılan daş yalnız dərhal açılmada və ya masaya əlavə ediləndə götürülür.","Okeyi dəyişmək üçün onun yerini tutan daşı seç, masadakı ulduzlu daşa toxun. Qrupda əvvəlcə 4 rəng olmalıdır.","Bot üzərində qələbə 100 xal verir. Eyni telefonda oynanan oyun kupon yaratmır."],
  narde:["Daşları vurmaq olmur. 15 daşı evə çatdır və birinci çıxar.","Başlanğıc zəri birincini seçir, sonra növbə üçün yenidən zər atılır. Hər iki tərəf eyni istiqamətdə gedir.","Hər növbə başdan 1 daş. İlk növbədə 3-3, 4-4, 6-6 ilə 2 daş çıxarıla bilər. Altılı sədd rəqibi tam bağlaya bilməz.","Mümkün olan ən çox zəri oynamaq məcburidir. Yalnız biri oynanırsa, böyük zər seçilir. Qoşa zər 4 gedişdir.","Bütün daşların son 6 xanaya çatanda çıxara bilərsən. Böyük zərlə yalnız arxada daş qalmadıqda çıxarılır.","Bot üzərində qələbə 100 xal verir. Eyni telefonda oynanan oyun kupon yaratmır."],
  reversi:["Rəqib daşlarını iki tərəfdən əhatə et. Çevrilən daşlar sənin rənginə keçir.","Qara başlayır. Gediş yoxdursa növbə avtomatik ötürülür. Hər iki tərəf dayandıqda çox daşı olan qalibdir.","Bot üzərində qələbə 100 xal verir. Eyni telefonda oynanan oyun kupon yaratmır."],
  mines:["Minalara toxunmadan bütün təhlükəsiz xanaları aç. İlk açılan xana təhlükəsizdir.","Bayraq üçün basılı saxla və ya sağ kliklə. Sual işarəsi üçün iki dəfə toxun.","Qonşu bayraqların sayı açıq rəqəmə bərabərdirsə, rəqəmə toxunub qalan qonşu xanaları aç."],
  lights:["Xanaya toxun: həmin işıq və yanındakı dörd qonşu dəyişir. Hamısını söndür."],
  "code-breaker":["0–5 rəqəmlərindən gizli şifrəni tap. Rəqəmlər təkrarlana bilər.","Dəqiq: rəqəm və yeri doğrudur. Yaxın: rəqəm doğrudur, yeri səhvdir."],
  domino: ["Hər tərəfə 7 daş verilir. İlk daşı sən qoyursan; uyğun rəqəmləri zəncirin uclarına birləşdir.","Uyğun daş yoxdursa çək. Ehtiyatda son 2 daş saxlanır. Oyun bağlansa, əlindəki nöqtələrin cəmi az olan qalibdir.","Əlini birinci bitir və ya bağlı oyunda daha az nöqtə saxla. Qələbə 100 xal verir."],
  solitaire: ["Kartları növbəli rənglə azalan sırada düz. Dörd yığını A-dan K-ya qədər tamamla.","Hədəf yığınını və ya sütununu seç.","Asan: 1 kart. Orta: 3 kart. Çətin: 3 kart və ən çox 3 dövrə. Hər paylama həll olunmaya bilər."],
  chess: ["Fiquru seç, sonra işarələnmiş xanaya toxun. Məqsəd rəqib şahını mat etməkdir.","Rokirovka, keçiddə vurma və piyada çevrilməsi dəstəklənir.","Pat, üç təkrar mövqe, 50 gediş və yetərsiz material heç-heçə sayılır."],
  xo: [
    "Boş xanaya toxunaraq işarəni yerləşdir.",
    "Oyunçular növbə ilə X və O yerləşdirir.",
    "Üfüqi, şaquli və ya diaqonal üç işarəni sırala və qalib gəl!",
  ],
  "2048": [
    "Taxtanı sürüşdür və ya ox düymələrindən istifadə et.",
    "Eyni rəqəmlər birləşir: 2 + 2 = 4. Hər gedişdən sonra yeni rəqəm yaranır.",
    "2048-ə çat! Boş yer və birləşmə qalmadıqda oyun bitir.",
  ],
  memory: [
    "Bir karta toxun, sonra ikinci kartı aç.",
    "Eyni şəkilləri tapsan, cüt açıq qalır. Fərqli kartlar yenidən bağlanır.",
    "Kartların yerini yadda saxla və bütün cütləri ən az cəhdlə tap.",
    "Yarışda cütü tapan yenidən oynayır. Bot yalnız açılmış kartları yadda saxlayır.",
  ],
  "connect-4": [
    "Sütunun üstündəki oxa toxun. Daş ən aşağı boş yerə düşür.",
    "Yaşıl və sarı növbə ilə oynayır. Dolu sütuna daş atmaq olmur.",
    "Üfüqi, şaquli və ya diaqonal dörd daşını sırala!",
  ],
  quiz: [
    "Otaq yarat və kodu dostlarınla paylaş. 2–6 nəfər qoşula bilər.",
    "Hər suala 20 saniyə verilir. Seçilmiş cavab dəyişdirilmir.",
    "Hər düzgün cavab 100 oyun xalıdır. 8 sualdan sonra ən çox xal toplayan qalibdir.",
  ],
  sudoku: ["Hər sətir, sütun və 3×3 hissədə 1–9 rəqəmləri təkrarlanmamalıdır."],
};
export function GameHelp({
  game,
  open,
  onClose,
}: {
  game: Game;
  open: boolean;
  onClose: () => void;
}) {
  const { t } = usePreferences();

  const [step, setStep] = useState(0);
  const slides = rules[game.id];
  return (
    <Dialog open={open} onClose={onClose} title={t("Necə oynanır?")}>
      {open&&game.available&&<TutorialVideo game={game.id}/>}
      <div className="m-help-art" hidden={game.available}>
        <GameArt kind={game.artwork} />
        <span>{String(step + 1).padStart(2, "0")}</span>
      </div>
      <h3 className="m-help-title">{t(game.name)}</h3>
      <p className="m-help-text" aria-live="polite">
        {t(slides[step])}
      </p>
      <div className="m-help-dots">
        {slides.map((_, i) => (
          <button
            key={i}
            aria-label={t("{0}-ci addım", [i + 1])}
            aria-current={i === step ? "step" : undefined}
            onClick={() => setStep(i)}
          />
        ))}
      </div>
      <div className="m-help-actions">
        <button
          className="m-icon"
          aria-label={t("Əvvəlki addım")}
          disabled={step === 0}
          onClick={() => setStep(step - 1)}
        >
          <ChevronLeft />
        </button>
        <button className="button button-primary" onClick={onClose}>
          {t("Aydındır")}{" "}
        </button>
        <button
          className="m-icon"
          aria-label={t("Növbəti addım")}
          disabled={step === slides.length - 1}
          onClick={() => setStep(step + 1)}
        >
          <ChevronRight />
        </button>
      </div>
      {game.id === "quiz" && (
        <p className="m-caption">
          {t("Onlayn oyunda sualın vaxtı davam edir.")}
        </p>
      )}
    </Dialog>
  );
}
