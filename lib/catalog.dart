import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

class Game {
  const Game(this.id, this.name, this.description, this.players, this.modes);
  final String id, name, description, players;
  final List<GameMode> modes;

  factory Game.fromJson(Map<String, dynamic> json) => Game(
    json['id'] as String,
    json['name'] as String,
    json['description'] as String,
    json['players'] as String,
    (json['modes'] as List)
        .cast<Map<String, dynamic>>()
        .map(GameMode.fromJson)
        .toList(),
  );

  static Future<List<Game>> load() async {
    final source = await rootBundle.loadString('assets/catalog.json');
    return (jsonDecode(source) as List)
        .cast<Map<String, dynamic>>()
        .map(Game.fromJson)
        .toList();
  }
}

class GameMode {
  const GameMode(this.id, this.difficulty, this.counts);
  final String id;
  final bool difficulty;
  final List<int> counts;

  factory GameMode.fromJson(Map<String, dynamic> json) => GameMode(
    json['id'] as String,
    json['difficulty'] as bool,
    (json['counts'] as List).cast<int>(),
  );

  String get label => switch (id) {
    'local' => 'Dostla oyna',
    'bot' => 'Botla oyna',
    _ => 'Tək oyna',
  };
  IconData get icon => switch (id) {
    'local' => Icons.group_outlined,
    'bot' => Icons.smart_toy_outlined,
    _ => Icons.person_outline,
  };
}

class Launch {
  const Launch(
    this.game,
    this.mode,
    this.difficulty,
    this.count,
    this.variant,
    this.category,
  );
  final Game game;
  final GameMode mode;
  final String difficulty, variant, category;
  final int count;

  Map<String, Object> toJson() => {
    'id': game.id,
    'mode': mode.id,
    'difficulty': difficulty,
    'count': count,
    'variant': variant,
    'category': category,
  };
}
