import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:masaoyunu/catalog.dart';
import 'package:masaoyunu/main.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test(
    'bundled catalog has every active title and playable settings',
    () async {
      final games = await Game.load();
      expect(games, hasLength(29));
      expect(games.map((game) => game.id).toSet(), hasLength(29));
      expect(games.every((game) => game.modes.isNotEmpty), isTrue);
      expect(
        games
            .expand((game) => game.modes)
            .where((mode) => mode.id == 'bot')
            .every((mode) => mode.difficulty),
        isTrue,
      );
    },
  );

  testWidgets('local and bot modes show the relevant setup choices', (
    tester,
  ) async {
    const game = Game('xo', 'XO', 'Üç işarə, bir qalib.', '2 nəfər', [
      GameMode('local', false, [2]),
      GameMode('bot', true, [2]),
    ]);
    await tester.pumpWidget(MasaOyunu(catalog: Future.value([game])));
    await tester.pumpAndSettle();
    expect(find.text('Bütün oyunlar'), findsOneWidget);
    await tester.tap(find.text('XO'));
    await tester.pumpAndSettle();
    expect(find.text('Dostla oyna'), findsOneWidget);
    expect(find.text('Çətinlik'), findsNothing);
    await tester.tap(find.text('Botla oyna'));
    await tester.pumpAndSettle();
    for (final level in ['Asan', 'Orta', 'Çətin']) {
      expect(find.text(level), findsOneWidget);
    }
    await tester.tap(find.text('Çətin'));
    await tester.pumpAndSettle();
    expect(
      tester
          .widget<ChoiceChip>(
            find.ancestor(
              of: find.text('Çətin'),
              matching: find.byType(ChoiceChip),
            ),
          )
          .selected,
      isTrue,
    );
    expect(find.text('Oyuna başla'), findsOneWidget);
  });
}
