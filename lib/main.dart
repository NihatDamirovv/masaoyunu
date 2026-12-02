import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'catalog.dart';
import 'game_screen.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const MasaOyunu());
}

const ink = Color(0xfff1f7f0);
const muted = Color(0xffa7baae);
const page = Color(0xff101814);
const panel = Color(0xff192820);
const green = Color(0xffa8e6b3);

class MasaOyunu extends StatelessWidget {
  const MasaOyunu({super.key, this.catalog});
  final Future<List<Game>>? catalog;

  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'MasaOyunu',
    debugShowCheckedModeBanner: false,
    theme: ThemeData(
      brightness: Brightness.dark,
      colorScheme: const ColorScheme.dark(
        primary: green,
        onPrimary: page,
        surface: panel,
        onSurface: ink,
      ),
      fontFamily: 'Poppins',
      scaffoldBackgroundColor: page,
      appBarTheme: const AppBarTheme(
        backgroundColor: page,
        foregroundColor: ink,
        scrolledUnderElevation: 0,
        systemOverlayStyle: SystemUiOverlayStyle.light,
      ),
    ),
    home: CatalogScreen(catalog: catalog),
  );
}

class CatalogScreen extends StatefulWidget {
  const CatalogScreen({super.key, this.catalog});
  final Future<List<Game>>? catalog;
  @override
  State<CatalogScreen> createState() => _CatalogScreenState();
}

class _CatalogScreenState extends State<CatalogScreen> {
  late final Future<List<Game>> games = widget.catalog ?? Game.load();

  @override
  Widget build(BuildContext context) => Scaffold(
    body: SafeArea(
      bottom: false,
      child: FutureBuilder(
        future: games,
        builder: (context, snapshot) {
          if (snapshot.hasError) {
            return const Center(child: Text('Oyun siyahısı açıla bilmədi.'));
          }
          if (!snapshot.hasData) {
            return const Center(child: CircularProgressIndicator());
          }
          final list = snapshot.requireData;
          final padding = MediaQuery.viewPaddingOf(context);
          return CustomScrollView(
            slivers: [
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(18, 8, 18, 20),
                  child: Row(
                    children: [
                      Image.asset('assets/mascot.png', width: 48, height: 48),
                      const SizedBox(width: 10),
                      const Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'MasaOyunu',
                              style: TextStyle(fontSize: 14, color: green),
                            ),
                            Text(
                              'Bütün oyunlar',
                              style: TextStyle(
                                fontSize: 24,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              SliverPadding(
                padding: EdgeInsets.fromLTRB(14, 0, 14, 18 + padding.bottom),
                sliver: SliverGrid.builder(
                  gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
                    maxCrossAxisExtent: 245,
                    mainAxisSpacing: 12,
                    crossAxisSpacing: 12,
                    mainAxisExtent: 198,
                  ),
                  itemCount: list.length,
                  itemBuilder: (context, index) => GameCard(game: list[index]),
                ),
              ),
            ],
          );
        },
      ),
    ),
  );
}

class GameCard extends StatelessWidget {
  const GameCard({super.key, required this.game});
  final Game game;

  @override
  Widget build(BuildContext context) => Card(
    clipBehavior: Clip.antiAlias,
    margin: EdgeInsets.zero,
    color: panel,
    shape: RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(16),
      side: const BorderSide(color: Color(0xff2d4236)),
    ),
    child: InkWell(
      onTap: () => Navigator.of(
        context,
      ).push<void>(MaterialPageRoute(builder: (_) => SetupScreen(game: game))),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Expanded(child: CoverImage(game: game)),
          Padding(
            padding: const EdgeInsets.fromLTRB(10, 8, 10, 8),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  game.name,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    fontWeight: FontWeight.w600,
                    fontSize: 13,
                  ),
                ),
                Text(
                  game.players,
                  style: const TextStyle(color: muted, fontSize: 11),
                ),
              ],
            ),
          ),
        ],
      ),
    ),
  );
}

class CoverImage extends StatelessWidget {
  const CoverImage({super.key, required this.game});
  final Game game;
  @override
  Widget build(BuildContext context) => Image.asset(
    'assets/covers/${game.id}.png',
    fit: BoxFit.cover,
    excludeFromSemantics: true,
    errorBuilder: (_, _, _) => const ColoredBox(
      color: panel,
      child: Center(child: Icon(Icons.extension_rounded, color: green)),
    ),
  );
}

class SetupScreen extends StatefulWidget {
  const SetupScreen({super.key, required this.game});
  final Game game;
  @override
  State<SetupScreen> createState() => _SetupScreenState();
}

class _SetupScreenState extends State<SetupScreen> {
  late GameMode mode = widget.game.modes.first;
  late int count = mode.counts.first;
  String difficulty = 'easy';
  String variant = '101';
  String category = 'all';

  void select(GameMode next) => setState(() {
    mode = next;
    count = next.counts.first;
  });

  @override
  Widget build(BuildContext context) {
    final game = widget.game;
    return Scaffold(
      appBar: AppBar(title: Text(game.name)),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 6, 16, 20),
        children: [
          ClipRRect(
            borderRadius: BorderRadius.circular(20),
            child: SizedBox(height: 170, child: CoverImage(game: game)),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 14),
            child: Text(game.description, style: const TextStyle(color: muted)),
          ),
          for (final option in game.modes)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: ChoiceChip(
                selected: mode == option,
                onSelected: (_) => select(option),
                avatar: Icon(option.icon, size: 18),
                label: Text(option.label),
              ),
            ),
          if (mode.difficulty)
            SettingsChoices(
              title: 'Çətinlik',
              options: const {
                'easy': 'Asan',
                'medium': 'Orta',
                'hard': 'Çətin',
              },
              value: difficulty,
              select: (value) => setState(() => difficulty = value),
            ),
          if (mode.counts.length > 1)
            SettingsChoices(
              title: 'Oyunçu sayı',
              options: {for (final n in mode.counts) '$n': '$n nəfər'},
              value: '$count',
              select: (value) => setState(() => count = int.parse(value)),
            ),
          if (game.id == 'domino')
            SettingsChoices(
              title: 'Domino növü',
              options: const {'101': '101', 'telefon': 'Telefon'},
              value: variant,
              select: (value) => setState(() => variant = value),
            ),
          if (game.id == 'quiz')
            SettingsChoices(
              title: 'Mövzu',
              options: const {
                'all': 'Hamısı',
                'logic': 'Məntiq',
                'science': 'Elm',
                'general': 'Ümumi',
              },
              value: category,
              select: (value) => setState(() => category = value),
            ),
        ],
      ),
      bottomNavigationBar: SafeArea(
        minimum: const EdgeInsets.fromLTRB(16, 8, 16, 16),
        child: FilledButton.icon(
          onPressed: () => Navigator.of(context).push<void>(
            MaterialPageRoute(
              builder: (_) => GameScreen(
                launch: Launch(
                  game,
                  mode,
                  difficulty,
                  count,
                  variant,
                  category,
                ),
              ),
            ),
          ),
          icon: const Icon(Icons.play_arrow_rounded),
          label: const Text('Oyuna başla'),
          style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(52)),
        ),
      ),
    );
  }
}

class SettingsChoices extends StatelessWidget {
  const SettingsChoices({
    super.key,
    required this.title,
    required this.options,
    required this.value,
    required this.select,
  });
  final String title, value;
  final Map<String, String> options;
  final ValueChanged<String> select;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 12),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(title, style: const TextStyle(fontWeight: FontWeight.w600)),
        const SizedBox(height: 4),
        Wrap(
          spacing: 8,
          runSpacing: 4,
          children: [
            for (final option in options.entries)
              ChoiceChip(
                label: Text(option.value),
                selected: option.key == value,
                onSelected: (_) => select(option.key),
              ),
          ],
        ),
      ],
    ),
  );
}
